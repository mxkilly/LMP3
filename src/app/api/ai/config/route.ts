import { NextResponse } from "next/server";
import { getAiPublicConfig } from "@/lib/ai/settings.server";

export const dynamic = "force-dynamic";

export async function GET() {
  const config = await getAiPublicConfig();
  if (!config.enabled) {
    return NextResponse.json({ error: "Not found." }, { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json(config, { headers: { "Cache-Control": "no-store" } });
}
