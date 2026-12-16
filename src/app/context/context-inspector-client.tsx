"use client";

import React, { useState } from "react";
import Link from "next/link";
import { PixelPanel } from "@/components/pixel-ui/pixel-panel";
import { PixelButton } from "@/components/pixel-ui/pixel-button";
import { PixelBadge } from "@/components/pixel-ui/pixel-badge";
import { PixelIcon } from "@/components/pixel-ui/pixel-icons";
import { MarkdownRenderer } from "@/components/pixel-ui/markdown-renderer";
import type { Colony } from "@/core/types";
import type { BuiltContextResult } from "@/core/ai/context-builder";

export function ContextInspectorClient({
  initialContext,
  colonies,
  initialColonyId,
}: {
  initialContext: BuiltContextResult;
  colonies: Colony[];
  initialColonyId: string;
}) {
  const [ctx, setCtx] = useState<BuiltContextResult>(initialContext);
  const [selectedColonyId, setSelectedColonyId] = useState(initialColonyId);
  const [viewMode, setViewMode] = useState<"raw" | "rendered">("raw");
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleChangeColony(nextId: string) {
    setSelectedColonyId(nextId);
    setLoading(true);
    try {
      const url = nextId
        ? `/api/context?colonyId=${encodeURIComponent(nextId)}`
        : "/api/context";
      const res = await fetch(url);
      if (res.ok) {
        setCtx((await res.json()) as BuiltContextResult);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy() {
    await navigator.clipboard.writeText(ctx.markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const downloadHref = selectedColonyId
    ? `/api/context?colonyId=${encodeURIComponent(selectedColonyId)}&download=1`
    : "/api/context?download=1";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <PixelIcon name="scroll" size={26} />
            <h1 className="font-pixel text-2xl text-[#f7d665]">
              Live AI Context File (CONTEXT.md)
            </h1>
          </div>
          <p className="mt-1 text-sm text-[#98a3bc]">
            Dynamically assembled from your active colony state, server modlist, and
            MineColonies knowledge file index. Injected into MARMOT AI and exportable
            for external AI agents.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <PixelButton size="sm" variant="stone" onClick={handleCopy}>
            {copied ? "Copied!" : "Copy Markdown"}
          </PixelButton>
          <a href={downloadHref} download="MARMOT_CONTEXT.md">
            <PixelButton size="sm" variant="emerald">
              Download CONTEXT.md
            </PixelButton>
          </a>
          <Link href="/assistant">
            <PixelButton size="sm" variant="gold">
              Open AI Chat
            </PixelButton>
          </Link>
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
            <PixelBadge tone="emerald">
              {ctx.stats.wikiPagesCount} Wiki Files
            </PixelBadge>
            <PixelBadge tone="copper">
              {ctx.stats.modsCount} Mods ({ctx.stats.minecoloniesIntegrationsCount}{" "}
              MC)
            </PixelBadge>
            <PixelBadge tone="stone">
              {(ctx.stats.estimatedChars / 1024).toFixed(1)} KB
            </PixelBadge>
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
            {ctx.markdown}
          </pre>
        ) : (
          <div className="max-h-[68vh] overflow-auto pr-2">
            <MarkdownRenderer content={ctx.markdown} />
          </div>
        )}
      </PixelPanel>
    </div>
  );
}
