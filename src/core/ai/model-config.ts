export const DEFAULT_AI_MODEL = "gemini-3.5-flash-lite";

export const AVAILABLE_AI_MODELS = [
  { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite (Fast Default)" },
  { id: "gemini-3.5-flash", label: "Gemini 3.5 Flash" },
  { id: "gemini-flash-latest", label: "Gemini Flash Latest" },
  { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash" },
] as const;

export function getDefaultAiModel(): string {
  return process.env.MARMOT_AI_MODEL?.trim() || DEFAULT_AI_MODEL;
}
