import { google } from "@ai-sdk/google";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { LanguageModel } from "ai";
import {
  inferProviderFromModelId,
  type AiProviderId,
  type ConcreteThinkingLevel,
  type ConfiguredAiProviders,
} from "./model-config";

export function getConfiguredAiProviders(): ConfiguredAiProviders {
  return {
    google: Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()),
    openrouter: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
  };
}

export function isAnyAiProviderConfigured(): boolean {
  const c = getConfiguredAiProviders();
  return c.google || c.openrouter;
}

function createOpenRouterProvider() {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "OPENROUTER_API_KEY is not configured. Add it to .env.local or Vercel Environment Variables to use OpenRouter models."
    );
  }
  return createOpenAICompatible({
    name: "openrouter",
    baseURL: "https://openrouter.ai/api/v1",
    apiKey,
    headers: {
      "HTTP-Referer":
        process.env.NEXT_PUBLIC_APP_URL?.trim() ||
        "https://marmot-gamma.vercel.app",
      "X-Title": "MARMOT - MineColonies Companion",
    },
    includeUsage: true,
  });
}

export interface ResolvedModelSelection {
  provider: AiProviderId;
  modelId: string;
  model: LanguageModel;
  providerOptions: {
    google?: { thinkingConfig: { thinkingLevel: ConcreteThinkingLevel } };
    openrouter?: { reasoningEffort: ConcreteThinkingLevel };
  };
}

export function resolveAiModel(
  modelId: string,
  thinkingLevel: ConcreteThinkingLevel
): ResolvedModelSelection {
  const provider = inferProviderFromModelId(modelId);
  const configured = getConfiguredAiProviders();

  if (provider === "openrouter") {
    if (!configured.openrouter) {
      throw new Error(
        `Model "${modelId}" uses OpenRouter, but OPENROUTER_API_KEY is not set. Add OPENROUTER_API_KEY or switch to a Google AI Studio model.`
      );
    }
    const openrouter = createOpenRouterProvider();
    return {
      provider: "openrouter",
      modelId,
      model: openrouter.chatModel(modelId),
      providerOptions: {
        openrouter: {
          reasoningEffort: thinkingLevel,
        },
      },
    };
  }

  if (!configured.google) {
    throw new Error(
      `Model "${modelId}" uses Google AI Studio directly, but GOOGLE_GENERATIVE_AI_API_KEY is not set. Add GOOGLE_GENERATIVE_AI_API_KEY or switch to an OpenRouter model.`
    );
  }

  return {
    provider: "google",
    modelId,
    model: google(modelId),
    providerOptions: {
      google: {
        thinkingConfig: {
          thinkingLevel,
        },
      },
    },
  };
}

export function formatFriendlyAiError(
  err: unknown,
  modelId: string,
  provider: AiProviderId
): string {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === "string"
        ? err
        : (() => {
            try {
              return JSON.stringify(err);
            } catch {
              return "Unexpected AI provider error.";
            }
          })();

  const lower = raw.toLowerCase();
  if (lower.includes("429") || lower.includes("rate limit") || lower.includes("quota") || lower.includes("resource_exhausted")) {
    return provider === "google"
      ? `Rate limit / quota reached on Google AI Studio (${modelId}). On the free tier, multi-step tool calls can hit RPM limits — wait a few seconds, switch to an OpenRouter model, or enable pay-as-you-go billing.`
      : `Rate limit reached on OpenRouter (${modelId}). Wait a moment or try another model from the selector.`;
  }
  if (lower.includes("402") || lower.includes("insufficient credits") || lower.includes("credit")) {
    return `OpenRouter account has insufficient credits for ${modelId}. Top up your prepaid OpenRouter balance or switch to a Google AI Studio model.`;
  }
  if (lower.includes("401") || lower.includes("api key") || lower.includes("unauthorized")) {
    return `Authentication failed for ${provider === "openrouter" ? "OPENROUTER_API_KEY" : "GOOGLE_GENERATIVE_AI_API_KEY"}. Verify the key in .env.local or Vercel Environment Variables.`;
  }
  if (lower.includes("503") || lower.includes("overloaded") || lower.includes("high demand") || lower.includes("unavailable")) {
    return `Provider temporarily overloaded for ${modelId} (503). Try sending again or switch to another model (e.g. Claude Haiku / Sonnet on OpenRouter or Gemini 3.5 Flash).`;
  }
  return `AI Error (${modelId}): ${raw}`;
}
