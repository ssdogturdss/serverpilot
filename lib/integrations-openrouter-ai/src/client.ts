import OpenAI from "openai";

const DEFAULT_BASE_URL = "https://openrouter.ai/api/v1";

export function isOpenRouterConfigured(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY);
}

export function createOpenRouterClient(): OpenAI {
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    throw new Error(
      "AI is not configured. Set OPENROUTER_API_KEY (available from " +
        "https://openrouter.ai/keys) and restart the API server.",
    );
  }

  return new OpenAI({
    baseURL: process.env.OPENROUTER_BASE_URL ?? DEFAULT_BASE_URL,
    apiKey,
  });
}
