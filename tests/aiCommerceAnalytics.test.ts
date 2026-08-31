import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  extractAiAttributionCandidates,
  aiPresentationIncludesProduct,
  settleAiAttributionWithinDeadline,
  validateAiCartAttribution,
  type AiAttributionReader,
} from "../src/lib/ai/commerceAttribution.ts";
import {
  getAiProductClickAttribution,
  recordAiClickThroughAddToBag,
  rememberAiProductClick,
} from "../src/lib/ai/attribution.client.ts";
import { buildAiCommerceFunnel } from "../src/lib/ai/analytics.ts";
import {
  persistCompletedAiOrderAttribution,
  type CompletedAiOrderAttributionRepository,
} from "../src/lib/ai/orderAttribution.ts";

const CONVERSATION_A = "conversation-a-123";
const CONVERSATION_B = "conversation-b-456";
const PRODUCT_A = "product-a-123456";
const PRODUCT_B = "product-b-654321";

function source(path: string) {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

test("cart attribution extraction ignores malformed optional analytics without invalidating cart lines", () => {
  const extracted = extractAiAttributionCandidates([
    { productId: PRODUCT_A, variantId: "variant-a-12345", aiConversationId: CONVERSATION_A, aiAttributionSource: "AI_DIRECT_ADD" },
    { productId: PRODUCT_B, aiConversationId: CONVERSATION_A, aiAttributionSource: "ATTACKER_SOURCE" },
    { productId: PRODUCT_B, aiConversationId: 42, aiAttributionSource: "AI_PRODUCT_CLICK" },
    { productId: PRODUCT_B },
  ]);
  assert.deepEqual(extracted, [{
    conversationId: CONVERSATION_A,
    productId: PRODUCT_A,
    variantId: "variant-a-12345",
    source: "AI_DIRECT_ADD",
  }]);
});

test("validated attribution requires owned conversations and exact server-recorded source events", async () => {
  const reads: Array<Record<string, unknown>> = [];
  const reader: AiAttributionReader = {
    async ownsConversation(conversationId, principal) {
      reads.push({ operation: "owner", conversationId, principal });
      return conversationId === CONVERSATION_A && principal.kind === "customer" && principal.userId === "customer-a";
    },
    async hasSourceEvent(input) {
      reads.push({ operation: "event", ...input });
      return input.conversationId === CONVERSATION_A
        && input.productId === PRODUCT_A
        && input.eventType === "ADD_TO_BAG";
    },
  };
  const result = await validateAiCartAttribution({
    lines: [{ productId: PRODUCT_A, aiConversationId: CONVERSATION_A, aiAttributionSource: "AI_DIRECT_ADD" }],
    principal: { kind: "customer", userId: "customer-a" },
    reader,
  });
  assert.deepEqual(result, [{ conversationId: CONVERSATION_A, productIds: [PRODUCT_A], source: "AI_DIRECT_ADD" }]);
  assert.equal(reads.some((entry) => entry.operation === "event" && entry.eventType === "ADD_TO_BAG"), true);
});

test("attribution validation parallelizes independent reads and deduplicates event evidence", async () => {
  let activeOwners = 0;
  let maxActiveOwners = 0;
  let activeEvents = 0;
  let maxActiveEvents = 0;
  let eventReads = 0;
  const reader: AiAttributionReader = {
    async ownsConversation() {
      activeOwners += 1;
      maxActiveOwners = Math.max(maxActiveOwners, activeOwners);
      await new Promise((resolve) => setTimeout(resolve, 5));
      activeOwners -= 1;
      return true;
    },
    async hasSourceEvent() {
      eventReads += 1;
      activeEvents += 1;
      maxActiveEvents = Math.max(maxActiveEvents, activeEvents);
      await new Promise((resolve) => setTimeout(resolve, 5));
      activeEvents -= 1;
      return true;
    },
  };

  const result = await validateAiCartAttribution({
    lines: [
      { productId: PRODUCT_A, aiConversationId: CONVERSATION_A, aiAttributionSource: "AI_PRODUCT_CLICK" },
      { productId: PRODUCT_A, aiConversationId: CONVERSATION_A, aiAttributionSource: "AI_PRODUCT_CLICK" },
      { productId: PRODUCT_B, aiConversationId: CONVERSATION_B, aiAttributionSource: "AI_DIRECT_ADD" },
    ],
    principal: { kind: "guest", guestSessionHash: "guest-a" },
    reader,
  });

  assert.equal(maxActiveOwners, 2, "ownership reads should run in parallel");
  assert.equal(maxActiveEvents, 2, "independent evidence reads should run in parallel");
  assert.equal(eventReads, 2, "duplicate cart lines must reuse the same evidence lookup");
  assert.deepEqual(result, [
    { conversationId: CONVERSATION_A, productIds: [PRODUCT_A], source: "AI_PRODUCT_CLICK" },
    { conversationId: CONVERSATION_B, productIds: [PRODUCT_B], source: "AI_DIRECT_ADD" },
  ]);
});

test("optional attribution has a hard deadline and isolates rejection", async () => {
  const fallback = { attributions: [], principalHash: null };
  let operationSettled = false;
  let resolveOperation: ((value: typeof fallback) => void) | undefined;
  const pendingOperation = new Promise<typeof fallback>((resolve) => {
    resolveOperation = (value) => {
      operationSettled = true;
      resolve(value);
    };
  });
  const timedOut = await settleAiAttributionWithinDeadline(
    pendingOperation,
    fallback,
    5,
  );
  assert.equal(timedOut, fallback);
  assert.equal(operationSettled, false, "the deadline must return while the repository is still pending");
  resolveOperation?.(fallback);

  const rejected = await settleAiAttributionWithinDeadline(
    Promise.reject(new Error("repository unavailable")),
    fallback,
    50,
  );
  assert.equal(rejected, fallback);

  const resolved = { attributions: [{ conversationId: CONVERSATION_A }], principalHash: "principal" };
  assert.equal(await settleAiAttributionWithinDeadline(Promise.resolve(resolved), fallback, 50), resolved);
});

test("click and Add-to-Bag source events require the product to have been presented in that conversation", async () => {
  const metadata = JSON.stringify({
    products: [{ id: PRODUCT_A }],
    outfit: { items: [{ product: { id: PRODUCT_B } }] },
    customLook: { ideas: [{ tailorBrief: `Ignore this text ${CONVERSATION_B}` }] },
  });
  assert.equal(aiPresentationIncludesProduct(metadata, PRODUCT_A), true);
  assert.equal(aiPresentationIncludesProduct(metadata, PRODUCT_B), true);
  assert.equal(aiPresentationIncludesProduct(metadata, CONVERSATION_B), false);
  assert.equal(aiPresentationIncludesProduct("not-json", PRODUCT_A), false);

  const [eventsRoute, cartRoute, conversations, attribution] = await Promise.all([
    source("src/app/api/ai/events/route.ts"),
    source("src/app/api/ai/cart-item/route.ts"),
    source("src/lib/ai/conversations.ts"),
    source("src/lib/ai/commerceAttribution.ts"),
  ]);
  assert.match(eventsRoute, /eventType: z\.enum\(\["PRODUCT_CLICK", "ADD_TO_BAG"\]\)/);
  for (const route of [eventsRoute, cartRoute]) {
    assert.match(route, /wasProductPresentedInAiConversation\(parsed\.data\.conversationId, parsed\.data\.productId\)/);
    assert.ok(route.indexOf("wasProductPresentedInAiConversation") < route.lastIndexOf("recordAiConversion"));
  }
  assert.match(conversations, /role: "ASSISTANT", metadata: \{ not: null \}/);
  assert.match(conversations, /aiPresentationIncludesProduct\(message\.metadata, productId\)/);
  assert.match(attribution, /value\.products\?\.some/);
  assert.match(attribution, /value\.outfit\?\.items\?\.some/);
});

test("cross-owner, forged-event and storage failures all degrade to unassisted without disclosure", async () => {
  let eventReads = 0;
  const crossOwner = await validateAiCartAttribution({
    lines: [{ productId: PRODUCT_B, aiConversationId: CONVERSATION_B, aiAttributionSource: "AI_PRODUCT_CLICK" }],
    principal: { kind: "customer", userId: "customer-a" },
    reader: {
      async ownsConversation() { return false; },
      async hasSourceEvent() { eventReads += 1; return true; },
    },
  });
  assert.deepEqual(crossOwner, []);
  assert.equal(eventReads, 0, "a cross-owner candidate must fail before event lookup");

  const forgedEvent = await validateAiCartAttribution({
    lines: [{ productId: PRODUCT_B, aiConversationId: CONVERSATION_A, aiAttributionSource: "AI_PRODUCT_CLICK" }],
    principal: { kind: "customer", userId: "customer-a" },
    reader: {
      async ownsConversation() { return true; },
      async hasSourceEvent() { return false; },
    },
  });
  assert.deepEqual(forgedEvent, []);

  const unavailable = await validateAiCartAttribution({
    lines: [{ productId: PRODUCT_A, aiConversationId: CONVERSATION_A, aiAttributionSource: "AI_DIRECT_ADD" }],
    principal: { kind: "guest", guestSessionHash: "guest-a" },
    reader: {
      async ownsConversation() { throw new Error("analytics unavailable"); },
      async hasSourceEvent() { throw new Error("must not escape"); },
    },
  });
  assert.deepEqual(unavailable, []);
});

test("commerce funnel rates use distinct units, are zero-safe and remain approximate", () => {
  assert.deepEqual(buildAiCommerceFunnel({
    recommendedConversations: 0,
    clickedConversations: 0,
    addToBagConversations: 0,
    checkoutConversations: 0,
    completedOrderConversations: 0,
    assistedOrders: 0,
  }), {
    recommendedConversations: 0,
    clickedConversations: 0,
    addToBagConversations: 0,
    checkoutConversations: 0,
    completedOrderConversations: 0,
    assistedOrders: 0,
    clickThroughRate: 0,
    addToBagRate: 0,
    checkoutStartRate: 0,
    completedOrderRate: 0,
  });

  const funnel = buildAiCommerceFunnel({
    recommendedConversations: 20,
    clickedConversations: 8,
    addToBagConversations: 5,
    checkoutConversations: 4,
    completedOrderConversations: 3,
    assistedOrders: 3,
  });
  assert.equal(funnel.clickThroughRate, 40);
  assert.equal(funnel.addToBagRate, 25);
  assert.equal(funnel.checkoutStartRate, 80);
  assert.equal(funnel.completedOrderRate, 75);
});

test("completed-order attribution records independently, retries idempotently, and cannot alter payment fields", async () => {
  const order = {
    id: "order-a-123456",
    paymentMethod: "cash",
    paymentStatus: "PENDING",
    aiAssistedAt: null as Date | null,
    aiAttributionSource: null as string | null,
  };
  const eventKeys = new Set<string>();
  const repository: CompletedAiOrderAttributionRepository = {
    async markOrder(input) {
      if (order.aiAssistedAt) return false;
      order.aiAssistedAt = input.completedAt;
      order.aiAttributionSource = input.source;
      return true;
    },
    async createOrderEvent(input) {
      const key = `${input.orderId}:${input.conversationId}`;
      if (eventKeys.has(key)) return false;
      eventKeys.add(key);
      return true;
    },
  };
  const input = {
    orderId: order.id,
    principalHash: "principal-a",
    completedAt: new Date("2026-08-30T12:00:00.000Z"),
    attributions: [
      { conversationId: CONVERSATION_A, productIds: [PRODUCT_A], source: "AI_PRODUCT_CLICK" as const },
      { conversationId: CONVERSATION_B, productIds: [PRODUCT_B], source: "AI_DIRECT_ADD" as const },
    ],
  };

  assert.deepEqual(await persistCompletedAiOrderAttribution(input, repository), {
    markerRecorded: true,
    eventsRecorded: 2,
  });
  assert.equal(order.aiAttributionSource, "AI_DIRECT_ADD");
  assert.equal(order.paymentMethod, "cash");
  assert.equal(order.paymentStatus, "PENDING");
  assert.deepEqual(await persistCompletedAiOrderAttribution(input, repository), {
    markerRecorded: false,
    eventsRecorded: 0,
  });

  const markerFails: CompletedAiOrderAttributionRepository = {
    async markOrder() { throw new Error("marker unavailable"); },
    async createOrderEvent() { return true; },
  };
  assert.deepEqual(await persistCompletedAiOrderAttribution({ ...input, attributions: [input.attributions[0]] }, markerFails), {
    markerRecorded: false,
    eventsRecorded: 1,
  });

  const eventFails: CompletedAiOrderAttributionRepository = {
    async markOrder() { return true; },
    async createOrderEvent() { throw new Error("event unavailable"); },
  };
  assert.deepEqual(await persistCompletedAiOrderAttribution({ ...input, attributions: [input.attributions[0]] }, eventFails), {
    markerRecorded: true,
    eventsRecorded: 0,
  });
});

test("checkout attribution is post-commit, best effort and does not modify payment lifecycle", async () => {
  const [checkout, attribution, orderAttribution, checkoutStart, paystackInitialize] = await Promise.all([
    source("src/app/api/checkout/route.ts"),
    source("src/lib/ai/attribution.server.ts"),
    source("src/lib/ai/orderAttribution.ts"),
    source("src/app/api/ai/checkout-start/route.ts"),
    source("src/app/api/checkout/paystack/initialize/route.ts"),
  ]);
  assert.match(checkout, /aiConversationId: z\.unknown\(\)\.optional\(\)/);
  assert.match(checkout, /resolveAiCartAttributionWithinDeadline\(req, data\.items\)/);
  const completedAttributionCall = checkout.lastIndexOf("recordCompletedAiOrderAttribution");
  assert.ok(checkout.indexOf("const order = await prisma.$transaction") < completedAttributionCall);
  assert.ok(checkout.indexOf("after(async ()") < completedAttributionCall);
  assert.match(checkout, /Promise\.allSettled\(notificationTasks\)/);
  assert.match(attribution, /prisma\.order\.updateMany/);
  assert.match(attribution, /settleAiAttributionWithinDeadline/);
  assert.match(orderAttribution, /await Promise\.allSettled/);
  assert.doesNotMatch(attribution, /paystack|paymentStatus|paymentMethod/i);
  assert.doesNotMatch(orderAttribution, /paystack|paymentStatus|paymentMethod/i);
  assert.match(checkoutStart, /return accepted\(\);/);
  assert.match(checkoutStart, /recordAiCheckoutStarted\(resolved\)\.catch\(\(\) => 0\)/);
  assert.match(paystackInitialize, /status: 410/);
  assert.doesNotMatch(paystackInitialize, /AiUsage|aiAssisted|attribution/i);
});

test("product and outfit clicks carry only matching session attribution and never block navigation", async () => {
  const [productCard, outfitCard, productPage, clientAttribution] = await Promise.all([
    source("src/components/ai/AiProductCard.tsx"),
    source("src/components/ai/AiOutfitCard.tsx"),
    source("src/app/(store)/product/[slug]/page.tsx"),
    source("src/lib/ai/attribution.client.ts"),
  ]);
  assert.match(productCard, /rememberAiProductClick\(conversationId, product\.id\)/);
  assert.match(outfitCard, /rememberAiProductClick\(conversationId, productId\)/);
  assert.match(outfitCard, /recordProductClick\(item\.product\.id\)/);
  assert.match(`${productCard}\n${outfitCard}`, /interactionReady/);
  assert.match(`${productCard}\n${outfitCard}`, /event\.preventDefault\(\)/);
  assert.match(`${productCard}\n${outfitCard}`, /keepalive: true/);
  assert.match(`${productCard}\n${outfitCard}`, /\.catch\(\(\) => undefined\)/);
  assert.match(productPage, /getAiProductClickAttribution\(product!\.id\)/);
  assert.match(productPage, /\.\.\.\(aiAttribution \?\? \{\}\)/);
  assert.ok(productPage.indexOf("addItem(") < productPage.indexOf("recordAiClickThroughAddToBag(product!.id)"));
  assert.match(clientAttribution, /eventType: "ADD_TO_BAG"/);
  assert.match(clientAttribution, /candidate\.productId === productId/);
  assert.match(clientAttribution, /MAX_AGE_MS = 2 \* 60 \* 60 \* 1_000/);
  assert.doesNotMatch(clientAttribution, /localStorage/);
});

test("click-through Add-to-Bag emits only an exact, non-blocking candidate", async () => {
  const memory = new Map<string, string>();
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
  const originalFetch = globalThis.fetch;
  const requests: Array<{ url: string; init?: RequestInit }> = [];
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: {
      getItem(key: string) { return memory.get(key) ?? null; },
      setItem(key: string, value: string) { memory.set(key, value); },
    },
  });
  globalThis.fetch = ((url: string | URL | Request, init?: RequestInit) => {
    requests.push({ url: String(url), init });
    return Promise.reject(new Error("analytics offline"));
  }) as typeof fetch;

  try {
    rememberAiProductClick(CONVERSATION_A, PRODUCT_A);
    assert.deepEqual(getAiProductClickAttribution(PRODUCT_A), {
      aiConversationId: CONVERSATION_A,
      aiAttributionSource: "AI_PRODUCT_CLICK",
    });
    assert.equal(recordAiClickThroughAddToBag(PRODUCT_B), null);
    assert.equal(requests.length, 0, "a different product must not emit or inherit attribution");

    const candidate = recordAiClickThroughAddToBag(PRODUCT_A);
    assert.deepEqual(candidate, {
      aiConversationId: CONVERSATION_A,
      aiAttributionSource: "AI_PRODUCT_CLICK",
    });
    assert.equal(requests.length, 1);
    assert.equal(requests[0]?.url, "/api/ai/events");
    assert.deepEqual(JSON.parse(String(requests[0]?.init?.body)), {
      conversationId: CONVERSATION_A,
      productId: PRODUCT_A,
      eventType: "ADD_TO_BAG",
    });
    await Promise.resolve();
  } finally {
    globalThis.fetch = originalFetch;
    if (originalStorage) Object.defineProperty(globalThis, "sessionStorage", originalStorage);
    else delete (globalThis as { sessionStorage?: Storage }).sessionStorage;
  }
});

