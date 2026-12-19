"use client";

import React, { useMemo, useState } from "react";
import { PixelPanel } from "@/components/pixel-ui/pixel-panel";
import { PixelBadge } from "@/components/pixel-ui/pixel-badge";
import { PixelButton } from "@/components/pixel-ui/pixel-button";
import type { ColonyResearch } from "@/core/types";
import type {
  UniversityResearchCatalog,
  UniversityResearchEntry,
} from "@/modules/minecolonies/source-knowledge";
import {
  buildColonyResearchLookup,
  buildResearchBranchTrees,
  canonicalBranchId,
  canonicalizeResearchId,
  type ResearchTreeNode,
} from "@/modules/minecolonies/research-utils";

type StatusFilter = "all" | "available" | "in_progress" | "unlocked";

const BRANCH_ORDER = ["civilian", "combat", "technology", "unlockable"] as const;

const BRANCH_LABELS: Record<string, string> = {
  civilian: "Civilian",
  combat: "Combat",
  technology: "Technology",
  unlockable: "Unlockables",
};

function countSubtreeStats(
  node: ResearchTreeNode,
  lookup: Map<string, ColonyResearch>
): { total: number; unlocked: number; inProgress: number } {
  const status = lookup.get(node.canonicalId)?.status;
  let total = 1;
  let unlocked = status === "unlocked" ? 1 : 0;
  let inProgress = status === "in_progress" ? 1 : 0;
  for (const child of node.children) {
    const sub = countSubtreeStats(child, lookup);
    total += sub.total;
    unlocked += sub.unlocked;
    inProgress += sub.inProgress;
  }
  return { total, unlocked, inProgress };
}

function nodeMatchesSearch(entry: UniversityResearchEntry, q: string): boolean {
  if (!q) return true;
  if (entry.name.toLowerCase().includes(q)) return true;
  if (entry.subtitle?.toLowerCase().includes(q)) return true;
  if (entry.effects.some((e) => e.description.toLowerCase().includes(q))) return true;
  if (entry.requirements.some((r) => r.label.toLowerCase().includes(q))) return true;
  if (entry.costs.some((c) => c.name.toLowerCase().includes(q))) return true;
  return false;
}

