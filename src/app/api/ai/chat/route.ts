import { after, NextRequest } from "next/server";
import { z } from "zod";
import { runAiAssistantTurn, type AiAssistantStreamEvent } from "@/lib/ai/assistant";
import {
  AI_MESSAGE_MAX_LENGTH,
  AiConversationAccessError,
  addAssistantMessage,
  addCustomerMessage,
  cleanupExpiredAiConversations,
  discardEmptyAiConversation,
  getAssistantHistory,
  openAiConversation,
} from "@/lib/ai/conversations";
import { validateAiImage } from "@/lib/ai/images";
import {
  analyzeFashionImage,
  fashionImageProfileSummary,
  findCatalogMatchesForImage,
  shouldSeedCatalogForImage,
} from "@/lib/ai/imageAnalysis";
import { getSelectedAiModel, getAiRuntimeSettings, isSelectedAiProviderConfigured } from "@/lib/ai/settings.server";
import { hashClientAddress, redactCustomerMessage, resolveAiPrincipal } from "@/lib/ai/security";
import type { AiOrderAuthorization } from "@/lib/ai/orderSupport";
import { beginAiUsage, finishAiUsage } from "@/lib/ai/usage";
import { getAiStyleProfileForUser } from "@/lib/ai/styleProfile.server";
import { shouldUseAiStyleProfile } from "@/lib/ai/styleProfile";
import { getClientIp, LIMITS, rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";

const AI_REQUEST_MAX_BYTES = 5 * 1024 * 1024;
const AI_REQUEST_TIMEOUT_MS = 45_000;
const inputSchema = z.object({
  conversationId: z.string().trim().max(100).optional(),
  message: z.string().max(AI_MESSAGE_MAX_LENGTH),
  sourcePage: z.string().max(500).optional(),
  orderNumber: z.string().trim().max(80).optional(),
  orderAccessToken: z.string().trim().max(128).optional(),
}).strict();

type ParsedChatRequest = z.infer<typeof inputSchema> & { image: File | null };

async function parseChatRequest(request: NextRequest): Promise<ParsedChatRequest | null> {
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData().catch(() => null);
    if (!form) return null;
    const uploadedImages = form.getAll("image").filter((value): value is File => value instanceof File && value.size > 0);
    if (uploadedImages.length > 1) return null;
    const imageValue = uploadedImages[0] ?? null;
    const parsed = inputSchema.safeParse({
      conversationId: form.get("conversationId") || undefined,
      message: form.get("message") || "",
      sourcePage: form.get("sourcePage") || undefined,
      orderNumber: form.get("orderNumber") || undefined,
      orderAccessToken: form.get("orderAccessToken") || undefined,
    });
    if (!parsed.success) return null;
    return { ...parsed.data, image: imageValue };
  }
  const parsed = inputSchema.safeParse(await request.json().catch(() => null));
  return parsed.success ? { ...parsed.data, image: null } : null;
}