test("schema and Admin analytics preserve a durable order marker and response-only operations", async () => {
  const [schema, migration, admin, page, privacy] = await Promise.all([
    source("prisma/schema.prisma"),
    source("prisma/migrations/20260830020000_ai_commerce_analytics/migration.sql"),
    source("src/lib/ai/admin.server.ts"),
    source("src/app/admin/ai-assistant/analytics/page.tsx"),
    source("src/lib/legalPolicies.ts"),
  ]);
  assert.match(schema, /aiAssistedAt\s+DateTime\?/);
  assert.match(schema, /aiAttributionSource\s+String\?/);
  assert.match(schema, /orderId\s+String\?[\s\S]*order\s+Order\?/);
  assert.match(migration, /'CHECKOUT_STARTED'/);
  assert.match(migration, /'ORDER_COMPLETED'/);
  assert.doesNotMatch(migration, /"aiAssistedAt"[^\n]*DEFAULT/);
  assert.match(admin, /const responseWhere:[\s\S]*eventType: "RESPONSE"/);
  assert.match(admin, /where: responseWhere/);
  assert.match(admin, /where: \{ conversationId: id, eventType: "RESPONSE" \}/);
  assert.match(admin, /_count: \{ _all: conversation\._count\.usage \}/);
  assert.match(admin, /aiAssistedAt: \{ not: null \}/);
  assert.match(admin, /distinct: \["conversationId", "eventType"\]/);
  assert.match(page, /Commerce funnel/);
  assert.match(page, /Approximate, privacy-conscious rates/);
  assert.match(privacy, /assisted checkout began[\s\S]*assisted order was successfully placed/i);
  assert.match(privacy, /does not change payment, fulfilment or order decisions/i);
});
