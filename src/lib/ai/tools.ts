import "server-only";

import type { FunctionTool } from "openai/resources/responses/responses";
import { AI_CATALOG_TOOL_DEFINITIONS, executeCatalogTool } from "@/lib/ai/catalogTools";
import { AI_ORDER_TOOL_NAME, type AiOrderAuthorization } from "@/lib/ai/orderSupport";
import { createAiOrderTools } from "@/lib/ai/orderTools";
import { POLICY_AI_TOOLS, executePolicyTool } from "@/lib/ai/policyTools";
import { authorizeAndParseToolArguments } from "@/lib/ai/toolGuard";
import {
  AI_CUSTOM_STYLE_TOOL_DEFINITION,
  AI_CUSTOM_STYLE_TOOL_NAME,
  customLookFromToolResult,
  executeCustomStyleTool,
} from "@/lib/ai/customStyle";
import type { AiCapability } from "@/lib/ai/config";
import type { AiCatalogProduct, AiCustomLookResult, AiOutfitResult } from "@/lib/ai/types";

export { customLookFromToolResult };

const ORDER_STATUS_TOOL: FunctionTool = {
  type: "function",
  name: AI_ORDER_TOOL_NAME,
  description: "Read the status and tracking milestones of the exact LAMPSI order authorized by the current signed-in customer or secure guest tracking link. This tool is read-only.",
  strict: true,
  parameters: {
    type: "object",
    additionalProperties: false,
    properties: {
      orderNumber: { type: "string", pattern: "^LMP-[A-Z0-9-]+$", maxLength: 80 },
    },
    required: ["orderNumber"],
  },
};

export type AiToolRegistry = {
  definitions: FunctionTool[];
  execute: (name: string, rawArguments: string) => Promise<unknown>;
};

const STYLING_CATALOG_TOOL_NAMES = new Set([
  "find_products_by_occasion",
  "find_matching_accessories",
  "build_outfit",
]);

export function createAiToolRegistry(input: {
  capabilities: AiCapability[];
  orderAuthorization: AiOrderAuthorization | null;
}): AiToolRegistry {
  const enabled = new Set(input.capabilities);
  const definitions: FunctionTool[] = [];
  if (enabled.has("catalog")) {
    definitions.push(...AI_CATALOG_TOOL_DEFINITIONS.filter(
      (definition) => enabled.has("styling") || !STYLING_CATALOG_TOOL_NAMES.has(definition.name),
    ));
  }
  if (enabled.has("policies")) definitions.push(...POLICY_AI_TOOLS);
  if (enabled.has("order_support")) definitions.push(ORDER_STATUS_TOOL);
  if (enabled.has("styling")) definitions.push(AI_CUSTOM_STYLE_TOOL_DEFINITION);
  const orderTools = createAiOrderTools(input.orderAuthorization);
  const allowedNames = new Set(definitions.map((definition) => definition.name));

  return {
    definitions,
    async execute(name, rawArguments) {
      const authorized = authorizeAndParseToolArguments(allowedNames, name, rawArguments);
      if (!authorized.ok) return authorized.result;
      const parsed = authorized.arguments;
      if (name === AI_CUSTOM_STYLE_TOOL_NAME) return executeCustomStyleTool(parsed);
      if (AI_CATALOG_TOOL_DEFINITIONS.some((definition) => definition.name === name)) return executeCatalogTool(name, parsed);
      const policy = await executePolicyTool(name, parsed);
      if (policy) return policy;
      if (name === AI_ORDER_TOOL_NAME) return orderTools.getOrderStatus(parsed);
      return { ok: false, error: { code: "UNKNOWN_TOOL", message: "That tool is not available." } };
    },
  };
}

function isCatalogProduct(value: unknown): value is AiCatalogProduct {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Partial<AiCatalogProduct>;
  return typeof candidate.id === "string" && typeof candidate.name === "string" &&
    typeof candidate.canonicalPath === "string" && Boolean(candidate.price) && Boolean(candidate.inventory);
}

export function productsFromToolResult(value: unknown, maximum = 8): AiCatalogProduct[] {
  const products = new Map<string, AiCatalogProduct>();
  const visit = (candidate: unknown, depth: number) => {
    if (depth > 7 || products.size >= maximum || candidate == null) return;
    if (isCatalogProduct(candidate)) {
      products.set(candidate.id, candidate);
      return;
    }
    if (Array.isArray(candidate)) {
      for (const child of candidate) visit(child, depth + 1);
      return;
    }
    if (typeof candidate !== "object") return;
    for (const [key, child] of Object.entries(candidate)) {
      if (["product", "products", "data", "items"].includes(key)) visit(child, depth + 1);
    }
  };
  visit(value, 0);
  return [...products.values()];
}

export function outfitFromToolResult(value: unknown): AiOutfitResult | null {
  if (!value || typeof value !== "object") return null;
  const result = value as { tool?: unknown; data?: unknown };
  if (result.tool !== "build_outfit" || !result.data || typeof result.data !== "object") return null;
  const outfit = result.data as Partial<AiOutfitResult>;
  return typeof outfit.title === "string" && Array.isArray(outfit.items) && typeof outfit.startingTotal === "number"
    ? outfit as AiOutfitResult
    : null;
}

export function customStyleFromToolResult(value: unknown): AiCustomLookResult | null {
  return customLookFromToolResult(value);
}

export function serializeToolResult(value: unknown): string {
  try {
    const json = JSON.stringify(value);
    return json.length <= 60_000
      ? json
      : JSON.stringify({ ok: false, error: { code: "RESULT_TOO_LARGE", message: "The result was too large; narrow the request." } });
  } catch {
    return JSON.stringify({ ok: false, error: { code: "SERIALIZATION_FAILED", message: "The result could not be returned." } });
  }
}
