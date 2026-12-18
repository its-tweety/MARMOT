export type AiProviderId = "google" | "openrouter";

export type AiResponseStyle = "concise" | "balanced" | "detailed";

export type AiThinkingLevel = "auto" | "low" | "medium" | "high";

export type ConcreteThinkingLevel = "low" | "medium" | "high";

export interface AiModelOption {
  id: string;
  provider: AiProviderId;
  label: string;
  tier: "fast" | "balanced" | "strategy";
}

export interface ConfiguredAiProviders {
  google: boolean;
  openrouter: boolean;
}

export const DEFAULT_GOOGLE_MODEL = "gemini-3.8-flash";
export const DEFAULT_OPENROUTER_MODEL = "anthropic/claude-sonnet-5.5";

/**
 * Curated models across OpenRouter and direct Google AI Studio.
 * OpenRouter model IDs always include a vendor prefix (`vendor/model`),
 * while Google AI Studio direct IDs do not.
 */
export const AVAILABLE_AI_MODELS: readonly AiModelOption[] = [
  // OpenRouter (prepaid credit, multi-vendor)
  {
    id: "anthropic/claude-sonnet-5.5",
    provider: "openrouter",
    label: "Claude Sonnet 5.5 — Top Strategy",
    tier: "strategy",
  },
  {
    id: "anthropic/claude-haiku-5.5",
    provider: "openrouter",
    label: "Claude Haiku 5.5 — Fast & Ultra-Cheap",
    tier: "fast",
  },
  {
    id: "google/gemini-3.8-flash",
    provider: "openrouter",
    label: "Gemini 3.8 Flash — Balanced",
    tier: "balanced",
  },
  {
    id: "google/gemini-4-hydrogen",
    provider: "openrouter",
    label: "Gemini 4 Hydrogen — Next-Gen Flash",
    tier: "balanced",
  },
  {
    id: "openai/gpt-6-luna",
    provider: "openrouter",
    label: "GPT-6 Luna — Fast & Ultra-Cheap",
    tier: "fast",
  },
  {
    id: "openai/gpt-6.2-sol",
    provider: "openrouter",
    label: "GPT-6.2 Sol — Deep Reasoning",
    tier: "strategy",
  },

  // Google AI Studio Direct
  {
    id: "gemini-3.8-flash",
    provider: "google",
    label: "Gemini 3.8 Flash — Balanced",
    tier: "balanced",
  },
  {
    id: "gemini-3.5-flash",
    provider: "google",
    label: "Gemini 3.5 Flash — Stable",
    tier: "balanced",
  },
  {
    id: "gemini-3.5-flash-lite",
    provider: "google",
    label: "Gemini 3.5 Flash-Lite — Fastest",
    tier: "fast",
  },
  {
    id: "gemini-flash-latest",
    provider: "google",
    label: "Gemini Flash Latest — Alias",
    tier: "balanced",
  },
] as const;

export const AI_STYLE_PRESETS: Record<
  AiResponseStyle,
  {
    label: string;
    shortLabel: string;
    temperature: number;
    maxOutputTokens: number;
    defaultThinkingLevel: ConcreteThinkingLevel;
    styleInstruction: string;
  }
> = {
  concise: {
    label: "Quick & Crisp",
    shortLabel: "Quick",
    temperature: 0.2,
    maxOutputTokens: 1400,
    defaultThinkingLevel: "low",
    styleInstruction:
      "STYLE RULE: Be crisp, direct, and strictly factual. Skip greetings and filler. Answer right away with tight bullet points, exact levels/numbers, and immediate next actions.",
  },
  balanced: {
    label: "Balanced Advisor (Default)",
    shortLabel: "Balanced",
    temperature: 0.3,
    maxOutputTokens: 2400,
    defaultThinkingLevel: "medium",
    styleInstruction:
      "STYLE RULE: Be clear, practical, and well-structured without unnecessary fluff. Explain the 'why' behind recommendations (e.g., how building levels, citizen skills, happiness modifiers, University research, and installed mods connect), using concise sections or bullets so the answer is both readable and complete.",
  },
  detailed: {
    label: "Deep Strategy",
    shortLabel: "Deep",
    temperature: 0.35,
    maxOutputTokens: 3600,
    defaultThinkingLevel: "high",
    styleInstruction:
      "STYLE RULE: Provide a thorough strategic breakdown with clear headings, prerequisites, dependency order, citizen/skill assignments, and trade-offs across MineColonies and installed synergy mods, while staying grounded in the wiki and colony state.",
  },
};

export const THINKING_TOKEN_HEADROOM: Record<ConcreteThinkingLevel, number> = {
  low: 1200,
  medium: 3600,
  high: 8400,
};

/**
 * Reasoning / extended-thinking tokens count against `maxOutputTokens` on Claude,
 * Gemini thinking, and OpenAI reasoning models. Adding headroom ensures the model
 * never exhausts its output budget on internal reasoning before writing visible text.
 */
export function resolveMaxOutputTokens(
  style: AiResponseStyle,
  thinkingLevel: ConcreteThinkingLevel
): number {
  return AI_STYLE_PRESETS[style].maxOutputTokens + THINKING_TOKEN_HEADROOM[thinkingLevel];
}

/**
 * Anthropic Extended Thinking and OpenAI reasoning models via OpenRouter require
 * omitting custom `temperature` values when `reasoning_effort` is enabled.
 */
export function shouldOmitTemperature(
  provider: AiProviderId,
  modelId: string
): boolean {
  if (provider === "openrouter") return true;
  return modelId.includes("thinking");
}

export function inferProviderFromModelId(modelId: string): AiProviderId {
  const known = AVAILABLE_AI_MODELS.find((m) => m.id === modelId);
  if (known) return known.provider;
  return modelId.includes("/") ? "openrouter" : "google";
}

export function resolveEffectiveThinkingLevel(
  style: AiResponseStyle,
  requested?: AiThinkingLevel
): ConcreteThinkingLevel {
  if (requested === "low" || requested === "medium" || requested === "high") {
    return requested;
  }
  return AI_STYLE_PRESETS[style].defaultThinkingLevel;
}

export function normalizeResponseStyle(value?: string | null): AiResponseStyle {
  if (value === "concise" || value === "balanced" || value === "detailed") {
    return value;
  }
  return "balanced";
}

export function normalizeThinkingLevel(value?: string | null): AiThinkingLevel {
  if (value === "auto" || value === "low" || value === "medium" || value === "high") {
    return value;
  }
  return "auto";
}

export function getDefaultAiModel(
  configured?: ConfiguredAiProviders,
  envOverride?: string
): string {
  const override = (
    envOverride !== undefined ? envOverride : process.env.MARMOT_AI_MODEL
  )?.trim();
  if (override) return override;

  if (configured) {
    if (configured.openrouter && !configured.google) {
      return DEFAULT_OPENROUTER_MODEL;
    }
    if (configured.google && !configured.openrouter) {
      return DEFAULT_GOOGLE_MODEL;
    }
    if (configured.openrouter && configured.google) {
      return DEFAULT_OPENROUTER_MODEL;
    }
  }
  return DEFAULT_GOOGLE_MODEL;
}
