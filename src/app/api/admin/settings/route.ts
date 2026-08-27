import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { prepareAdminSettingsWrite } from "@/lib/adminSettings";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { mergePublicSettings, PUBLIC_SETTING_KEYS } from "@/lib/publicSettings";
import { getSocialGalleryAdminStatus } from "@/lib/socialGallery.server";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await prisma.siteSetting.findMany({
    where: { key: { in: PUBLIC_SETTING_KEYS } },
  });
  const settings = Object.fromEntries(rows.map((setting) => [setting.key, setting.value]));
  return NextResponse.json({
    settings: mergePublicSettings(settings),
    socialGalleryStatus: getSocialGalleryAdminStatus(mergePublicSettings(settings)),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const currentRows = await prisma.siteSetting.findMany({
    where: { key: { in: PUBLIC_SETTING_KEYS } },
  });
  const result = prepareAdminSettingsWrite({
    adminId: auth.userId,
    payload: await req.json().catch(() => null),
    currentSettings: Object.fromEntries(currentRows.map((setting) => [setting.key, setting.value])),
  });
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, ...(result.fieldErrors ? { fieldErrors: result.fieldErrors } : {}) },
      { status: result.status }
    );
  }

  await prisma.$transaction(
    result.entries.map(([key, value]) =>
      prisma.siteSetting.upsert({ where: { key }, update: { value }, create: { key, value } })
    )
  );

  for (const path of [
    "/",
    "/contact",
    "/terms",
    "/delivery-policy",
    "/refund-cancellation-policy",
    "/privacy-policy",
    "/shipping",
    "/returns",
    "/privacy",
    "/sitemap.xml",
    "/robots.txt",
  ]) {
    revalidatePath(path);
  }
  return NextResponse.json({
    ok: true,
    socialGalleryStatus: getSocialGalleryAdminStatus(result.finalSettings),
  });
}
