import { describe, it, expect } from "vitest";
import {
  DEFAULT_GOOGLE_MODEL,
  DEFAULT_OPENROUTER_MODEL,
  getDefaultAiModel,
  inferProviderFromModelId,
  normalizeResponseStyle,
  normalizeThinkingLevel,
  resolveEffectiveThinkingLevel,
  resolveMaxOutputTokens,
  shouldOmitTemperature,
} from "./model-config";

describe("AI model-config", () => {
  it("infers provider from curated and custom model IDs", () => {
    expect(inferProviderFromModelId("gemini-3.8-flash")).toBe("google");
    expect(inferProviderFromModelId("gemini-3.5-flash-lite")).toBe("google");
    expect(inferProviderFromModelId("anthropic/claude-sonnet-5.5")).toBe("openrouter");
    expect(inferProviderFromModelId("google/gemini-3.8-flash")).toBe("openrouter");
    expect(inferProviderFromModelId("openai/gpt-6-luna")).toBe("openrouter");
    expect(inferProviderFromModelId("deepseek/deepseek-v3.2")).toBe("openrouter");
  });

  it("picks default model based on configured providers and env override", () => {
    expect(getDefaultAiModel({ google: true, openrouter: false }, "")).toBe(
      DEFAULT_GOOGLE_MODEL
    );
    expect(getDefaultAiModel({ google: false, openrouter: true }, "")).toBe(
      DEFAULT_OPENROUTER_MODEL
    );
    expect(getDefaultAiModel({ google: true, openrouter: true }, "")).toBe(
      DEFAULT_OPENROUTER_MODEL
    );
    expect(
      getDefaultAiModel({ google: true, openrouter: true }, "anthropic/claude-haiku-5.5")
    ).toBe("anthropic/claude-haiku-5.5");
  });

  it("resolves style presets and thinking levels cleanly", () => {
    expect(normalizeResponseStyle(undefined)).toBe("balanced");
    expect(normalizeResponseStyle("concise")).toBe("concise");
    expect(normalizeResponseStyle("detailed")).toBe("detailed");
    expect(normalizeResponseStyle("invalid")).toBe("balanced");

    expect(normalizeThinkingLevel(undefined)).toBe("auto");
    expect(resolveEffectiveThinkingLevel("concise", "auto")).toBe("low");
    expect(resolveEffectiveThinkingLevel("balanced", "auto")).toBe("medium");
    expect(resolveEffectiveThinkingLevel("detailed", "auto")).toBe("high");
    expect(resolveEffectiveThinkingLevel("balanced", "high")).toBe("high");
    expect(resolveEffectiveThinkingLevel("detailed", "low")).toBe("low");
  });

  it("allocates reasoning token headroom and omits temperature for OpenRouter reasoning models", () => {
    expect(resolveMaxOutputTokens("concise", "low")).toBe(2600);
    expect(resolveMaxOutputTokens("balanced", "medium")).toBe(6000);
    expect(resolveMaxOutputTokens("detailed", "high")).toBe(12000);

    expect(shouldOmitTemperature("openrouter", "anthropic/claude-sonnet-5.5")).toBe(true);
    expect(shouldOmitTemperature("openrouter", "openai/gpt-6.2-sol")).toBe(true);
    expect(shouldOmitTemperature("google", "gemini-3.8-flash")).toBe(false);
  });
});
