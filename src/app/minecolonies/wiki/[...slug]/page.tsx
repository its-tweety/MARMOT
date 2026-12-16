import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { readWikiPageBySlug } from "@/modules/minecolonies/knowledge";
import { PixelPanel } from "@/components/pixel-ui/pixel-panel";
import { PixelBadge } from "@/components/pixel-ui/pixel-badge";
import { PixelButton } from "@/components/pixel-ui/pixel-button";
import { MarkdownRenderer } from "@/components/pixel-ui/markdown-renderer";

export const dynamic = "force-dynamic";

export default async function WikiArticlePage({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const fullSlug = slug.join("/");
  const entry = readWikiPageBySlug(fullSlug);

  if (!entry) {
    notFound();
  }

  const askPrompt = encodeURIComponent(
    `Explain how "${entry.page.title}" works in MineColonies and how it fits into my current colony.`
  );

  return (
    <div className="space-y-5">
      {/* Breadcrumb + Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-[#98a3bc]">
          <Link
            href="/minecolonies/wiki"
            className="font-pixel text-[#5ce0a0] hover:underline"
          >
            ← Wiki Codex
          </Link>
          <span>/</span>
          <PixelBadge tone="copper">{entry.page.categoryLabel}</PixelBadge>
          {entry.page.source === "custom" && (
            <PixelBadge tone="gold">Curated Guide</PixelBadge>
          )}
        </div>

        <Link href={`/assistant?q=${askPrompt}`}>
          <PixelButton variant="gold" size="sm">
            Ask MARMOT About This
          </PixelButton>
        </Link>
      </div>

      {/* Building Quick Facts Card */}
      {entry.building && (
        <PixelPanel variant="stone" className="p-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <div className="font-pixel text-[10px] uppercase text-[#98a3bc]">
                Building Info
              </div>
              <div className="mt-1 font-pixel text-base text-[#f7d665]">
                {entry.building.name}
              </div>
              {entry.building.aliases.length > 0 && (
                <p className="mt-0.5 text-xs text-[#e3b080]">
                  Also known as: {entry.building.aliases.join(", ")}
                </p>
              )}
              <div className="mt-2 flex flex-wrap gap-1.5">
                <PixelBadge tone="emerald">{entry.building.group}</PixelBadge>
                <PixelBadge tone="stone">
                  Max Lv {entry.building.maxLevel}
                </PixelBadge>
              </div>
            </div>

            <div>
              <div className="font-pixel text-[10px] uppercase text-[#98a3bc]">
                Assigned Workers & Traits
              </div>
              {entry.workers.length === 0 ? (
                <p className="mt-1 text-xs text-[#98a3bc]">
                  No dedicated worker (passive or multi-role structure).
                </p>
              ) : (
                <div className="mt-1.5 space-y-1.5">
                  {entry.workers.map((w) => (
                    <div key={w.id} className="pixel-slot p-2 text-xs">
                      <div className="font-pixel text-[11px] text-[#f4f7ff]">
                        {w.name}{" "}
                        <span className="text-[#70e6d8]">({w.type})</span>
                      </div>
                      {w.primaryTrait && (
                        <div className="mt-0.5 text-[11px] text-[#98a3bc]">
                          <strong className="text-[#6bf0a0]">
                            {w.primaryTrait.name}:
                          </strong>{" "}
                          {w.primaryTrait.effect}
                        </div>
                      )}
                      {w.secondaryTrait && (
                        <div className="text-[11px] text-[#98a3bc]">
                          <strong className="text-[#70e6d8]">
                            {w.secondaryTrait.name}:
                          </strong>{" "}
                          {w.secondaryTrait.effect}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="font-pixel text-[10px] uppercase text-[#98a3bc]">
                University Prerequisite
              </div>
              {entry.research ? (
                <div className="pixel-slot mt-1.5 p-2.5 text-xs">
                  <div className="font-pixel text-xs text-[#d5b3ff]">
                    {entry.research.name} ({entry.research.branch})
                  </div>
                  <p className="mt-1 text-[#b7c2d9]">{entry.research.summary}</p>
                  <p className="mt-1 font-mono-code text-[10px] text-[#7f8ba6]">
                    Req: {entry.research.requirements.join(" · ")}
                  </p>
                </div>
              ) : (
                <p className="mt-1.5 text-xs text-[#6bf0a0]">
                  No University research required (available directly via Build
                  Tool).
                </p>
              )}
            </div>
          </div>
        </PixelPanel>
      )}

      {/* Full Markdown Content */}
      <PixelPanel className="p-6">
        <MarkdownRenderer content={entry.content} />
      </PixelPanel>

      <p className="font-mono-code text-[11px] text-[#6d778c]">
        Knowledge source file: {entry.page.markdownPath}
      </p>
    </div>
  );
}