export function UniversityResearchTree({
  catalog,
  colonyResearch,
  universityLevel,
  onCycleResearch,
}: {
  catalog: UniversityResearchCatalog;
  colonyResearch: ColonyResearch[];
  universityLevel: number;
  onCycleResearch: (entry: UniversityResearchEntry) => void | Promise<void>;
}) {
  const [activeBranch, setActiveBranch] = useState<string>("civilian");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [collapsedRoots, setCollapsedRoots] = useState<Record<string, boolean>>({});

  const lookup = useMemo(
    () => buildColonyResearchLookup(colonyResearch),
    [colonyResearch]
  );

  const branchSummaries = useMemo(() => {
    return BRANCH_ORDER.map((branchKey) => {
      const nodes = catalog.researches.filter(
        (r) => canonicalBranchId(r.branch) === branchKey
      );
      const unlocked = nodes.filter(
        (r) => lookup.get(canonicalizeResearchId(r.id))?.status === "unlocked"
      ).length;
      const inProgress = nodes.filter(
        (r) => lookup.get(canonicalizeResearchId(r.id))?.status === "in_progress"
      ).length;
      return {
        key: branchKey,
        label: BRANCH_LABELS[branchKey] || branchKey,
        total: nodes.length,
        unlocked,
        inProgress,
      };
    });
  }, [catalog.researches, lookup]);

  const branchRoots = useMemo(
    () => buildResearchBranchTrees(catalog.researches, activeBranch),
    [catalog.researches, activeBranch]
  );

  const isNodeAvailable = (entry: UniversityResearchEntry): boolean => {
    const selfStatus = lookup.get(canonicalizeResearchId(entry.id))?.status;
    if (selfStatus === "unlocked" || selfStatus === "in_progress") return false;
    if (universityLevel > 0 && entry.researchLevel > universityLevel) return false;
    if (!entry.parentResearch) return true;
    const parentStatus = lookup.get(
      canonicalizeResearchId(entry.parentResearch)
    )?.status;
    return parentStatus === "unlocked";
  };

  const q = search.trim().toLowerCase();

  const matchesFilter = (node: ResearchTreeNode): boolean => {
    const status = lookup.get(node.canonicalId)?.status || "locked";
    const statusOk =
      statusFilter === "all"
        ? true
        : statusFilter === "unlocked"
          ? status === "unlocked"
          : statusFilter === "in_progress"
            ? status === "in_progress"
            : isNodeAvailable(node.entry);
    return statusOk && nodeMatchesSearch(node.entry, q);
  };

  const filterTree = (nodes: ResearchTreeNode[]): ResearchTreeNode[] => {
    const out: ResearchTreeNode[] = [];
    for (const node of nodes) {
      const filteredChildren = filterTree(node.children);
      if (matchesFilter(node) || filteredChildren.length > 0) {
        out.push({
          ...node,
          children: filteredChildren,
        });
      }
    }
    return out;
  };

  const visibleRoots = useMemo(() => {
    if (!q && statusFilter === "all") return branchRoots;
    return filterTree(branchRoots);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchRoots, q, statusFilter, lookup, universityLevel]);

  const allCollapsed =
    visibleRoots.length > 0 &&
    visibleRoots.every((r) => Boolean(collapsedRoots[r.canonicalId]));

  function toggleAllRoots() {
    if (allCollapsed) {
      setCollapsedRoots({});
    } else {
      const next: Record<string, boolean> = {};
      for (const r of visibleRoots) {
        next[r.canonicalId] = true;
      }
      setCollapsedRoots(next);
    }
  }

  function renderNode(node: ResearchTreeNode, depth: number, parentUnlocked: boolean) {
    const { entry } = node;
    const status = lookup.get(node.canonicalId)?.status || "locked";
    const available = isNodeAvailable(entry);
    const directMatch = matchesFilter(node);
    const isDimmed = (Boolean(q) || statusFilter !== "all") && !directMatch;

    const cardClasses =
      status === "unlocked"
        ? "border-[#2ec26b] bg-[#132b1d]"
        : status === "in_progress"
          ? "border-[#e6b83c] bg-[#2e2612]"
          : available
            ? "border-[#33a396] bg-[#12262b] hover:border-[#5ce0d0]"
            : "border-[#262d40] bg-[#121622] hover:border-[#495473]";

    const effectsText = entry.effects
      .map((e) => e.description)
      .filter(Boolean)
      .join(" · ");

    const costsText = entry.costs
      .map((c) => `${c.count}× ${c.name}`)
      .join(", ");

    const reqsText = entry.requirements
      .map((r) => r.label)
      .filter(Boolean)
      .join(", ");

    return (
      <div
        key={node.canonicalId}
        className={
          depth > 0
            ? `mt-2 ml-3 border-l-2 pl-3 sm:ml-5 sm:pl-4 ${
                parentUnlocked ? "border-[#2ec26b]/60" : "border-[#2c344a]"
              }`
            : ""
        }
      >
        <button
          type="button"
          onClick={() => void onCycleResearch(entry)}
          className={`block w-full border-2 p-2.5 text-left transition-colors ${cardClasses} ${
            isDimmed ? "opacity-55" : ""
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="border border-[#090b0f] bg-[#1d2333] px-1.5 py-0.5 font-mono-code text-[10px] text-[#98a3bc]">
                Lv {entry.researchLevel}
              </span>
              <span className="font-pixel text-xs text-[#f4f7ff]">
                {entry.name}
              </span>
              {entry.exclusiveChildResearch && (
                <PixelBadge tone="amethyst">Exclusive Branch</PixelBadge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {reqsText && <PixelBadge tone="copper">{reqsText}</PixelBadge>}
              <PixelBadge
                tone={
                  status === "unlocked"
                    ? "emerald"
                    : status === "in_progress"
                      ? "gold"
                      : available
                        ? "lapis"
                        : "stone"
                }
              >
                {status === "unlocked"
                  ? "Unlocked"
                  : status === "in_progress"
                    ? "In Progress"
                    : available
                      ? "Available"
                      : "Locked"}
              </PixelBadge>
            </div>
          </div>

          {(effectsText || costsText) && (
            <div className="mt-1.5 flex flex-col gap-0.5 text-[11px]">
              {effectsText && (
                <p className="text-[#c8d3e8]">{effectsText}</p>
              )}
              {costsText && (
                <p className="font-mono-code text-[10px] text-[#8f9bb8]">
                  Cost: {costsText}
                </p>
              )}
            </div>
          )}
        </button>

        {node.children.length > 0 && (
          <div>
            {node.children.map((child) =>
              renderNode(child, depth + 1, status === "unlocked")
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Branch Tabs + University Level */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {branchSummaries.map((b) => (
            <PixelButton
              key={b.key}
              size="sm"
              variant={activeBranch === b.key ? "gold" : "stone"}
              onClick={() => setActiveBranch(b.key)}
            >
              {b.label} ({b.unlocked}/{b.total})
            </PixelButton>
          ))}
        </div>

        <PixelBadge tone={universityLevel > 0 ? "emerald" : "stone"}>
          {universityLevel > 0
            ? `University Lv ${universityLevel}`
            : "No University Built"}
        </PixelBadge>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search research, effect, building req, or item cost..."
          className="pixel-input w-full px-3 py-2 text-xs sm:max-w-md"
        />

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ["all", "All"],
              ["available", "Available"],
              ["in_progress", "In Progress"],
              ["unlocked", "Unlocked"],
            ] as const
          ).map(([val, label]) => (
            <PixelButton
              key={val}
              size="sm"
              variant={statusFilter === val ? "emerald" : "stone"}
              onClick={() => setStatusFilter(val)}
            >
              {label}
            </PixelButton>
          ))}
          <PixelButton size="sm" variant="stone" onClick={toggleAllRoots}>
            {allCollapsed ? "Expand All" : "Collapse All"}
          </PixelButton>
        </div>
      </div>

      {/* Root Trees for Active Branch */}
      {visibleRoots.length === 0 ? (
        <PixelPanel className="p-6 text-center text-xs text-[#98a3bc]">
          No researches match the active filter in this branch.
        </PixelPanel>
      ) : (
        <div className="space-y-4">
          {visibleRoots.map((root) => {
            const isCollapsed = Boolean(collapsedRoots[root.canonicalId]);
            const fullRoot =
              branchRoots.find((r) => r.canonicalId === root.canonicalId) || root;
            const stats = countSubtreeStats(fullRoot, lookup);

            return (
              <PixelPanel
                key={root.canonicalId}
                title={root.entry.name}
                headerRight={
                  <div className="flex items-center gap-2">
                    <PixelBadge tone={stats.unlocked > 0 ? "emerald" : "stone"}>
                      {stats.unlocked} / {stats.total}
                    </PixelBadge>
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedRoots((prev) => ({
                          ...prev,
                          [root.canonicalId]: !prev[root.canonicalId],
                        }))
                      }
                      className="border border-[#3a435a] bg-[#1a2030] px-2 py-0.5 font-mono-code text-[10px] text-[#c3cde0] hover:border-[#f7d665] hover:text-[#f7d665]"
                    >
                      {isCollapsed ? "Expand" : "Collapse"}
                    </button>
                  </div>
                }
              >
                {!isCollapsed && (
                  <div className="p-4">{renderNode(root, 0, true)}</div>
                )}
              </PixelPanel>
            );
          })}
        </div>
      )}
    </div>
  );
}
