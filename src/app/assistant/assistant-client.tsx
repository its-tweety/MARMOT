"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, isToolUIPart, getToolName, type UIMessage } from "ai";
import { PixelPanel } from "@/components/pixel-ui/pixel-panel";
import { PixelButton } from "@/components/pixel-ui/pixel-button";
import { PixelBadge } from "@/components/pixel-ui/pixel-badge";
import { MarmotMascot } from "@/components/pixel-ui/marmot-mascot";
import { MarkdownRenderer } from "@/components/pixel-ui/markdown-renderer";
import {
  AI_STYLE_PRESETS,
  AVAILABLE_AI_MODELS,
  inferProviderFromModelId,
  normalizeResponseStyle,
  normalizeThinkingLevel,
  resolveEffectiveThinkingLevel,
  type AiResponseStyle,
  type AiThinkingLevel,
  type ConfiguredAiProviders,
} from "@/core/ai/model-config";
import type { ChatMessageRecord, ChatSession, Colony } from "@/core/types";

const AI_PREFS_STORAGE_KEY = "marmot_ai_prefs_v1";

const STARTER_PROMPTS = [
  "Come funziona la Chef's Kitchen (Cookery) e come si collega al Restaurant?",
  "Dato lo stato attuale della mia colonia (edifici, felicità, skill e ricerche), cosa dovrei fare ora?",
  "Quali mod installate sul server integrano MineColonies e come posso sfruttarle?",
  "Analizza i fattori di felicità più bassi della mia colonia e dimmi come migliorarli in ordine di priorità.",
];

function recordToUIMessage(rec: ChatMessageRecord): UIMessage {
  return {
    id: rec.id,
    role: rec.role === "system" ? "assistant" : rec.role,
    parts: [{ type: "text", text: rec.content }],
  };
}

