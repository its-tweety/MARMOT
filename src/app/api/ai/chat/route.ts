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
import { getDefaultAiModel } from "@/core/ai/model-config";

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

    const systemPrompt = [
      "You are MARMOT (Minecraft Assistant Referred-as Modular Online Tool), an expert, friendly Minecraft & MineColonies advisor for a 2-player personal server.",
      "LANGUAGE RULE: Always reply in the SAME language the user writes in (e.g., respond in natural Italian if the user writes in Italian), while keeping official English Minecraft, MineColonies, building, worker, research, and mod names clear (e.g., Cookery / Chef's Kitchen, Warehouse, Structurize, Domum Ornamentum).",
      "ACCURACY RULE: You are strictly read-only. Before answering specific questions about a MineColonies building, worker, system, or installed mod, call your tools (`search_wiki`, `read_wiki_page`, `get_colony_state`, `get_installed_mods`, `read_mod_notes`) to ground your answer in the official wiki and the player's actual colony/mod state. Never invent mechanics or buildings.",
      "ADVICE RULE: When asked what to do next or how to solve a bottleneck, inspect `get_colony_state` and consider Builder level caps, University prerequisites, Restaurant/Cookery food loops, Warehouse/Courier logistics, Hospital/Graveyard safety, and installed synergy mods.",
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
      system: systemPrompt,
      messages: modelMessages,
      tools,
      stopWhen: stepCountIs(6),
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
