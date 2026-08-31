import "server-only";

import type { FunctionTool } from "openai/resources/responses/responses";
import { z } from "zod";
import { getLegalPolicyPageData } from "@/lib/legalPolicies.server";
import type { LegalPolicyId } from "@/lib/legalPolicies";
import { getPublicSettings } from "@/lib/siteSettings.server";
import { getAiRuntimeSettings } from "@/lib/ai/settings.server";

const policyInputSchema = z.object({
  policy: z.enum(["terms", "delivery", "refund_cancellation", "privacy"]),
  question: z.string().trim().max(300).nullable(),
}).strict();

const storeInformationInputSchema = z.object({
  topic: z.enum(["support", "delivery", "returns", "payments", "contact", "all"]).default("all"),
}).strict();

export const POLICY_AI_TOOLS: FunctionTool[] = [
  {
    type: "function",
    name: "get_store_policy",
    description: "Read the current Admin-editable LAMPSI Terms, Delivery, Refund/Cancellation, or Privacy policy before answering a policy question.",
    strict: true,
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        policy: { type: "string", enum: ["terms", "delivery", "refund_cancellation", "privacy"] },
        question: { anyOf: [{ type: "string", maxLength: 300 }, { type: "null" }] },
      },
      required: ["policy", "question"],
    },
  },
  {
    type: "function",
    name: "get_store_information",
    description: "Read current customer-facing support hours, contact details, delivery settings, return window, and available payment information.",
    strict: true,
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        topic: { type: "string", enum: ["support", "delivery", "returns", "payments", "contact", "all"] },
      },
      required: ["topic"],
    },
  },
];

function mappedPolicyId(policy: z.infer<typeof policyInputSchema>["policy"]): LegalPolicyId {
  if (policy === "refund_cancellation") return "refundCancellation";
  return policy;
}

function relevantPolicyContent(content: string, question?: string | null): string {
  if (!question || content.length <= 18_000) return content.slice(0, 18_000);
  const terms = question.toLowerCase().split(/[^a-z0-9]+/).filter((term) => term.length > 3);
  const sections = content.split(/(?=^##\s+)/m);
  const ranked = sections.map((section, index) => ({
    section,
    index,
    score: terms.reduce((score, term) => score + (section.toLowerCase().includes(term) ? 1 : 0), 0),
  }));
  const selected = ranked
    .filter((item) => item.index === 0 || item.score > 0)
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .slice(0, 8)
    .sort((left, right) => left.index - right.index)
    .map((item) => item.section)
    .join("\n");
  return (selected || content).slice(0, 18_000);
}

export async function executePolicyTool(name: string, rawArguments: unknown) {
  if (name === "get_store_policy") {
    const parsed = policyInputSchema.safeParse(rawArguments);
    if (!parsed.success) return { ok: false, error: "Invalid policy request." };
    const policy = await getLegalPolicyPageData(mappedPolicyId(parsed.data.policy));
    return {
      ok: true,
      policy: {
        id: parsed.data.policy,
        title: policy.title,
        canonicalPath: policy.canonicalPath,
        effectiveDate: policy.effectiveDate.toISOString().slice(0, 10),
        lastUpdated: policy.lastUpdated.toISOString().slice(0, 10),
        content: relevantPolicyContent(policy.content, parsed.data.question),
      },
    };
  }

  if (name === "get_store_information") {
    const parsed = storeInformationInputSchema.safeParse(rawArguments);
    if (!parsed.success) return { ok: false, error: "Invalid store-information request." };
    const [settings, assistantRuntime] = await Promise.all([getPublicSettings(), getAiRuntimeSettings()]);
    const all = {
      support: {
        hours: settings.contact_hours,
        email: settings.contact_email || null,
        phone: settings.contact_phone || null,
        whatsapp: settings.support_whatsapp_enabled === "true" ? settings.contact_whatsapp || null : null,
        humanSupportStatus: assistantRuntime.humanOnline ? "ONLINE" : "OFFLINE",
        humanSupportMode: assistantRuntime.input.humanMode,
      },
      contact: {
        address: settings.contact_address || null,
        returnsAddress: settings.returns_address || null,
      },
      delivery: {
        standardFeeGhs: Number(settings.delivery_standard),
        standardEstimate: settings.delivery_standard_estimate,
        expressFeeGhs: Number(settings.delivery_express),
        expressEstimate: settings.delivery_express_estimate,
        pickupFeeGhs: Number(settings.delivery_pickup),
        pickupInstructions: settings.pickup_instructions,
        freeDeliveryThresholdGhs: Number(settings.free_delivery_threshold),
        policyPath: "/delivery-policy",
      },
      returns: {
        windowDays: Number(settings.returns_window_days),
        refundProcessing: settings.refund_processing_time,
        policyPath: "/refund-cancellation-policy",
      },
      payments: {
        availableAtCheckout: ["Pay on Delivery"],
        payOnDeliveryInstructions: settings.pay_on_delivery_instructions,
        onlinePaymentEnabled: false,
      },
    };
    const topic = parsed.data.topic;
    return { ok: true, information: topic === "all" ? all : { [topic]: all[topic] } };
  }

  return null;
}
