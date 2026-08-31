import "server-only";

import OpenAI from "openai";

const AI_PROVIDER_TIMEOUT_MS = 30_000;

let openAiClient: OpenAI | null = null;

export class AiProviderUnavailableError extends Error {
  constructor(message = "The AI provider is not configured.") {
    super(message);
    this.name = "AiProviderUnavailableError";
  }
}

/**
 * Returns the single server-side OpenAI client. The key is read only here and
 * is never returned through a settings or customer endpoint.
 */
export function getOpenAiClient(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) throw new AiProviderUnavailableError();

  if (!openAiClient) {
    openAiClient = new OpenAI({
      apiKey,
      maxRetries: 1,
      timeout: AI_PROVIDER_TIMEOUT_MS,
    });
  }

  return openAiClient;
}

export function isAiProviderError(error: unknown): boolean {
  return error instanceof AiProviderUnavailableError || error instanceof OpenAI.APIError;
}

