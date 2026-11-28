import assert from "node:assert/strict";
import test from "node:test";
import { z } from "zod";

async function loadBoundedJson() {
  try {
    return await import("../src/lib/boundedJson.ts");
  } catch {
    return null;
  }
}

function jsonRequest(body: string, headers?: HeadersInit) {
  return new Request("https://lampsi.example/api/test", {
    method: "POST",
    headers,
    body,
  });
}

test("bounded JSON accepts a valid request within its byte and array limits", async () => {
  const module = await loadBoundedJson();
  assert.ok(module, "the bounded JSON request reader must be implemented");

  const result = await module.parseBoundedJsonRequest(
    jsonRequest(JSON.stringify({ items: [{ id: "first" }, { id: "second" }] })),
    z.object({ items: z.array(z.object({ id: z.string() })).max(2) }),
    { maxBytes: 1024, arrayLimits: [{ path: ["items"], maxItems: 2 }] },
  );

  assert.deepEqual(result, {
    ok: true,
    data: { items: [{ id: "first" }, { id: "second" }] },
  });
});

test("bounded JSON rejects actual streamed bytes before JSON parsing even when Content-Length is understated", async () => {
  const module = await loadBoundedJson();
  assert.ok(module, "the bounded JSON request reader must be implemented");

  const result = await module.parseBoundedJsonRequest(
    jsonRequest(`{"items":["${"x".repeat(256)}`, { "Content-Length": "8" }),
    z.object({ items: z.array(z.string()) }),
    { maxBytes: 64, arrayLimits: [{ path: ["items"], maxItems: 2 }] },
  );

  assert.deepEqual(result, { ok: false, kind: "TOO_LARGE", maxBytes: 64 });
});

test("bounded JSON rejects a declared oversized request without consuming its body", async () => {
  const module = await loadBoundedJson();
  assert.ok(module, "the bounded JSON request reader must be implemented");

  let bodyAccessed = false;
  const request = {
    headers: new Headers({ "Content-Length": "4096" }),
    get body() {
      bodyAccessed = true;
      throw new Error("body must not be accessed");
    },
  } as unknown as Request;

  const result = await module.parseBoundedJsonRequest(request, z.object({}), { maxBytes: 64 });

  assert.deepEqual(result, { ok: false, kind: "TOO_LARGE", maxBytes: 64 });
  assert.equal(bodyAccessed, false);
});

test("oversized arrays of invalid elements are rejected before Zod visits any element", async () => {
  const module = await loadBoundedJson();
  assert.ok(module, "the bounded JSON request reader must be implemented");

  let visited = 0;
  const countedInvalidElement = z.preprocess((value) => {
    visited += 1;
    return value;
  }, z.object({ id: z.string().uuid() }));
  const schema = z.object({ items: z.array(countedInvalidElement).max(2) });
  const invalidItems = [{ id: "bad-1" }, { id: "bad-2" }, { id: "bad-3" }];

  const result = await module.parseBoundedJsonRequest(
    jsonRequest(JSON.stringify({ items: invalidItems })),
    schema,
    { maxBytes: 1024, arrayLimits: [{ path: ["items"], maxItems: 2 }] },
  );

  assert.deepEqual(result, {
    ok: false,
    kind: "TOO_MANY_ITEMS",
    path: ["items"],
    maxItems: 2,
  });
  assert.equal(visited, 0, "Zod must not parse elements after the raw array bound fails");
});

test("invalid elements at the array limit still receive normal Zod validation", async () => {
  const module = await loadBoundedJson();
  assert.ok(module, "the bounded JSON request reader must be implemented");

  let visited = 0;
  const countedInvalidElement = z.preprocess((value) => {
    visited += 1;
    return value;
  }, z.object({ id: z.string().uuid() }));
  const schema = z.object({ items: z.array(countedInvalidElement).max(2) });

  const result = await module.parseBoundedJsonRequest(
    jsonRequest(JSON.stringify({ items: [{ id: "bad-1" }, { id: "bad-2" }] })),
    schema,
    { maxBytes: 1024, arrayLimits: [{ path: ["items"], maxItems: 2 }] },
  );

  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.kind, "INVALID_INPUT");
  assert.equal(visited, 2, "validly sized arrays must retain element validation");
});

test("every configured customer list is checked before Zod parses invalid elements", async () => {
  const module = await loadBoundedJson();
  assert.ok(module, "the bounded JSON request reader must be implemented");

  let visited = 0;
  const invalidToken = z.preprocess((value) => {
    visited += 1;
    return value;
  }, z.string().min(1));
  const schema = z.object({
    preferredColors: z.array(invalidToken).max(2).optional(),
    coveragePreferences: z.array(invalidToken).max(1).optional(),
  });

  const result = await module.parseBoundedJsonRequest(
    jsonRequest(JSON.stringify({ preferredColors: [null, null, null], coveragePreferences: [null] })),
    schema,
    {
      maxBytes: 1024,
      arrayLimits: [
        { path: ["preferredColors"], maxItems: 2 },
        { path: ["coveragePreferences"], maxItems: 1 },
      ],
    },
  );

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.kind, "TOO_MANY_ITEMS");
    if (result.kind === "TOO_MANY_ITEMS") assert.deepEqual(result.path, ["preferredColors"]);
  }
  assert.equal(visited, 0);
});
