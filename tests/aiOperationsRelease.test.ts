import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function source(path: string): Promise<string> {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

test("urgent handoff retries fail closed and use a dedicated secured worker endpoint", async () => {
  const [settings, handoffs, retryRoute, retentionRoute, cronAuth, envExample, vercel] = await Promise.all([
    source("src/lib/ai/settings.server.ts"),
    source("src/lib/ai/handoffs.ts"),
    source("src/app/api/cron/ai-handoff-retries/route.ts"),
    source("src/app/api/cron/ai-retention/route.ts"),
    source("src/lib/ai/cronAuth.ts"),
    source(".env.example"),
    source("vercel.json"),
  ]);

  assert.match(settings, /AI_HANDOFF_WHATSAPP_RETRY_WORKER_ENABLED/);
  assert.match(settings, /Configure the dedicated AI handoff retry worker/);
  assert.ok(handoffs.indexOf("isAiHandoffRetryWorkerConfigured()") < handoffs.indexOf("const dedupeKey"));
  assert.match(retryRoute, /retryDueAiHandoffWhatsApp/);
  assert.match(retryRoute, /isAuthorizedAiCron/);
  assert.match(retryRoute, /status: 503/);
  assert.doesNotMatch(retentionRoute, /retryDueAiHandoffWhatsApp/);
  assert.match(retentionRoute, /cleanupExpiredAiConversations/);
  assert.match(cronAuth, /CRON_SECRET/);
  assert.match(cronAuth, /timingSafeEqual/);
  assert.match(envExample, /AI_HANDOFF_WHATSAPP_RETRY_WORKER_ENABLED="false"/);
  assert.doesNotMatch(vercel, /ai-handoff-retries/);
});

test("Terra customer routing and Luna background routing remain server-only", async () => {
  const [settings, handoffs, customerConfig, environmentValidator] = await Promise.all([
    source("src/lib/ai/settings.server.ts"),
    source("src/lib/ai/handoffs.ts"),
    source("src/app/api/ai/config/route.ts"),
    source("scripts/validate-production-env.mjs"),
  ]);
  assert.match(settings, /DEFAULT_OPENAI_ASSISTANT_MODEL = "gpt-5\.6-terra"/);
  assert.match(settings, /DEFAULT_OPENAI_ASSISTANT_FAST_MODEL = "gpt-5\.6-luna"/);
  assert.match(handoffs, /model: getOpenAiFastModel\(\)/);
  assert.doesNotMatch(customerConfig, /getOpenAiModel|OPENAI_ASSISTANT_MODEL|OPENAI_ASSISTANT_FAST_MODEL/);
  assert.match(environmentValidator, /NEXT_PUBLIC_OPENAI_ASSISTANT_MODEL/);
  assert.match(environmentValidator, /NEXT_PUBLIC_OPENAI_ASSISTANT_FAST_MODEL/);
});

test("handoff retry backoff remains bounded and the immediate attempt cannot fail persistence", async () => {
  const [handoffs, route] = await Promise.all([
    source("src/lib/ai/handoffs.ts"),
    source("src/app/api/ai/handoff/route.ts"),
  ]);
  assert.match(handoffs, /Math\.min\(60, 2 \*\* Math\.min\(dispatch\.attempts \+ 1, 6\)\) \* 60 \* 1_000/);
  assert.ok(route.indexOf("createAiHandoff") < route.indexOf("after(async () =>"));
  assert.match(route, /dispatchAiHandoffWhatsApp\(handoff\.id\)\.catch\(\(\) => undefined\)/);
});
