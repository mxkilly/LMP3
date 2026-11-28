import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { getSession } from "@/lib/auth";
import {
  deleteAiStyleProfileForUser,
  getAiStyleProfileForUser,
  patchAiStyleProfileForUser,
} from "@/lib/ai/styleProfile.server";
import {
  AI_STYLE_COVERAGE_PREFERENCES,
  AI_STYLE_PROFILE_MAX_LIST_VALUES,
  aiStyleProfilePatchSchema,
} from "@/lib/ai/styleProfile";
import { parseBoundedJsonRequest } from "@/lib/boundedJson";

export const dynamic = "force-dynamic";

const MAX_STYLE_PREFERENCES_BODY_BYTES = 16 * 1024;
const STYLE_PREFERENCE_ARRAY_LIMITS = [
  "preferredColors",
  "colorsToAvoid",
  "preferredStyles",
  "favoriteCategories",
].map((field) => ({ path: [field], maxItems: AI_STYLE_PROFILE_MAX_LIST_VALUES }));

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

  const parsedRequest = await parseBoundedJsonRequest(request, aiStyleProfilePatchSchema, {
    maxBytes: MAX_STYLE_PREFERENCES_BODY_BYTES,
    arrayLimits: [
      ...STYLE_PREFERENCE_ARRAY_LIMITS,
      { path: ["coveragePreferences"], maxItems: AI_STYLE_COVERAGE_PREFERENCES.length },
    ],
  });
  if (!parsedRequest.ok) {
    if (parsedRequest.kind === "TOO_LARGE") {
      return json({ error: "Style preferences are too large." }, 413);
    }
    const error = parsedRequest.kind === "INVALID_INPUT"
      ? parsedRequest.error.issues[0]?.message
      : undefined;
    return json({ error: error ?? "Enter valid style preferences." }, 400);
  }

  try {
    const profile = await patchAiStyleProfileForUser(session.userId, parsedRequest.data);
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
