"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { PixelPanel } from "@/components/pixel-ui/pixel-panel";
import { PixelBadge } from "@/components/pixel-ui/pixel-badge";
import { PixelButton } from "@/components/pixel-ui/pixel-button";
import { PixelIcon } from "@/components/pixel-ui/pixel-icons";
import type {
  WikiBuilding,
  WikiMeta,
  WikiPageEntry,
  WikiResearchNode,
  WikiStyle,
  WikiWorker,
} from "@/modules/minecolonies/knowledge";

type TabId = "buildings" | "workers" | "research" | "styles" | "pages";

interface WikiExplorerClientProps {
  buildings: WikiBuilding[];
  workers: WikiWorker[];
  research: WikiResearchNode[];
  styles: WikiStyle[];
  pages: WikiPageEntry[];
  meta: WikiMeta;
}

export function WikiExplorerClient({
  buildings,
  workers,
  research,
  styles,
  pages,
  meta,
}: WikiExplorerClientProps) {
  const [tab, setTab] = useState<TabId>("buildings");
  const [query, setQuery] = useState("");
  const [buildingGroup, setBuildingGroup] = useState<string>("All");
  const [pageCategory, setPageCategory] = useState<string>("all");

  const q = query.trim().toLowerCase();

  const buildingGroups = useMemo(() => {
    const set = new Set(buildings.map((b) => b.group));
    return ["All", ...Array.from(set).sort()];
  }, [buildings]);

  const pageCategories = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of pages) {
      map.set(p.category, p.categoryLabel);
    }
    return Array.from(map.entries());
  }, [pages]);

  const filteredBuildings = useMemo(() => {
    return buildings.filter((b) => {
      if (buildingGroup !== "All" && b.group !== buildingGroup) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.id.toLowerCase().includes(q) ||
        b.aliases.some((a) => a.toLowerCase().includes(q)) ||
        b.description.toLowerCase().includes(q) ||
        b.workers.some((w) => w.toLowerCase().includes(q)) ||
        b.group.toLowerCase().includes(q)
      );
    });
  }, [buildings, buildingGroup, q]);

  const filteredWorkers = useMemo(() => {
    return workers.filter((w) => {
      if (!q) return true;
      return (
        w.name.toLowerCase().includes(q) ||
        w.type.toLowerCase().includes(q) ||
        w.description.toLowerCase().includes(q) ||
        w.primaryTrait?.name.toLowerCase().includes(q) ||
        w.secondaryTrait?.name.toLowerCase().includes(q) ||
        w.primaryBuilding?.toLowerCase().includes(q)
      );
    });
  }, [workers, q]);

  const filteredResearch = useMemo(() => {
    return research.filter((r) => {
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.branch.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q) ||
        (r.unlocksBuilding?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [research, q]);

  const filteredStyles = useMemo(() => {
    return styles.filter((s) => {
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q)
      );
    });
  }, [styles, q]);

  const filteredPages = useMemo(() => {
    return pages.filter((p) => {
      if (pageCategory !== "all" && p.category !== pageCategory) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.aliases.some((a) => a.toLowerCase().includes(q)) ||
        p.summary.toLowerCase().includes(q)
      );
    });
  }, [pages, pageCategory, q]);

  const researchByBranch = useMemo(() => {
    const branches: Array<{
      id: WikiResearchNode["branch"];
      label: string;
      tone: "emerald" | "copper" | "redstone" | "gold";
    }> = [
      { id: "civilian", label: "Civilian", tone: "emerald" },
      { id: "technology", label: "Technology", tone: "copper" },
      { id: "combat", label: "Combat", tone: "redstone" },
      { id: "unlockables", label: "Unlockables", tone: "gold" },
    ];
    return branches.map((b) => ({
      ...b,
      items: filteredResearch
        .filter((r) => r.branch === b.id)
        .sort((a, b2) => a.tier - b2.tier || a.name.localeCompare(b2.name)),
    }));
  }, [filteredResearch]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <PixelIcon name="book" size={26} />
            <h1 className="font-pixel text-2xl text-[#f7d665]">
              MineColonies Wiki Codex
            </h1>
          </div>
          <p className="mt-1 text-sm text-[#98a3bc]">
            Static reference built from{" "}
            <a
              href={meta.sourceRepo}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#5ce0a0] underline"
            >
              ldtteam/MinecoloniesWiki
            </a>{" "}
            (<code className="font-mono-code text-xs">{meta.sourceCommit}</code>) + curated
            guides.
          </p>
        </div>

        <Link href="/assistant">
          <PixelButton variant="gold" size="sm">
            Ask MARMOT About Wiki
          </PixelButton>
        </Link>
      </div>

      {/* Search + Tabs Bar */}
      <PixelPanel variant="stone" className="p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search buildings (e.g. Chef's Kitchen, Cookery, Warehouse), workers, research, systems..."
            className="pixel-input w-full px-3.5 py-2.5 text-sm md:max-w-xl"
          />

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "buildings", label: `Buildings (${buildings.length})` },
                { id: "workers", label: `Workers (${workers.length})` },
                { id: "research", label: `Research (${research.length})` },
                { id: "styles", label: `Styles (${styles.length})` },
                { id: "pages", label: `All Pages (${pages.length})` },
              ] as Array<{ id: TabId; label: string }>
            ).map((t) => (
              <PixelButton
                key={t.id}
                type="button"
                size="sm"
                variant={tab === t.id ? "emerald" : "stone"}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </PixelButton>
            ))}
          </div>
        </div>
      </PixelPanel>

      {/* TAB: BUILDINGS */}
      {tab === "buildings" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {buildingGroups.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setBuildingGroup(g)}
                className={`border-2 px-2.5 py-1 font-pixel text-[10px] uppercase transition-colors ${
                  buildingGroup === g
                    ? "border-[#2ec26b] bg-[#153d26] text-[#8ef5b8]"
                    : "border-[#2a3145] bg-[#161922] text-[#98a3bc] hover:text-white"
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredBuildings.map((b) => (
              <Link
                key={b.id}
                href={`/minecolonies/wiki/${b.wikiSlug}`}
                className="block"
              >
                <PixelPanel className="flex h-full flex-col justify-between p-4 transition-colors hover:border-[#2ec26b]">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-pixel text-sm text-[#f4f7ff]">
                        {b.name}
                      </h3>
                      <PixelBadge tone="copper">{b.group}</PixelBadge>
                    </div>
                    {b.aliases.length > 0 && (
                      <p className="mt-1 text-[11px] text-[#f7d665]">
                        aka {b.aliases.join(", ")}
                      </p>
                    )}
                    <p className="mt-2 line-clamp-3 text-xs text-[#b7c2d9]">
                      {b.description}
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#262d40] pt-2.5">
                    {b.workers.map((w) => (
                      <PixelBadge key={w} tone="stone">
                        Worker: {w}
                      </PixelBadge>
                    ))}
                    {b.unlockedByResearchId && (
                      <PixelBadge tone="amethyst">University Unlock</PixelBadge>
                    )}
                  </div>
                </PixelPanel>
              </Link>
            ))}
          </div>

          {filteredBuildings.length === 0 && (
            <EmptyState query={query} onReset={() => setQuery("")} />
          )}
        </div>
      )}

      {/* TAB: WORKERS */}
      {tab === "workers" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredWorkers.map((w) => (
            <PixelPanel key={w.id} className="flex flex-col justify-between p-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-pixel text-sm text-[#f4f7ff]">{w.name}</h3>
                  <PixelBadge tone="gold">{w.type}</PixelBadge>
                </div>
                <p className="mt-2 text-xs text-[#b7c2d9]">{w.description}</p>
                <div className="mt-3 space-y-1.5 text-xs">
                  {w.primaryTrait && (
                    <div className="pixel-slot px-2.5 py-1.5">
                      <span className="font-pixel text-[10px] text-[#6bf0a0]">
                        Primary · {w.primaryTrait.name}:
                      </span>{" "}
                      <span className="text-[#dce3f2]">
                        {w.primaryTrait.effect}
                      </span>
                    </div>
                  )}
                  {w.secondaryTrait && (
                    <div className="pixel-slot px-2.5 py-1.5">
                      <span className="font-pixel text-[10px] text-[#70e6d8]">
                        Secondary · {w.secondaryTrait.name}:
                      </span>{" "}
                      <span className="text-[#dce3f2]">
                        {w.secondaryTrait.effect}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {w.primaryBuilding && (
                <div className="mt-3 border-t border-[#262d40] pt-2.5">
                  <Link
                    href={`/minecolonies/wiki/buildings/${w.primaryBuilding}`}
                    className="font-pixel text-[11px] text-[#5ce0a0] hover:underline"
                  >
                    Building: {w.primaryBuilding} →
                  </Link>
                </div>
              )}
            </PixelPanel>
          ))}
        </div>
      )}

      {/* TAB: RESEARCH */}
      {tab === "research" && (
        <div className="grid gap-5 lg:grid-cols-2">
          {researchByBranch.map((branch) => (
            <PixelPanel
              key={branch.id}
              title={`${branch.label} Branch`}
              subtitle={`${branch.items.length} key researches`}
              headerRight={<PixelBadge tone={branch.tone}>{branch.id}</PixelBadge>}
            >
              <div className="space-y-2.5 p-4">
                {branch.items.map((node) => (
                  <div key={node.id} className="pixel-slot p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-pixel text-xs text-[#f4f7ff]">
                        {node.name}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <PixelBadge tone="stone">Tier {node.tier}</PixelBadge>
                        {node.unlocksBuilding && (
                          <Link
                            href={`/minecolonies/wiki/buildings/${node.unlocksBuilding}`}
                          >
                            <PixelBadge tone="emerald">
                              Unlocks: {node.unlocksBuilding}
                            </PixelBadge>
                          </Link>
                        )}
                      </div>
                    </div>
                    <p className="mt-1.5 text-xs text-[#b7c2d9]">
                      {node.summary}
                    </p>
                    <p className="mt-1 font-mono-code text-[10px] text-[#7f8ba6]">
                      Req: {node.requirements.join(" · ")}
                    </p>
                  </div>
                ))}
              </div>
            </PixelPanel>
          ))}
        </div>
      )}

      {/* TAB: STYLES */}
      {tab === "styles" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredStyles.map((s) => (
            <PixelPanel key={s.id} className="p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-pixel text-sm text-[#f4f7ff]">{s.name}</h3>
                <PixelBadge
                  tone={
                    s.source === "official"
                      ? "emerald"
                      : s.source === "stylecolonies"
                        ? "amethyst"
                        : "oak"
                  }
                >
                  {s.source}
                </PixelBadge>
              </div>
              <p className="mt-2 text-xs text-[#b7c2d9]">{s.description}</p>
              {s.buildingCount ? (
                <p className="mt-2 font-mono-code text-[11px] text-[#70e6d8]">
                  {s.buildingCount} indexed schematics
                </p>
              ) : null}
            </PixelPanel>
          ))}
        </div>
      )}

      {/* TAB: ALL PAGES */}
      {tab === "pages" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setPageCategory("all")}
              className={`border-2 px-2.5 py-1 font-pixel text-[10px] uppercase ${
                pageCategory === "all"
                  ? "border-[#2ec26b] bg-[#153d26] text-[#8ef5b8]"
                  : "border-[#2a3145] bg-[#161922] text-[#98a3bc]"
              }`}
            >
              All ({pages.length})
            </button>
            {pageCategories.map(([catId, label]) => (
              <button
                key={catId}
                type="button"
                onClick={() => setPageCategory(catId)}
                className={`border-2 px-2.5 py-1 font-pixel text-[10px] uppercase ${
                  pageCategory === catId
                    ? "border-[#2ec26b] bg-[#153d26] text-[#8ef5b8]"
                    : "border-[#2a3145] bg-[#161922] text-[#98a3bc]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {filteredPages.map((p) => (
              <Link
                key={p.slug}
                href={`/minecolonies/wiki/${p.slug}`}
                className="pixel-slot block p-3.5 transition-colors hover:border-[#2ec26b]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-pixel text-xs text-[#f4f7ff]">
                    {p.title}
                  </span>
                  <PixelBadge tone={p.source === "custom" ? "gold" : "copper"}>
                    {p.categoryLabel}
                  </PixelBadge>
                </div>
                {p.aliases.length > 0 && (
                  <p className="mt-0.5 text-[11px] text-[#f7d665]">
                    aka {p.aliases.join(", ")}
                  </p>
                )}
                <p className="mt-1.5 line-clamp-2 text-xs text-[#98a3bc]">
                  {p.summary}
                </p>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyState({
  query,
  onReset,
}: {
  query: string;
  onReset: () => void;
}) {
  return (
    <PixelPanel className="p-8 text-center">
      <p className="font-pixel text-sm text-[#f7d665]">
        No entries matched &ldquo;{query}&rdquo;
      </p>
      <div className="mt-3">
        <PixelButton size="sm" variant="stone" onClick={onReset}>
          Clear Search
        </PixelButton>
      </div>
    </PixelPanel>
  );
}
