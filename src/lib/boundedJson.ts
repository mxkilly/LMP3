import { z } from "zod";

export type JsonArrayLimit = {
  path: readonly string[];
  maxItems: number;
};

export type BoundedJsonOptions = {
  maxBytes: number;
  arrayLimits?: readonly JsonArrayLimit[];
};

export type BoundedJsonResult<T> =
  | { ok: true; data: T }
  | { ok: false; kind: "TOO_LARGE"; maxBytes: number }
  | { ok: false; kind: "INVALID_JSON" }
  | { ok: false; kind: "TOO_MANY_ITEMS"; path: readonly string[]; maxItems: number }
  | { ok: false; kind: "INVALID_INPUT"; error: z.ZodError };

type JsonRequest = Pick<Request, "body" | "headers">;

function requirePositiveInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new TypeError(`${label} must be a positive safe integer.`);
  }
}

function declaredBodyIsTooLarge(request: JsonRequest, maxBytes: number): boolean {
  const contentLength = request.headers.get("content-length");
  if (contentLength === null || !/^\d+$/.test(contentLength)) return false;
  const declaredBytes = Number(contentLength);
  return !Number.isSafeInteger(declaredBytes) || declaredBytes > maxBytes;
}

async function readBodyWithinLimit(
  request: JsonRequest,
  maxBytes: number,
): Promise<Uint8Array | null> {
  if (declaredBodyIsTooLarge(request, maxBytes)) return null;

  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel("Request body exceeds the configured byte limit.").catch(() => undefined);
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return new Uint8Array();
  } finally {
    reader.releaseLock();
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

function valueAtPath(value: unknown, path: readonly string[]): unknown {
  let current = value;
  for (const segment of path) {
    if (typeof current !== "object" || current === null || !Object.prototype.hasOwnProperty.call(current, segment)) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[segment];
  }
  return current;
}

export async function parseBoundedJsonRequest<TSchema extends z.ZodTypeAny>(
  request: JsonRequest,
  schema: TSchema,
  options: BoundedJsonOptions,
): Promise<BoundedJsonResult<z.output<TSchema>>> {
  requirePositiveInteger(options.maxBytes, "maxBytes");
  for (const limit of options.arrayLimits ?? []) {
    requirePositiveInteger(limit.maxItems, `array limit for ${limit.path.join(".") || "<root>"}`);
  }

  const encodedBody = await readBodyWithinLimit(request, options.maxBytes);
  if (encodedBody === null) {
    return { ok: false, kind: "TOO_LARGE", maxBytes: options.maxBytes };
  }

  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(encodedBody)) as unknown;
  } catch {
    return { ok: false, kind: "INVALID_JSON" };
  }

  for (const limit of options.arrayLimits ?? []) {
    const candidate = valueAtPath(body, limit.path);
    if (Array.isArray(candidate) && candidate.length > limit.maxItems) {
      return {
        ok: false,
        kind: "TOO_MANY_ITEMS",
        path: limit.path,
        maxItems: limit.maxItems,
      };
    }
  }

  const parsed = schema.safeParse(body);
  return parsed.success
    ? { ok: true, data: parsed.data }
    : { ok: false, kind: "INVALID_INPUT", error: parsed.error };
}
