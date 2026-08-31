export type AiAuthorizedToolArguments =
  | { ok: true; arguments: unknown }
  | {
      ok: false;
      result: {
        ok: false;
        error: {
          code: "UNAUTHORIZED_TOOL" | "INVALID_ARGUMENTS";
          message: string;
        };
      };
    };

/**
 * Enforce the server-created tool allowlist before parsing any model-supplied
 * payload. Kept provider- and database-free so the security boundary can be
 * attack-tested directly.
 */
export function authorizeAndParseToolArguments(
  allowedNames: ReadonlySet<string>,
  name: string,
  rawArguments: string,
): AiAuthorizedToolArguments {
  if (!allowedNames.has(name)) {
    return {
      ok: false,
      result: { ok: false, error: { code: "UNAUTHORIZED_TOOL", message: "That tool is not available." } },
    };
  }
  if (rawArguments.length > 12_000) {
    return {
      ok: false,
      result: { ok: false, error: { code: "INVALID_ARGUMENTS", message: "The tool arguments were invalid." } },
    };
  }
  try {
    return { ok: true, arguments: JSON.parse(rawArguments) as unknown };
  } catch {
    return {
      ok: false,
      result: { ok: false, error: { code: "INVALID_ARGUMENTS", message: "The tool arguments were invalid." } },
    };
  }
}
