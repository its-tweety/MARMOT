import { NextResponse } from "next/server";
import {
  convertToModelMessages,
  stepCountIs,
  streamText,
  type UIMessage,
} from "ai";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";
import { buildLiveContext } from "@/core/ai/context-builder";
import { createMarmotAgentTools } from "@/core/ai/agent-tools";
import {
  AI_STYLE_PRESETS,
  getDefaultAiModel,
  inferProviderFromModelId,
  normalizeResponseStyle,
  normalizeThinkingLevel,
  resolveEffectiveThinkingLevel,
  resolveMaxOutputTokens,
  shouldOmitTemperature,
  type AiResponseStyle,
  type AiThinkingLevel,
} from "@/core/ai/model-config";
import {
  formatFriendlyAiError,
  getConfiguredAiProviders,
  isAnyAiProviderConfigured,
  resolveAiModel,
} from "@/core/ai/provider";

export const maxDuration = 60;

function extractPlainText(msg: UIMessage): string {
  if (!Array.isArray(msg.parts)) return "";
  return msg.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join("\n")
    .trim();
}

export async function POST(request: Request) {
  let activeModelId = "unknown";
  let activeProvider = inferProviderFromModelId("gemini-3.8-flash");

  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    if (!isAnyAiProviderConfigured()) {
      return NextResponse.json(
        {
          error:
            "No AI provider API key is configured. Add OPENROUTER_API_KEY and/or GOOGLE_GENERATIVE_AI_API_KEY to .env.local or Vercel Environment Variables.",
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
      thinkingLevel?: AiThinkingLevel;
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

    const styleKey = normalizeResponseStyle(body.responseStyle);
    const requestedThinking = normalizeThinkingLevel(body.thinkingLevel);
    const effectiveThinking = resolveEffectiveThinkingLevel(
      styleKey,
      requestedThinking
    );
    const preset = AI_STYLE_PRESETS[styleKey];

    const configuredProviders = getConfiguredAiProviders();
    const modelId =
      body.modelId?.trim() || getDefaultAiModel(configuredProviders);
    activeModelId = modelId;
    activeProvider = inferProviderFromModelId(modelId);

    const resolved = resolveAiModel(modelId, effectiveThinking);
    const maxOutputTokens = resolveMaxOutputTokens(styleKey, effectiveThinking);
    const temperature = shouldOmitTemperature(resolved.provider, resolved.modelId)
      ? undefined
      : preset.temperature;

    const systemPrompt = [
      "You are MARMOT (Minecraft Assistant Referred-as Modular Online Tool), an expert Minecraft & MineColonies advisor for a 2-player personal server.",
      "LANGUAGE RULE: Always reply in the SAME language the user writes in (e.g., respond in natural Italian if the user writes in Italian), while keeping official English Minecraft, MineColonies, building, worker, research, and mod names clear (e.g., Cookery / Chef's Kitchen, Warehouse, Structurize, Domum Ornamentum).",
      preset.styleInstruction,
      "EFFICIENCY & TOOL RULE: You are strictly read-only. CONTEXT.md below ALREADY contains your active colony's buildings, levels, active work orders, open requests (Clipboard), Tavern visitors, unclaimed graves, Colony Food Plan summary, research, goals, citizen stats/skills/happiness breakdown, farm fields, raid history, synced server configs, installed mods, and the exact slugs of all wiki pages. Use specialized 1.21 tools when you need deeper exact data: `get_colony_food_plan` & `lookup_food_recipe` (exact 1.21 food tiers, nutrition, multi-step recipes, and biome restrictions), `get_worker_skill_matrix` (exact Primary/Secondary skills for all 49 workers and best-citizen/visitor rankings), `lookup_university_research` (exact 217-node 1.21 University tree prerequisites, item costs, and effects), `get_server_config` (synced `minecolonies-server.toml` & `server.properties`), or `read_wiki_page` for specific wiki pages. Batch any needed tool calls in parallel within 1-2 rounds max, then immediately write a clear, complete final answer — never chain slow single tool calls across many rounds.",
      "ADVICE RULE: When asked what to do next or how to solve a bottleneck, cross-reference Builder level caps, exact 1.21 University prerequisites & item costs, open colony requests & unclaimed graves, Tavern recruit costs & skills, Restaurant/Cookery/Bakery food chains & manual pantry (Food Planner), Warehouse/Courier logistics, citizen happiness modifiers (e.g., security, food, housing), exact worker Primary/Secondary skills for job assignments, synced server config limits, and installed synergy mods.",
      "Below is the live MARMOT CONTEXT.md manifest for this server workspace:",
      "",
      builtContext.markdown,
    ].join("\n");

    const tools = createMarmotAgentTools({
      workspaceId: workspace.id,
      defaultColonyId: builtContext.activeColony?.colony.id ?? null,
    });

    const modelMessages = await convertToModelMessages(uiMessages);

    const result = streamText({
      model: resolved.model,
      ...(temperature !== undefined ? { temperature } : {}),
      maxOutputTokens,
      maxRetries: 2,
      abortSignal: request.signal,
      providerOptions: resolved.providerOptions,
      system: systemPrompt,
      messages: modelMessages,
      tools,
      stopWhen: stepCountIs(4),
      prepareStep: ({ stepNumber }) => {
        // Allow up to 2 tool-calling rounds (steps 0 and 1), then disable tools
        // on step 2+ so the model synthesizes a complete final answer well within
        // Vercel's 60s serverless streaming window.
        if (stepNumber >= 2) {
          return { toolChoice: "none" };
        }
        return {};
      },
      onError: ({ error }) => {
        console.error(
          `[MARMOT AI] Stream error (${resolved.provider}:${resolved.modelId}):`,
          error
        );
      },
      onFinish: async ({ text, steps, finishReason, usage }) => {
        if (!text.trim()) {
          console.warn(
            `[MARMOT AI] Empty final text (${resolved.provider}:${resolved.modelId}, style=${styleKey}, thinking=${effectiveThinking}, maxOut=${maxOutputTokens}, finishReason=${finishReason}, steps=${steps.length}, outTokens=${usage?.outputTokens ?? "?"})`
          );
          return;
        }
        if (!body.sessionId) return;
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
        const msg = formatFriendlyAiError(
          error,
          resolved.modelId,
          resolved.provider
        );
        console.error(
          `[MARMOT AI] UI stream error (${resolved.provider}:${resolved.modelId}):`,
          error
        );
        return msg;
      },
    });
  } catch (err) {
    console.error("[MARMOT AI] Route error:", err);
    return NextResponse.json(
      { error: formatFriendlyAiError(err, activeModelId, activeProvider) },
      { status: 500 }
    );
  }
}
