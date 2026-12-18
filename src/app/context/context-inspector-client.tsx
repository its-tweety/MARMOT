"use client";

import React, { useState } from "react";
import { PixelPanel } from "@/components/pixel-ui/pixel-panel";
import { PixelButton } from "@/components/pixel-ui/pixel-button";
import { PixelBadge } from "@/components/pixel-ui/pixel-badge";
import { PixelIcon } from "@/components/pixel-ui/pixel-icons";
import { MarkdownRenderer } from "@/components/pixel-ui/markdown-renderer";
import type { Colony } from "@/core/types";
import type { BuiltContextResult } from "@/core/ai/context-builder";
import type { BuiltExternalContextResult } from "@/core/ai/external-context-builder";

type ContextMode = "internal" | "external";

export function ContextInspectorClient({
  initialContext,
  initialExternalContext,
  colonies,
  initialColonyId,
  initialMode = "internal",
}: {
  initialContext: BuiltContextResult;
  initialExternalContext: BuiltExternalContextResult;
  colonies: Colony[];
  initialColonyId: string;
  initialMode?: ContextMode;
}) {
  const [ctx, setCtx] = useState<BuiltContextResult>(initialContext);
  const [extCtx, setExtCtx] = useState<BuiltExternalContextResult>(
    initialExternalContext
  );
  const [mode, setMode] = useState<ContextMode>(initialMode);
  const [selectedColonyId, setSelectedColonyId] = useState(initialColonyId);
  const [viewMode, setViewMode] = useState<"raw" | "rendered">("raw");
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  const activeMarkdown = mode === "external" ? extCtx.markdown : ctx.markdown;
  const downloadFilename =
    mode === "external" ? extCtx.filename : "MARMOT_CONTEXT.md";

  async function handleChangeColony(nextId: string) {
    setSelectedColonyId(nextId);
    setLoading(true);
    try {
      const qs = nextId ? `colonyId=${encodeURIComponent(nextId)}` : "";
      const [intRes, extRes] = await Promise.all([
        fetch(qs ? `/api/context?${qs}` : "/api/context"),
        fetch(
          qs ? `/api/context?mode=external&${qs}` : "/api/context?mode=external"
        ),
      ]);
      if (intRes.ok) {
        setCtx((await intRes.json()) as BuiltContextResult);
      }
      if (extRes.ok) {
        setExtCtx((await extRes.json()) as BuiltExternalContextResult);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(activeMarkdown);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = activeMarkdown;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const downloadParams = new URLSearchParams({ download: "1" });
  if (mode === "external") downloadParams.set("mode", "external");
  if (selectedColonyId) downloadParams.set("colonyId", selectedColonyId);
  const downloadHref = `/api/context?${downloadParams.toString()}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <PixelIcon name="scroll" size={26} />
          <h1 className="font-pixel text-2xl text-[#f7d665]">
            {mode === "external" ? "External AI Dossier" : "CONTEXT.md"}
          </h1>
          <div className="flex items-center gap-1.5 sm:ml-2">
            <PixelButton
              size="sm"
              variant={mode === "internal" ? "gold" : "stone"}
              onClick={() => setMode("internal")}
            >
              MARMOT AI
            </PixelButton>
            <PixelButton
              size="sm"
              variant={mode === "external" ? "emerald" : "stone"}
              onClick={() => setMode("external")}
            >
              External AI
            </PixelButton>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <PixelButton size="sm" variant="stone" onClick={handleCopy}>
            {copied ? "Copied!" : "Copy Markdown"}
          </PixelButton>
          <a href={downloadHref} download={downloadFilename}>
            <PixelButton size="sm" variant="emerald">
              Download
            </PixelButton>
          </a>
        </div>
      </div>

      {/* Controls & Stats */}
      <PixelPanel variant="stone" className="p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <label className="font-pixel text-[11px] text-[#c3cde0]">
              Focused Colony:
            </label>
            <select
              value={selectedColonyId}
              onChange={(e) => void handleChangeColony(e.target.value)}
              className="pixel-input px-3 py-1.5 text-xs"
            >
              {colonies.length === 0 && <option value="">None created yet</option>}
              {colonies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} (Mayor: {c.ownerName})
                </option>
              ))}
            </select>
            {loading && <PixelBadge tone="gold">Refreshing...</PixelBadge>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {mode === "external" ? (
              <>
                <PixelBadge tone="emerald">
                  {extCtx.stats.buildingsCount} Buildings ·{" "}
                  {extCtx.stats.citizensCount} Citizens
                </PixelBadge>
                <PixelBadge tone="copper">
                  {extCtx.stats.modsCount} Mods (
                  {extCtx.stats.minecoloniesIntegrationsCount} MC)
                </PixelBadge>
                <PixelBadge tone="stone">
                  {(extCtx.stats.estimatedChars / 1024).toFixed(1)} KB (~
                  {(extCtx.stats.estimatedTokens / 1000).toFixed(1)}k tok)
                </PixelBadge>
              </>
            ) : (
              <>
                <PixelBadge tone="emerald">
                  {ctx.stats.wikiPagesCount} Wiki Files
                </PixelBadge>
                <PixelBadge tone="copper">
                  {ctx.stats.modsCount} Mods (
                  {ctx.stats.minecoloniesIntegrationsCount} MC)
                </PixelBadge>
                <PixelBadge tone="stone">
                  {(ctx.stats.estimatedChars / 1024).toFixed(1)} KB
                </PixelBadge>
              </>
            )}
            <PixelButton
              size="sm"
              variant={viewMode === "raw" ? "gold" : "stone"}
              onClick={() => setViewMode("raw")}
            >
              Raw MD
            </PixelButton>
            <PixelButton
              size="sm"
              variant={viewMode === "rendered" ? "gold" : "stone"}
              onClick={() => setViewMode("rendered")}
            >
              Preview
            </PixelButton>
          </div>
        </div>
      </PixelPanel>

      {/* Content */}
      <PixelPanel className="p-5">
        {viewMode === "raw" ? (
          <pre className="max-h-[68vh] overflow-auto bg-[#0b0e14] p-4 font-mono-code text-xs leading-relaxed text-[#dce3f2]">
            {activeMarkdown}
          </pre>
        ) : (
          <div className="max-h-[68vh] overflow-auto pr-2">
            <MarkdownRenderer content={activeMarkdown} />
          </div>
        )}
      </PixelPanel>
    </div>
  );
}
