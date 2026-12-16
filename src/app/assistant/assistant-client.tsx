"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, isToolUIPart, getToolName, type UIMessage } from "ai";
import { PixelPanel } from "@/components/pixel-ui/pixel-panel";
import { PixelButton } from "@/components/pixel-ui/pixel-button";
import { PixelBadge } from "@/components/pixel-ui/pixel-badge";
import { MarmotMascot } from "@/components/pixel-ui/marmot-mascot";
import { MarkdownRenderer } from "@/components/pixel-ui/markdown-renderer";
import {
  AVAILABLE_AI_MODELS,
  type AiResponseStyle,
} from "@/core/ai/model-config";
import type { ChatMessageRecord, ChatSession, Colony } from "@/core/types";

const STARTER_PROMPTS = [
  "Come funziona la Chef's Kitchen (Cookery) e come si collega al Restaurant?",
  "Dato lo stato attuale della mia colonia, cosa dovrei costruire o potenziare ora?",
  "Quali mod installate sul server integrano MineColonies e come posso sfruttarle?",
  "Il mio Builder sembra bloccato o lento: quali sono le cause principali e come risolvo?",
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
  aiConfigured,
  modelName,
}: {
  colonies: Colony[];
  initialSessions: ChatSession[];
  initialColonyId: string;
  initialPrompt: string;
  aiConfigured: boolean;
  modelName: string;
}) {
  const [sessions, setSessions] = useState<ChatSession[]>(initialSessions);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(
    initialSessions[0]?.id ?? null
  );
  const [colonyId, setColonyId] = useState<string>(initialColonyId);
  const [selectedModel, setSelectedModel] = useState<string>(modelName);
  const [responseStyle, setResponseStyle] = useState<AiResponseStyle>("concise");
  const [input, setInput] = useState<string>(initialPrompt);
  const [clientError, setClientError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const sessionIdRef = useRef<string | null>(activeSessionId);
  const colonyIdRef = useRef<string>(colonyId);
  const modelRef = useRef<string>(selectedModel);
  const styleRef = useRef<AiResponseStyle>(responseStyle);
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

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/ai/chat",
        body: () => ({
          sessionId: sessionIdRef.current,
          colonyId: colonyIdRef.current || null,
          modelId: modelRef.current,
          responseStyle: styleRef.current,
        }),
      }),
    []
  );

  const { messages, setMessages, sendMessage, status, error, stop } = useChat({
    transport,
  });

  const isBusy = status === "submitted" || status === "streaming";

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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-3">
          <MarmotMascot size={46} />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-pixel text-2xl text-[#f7d665]">
                MARMOT AI Advisor
              </h1>
              <PixelBadge tone={aiConfigured ? "emerald" : "redstone"}>
                {aiConfigured ? selectedModel : "API Key Not Set"}
              </PixelBadge>
              <PixelBadge tone="stone">Read-Only Tools</PixelBadge>
            </div>
            <p className="mt-0.5 text-xs text-[#98a3bc]">
              Ask in Italian or English. MARMOT consults the official MineColonies
              wiki, your active colony state, and your server modlist on demand.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            className="pixel-input px-3 py-1.5 text-xs"
            aria-label="AI model"
          >
            {!AVAILABLE_AI_MODELS.some((m) => m.id === selectedModel) && (
              <option value={selectedModel}>{selectedModel} (Env)</option>
            )}
            {AVAILABLE_AI_MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
          <select
            value={responseStyle}
            onChange={(e) => setResponseStyle(e.target.value as AiResponseStyle)}
            className="pixel-input px-3 py-1.5 text-xs"
            aria-label="Response style"
          >
            <option value="concise">Style: Concise (temp 0.2 · low think)</option>
            <option value="detailed">Style: Detailed (temp 0.35 · med think)</option>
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
          <Link href={colonyId ? `/context?colonyId=${colonyId}` : "/context"}>
            <PixelButton size="sm" variant="stone">
              Inspect CONTEXT.md
            </PixelButton>
          </Link>
        </div>
      </div>

      {!aiConfigured && (
        <div className="border-2 border-[#e6b83c] bg-[#332912] p-4 text-xs text-[#fae087]">
          <strong>Setup needed for live AI answers:</strong> Add{" "}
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
                    Ready to advise on your colony & mods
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
                          Consulting wiki &amp; colony data...
                        </p>
                      ) : (
                        <p className="font-mono-code text-xs text-[#f7d665]">
                          No text response was generated after tool lookup. Please try
                          sending again or switching model.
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
                  MARMOT is thinking ({selectedModel})...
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
