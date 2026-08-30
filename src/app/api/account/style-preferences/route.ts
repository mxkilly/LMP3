import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { getSession } from "@/lib/auth";
import {
  deleteAiStyleProfileForUser,
  getAiStyleProfileForUser,
  patchAiStyleProfileForUser,
} from "@/lib/ai/styleProfile.server";

export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET() {
  const session = await getSession();
  if (!session) return json({ error: "Unauthorized" }, 401);
  return json({ profile: await getAiStyleProfileForUser(session.userId) });
}

export async function PATCH(request: NextRequest) {
  const session = await getSession();
  if (!session) return json({ error: "Unauthorized" }, 401);

  const body = await request.json().catch(() => null);
  if (body === null) return json({ error: "Enter valid style preferences." }, 400);

  try {
    const profile = await patchAiStyleProfileForUser(session.userId, body);
    return json({ profile });
  } catch (error) {
    if (error instanceof ZodError) {
      return json({ error: error.issues[0]?.message ?? "Enter valid style preferences." }, 400);
    }
    throw error;
  }
}

export async function DELETE() {
  const session = await getSession();
  if (!session) return json({ error: "Unauthorized" }, 401);
  await deleteAiStyleProfileForUser(session.userId);
  return json({ ok: true, profile: null });
}
