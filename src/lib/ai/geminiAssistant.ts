import "server-only";

import type { ChatCompletionMessageParam, ChatCompletionTool } from "openai/resources/chat/completions";
import type { AiToolRegistry } from "@/lib/ai/tools";
import { getGeminiClient } from "@/lib/ai/client";
import { getGeminiModel } from "@/lib/ai/settings.server";
import {
  customStyleFromToolResult,
  outfitFromToolResult,
  productsFromToolResult,
  serializeToolResult,
} from "@/lib/ai/tools";
import type { AiAssistantPresentation, AiAssistantStreamEvent, AiAssistantTurnResult } from "@/lib/ai/assistant";
import type { AiCatalogProduct } from "@/lib/ai/types";

const MAX_TOOL_ROUNDS = 4;
const MAX_TOOL_CALLS = 8;

export async function runGeminiAssistantTurn(input: {
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  instructions: string;
  registry: AiToolRegistry;
  maxOutputTokens: number;
  recommendationCount: number;
  presentation: AiAssistantPresentation;
  productMap: Map<string, AiCatalogProduct>;
  usage: AiAssistantTurnResult["usage"];
  signal: AbortSignal;
  onEvent: (event: AiAssistantStreamEvent) => void;
}): Promise<AiAssistantTurnResult> {
  const messages: ChatCompletionMessageParam[] = [
    { role: "system", content: input.instructions },
    ...input.messages,
  ];
  const tools: ChatCompletionTool[] = input.registry.definitions.map((definition) => ({
    type: "function",
    function: {
      name: definition.name,
      description: definition.description ?? undefined,
      parameters: definition.parameters ?? undefined,
    },
  }));
  let text = "";
  let toolCallCount = 0;

  for (let round = 0; round <= MAX_TOOL_ROUNDS; round += 1) {
    const response = await getGeminiClient().chat.completions.create({
      model: getGeminiModel(),
      messages,
      ...(tools.length ? { tools, tool_choice: "auto" as const } : {}),
      max_completion_tokens: input.maxOutputTokens,
      stream: false,
    }, { signal: input.signal });
    input.usage.inputTokens += response.usage?.prompt_tokens ?? 0;
    input.usage.outputTokens += response.usage?.completion_tokens ?? 0;
    input.usage.totalTokens += response.usage?.total_tokens ?? 0;
    const choice = response.choices[0];
    if (!choice || (choice.finish_reason !== "stop" && choice.finish_reason !== "tool_calls")) {
      throw new Error("GEMINI_RESPONSE_INCOMPLETE");
    }
    const calls = choice.message.tool_calls ?? [];
    if (!calls.length) {
      text = choice.message.content ?? "";
      if (text) input.onEvent({ type: "delta", delta: text });
      break;
    }
    if (round === MAX_TOOL_ROUNDS || toolCallCount + calls.length > MAX_TOOL_CALLS) {
      throw new Error("AI_TOOL_LIMIT");
    }
    messages.push(choice.message);
    for (const call of calls) {
      if (call.type !== "function") throw new Error("GEMINI_UNSUPPORTED_TOOL");
      toolCallCount += 1;
      input.onEvent({ type: "status", message: "Checking LAMPSI information..." });
      const result = await input.registry.execute(call.function.name, call.function.arguments);
      if (input.signal.aborted) throw new Error("AI_TURN_ABORTED");
      const order = result as { tool?: unknown; data?: { orderNumber?: unknown } } | null;
      const orderNumber = order?.tool === "get_order_status" ? order.data?.orderNumber : null;
      if (typeof orderNumber === "string" && /^LMP-[A-Z0-9-]{1,76}$/.test(orderNumber)) {
        input.presentation.orderNumber = orderNumber;
      }
      const products = productsFromToolResult(result, input.recommendationCount);
      for (const product of products) input.productMap.set(product.id, product);
      if (products.length) input.onEvent({ type: "products", products });
      const outfit = outfitFromToolResult(result);
      if (outfit) {
        input.presentation.outfit = outfit;
        input.onEvent({ type: "outfit", outfit });
      }
      const customLook = customStyleFromToolResult(result);
      if (customLook) {
        input.presentation.customLook = customLook;
        input.onEvent({ type: "custom_look", customLook });
      }
      input.presentation.tools.push({
        name: call.function.name,
        ok: Boolean(result && typeof result === "object" && "ok" in result && result.ok === true),
      });
      messages.push({ role: "tool", tool_call_id: call.id, content: serializeToolResult(result) });
    }
  }

  input.presentation.products = [...input.productMap.values()].slice(0, input.recommendationCount);
  const fallback = "I couldn't complete that request. Please try a narrower search or request human support.";
  const finalText = text.trim() || fallback;
  if (!text.trim()) input.onEvent({ type: "delta", delta: fallback });
  return { text: finalText, presentation: input.presentation, usage: input.usage, toolCallCount };
}
