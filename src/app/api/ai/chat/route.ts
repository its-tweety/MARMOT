import { NextResponse } from "next/server";
import {
  convertToModelMessages,
  stepCountIs,
  streamText,
  type UIMessage,
} from "ai";
import { google } from "@ai-sdk/google";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";
import { buildLiveContext } from "@/core/ai/context-builder";
import { createMarmotAgentTools } from "@/core/ai/agent-tools";
import {
  AI_STYLE_PRESETS,
  getDefaultAiModel,
  type AiResponseStyle,
} from "@/core/ai/model-config";

export const maxDuration = 60;

function extractPlainText(msg: UIMessage): string {
  if (!Array.isArray(msg.parts)) return "";
  return msg.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join("\n")
    .trim();
}

function formatAiError(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  try {
    return JSON.stringify(err);
  } catch {
    return "Unexpected AI provider error.";
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      return NextResponse.json(
        {
          error:
            "GOOGLE_GENERATIVE_AI_API_KEY is not configured. Add it to .env.local or Vercel Environment Variables to enable live MARMOT AI chat.",
        },
        { status: 503 }
      );
    }

    const body = (await request.json()) as {
      messages: UIMessage[];
      sessionId?: string | null;
      colonyId?: string | null;
      modelId?: string | null;
      responseStyle?: AiResponseStyle;
    };

    const uiMessages = Array.isArray(body.messages) ? body.messages : [];
    const store = getDataStore();
    const workspace = await store.getOrCreateWorkspace(user);

    const builtContext = await buildLiveContext({
      colonyId: body.colonyId || null,
    });

    // Persist the latest user message if a sessionId is provided
    const lastUserMsg = [...uiMessages].reverse().find((m) => m.role === "user");
    if (body.sessionId && lastUserMsg) {
      const userText = extractPlainText(lastUserMsg);
      if (userText) {
        await store.appendChatMessage({
          sessionId: body.sessionId,
          role: "user",
          content: userText,
        });
      }
    }

    const styleKey: AiResponseStyle =
      body.responseStyle === "detailed" ? "detailed" : "concise";
    const preset = AI_STYLE_PRESETS[styleKey];

    const systemPrompt = [
      "You are MARMOT (Minecraft Assistant Referred-as Modular Online Tool), an expert Minecraft & MineColonies advisor for a 2-player personal server.",
      "LANGUAGE RULE: Always reply in the SAME language the user writes in (e.g., respond in natural Italian if the user writes in Italian), while keeping official English Minecraft, MineColonies, building, worker, research, and mod names clear (e.g., Cookery / Chef's Kitchen, Warehouse, Structurize, Domum Ornamentum).",
      preset.styleInstruction,
      "EFFICIENCY & TOOL RULE: You are strictly read-only. CONTEXT.md below ALREADY contains your active colony's buildings, levels, research, goals, citizen stats, installed mods, and the exact slugs of all wiki pages. Do NOT repeatedly search the wiki for slugs you already see in CONTEXT.md — call `read_wiki_page` directly if you need full details of 1-2 specific pages, or answer directly from CONTEXT.md when sufficient. Never make more than 2-3 tool calls before writing a clear, complete final answer.",
      "ADVICE RULE: When asked what to do next or how to solve a bottleneck, consider Builder level caps, University prerequisites, Restaurant/Cookery food loops, Warehouse/Courier logistics, Hospital/Graveyard safety, and installed synergy mods.",
      "Below is the live MARMOT CONTEXT.md manifest for this server workspace:",
      "",
      builtContext.markdown,
    ].join("\n");

    const modelId = body.modelId?.trim() || getDefaultAiModel();
    const tools = createMarmotAgentTools({
      workspaceId: workspace.id,
      defaultColonyId: builtContext.activeColony?.colony.id ?? null,
    });

    const modelMessages = await convertToModelMessages(uiMessages);

    const result = streamText({
      model: google(modelId),
      temperature: preset.temperature,
      maxOutputTokens: preset.maxOutputTokens,
      providerOptions: {
        google: {
          thinkingConfig: {
            thinkingLevel: preset.thinkingLevel,
          },
        },
      },
      system: systemPrompt,
      messages: modelMessages,
      tools,
      stopWhen: stepCountIs(5),
      prepareStep: ({ stepNumber }) => {
        // After up to 3 tool-calling rounds (steps 0, 1, 2), disable tools on step 3+
        // so the model is guaranteed to synthesize a final text answer.
        if (stepNumber >= 3) {
          return { toolChoice: "none" };
        }
        return {};
      },
      onError: ({ error }) => {
        console.error(`[MARMOT AI] Stream error (${modelId}):`, error);
      },
      onFinish: async ({ text, steps }) => {
        if (!body.sessionId || !text.trim()) return;
        const toolCalls = steps.flatMap((s) =>
          (s.toolCalls || []).map((tc) => ({
            toolName: tc.toolName,
            args: tc.input,
          }))
        );
        try {
          await store.appendChatMessage({
            sessionId: body.sessionId,
            role: "assistant",
            content: text,
            toolCalls,
          });
        } catch (saveErr) {
          console.error("[MARMOT AI] Failed to persist assistant message:", saveErr);
        }
      },
    });

    return result.toUIMessageStreamResponse({
      onError: (error) => {
        const msg = formatAiError(error);
        console.error(`[MARMOT AI] UI stream error (${modelId}):`, error);
        return `AI Error (${modelId}): ${msg}`;
      },
    });
  } catch (err) {
    console.error("[MARMOT AI] Route error:", err);
    return NextResponse.json(
      { error: formatAiError(err) },
      { status: 500 }
    );
  }
}