export function AssistantClient({
  colonies,
  initialSessions,
  initialColonyId,
  initialPrompt,
  configuredProviders,
  modelName,
}: {
  colonies: Colony[];
  initialSessions: ChatSession[];
  initialColonyId: string;
  initialPrompt: string;
  configuredProviders: ConfiguredAiProviders;
  modelName: string;
}) {
  const aiConfigured =
    configuredProviders.google || configuredProviders.openrouter;

  const [sessions, setSessions] = useState<ChatSession[]>(initialSessions);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(
    initialSessions[0]?.id ?? null
  );
  const [colonyId, setColonyId] = useState<string>(initialColonyId);
  const [selectedModel, setSelectedModel] = useState<string>(modelName);
  const [responseStyle, setResponseStyle] = useState<AiResponseStyle>("balanced");
  const [thinkingLevel, setThinkingLevel] = useState<AiThinkingLevel>("auto");
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [input, setInput] = useState<string>(initialPrompt);
  const [clientError, setClientError] = useState<string | null>(null);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  async function handleCopyMarkdown(messageId: string, markdown: string) {
    try {
      await navigator.clipboard.writeText(markdown);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = markdown;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopiedMessageId(messageId);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      setCopiedMessageId((prev) => (prev === messageId ? null : prev));
    }, 2000);
  }

  // Restore user preferences from localStorage (only if the saved model's provider is configured)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(AI_PREFS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          modelId?: string;
          responseStyle?: string;
          thinkingLevel?: string;
        };
        if (parsed.modelId) {
          const prov = inferProviderFromModelId(parsed.modelId);
          if (configuredProviders[prov]) {
            setSelectedModel(parsed.modelId);
          }
        }
        if (parsed.responseStyle) {
          setResponseStyle(normalizeResponseStyle(parsed.responseStyle));
        }
        if (parsed.thinkingLevel) {
          setThinkingLevel(normalizeThinkingLevel(parsed.thinkingLevel));
        }
      }
    } catch {
      // Ignore malformed localStorage entries
    } finally {
      setPrefsLoaded(true);
    }
  }, [configuredProviders]);

  // Save preferences whenever changed after initial load
  useEffect(() => {
    if (!prefsLoaded) return;
    try {
      window.localStorage.setItem(
        AI_PREFS_STORAGE_KEY,
        JSON.stringify({
          modelId: selectedModel,
          responseStyle,
          thinkingLevel,
        })
      );
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }, [prefsLoaded, selectedModel, responseStyle, thinkingLevel]);

  const sessionIdRef = useRef<string | null>(activeSessionId);
  const colonyIdRef = useRef<string>(colonyId);
  const modelRef = useRef<string>(selectedModel);
  const styleRef = useRef<AiResponseStyle>(responseStyle);
  const thinkingRef = useRef<AiThinkingLevel>(thinkingLevel);

  useEffect(() => {
    sessionIdRef.current = activeSessionId;
  }, [activeSessionId]);
  useEffect(() => {
    colonyIdRef.current = colonyId;
  }, [colonyId]);
  useEffect(() => {
    modelRef.current = selectedModel;
  }, [selectedModel]);
  useEffect(() => {
    styleRef.current = responseStyle;
  }, [responseStyle]);
  useEffect(() => {
    thinkingRef.current = thinkingLevel;
  }, [thinkingLevel]);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/ai/chat",
        body: () => ({
          sessionId: sessionIdRef.current,
          colonyId: colonyIdRef.current || null,
          modelId: modelRef.current,
          responseStyle: styleRef.current,
          thinkingLevel: thinkingRef.current,
        }),
      }),
    []
  );

  const { messages, setMessages, sendMessage, status, error, stop } = useChat({
    transport,
  });

  const isBusy = status === "submitted" || status === "streaming";
  const effectiveThinking = resolveEffectiveThinkingLevel(
    responseStyle,
    thinkingLevel
  );

  const openrouterModels = useMemo(
    () => AVAILABLE_AI_MODELS.filter((m) => m.provider === "openrouter"),
    []
  );
  const googleModels = useMemo(
    () => AVAILABLE_AI_MODELS.filter((m) => m.provider === "google"),
    []
  );

  // Load initial session messages on mount
  useEffect(() => {
    if (activeSessionId && !initialPrompt) {
      void loadSessionMessages(activeSessionId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages]);

  async function refreshSessions() {
    const res = await fetch("/api/ai/sessions");
    if (res.ok) {
      const data = await res.json();
      setSessions(data.sessions as ChatSession[]);
    }
  }

  async function loadSessionMessages(sessionId: string) {
    setActiveSessionId(sessionId);
    const res = await fetch(`/api/ai/sessions?sessionId=${sessionId}`);
    if (res.ok) {
      const data = (await res.json()) as { messages: ChatMessageRecord[] };
      setMessages(data.messages.map(recordToUIMessage));
    }
  }

  async function createNewSession(): Promise<string | null> {
    const res = await fetch("/api/ai/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ colonyId: colonyId || null }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { session: ChatSession };
    setActiveSessionId(data.session.id);
    sessionIdRef.current = data.session.id;
    setMessages([]);
    await refreshSessions();
    return data.session.id;
  }

  async function handleDeleteSession(id: string) {
    await fetch(`/api/ai/sessions?sessionId=${id}`, { method: "DELETE" });
    if (activeSessionId === id) {
      setActiveSessionId(null);
      setMessages([]);
    }
    await refreshSessions();
  }

  async function handleSend(textToSend?: string) {
    const text = (textToSend ?? input).trim();
    if (!text || isBusy) return;
    setClientError(null);
    try {
      if (!sessionIdRef.current) {
        await createNewSession();
      }
      setInput("");
      await sendMessage({ text });
      await refreshSessions();
    } catch (e) {
      setClientError(
        e instanceof Error ? e.message : "Failed to send message to MARMOT AI."
      );
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <MarmotMascot size={42} />
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-pixel text-2xl text-[#f7d665]">
              MARMOT AI Advisor
            </h1>
            {!aiConfigured && (
              <PixelBadge tone="redstone">API Key Not Set</PixelBadge>
            )}
          </div>
        </div>

        {/* Model, Style, Thinking & Colony Controls Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            className="pixel-input px-3 py-1.5 text-xs"
            aria-label="AI model"
          >
            {!AVAILABLE_AI_MODELS.some((m) => m.id === selectedModel) && (
              <option value={selectedModel}>{selectedModel} (Custom / Env)</option>
            )}
            <optgroup
              label={
                configuredProviders.openrouter
                  ? "OpenRouter (Active)"
                  : "OpenRouter (Set OPENROUTER_API_KEY)"
              }
            >
              {openrouterModels.map((m) => (
                <option
                  key={m.id}
                  value={m.id}
                  disabled={!configuredProviders.openrouter}
                >
                  {m.label}
                </option>
              ))}
            </optgroup>
            <optgroup
              label={
                configuredProviders.google
                  ? "Google AI Studio Direct (Active)"
                  : "Google AI Studio Direct (Set GOOGLE_GENERATIVE_AI_API_KEY)"
              }
            >
              {googleModels.map((m) => (
                <option
                  key={m.id}
                  value={m.id}
                  disabled={!configuredProviders.google}
                >
                  {m.label}
                </option>
              ))}
            </optgroup>
          </select>

          <select
            value={responseStyle}
            onChange={(e) =>
              setResponseStyle(normalizeResponseStyle(e.target.value))
            }
            className="pixel-input px-3 py-1.5 text-xs"
            aria-label="Response style"
          >
            {(
              Object.entries(AI_STYLE_PRESETS) as Array<
                [AiResponseStyle, (typeof AI_STYLE_PRESETS)[AiResponseStyle]]
              >
            ).map(([key, preset]) => (
              <option key={key} value={key}>
                Style: {preset.label}
              </option>
            ))}
          </select>

          <select
            value={thinkingLevel}
            onChange={(e) =>
              setThinkingLevel(normalizeThinkingLevel(e.target.value))
            }
            className="pixel-input px-3 py-1.5 text-xs"
            aria-label="Reasoning / Thinking level"
          >
            <option value="auto">
              Reasoning: Auto ({AI_STYLE_PRESETS[responseStyle].defaultThinkingLevel})
            </option>
            <option value="low">Reasoning: Low (Fastest)</option>
            <option value="medium">Reasoning: Medium (Recommended)</option>
            <option value="high">Reasoning: High (Deepest)</option>
          </select>

          <select
            value={colonyId}
            onChange={(e) => setColonyId(e.target.value)}
            className="pixel-input px-3 py-1.5 text-xs"
            aria-label="Focused colony"
          >
            <option value="">No specific colony focus</option>
            {colonies.map((c) => (
              <option key={c.id} value={c.id}>
                Colony: {c.name} ({c.ownerName})
              </option>
            ))}
          </select>
        </div>
      </div>

      {!aiConfigured && (
        <div className="border-2 border-[#e6b83c] bg-[#332912] p-4 text-xs text-[#fae087]">
          <strong>Setup needed for live AI answers:</strong> Add{" "}
          <code className="font-mono-code">OPENROUTER_API_KEY</code> and/or{" "}
          <code className="font-mono-code">GOOGLE_GENERATIVE_AI_API_KEY</code> to{" "}
          <code className="font-mono-code">.env.local</code> (or Vercel Environment
          Variables) and restart the server. You can already inspect and export the
          live <code className="font-mono-code">CONTEXT.md</code> file anytime!
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-4">
        {/* Left: Chat Sessions */}
        <PixelPanel
          title="Consultations"
          headerRight={
            <PixelButton
              size="sm"
              variant="emerald"
              onClick={() => void createNewSession()}
            >
              + New
            </PixelButton>
          }
          className="lg:col-span-1"
        >
          <div className="max-h-[540px] space-y-1.5 overflow-y-auto p-3">
            {sessions.length === 0 ? (
              <p className="text-xs text-[#98a3bc]">
                Start typing below to create your first consultation thread.
              </p>
            ) : (
              sessions.map((s) => (
                <div
                  key={s.id}
                  className={`flex items-center justify-between gap-2 border-2 px-2.5 py-2 text-xs ${
                    activeSessionId === s.id
                      ? "border-[#2ec26b] bg-[#143322] text-[#8ef5b8]"
                      : "border-[#242b3d] bg-[#131722] text-[#c3cde0] hover:border-[#3d465e]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => void loadSessionMessages(s.id)}
                    className="min-w-0 flex-1 truncate text-left"
                  >
                    {s.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteSession(s.id)}
                    className="shrink-0 text-[10px] text-[#ff9393] hover:underline"
                    aria-label="Delete chat session"
                  >
                    ✕
                  </button>
                </div>
              ))
            )}
          </div>
        </PixelPanel>

        {/* Right: Chat Stream + Input */}
        <PixelPanel className="flex h-[620px] flex-col lg:col-span-3">
          <div
            ref={scrollRef}
            className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5"
          >
            {messages.length === 0 ? (
              <div className="space-y-4 py-6">
                <div className="text-center">
                  <MarmotMascot size={56} className="mx-auto" />
                  <h2 className="mt-3 font-pixel text-base text-[#f7d665]">
                    Ready to advise on your colony &amp; mods
                  </h2>
                  <p className="mt-1 text-xs text-[#98a3bc]">
                    Try one of these prompts, or ask anything about MineColonies or
                    your server&apos;s modlist:
                  </p>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void handleSend(prompt)}
                      className="pixel-slot p-3 text-left text-xs text-[#dce3f2] transition-colors hover:border-[#2ec26b] hover:text-white"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => {
                const isUser = m.role === "user";
                const toolParts = m.parts.filter((p) => isToolUIPart(p));
                const textContent = m.parts
                  .filter(
                    (p): p is { type: "text"; text: string } => p.type === "text"
                  )
                  .map((p) => p.text)
                  .join("\n");

                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${
                      isUser ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`max-w-[92%] border-2 p-3.5 ${
                        isUser
                          ? "border-[#33a396] bg-[#143433] text-[#eef9f8]"
                          : "border-[#2e364c] bg-[#131722] text-[#dce3f2]"
                      }`}
                    >
                      <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                        <span className="font-pixel text-[10px] uppercase text-[#f7d665]">
                          {isUser ? "You" : "MARMOT"}
                        </span>
                        {toolParts.map((tp, idx) => (
                          <PixelBadge key={idx} tone="copper">
                            Tool: {getToolName(tp)}
                          </PixelBadge>
                        ))}
                        {!isUser && textContent && (
                          <button
                            type="button"
                            onClick={() => void handleCopyMarkdown(m.id, textContent)}
                            className="ml-auto border border-[#3a435a] bg-[#1a2030] px-2 py-0.5 font-mono-code text-[10px] text-[#b4bfd6] transition-colors hover:border-[#2ec26b] hover:text-[#7ff2ab]"
                            title="Copy raw Markdown response"
                          >
                            {copiedMessageId === m.id ? "Copied!" : "Copy MD"}
                          </button>
                        )}
                      </div>

                      {textContent ? (
                        isUser ? (
                          <p className="whitespace-pre-wrap text-sm">
                            {textContent}
                          </p>
                        ) : (
                          <MarkdownRenderer content={textContent} />
                        )
                      ) : isBusy ? (
                        <p className="font-mono-code text-xs text-[#70e6d8]">
                          {m.parts.some((p) => p.type === "reasoning")
                            ? "Reasoning & synthesizing advice..."
                            : "Consulting wiki & colony data..."}
                        </p>
                      ) : (
                        <p className="font-mono-code text-xs text-[#f7d665]">
                          No text response was generated before the stream ended (can
                          happen on very broad prompts with High reasoning if the 60s
                          server limit is reached). Try Reasoning: Medium, ask in
                          smaller batches, or retry.
                        </p>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {status === "submitted" && (
              <div className="flex items-start">
                <div className="border-2 border-[#2e364c] bg-[#131722] px-3.5 py-2.5 font-mono-code text-xs text-[#70e6d8]">
                  MARMOT is thinking ({selectedModel} · {effectiveThinking})...
                </div>
              </div>
            )}

            {(error || clientError) && (
              <div className="border-2 border-[#d94c4c] bg-[#3f1616] p-3 text-xs text-[#ffb0b0]">
                {clientError || error?.message || "Error contacting MARMOT AI."}
              </div>
            )}
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            className="flex gap-2 border-t-2 border-[#090b0f] bg-[#11141d] p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask MARMOT in Italian or English (e.g. 'Come funziona la Chef's Kitchen?')..."
              className="pixel-input flex-1 px-3.5 py-2.5 text-sm"
              disabled={isBusy}
            />
            {isBusy ? (
              <PixelButton type="button" variant="danger" onClick={() => stop()}>
                Stop
              </PixelButton>
            ) : (
              <PixelButton
                type="submit"
                variant="emerald"
                disabled={!input.trim()}
              >
                Send
              </PixelButton>
            )}
          </form>
        </PixelPanel>
      </div>
    </div>
  );
}
