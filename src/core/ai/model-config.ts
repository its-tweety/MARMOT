export const DEFAULT_AI_MODEL = "gemini-3.8-flash";

export const AVAILABLE_AI_MODELS = [
  { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash (Default)" },
  { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite (Fastest)" },
  { id: "gemini-3.5-flash", label: "Gemini 3.5 Flash" },
  { id: "gemini-flash-latest", label: "Gemini Flash Latest" },
] as const;

export type AiResponseStyle = "concise" | "detailed";

export const AI_STYLE_PRESETS: Record<
  AiResponseStyle,
  {
    label: string;
    temperature: number;
    maxOutputTokens: number;
    thinkingLevel: "low" | "medium";
    styleInstruction: string;
  }
> = {
  concise: {
    label: "Concise & Precise",
    temperature: 0.2,
    maxOutputTokens: 1200,
    thinkingLevel: "low",
    styleInstruction:
      "STYLE RULE: Be crisp, direct, and strictly factual. No greetings, no filler, no generic intros or outros. Answer immediately using short bullet points, exact numbers/levels, and concrete next steps.",
  },
  detailed: {
    label: "Detailed Strategy",
    temperature: 0.35,
    maxOutputTokens: 2500,
    thinkingLevel: "medium",
    styleInstruction:
      "STYLE RULE: Provide a structured, thorough breakdown with clear headings, prerequisites, and trade-offs while staying factual and grounded in the wiki and colony state.",
  },
};

export function getDefaultAiModel(): string {
  return process.env.MARMOT_AI_MODEL?.trim() || DEFAULT_AI_MODEL;
}
