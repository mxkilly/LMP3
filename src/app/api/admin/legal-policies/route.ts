import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  LEGAL_CONTACT_KEYS,
  LEGAL_CONTACT_UPDATED_SETTING_KEY,
  LEGAL_POLICY_SETTING_KEYS,
  legalContactsFromSettings,
  mapLegalPolicyRows,
  prepareLegalContactWrite,
  prepareLegalPolicyWrite,
} from "@/lib/legalPolicies";
import { prisma } from "@/lib/prisma";
import { getPublicSettings } from "@/lib/siteSettings.server";

const LEGAL_REVALIDATION_PATHS = [
  "/terms",
  "/delivery-policy",
  "/refund-cancellation-policy",
  "/privacy-policy",
  "/shipping",
  "/returns",
  "/privacy",
  "/contact",
  "/sitemap.xml",
] as const;

function revalidateLegalPages() {
  for (const path of LEGAL_REVALIDATION_PATHS) revalidatePath(path);
}

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [rows, settings] = await Promise.all([
    prisma.siteSetting.findMany({ where: { key: { in: LEGAL_POLICY_SETTING_KEYS } } }),
    getPublicSettings(),
  ]);

  return NextResponse.json({
    policies: mapLegalPolicyRows(rows),
    contacts: legalContactsFromSettings(settings),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const payload = await req.json().catch(() => null) as { kind?: unknown; contacts?: unknown } | null;
  if (payload?.kind === "policy") {
    const result = prepareLegalPolicyWrite(payload);
    if (!result.ok) {
      return NextResponse.json({ error: result.error, fieldErrors: result.fieldErrors }, { status: result.status });
    }
    const saved = await prisma.siteSetting.upsert({
      where: { key: result.policy.settingKey },
      update: { value: result.content },
      create: { key: result.policy.settingKey, value: result.content },
    });
    revalidateLegalPages();
    return NextResponse.json({ ok: true, policyId: result.policy.id, updatedAt: saved.updatedAt.toISOString() });
  }

  if (payload?.kind === "contacts") {
    const result = prepareLegalContactWrite(payload.contacts);
    if (!result.ok) {
      return NextResponse.json({ error: result.error, fieldErrors: result.fieldErrors }, { status: result.status });
    }
    const updatedAt = new Date().toISOString();
    await prisma.$transaction([
      ...LEGAL_CONTACT_KEYS.map((key) => prisma.siteSetting.upsert({
        where: { key },
        update: { value: result.contacts[key] },
        create: { key, value: result.contacts[key] },
      })),
      prisma.siteSetting.upsert({
        where: { key: LEGAL_CONTACT_UPDATED_SETTING_KEY },
        update: { value: updatedAt },
        create: { key: LEGAL_CONTACT_UPDATED_SETTING_KEY, value: updatedAt },
      }),
    ]);
    revalidateLegalPages();
    return NextResponse.json({ ok: true, contacts: result.contacts });
  }

  return NextResponse.json({ error: "Choose a policy or contact-details update." }, { status: 400 });
}