function jsonError(error: string, status: number) {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

function principalError(error: string, status: number, principal: Awaited<ReturnType<typeof resolveAiPrincipal>>) {
  const response = jsonError(error, status);
  if (principal.kind === "guest" && principal.setCookie) response.headers.set("Set-Cookie", principal.setCookie);
  return response;
}

function safeErrorCode(error: unknown): string {
  if (error instanceof AiConversationAccessError) return "CONVERSATION_NOT_FOUND";
  if (error instanceof Error && (error.name.includes("Abort") || error.message.includes("abort"))) return "TIMEOUT";
  return "PROVIDER_UNAVAILABLE";
}

function createOrderAuthorization(input: ParsedChatRequest, principal: Awaited<ReturnType<typeof resolveAiPrincipal>>): AiOrderAuthorization | null {
  if (principal.kind === "customer") return { kind: "customer", userId: principal.userId };
  if (input.orderNumber && input.orderAccessToken) {
    return { kind: "guest", orderNumber: input.orderNumber, accessToken: input.orderAccessToken };
  }
  return null;
}

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > AI_REQUEST_MAX_BYTES) return jsonError("The message or image is too large.", 413);

  const runtimeSettings = await getAiRuntimeSettings();
  if (!runtimeSettings.input.enabled) return jsonError("Not found.", 404);
  if (!runtimeSettings.aiAvailable || !isSelectedAiProviderConfigured(runtimeSettings.input.chatProvider)) {
    return jsonError(runtimeSettings.input.offlineMessage, 503);
  }

  const principal = await resolveAiPrincipal(request);
  const ipHash = hashClientAddress(getClientIp(request));
  const [ipAllowed, principalAllowed] = await Promise.all([
    rateLimit(`ai:ip:${ipHash}`, LIMITS.aiChatIp.limit, LIMITS.aiChatIp.windowMs),
    rateLimit(`ai:principal:${principal.principalHash}`, LIMITS.aiChatPrincipal.limit, LIMITS.aiChatPrincipal.windowMs),
  ]);
  if (!ipAllowed || !principalAllowed) return principalError("Too many requests. Please wait a moment and try again.", 429, principal);

  const parsed = await parseChatRequest(request);
  if (!parsed) return principalError("Enter a valid message and optional image.", 400, principal);
  const cleanedMessage = redactCustomerMessage(parsed.message);
  if (!cleanedMessage && !parsed.image) return principalError("Enter a message or add an image.", 400, principal);
  if (parsed.image && !runtimeSettings.input.capabilities.includes("image_search")) {
    return principalError("Image search is not available.", 404, principal);
  }

  let validatedImage: Awaited<ReturnType<typeof validateAiImage>> | null = null;
  if (parsed.image) {
    const uploadedImage = parsed.image;
    parsed.image = null;
    validatedImage = await validateAiImage(uploadedImage);
    if (!validatedImage.ok) return principalError(validatedImage.error, 400, principal);
  }

  let opened;
  try {
    opened = await openAiConversation({
      requestedId: parsed.conversationId,
      principal,
      assistantName: runtimeSettings.input.assistantName,
      welcomeMessage: runtimeSettings.input.welcomeMessage,
      sourcePage: parsed.sourcePage,
    });
  } catch (error) {
    if (error instanceof AiConversationAccessError) return principalError("Conversation not found.", 404, principal);
    throw error;
  }
  const { conversation } = opened;

  const userMessage = cleanedMessage || "Please find LAMPSI products that work with this image.";
  const usage = await beginAiUsage({
    conversationId: conversation.id,
    principalHash: principal.principalHash,
    model: getSelectedAiModel(runtimeSettings.input.chatProvider),
    dailyLimit: runtimeSettings.input.dailyRequestLimit,
    message: userMessage,
    imageCount: validatedImage?.ok ? 1 : 0,
  });
  if (!usage.allowed) {
    if (opened.created) await discardEmptyAiConversation(conversation.id, principal).catch(() => undefined);
    return principalError("The store's daily AI limit has been reached. Please contact LAMPSI support or try again later.", 429, principal);
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const startedAt = Date.now();
      const turnController = new AbortController();
      const abortFromRequest = () => turnController.abort();
      if (request.signal.aborted) turnController.abort();
      else request.signal.addEventListener("abort", abortFromRequest, { once: true });
      const turnTimeout = setTimeout(() => turnController.abort(), AI_REQUEST_TIMEOUT_MS);
      let imageUsage = { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
      const send = (event: AiAssistantStreamEvent | Record<string, unknown>) => {
        try { controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`)); } catch { /* Client disconnected. */ }
      };
      send({ type: "conversation", conversationId: conversation.id });

      try {
        const added = await addCustomerMessage(conversation.id, userMessage);
        const history = await getAssistantHistory(conversation.id);
        const recentCustomerContext = history.messages
          .filter((message) => message.role === "user")
          .slice(-4)
          .map((message) => message.content)
          .join("\n");
        const savedStyleProfile = principal.kind === "customer"
          && shouldUseAiStyleProfile(added.content, Boolean(validatedImage?.ok), recentCustomerContext)
          ? await getAiStyleProfileForUser(principal.userId).catch(() => null)
          : null;
        let imageDescription: string | null = null;
        let initialCatalogResult: unknown;
        if (validatedImage?.ok) {
          send({ type: "status", message: "Understanding the outfit image..." });
          const analysis = await analyzeFashionImage({
            image: validatedImage.image,
            customerQuestion: added.content,
            safetyIdentifier: principal.principalHash,
            provider: runtimeSettings.input.chatProvider,
            signal: turnController.signal,
          }).finally(() => {
            validatedImage = null;
          });
          const profile = analysis.profile;
          imageUsage = analysis.usage;
          imageDescription = fashionImageProfileSummary(profile);
          if (shouldSeedCatalogForImage(profile)) {
            send({ type: "status", message: "Finding live LAMPSI matches..." });
            initialCatalogResult = await findCatalogMatchesForImage(profile, runtimeSettings.input.recommendationCount);
          } else {
            send({ type: "status", message: "Drafting custom style ideas from the visible details..." });
          }
        }

        const result = await runAiAssistantTurn({
          settings: runtimeSettings.input,
          preferences: history.preferences,
          savedStyleProfile,
          history: history.messages,
          principalHash: principal.principalHash,
          orderAuthorization: createOrderAuthorization(parsed, principal),
          imageDescription,
          initialCatalogResult,
          signal: turnController.signal,
          onEvent: send,
        });
        await addAssistantMessage(conversation.id, result.text, result.presentation);
        await finishAiUsage({
          usageId: usage.usageId,
          status: "SUCCESS",
          inputTokens: result.usage.inputTokens + imageUsage.inputTokens,
          outputTokens: result.usage.outputTokens + imageUsage.outputTokens,
          totalTokens: result.usage.totalTokens + imageUsage.totalTokens,
          toolCallCount: result.toolCallCount,
          recommendationCount: result.presentation.products.length,
          latencyMs: Date.now() - startedAt,
        });
        send({ type: "done", conversationId: conversation.id });
      } catch (error) {
        const code = safeErrorCode(error);
        await finishAiUsage({
          usageId: usage.usageId,
          status: code === "TIMEOUT" ? "TIMEOUT" : "FAILED",
          inputTokens: imageUsage.inputTokens,
          outputTokens: imageUsage.outputTokens,
          totalTokens: imageUsage.totalTokens,
          latencyMs: Date.now() - startedAt,
          errorCode: code,
        });
        send({
          type: "error",
          code,
          message: code === "CONVERSATION_NOT_FOUND"
            ? "That conversation is no longer available. Start a new chat."
            : runtimeSettings.input.offlineMessage,
        });
      } finally {
        clearTimeout(turnTimeout);
        request.signal.removeEventListener("abort", abortFromRequest);
        try { controller.close(); } catch { /* Already closed by the client. */ }
      }
    },
  });

  after(() => cleanupExpiredAiConversations(runtimeSettings.input.retentionDays).catch(() => undefined));
  const headers = new Headers({
    "Content-Type": "application/x-ndjson; charset=utf-8",
    "Cache-Control": "no-store, no-transform",
    "X-Accel-Buffering": "no",
  });
  if (principal.kind === "guest" && principal.setCookie) headers.set("Set-Cookie", principal.setCookie);
  return new Response(stream, { headers });
}
