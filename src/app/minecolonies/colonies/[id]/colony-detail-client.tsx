"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PixelPanel } from "@/components/pixel-ui/pixel-panel";
import { PixelButton } from "@/components/pixel-ui/pixel-button";
import { PixelBadge } from "@/components/pixel-ui/pixel-badge";
import { PixelIcon } from "@/components/pixel-ui/pixel-icons";
import type {
  ColonyBuilding,
  ColonyFullState,
  ColonyGoal,
  ColonyResearch,
  ColonyWorkOrder,
} from "@/core/types";
import type {
  WikiBuilding,
  WikiResearchNode,
  WikiStyle,
} from "@/modules/minecolonies/knowledge";
import { ColonyMap2D } from "@/modules/minecolonies/components/colony-map-2d";
import { NbtImporterPanel } from "@/modules/minecolonies/components/nbt-importer-panel";
import { TerrainUploaderPanel } from "@/modules/minecolonies/components/terrain-uploader-panel";

type ColonyTab = "buildings" | "map" | "research" | "goals" | "citizens" | "settings";

interface ColonyDetailClientProps {
  initialState: ColonyFullState;
  wikiBuildings: WikiBuilding[];
  wikiResearch: WikiResearchNode[];
  wikiStyles: WikiStyle[];
  mapSlot?: React.ReactNode;
  nbtImportSlot?: React.ReactNode;
}

export function ColonyDetailClient({
  initialState,
  wikiBuildings,
  wikiResearch,
  wikiStyles,
}: ColonyDetailClientProps) {
  const router = useRouter();
  const [state, setState] = useState<ColonyFullState>(initialState);
  const [tab, setTab] = useState<ColonyTab>("buildings");

  // Add Building form state
  const [newBuildingType, setNewBuildingType] = useState("townhall");
  const [newLevel, setNewLevel] = useState(1);
  const [newX, setNewX] = useState("");
  const [newY, setNewY] = useState("");
  const [newZ, setNewZ] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [busy, setBusy] = useState(false);

  // Search & Filter state for Buildings and Citizens
  const [buildingSearch, setBuildingSearch] = useState("");
  const [buildingGroupFilter, setBuildingGroupFilter] = useState("All");
  const [onlyActiveConstruction, setOnlyActiveConstruction] = useState(false);
  const [citizenSearch, setCitizenSearch] = useState("");
  const [citizenJobFilter, setCitizenJobFilter] = useState("All");
  const [citizenSort, setCitizenSort] = useState<"name" | "job" | "happiness-desc" | "happiness-asc">("name");

  // Goals state
  const [goalTitle, setGoalTitle] = useState("");
  const [goalPriority, setGoalPriority] = useState<"low" | "medium" | "high">("medium");

  // Colony Settings edit state
  const [editName, setEditName] = useState(state.colony.name);
  const [editOwner, setEditOwner] = useState(state.colony.ownerName);
  const [editStyle, setEditStyle] = useState(state.colony.styleId);
  const [editCustomStyle, setEditCustomStyle] = useState(
    state.colony.customStyleName || ""
  );
  const [editNotes, setEditNotes] = useState(state.colony.summaryNotes);

  const buildingMetaMap = useMemo(
    () => new Map(wikiBuildings.map((b) => [b.id, b])),
    [wikiBuildings]
  );
  const styleMap = useMemo(
    () => new Map(wikiStyles.map((s) => [s.id, s])),
    [wikiStyles]
  );
  const researchStatusMap = useMemo(
    () => new Map(state.research.map((r) => [r.researchId, r])),
    [state.research]
  );

  const styleLabel =
    state.colony.customStyleName ||
    styleMap.get(state.colony.styleId)?.name ||
    state.colony.styleId;

  const unlockedCount = state.research.filter((r) => r.status === "unlocked").length;
  const openGoalsCount = state.goals.filter((g) => !g.completed).length;

  const activeWorkOrders = useMemo<ColonyWorkOrder[]>(
    () => state.latestSnapshot?.summary.workOrders || [],
    [state.latestSnapshot]
  );

  const workOrderByCoord = useMemo(() => {
    const map = new Map<string, ColonyWorkOrder>();
    for (const wo of activeWorkOrders) {
      if (wo.x != null && wo.z != null) {
        map.set(`${wo.x},${wo.z}`, wo);
      }
    }
    return map;
  }, [activeWorkOrders]);

  const buildingGroupsInColony = useMemo(() => {
    const groups = new Set<string>();
    for (const b of state.buildings) {
      groups.add(buildingMetaMap.get(b.buildingType)?.group || "Other");
    }
    return ["All", ...Array.from(groups).sort()];
  }, [state.buildings, buildingMetaMap]);

  const filteredBuildings = useMemo(() => {
    const q = buildingSearch.trim().toLowerCase();
    return state.buildings.filter((b) => {
      const meta = buildingMetaMap.get(b.buildingType);
      const group = meta?.group || "Other";
      if (buildingGroupFilter !== "All" && group !== buildingGroupFilter) {
        return false;
      }
      const wo =
        b.x != null && b.z != null
          ? workOrderByCoord.get(`${b.x},${b.z}`)
          : undefined;
      if (onlyActiveConstruction && !wo) {
        return false;
      }
      if (!q) return true;
      const label = (b.displayName || meta?.name || b.buildingType).toLowerCase();
      const aliases = (meta?.aliases || []).join(" ").toLowerCase();
      const coords =
        b.x != null && b.z != null ? `${b.x} ${b.y ?? ""} ${b.z}` : "";
      return (
        label.includes(q) ||
        b.buildingType.toLowerCase().includes(q) ||
        aliases.includes(q) ||
        group.toLowerCase().includes(q) ||
        b.notes.toLowerCase().includes(q) ||
        `lv ${b.level}`.includes(q) ||
        coords.includes(q)
      );
    });
  }, [
    state.buildings,
    buildingMetaMap,
    buildingSearch,
    buildingGroupFilter,
    onlyActiveConstruction,
    workOrderByCoord,
  ]);

  const citizenJobsInSnapshot = useMemo(() => {
    const list = state.latestSnapshot?.summary.citizens || [];
    const jobs = new Set(list.map((c) => c.job || "Unemployed"));
    return ["All", ...Array.from(jobs).sort()];
  }, [state.latestSnapshot]);

  const filteredCitizens = useMemo(() => {
    const list = state.latestSnapshot?.summary.citizens || [];
    const q = citizenSearch.trim().toLowerCase();
    const filtered = list.filter((c) => {
      if (citizenJobFilter !== "All" && c.job !== citizenJobFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.job.toLowerCase().includes(q)
      );
    });
    return [...filtered].sort((a, b) => {
      if (citizenSort === "job") return a.job.localeCompare(b.job) || a.name.localeCompare(b.name);
      if (citizenSort === "happiness-desc") {
        return (b.happiness ?? -1) - (a.happiness ?? -1) || a.name.localeCompare(b.name);
      }
      if (citizenSort === "happiness-asc") {
        return (a.happiness ?? 99) - (b.happiness ?? 99) || a.name.localeCompare(b.name);
      }
      return a.name.localeCompare(b.name);
    });
  }, [state.latestSnapshot, citizenSearch, citizenJobFilter, citizenSort]);

  const extraImportedResearch = useMemo(() => {
    const knownIds = new Set(wikiResearch.map((r) => r.id));
    return state.research
      .filter((r) => !knownIds.has(r.researchId))
      .sort((a, b) => a.researchId.localeCompare(b.researchId));
  }, [state.research, wikiResearch]);

  async function refreshState() {
    const res = await fetch(`/api/colonies/${state.colony.id}`);
    if (res.ok) {
      const next = (await res.json()) as ColonyFullState;
      setState(next);
    }
  }

  async function handleAddBuilding(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/colonies/${state.colony.id}/buildings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buildingType: newBuildingType,
          level: newLevel,
          x: newX !== "" ? Number(newX) : null,
          y: newY !== "" ? Number(newY) : null,
          z: newZ !== "" ? Number(newZ) : null,
          notes: newNotes,
          source: "manual",
        }),
      });
      if (res.ok) {
        setNewNotes("");
        setNewX("");
        setNewY("");
        setNewZ("");
        await refreshState();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleStepLevel(building: ColonyBuilding, delta: number) {
    const nextLevel = Math.max(0, Math.min(5, building.level + delta));
    if (nextLevel === building.level) return;
    const res = await fetch(`/api/colonies/${state.colony.id}/buildings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: building.id,
        buildingType: building.buildingType,
        displayName: building.displayName,
        level: nextLevel,
        styleOverride: building.styleOverride,
        x: building.x,
        y: building.y,
        z: building.z,
        notes: building.notes,
        source: building.source,
      }),
    });
    if (res.ok) await refreshState();
  }

  async function handleDeleteBuilding(buildingId: string) {
    const res = await fetch(
      `/api/colonies/${state.colony.id}/buildings?buildingId=${buildingId}`,
      { method: "DELETE" }
    );
    if (res.ok) await refreshState();
  }

  async function handleCycleResearch(node: WikiResearchNode) {
    const current: ColonyResearch | undefined = researchStatusMap.get(node.id);
    const nextStatus: "locked" | "in_progress" | "unlocked" = !current
      ? "in_progress"
      : current.status === "in_progress"
        ? "unlocked"
        : "locked";

    const res = await fetch(`/api/colonies/${state.colony.id}/research`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        researchId: node.id,
        branch: node.branch,
        status: nextStatus,
      }),
    });
    if (res.ok) await refreshState();
  }

  async function handleAddGoal(e: React.FormEvent) {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/colonies/${state.colony.id}/goals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: goalTitle.trim(),
          priority: goalPriority,
        }),
      });
      if (res.ok) {
        setGoalTitle("");
        await refreshState();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleGoal(goal: ColonyGoal) {
    const res = await fetch(`/api/colonies/${state.colony.id}/goals`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ goalId: goal.id, completed: !goal.completed }),
    });
    if (res.ok) await refreshState();
  }

  async function handleDeleteGoal(goalId: string) {
    const res = await fetch(
      `/api/colonies/${state.colony.id}/goals?goalId=${goalId}`,
      { method: "DELETE" }
    );
    if (res.ok) await refreshState();
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/colonies/${state.colony.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName,
          ownerName: editOwner,
          styleId: editStyle,
          customStyleName: editStyle === "custom" ? editCustomStyle : null,
          summaryNotes: editNotes,
        }),
      });
      if (res.ok) {
        await refreshState();
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteColony() {
    if (!confirm(`Delete colony "${state.colony.name}" and all its tracked data?`)) {
      return;
    }
    const res = await fetch(`/api/colonies/${state.colony.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      router.push("/minecolonies");
      router.refresh();
    }
  }

  const askNextStepQuery = encodeURIComponent(
    `Based on the current state of my colony "${state.colony.name}", what should I build, upgrade, or research next?`
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <PixelPanel variant="oak" className="p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/minecolonies"
                className="font-pixel text-xs text-[#e3c099] hover:text-white"
              >
                ← Colonies
              </Link>
              <span className="text-[#8c6b4a]">/</span>
              <PixelBadge tone="emerald">{styleLabel}</PixelBadge>
              <PixelBadge tone="stone">
                {state.colony.dimension.replace("minecraft:", "")}
              </PixelBadge>
            </div>
            <h1 className="mt-2 font-pixel text-2xl text-[#f7d665]">
              {state.colony.name}
            </h1>
            <p className="mt-1 text-xs text-[#e3d2be]">
              Mayor: <strong>{state.colony.ownerName}</strong> ·{" "}
              {state.buildings.length} buildings · {unlockedCount} researches unlocked ·{" "}
              {openGoalsCount} open goals
              {activeWorkOrders.length > 0
                ? ` · ${activeWorkOrders.length} active work orders`
                : ""}
              {state.latestSnapshot
                ? ` · ${state.latestSnapshot.summary.citizenCount} citizens (NBT)`
                : ""}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link href={`/assistant?colonyId=${state.colony.id}&q=${askNextStepQuery}`}>
              <PixelButton variant="gold" size="sm">
                Ask MARMOT: What Next?
              </PixelButton>
            </Link>
            <Link href={`/context?colonyId=${state.colony.id}`}>
              <PixelButton variant="stone" size="sm">
                View CONTEXT.md
              </PixelButton>
            </Link>
          </div>
        </div>
      </PixelPanel>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "buildings", label: `Buildings (${state.buildings.length})` },
            { id: "map", label: "2D Map & NBT Sync" },
            { id: "research", label: `University (${unlockedCount}/${wikiResearch.length})` },
            { id: "goals", label: `Goals (${openGoalsCount})` },
            {
              id: "citizens",
              label: `Citizens (${state.latestSnapshot?.summary.citizenCount ?? 0})`,
            },
            { id: "settings", label: "Colony Settings" },
          ] as Array<{ id: ColonyTab; label: string }>
        ).map((t) => (
          <PixelButton
            key={t.id}
            size="sm"
            variant={tab === t.id ? "emerald" : "stone"}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </PixelButton>
        ))}
      </div>

      {/* TAB: BUILDINGS */}
      {tab === "buildings" && (
        <div className="space-y-5">
          <PixelPanel
            variant="stone"
            title="Add Constructed Building"
            subtitle="Track buildings manually (or bulk-sync from your Campfire Hosting NBT save in the Map & NBT tab)."
          >
            <form
              onSubmit={handleAddBuilding}
              className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6"
            >
              <div className="lg:col-span-2">
                <label className="mb-1 block font-pixel text-[10px] text-[#98a3bc]">
                  Building Type
                </label>
                <select
                  value={newBuildingType}
                  onChange={(e) => setNewBuildingType(e.target.value)}
                  className="pixel-input w-full px-2.5 py-2 text-xs"
                >
                  {wikiBuildings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                      {b.aliases.length > 0 ? ` (${b.aliases[0]})` : ""} — {b.group}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-pixel text-[10px] text-[#98a3bc]">
                  Level (0–5)
                </label>
                <input
                  type="number"
                  min={0}
                  max={5}
                  value={newLevel}
                  onChange={(e) => setNewLevel(Number(e.target.value))}
                  className="pixel-input w-full px-2.5 py-2 text-xs font-mono-code"
                />
              </div>

              <div className="grid grid-cols-3 gap-1.5 lg:col-span-2">
                <div>
                  <label className="mb-1 block font-pixel text-[10px] text-[#98a3bc]">
                    X
                  </label>
                  <input
                    type="number"
                    value={newX}
                    onChange={(e) => setNewX(e.target.value)}
                    placeholder="opt"
                    className="pixel-input w-full px-2 py-2 text-xs font-mono-code"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-pixel text-[10px] text-[#98a3bc]">
                    Y
                  </label>
                  <input
                    type="number"
                    value={newY}
                    onChange={(e) => setNewY(e.target.value)}
                    placeholder="opt"
                    className="pixel-input w-full px-2 py-2 text-xs font-mono-code"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-pixel text-[10px] text-[#98a3bc]">
                    Z
                  </label>
                  <input
                    type="number"
                    value={newZ}
                    onChange={(e) => setNewZ(e.target.value)}
                    placeholder="opt"
                    className="pixel-input w-full px-2 py-2 text-xs font-mono-code"
                  />
                </div>
              </div>

              <div className="flex items-end">
                <PixelButton
                  type="submit"
                  variant="emerald"
                  size="sm"
                  className="w-full"
                  disabled={busy}
                >
                  + Add Hut
                </PixelButton>
              </div>

              <div className="sm:col-span-2 lg:col-span-6">
                <input
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Optional notes (e.g. 'Needs spruce shingles for Lv3 upgrade', 'Assigned to Oak farm')..."
                  className="pixel-input w-full px-3 py-1.5 text-xs"
                />
              </div>
            </form>
          </PixelPanel>

          {/* Active Work Orders Queue (from NBT) */}
          {activeWorkOrders.length > 0 && (
            <PixelPanel
              variant="oak"
              title={`Active Work Orders (${activeWorkOrders.length})`}
              subtitle="Live constructions, upgrades, repairs, and removals synced from your colony .dat file."
            >
              <div className="grid gap-2.5 p-4 sm:grid-cols-2 lg:grid-cols-3">
                {activeWorkOrders.map((wo) => {
                  const meta = wo.buildingType
                    ? buildingMetaMap.get(wo.buildingType)
                    : undefined;
                  const title = meta?.name || wo.displayName;
                  const actionTone =
                    wo.action === "build"
                      ? "emerald"
                      : wo.action === "upgrade"
                        ? "gold"
                        : wo.action === "repair"
                          ? "copper"
                          : "redstone";
                  const actionText =
                    wo.action === "build"
                      ? `Building Lv ${wo.targetLevel}`
                      : wo.action === "upgrade"
                        ? `Upgrading Lv ${wo.currentLevel} → ${wo.targetLevel}`
                        : wo.action === "repair"
                          ? `Repairing Lv ${wo.targetLevel || wo.currentLevel}`
                          : "Removing";

                  return (
                    <div key={wo.id} className="pixel-slot p-3">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-pixel text-xs text-[#f7d665]">
                          {title}
                        </span>
                        <PixelBadge
                          tone={wo.claimedByBuilder ? "emerald" : "stone"}
                        >
                          {wo.claimedByBuilder ? "In Progress" : "Queued"}
                        </PixelBadge>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        <PixelBadge tone={actionTone}>{actionText}</PixelBadge>
                        {wo.orderKind !== "building" && (
                          <PixelBadge tone="oak">{wo.orderKind}</PixelBadge>
                        )}
                        {wo.priority > 0 && (
                          <PixelBadge tone="stone">Prio {wo.priority}</PixelBadge>
                        )}
                      </div>
                      <p className="mt-1.5 font-mono-code text-[10px] text-[#98a3bc]">
                        {wo.x != null && wo.z != null
                          ? `Coords: X ${wo.x} / Y ${wo.y ?? "?"} / Z ${wo.z}`
                          : "Coords: —"}
                        {wo.cleared ? " · Cleared" : ""}
                        {wo.requested ? " · Resources Requested" : ""}
                      </p>
                    </div>
                  );
                })}
              </div>
            </PixelPanel>
          )}

          {/* Buildings Search & Filter Bar */}
          {state.buildings.length > 0 && (
            <PixelPanel className="p-3.5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <input
                  type="search"
                  value={buildingSearch}
                  onChange={(e) => setBuildingSearch(e.target.value)}
                  placeholder="Search buildings by name, alias (e.g. Chef's Kitchen, Stash, Postbox), level, coords, or notes..."
                  className="pixel-input w-full px-3 py-2 text-xs sm:max-w-md"
                />
                <div className="flex flex-wrap items-center gap-2">
                  {activeWorkOrders.length > 0 && (
                    <label className="flex cursor-pointer items-center gap-1.5 border-2 border-[#2a3145] bg-[#141824] px-2.5 py-1.5 text-xs text-[#f7d665]">
                      <input
                        type="checkbox"
                        checked={onlyActiveConstruction}
                        onChange={(e) =>
                          setOnlyActiveConstruction(e.target.checked)
                        }
                        className="accent-[#e6b83c]"
                      />
                      <span className="font-pixel text-[10px]">
                        Work Orders ({activeWorkOrders.length})
                      </span>
                    </label>
                  )}
                  <select
                    value={buildingGroupFilter}
                    onChange={(e) => setBuildingGroupFilter(e.target.value)}
                    className="pixel-input px-2.5 py-2 text-xs"
                    aria-label="Filter buildings by group"
                  >
                    {buildingGroupsInColony.map((g) => (
                      <option key={g} value={g}>
                        {g === "All" ? "All Groups" : g}
                      </option>
                    ))}
                  </select>
                  <PixelBadge tone="stone">
                    {filteredBuildings.length} / {state.buildings.length}
                  </PixelBadge>
                </div>
              </div>
            </PixelPanel>
          )}

          {/* Buildings List */}
          {state.buildings.length === 0 ? (
            <PixelPanel className="p-8 text-center">
              <p className="font-pixel text-sm text-[#f7d665]">
                No buildings tracked in {state.colony.name} yet
              </p>
              <p className="mt-1.5 text-xs text-[#98a3bc]">
                Add your Town Hall and Builder above, or switch to the{" "}
                <strong>2D Map & NBT Sync</strong> tab to import directly from your
                Campfire Hosting world save.
              </p>
            </PixelPanel>
          ) : filteredBuildings.length === 0 ? (
            <PixelPanel className="p-6 text-center">
              <p className="font-pixel text-xs text-[#f7d665]">
                No buildings match &ldquo;{buildingSearch}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => {
                  setBuildingSearch("");
                  setBuildingGroupFilter("All");
                }}
                className="mt-2 font-pixel text-[11px] text-[#5ce0a0] hover:underline"
              >
                Reset Search & Filter
              </button>
            </PixelPanel>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredBuildings.map((b) => {
                const meta = buildingMetaMap.get(b.buildingType);
                const label = b.displayName || meta?.name || b.buildingType;
                const activeWo =
                  b.x != null && b.z != null
                    ? workOrderByCoord.get(`${b.x},${b.z}`)
                    : undefined;
                return (
                  <PixelPanel
                    key={b.id}
                    className={`flex flex-col justify-between p-4 ${
                      activeWo ? "border-[#e6b83c]" : ""
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link
                            href={
                              meta
                                ? `/minecolonies/wiki/${meta.wikiSlug}`
                                : "/minecolonies/wiki"
                            }
                            className="font-pixel text-sm text-[#f4f7ff] hover:text-[#6bf0a0]"
                          >
                            {label}
                          </Link>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {meta && (
                              <PixelBadge tone="copper">{meta.group}</PixelBadge>
                            )}
                            <PixelBadge
                              tone={b.source === "nbt" ? "lapis" : "stone"}
                            >
                              {b.source}
                            </PixelBadge>
                            {activeWo && (
                              <PixelBadge
                                tone={
                                  activeWo.action === "remove"
                                    ? "redstone"
                                    : activeWo.action === "repair"
                                      ? "copper"
                                      : "gold"
                                }
                              >
                                {activeWo.action === "build"
                                  ? `Building Lv ${activeWo.targetLevel}`
                                  : activeWo.action === "upgrade"
                                    ? `Upgrading → Lv ${activeWo.targetLevel}`
                                    : activeWo.action === "repair"
                                      ? "Repairing"
                                      : "Removing"}
                                {activeWo.claimedByBuilder ? " · Active" : " · Queued"}
                              </PixelBadge>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleStepLevel(b, -1)}
                            className="border-2 border-[#090b0f] bg-[#2a3145] px-2 py-0.5 font-pixel text-xs hover:bg-[#3a435e]"
                            aria-label="Decrease level"
                          >
                            -
                          </button>
                          <span className="border-2 border-[#090b0f] bg-[#153d26] px-2.5 py-0.5 font-pixel text-xs text-[#6bf0a0]">
                            Lv {b.level}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleStepLevel(b, 1)}
                            className="border-2 border-[#090b0f] bg-[#2a3145] px-2 py-0.5 font-pixel text-xs hover:bg-[#3a435e]"
                            aria-label="Increase level"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      {b.x != null && b.z != null && (
                        <p className="mt-2 font-mono-code text-[11px] text-[#70e6d8]">
                          Coords: X {b.x} / Y {b.y ?? "?"} / Z {b.z}
                        </p>
                      )}
                      {b.notes && (
                        <p className="mt-1.5 text-xs text-[#b7c2d9]">{b.notes}</p>
                      )}
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-[#262d40] pt-2.5 text-[11px]">
                      {meta ? (
                        <Link
                          href={`/minecolonies/wiki/${meta.wikiSlug}`}
                          className="font-pixel text-[#5ce0a0] hover:underline"
                        >
                          Wiki Guide →
                        </Link>
                      ) : (
                        <span />
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteBuilding(b.id)}
                        className="text-[#ff9393] hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </PixelPanel>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB: MAP & NBT */}
      {tab === "map" && (
        <div className="space-y-5">
          <div className="grid gap-5 xl:grid-cols-2">
            <NbtImporterPanel colonyId={state.colony.id} onApplied={refreshState} />
            <TerrainUploaderPanel
              colonyId={state.colony.id}
              buildings={state.buildings}
              existingTerrain={state.terrainMap}
              onUpdated={refreshState}
            />
          </div>
          <ColonyMap2D
            colonyId={state.colony.id}
            buildings={state.buildings}
            wikiBuildings={wikiBuildings}
            terrainMap={state.terrainMap}
            workOrders={activeWorkOrders}
            buildingFootprints={state.latestSnapshot?.summary.buildingFootprints}
            claimedChunks={state.latestSnapshot?.summary.claimedChunks}
            raidHistory={state.latestSnapshot?.summary.raidHistory}
            fields={state.latestSnapshot?.summary.fields}
            onRefresh={refreshState}
          />
        </div>
      )}

      {/* TAB: RESEARCH */}
      {tab === "research" && (
        <div className="grid gap-5 lg:grid-cols-2">
          {(["civilian", "technology", "combat", "unlockables"] as const).map(
            (branch) => {
              const nodes = wikiResearch.filter((r) => r.branch === branch);
              const doneInBranch = nodes.filter(
                (n) => researchStatusMap.get(n.id)?.status === "unlocked"
              ).length;

              return (
                <PixelPanel
                  key={branch}
                  title={`${branch.toUpperCase()} TREE`}
                  subtitle={`${doneInBranch} / ${nodes.length} unlocked — click any research to cycle Locked → In Progress → Unlocked`}
                >
                  <div className="space-y-2 p-4">
                    {nodes.map((node) => {
                      const status =
                        researchStatusMap.get(node.id)?.status || "locked";
                      return (
                        <button
                          key={node.id}
                          type="button"
                          onClick={() => handleCycleResearch(node)}
                          className={`pixel-slot block w-full p-3 text-left transition-colors ${
                            status === "unlocked"
                              ? "border-[#2ec26b] bg-[#132b1d]"
                              : status === "in_progress"
                                ? "border-[#e6b83c] bg-[#2e2612]"
                                : "hover:border-[#495473]"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-pixel text-xs text-[#f4f7ff]">
                              {node.name}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {node.unlocksBuilding && (
                                <PixelBadge tone="copper">
                                  {node.unlocksBuilding}
                                </PixelBadge>
                              )}
                              <PixelBadge
                                tone={
                                  status === "unlocked"
                                    ? "emerald"
                                    : status === "in_progress"
                                      ? "gold"
                                      : "stone"
                                }
                              >
                                {status === "unlocked"
                                  ? "Unlocked"
                                  : status === "in_progress"
                                    ? "Researching"
                                    : "Locked"}
                              </PixelBadge>
                            </div>
                          </div>
                          <p className="mt-1 text-xs text-[#98a3bc]">
                            {node.summary}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </PixelPanel>
              );
            }
          )}
          {extraImportedResearch.length > 0 && (
            <PixelPanel
              title="Additional Researches Synced from NBT"
              subtitle="Minor, tier-upgrade, or modpack-specific researches detected in your colony save file."
              className="lg:col-span-2"
            >
              <div className="flex flex-wrap gap-2 p-4">
                {extraImportedResearch.map((r) => (
                  <PixelBadge
                    key={r.id}
                    tone={r.status === "unlocked" ? "emerald" : "gold"}
                  >
                    {r.researchId} ({r.status === "unlocked" ? "Unlocked" : "Researching"})
                  </PixelBadge>
                ))}
              </div>
            </PixelPanel>
          )}
        </div>
      )}

      {/* TAB: GOALS */}
      {tab === "goals" && (
        <div className="space-y-4">
          <PixelPanel variant="stone" title="Add Colony Goal / Bottleneck">
            <form
              onSubmit={handleAddGoal}
              className="flex flex-col gap-3 p-4 sm:flex-row"
            >
              <input
                type="text"
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="e.g. Upgrade Builder to Lv 3, Unlock Hospital, Fix gravel bottleneck..."
                className="pixel-input flex-1 px-3 py-2 text-sm"
              />
              <select
                value={goalPriority}
                onChange={(e) =>
                  setGoalPriority(e.target.value as "low" | "medium" | "high")
                }
                className="pixel-input px-3 py-2 text-xs"
              >
                <option value="high">High Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="low">Low Priority</option>
              </select>
              <PixelButton type="submit" variant="emerald" disabled={busy}>
                + Add Goal
              </PixelButton>
            </form>
          </PixelPanel>

          <PixelPanel title="Colony Goals Checklist">
            <div className="space-y-2 p-4">
              {state.goals.length === 0 ? (
                <p className="text-xs text-[#98a3bc]">
                  No goals yet. Add your next build milestones so MARMOT AI factors
                  them into its advice!
                </p>
              ) : (
                state.goals.map((g) => (
                  <div
                    key={g.id}
                    className="pixel-slot flex items-center justify-between gap-3 p-3"
                  >
                    <label className="flex flex-1 cursor-pointer items-center gap-3">
                      <input
                        type="checkbox"
                        checked={g.completed}
                        onChange={() => handleToggleGoal(g)}
                        className="h-4 w-4 accent-[#2ec26b]"
                      />
                      <span
                        className={`text-sm ${
                          g.completed
                            ? "text-[#6d778c] line-through"
                            : "text-[#eef2fa]"
                        }`}
                      >
                        {g.title}
                      </span>
                    </label>
                    <div className="flex items-center gap-2">
                      <PixelBadge
                        tone={
                          g.priority === "high"
                            ? "redstone"
                            : g.priority === "medium"
                              ? "gold"
                              : "stone"
                        }
                      >
                        {g.priority}
                      </PixelBadge>
                      <button
                        type="button"
                        onClick={() => handleDeleteGoal(g.id)}
                        className="text-xs text-[#ff9393] hover:underline"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </PixelPanel>
        </div>
      )}

      {/* TAB: CITIZENS SNAPSHOT */}
      {tab === "citizens" && (
        <PixelPanel
          title="Citizens Snapshot (Read-Only from NBT)"
          subtitle="Automatically populated whenever you upload a MineColonies .dat save from Campfire Hosting."
        >
          <div className="p-5">
            {!state.latestSnapshot ? (
              <div className="pixel-slot p-6 text-center">
                <PixelIcon name="users" size={32} className="mx-auto" />
                <p className="mt-2 font-pixel text-sm text-[#f7d665]">
                  No NBT Citizen Snapshot Yet
                </p>
                <p className="mt-1 text-xs text-[#98a3bc]">
                  Upload your colony&apos;s <code className="font-mono-code">.dat</code>{" "}
                  file in the <strong>2D Map & NBT Sync</strong> tab to automatically
                  import citizen count, jobs, guards, and happiness without manual entry.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="pixel-slot p-3 text-center">
                    <div className="font-pixel text-xl text-[#6bf0a0]">
                      {state.latestSnapshot.summary.citizenCount}
                    </div>
                    <div className="text-xs text-[#98a3bc]">Total Citizens</div>
                  </div>
                  <div className="pixel-slot p-3 text-center">
                    <div className="font-pixel text-xl text-[#f7d665]">
                      {state.latestSnapshot.summary.averageHappiness != null
                        ? `${state.latestSnapshot.summary.averageHappiness.toFixed(1)}/10`
                        : "—"}
                    </div>
                    <div className="text-xs text-[#98a3bc]">Avg Happiness</div>
                  </div>
                  <div className="pixel-slot p-3 text-center">
                    <div className="font-pixel text-xl text-[#9ec0ff]">
                      {state.latestSnapshot.summary.guardCount}
                    </div>
                    <div className="text-xs text-[#98a3bc]">Guards</div>
                  </div>
                  <div className="pixel-slot p-3 text-center">
                    <div className="font-pixel text-xl text-[#e3b080]">
                      {state.latestSnapshot.summary.unemployedCount}
                    </div>
                    <div className="text-xs text-[#98a3bc]">Unemployed</div>
                  </div>
                </div>

                {state.latestSnapshot.summary.citizens.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                      <input
                        type="search"
                        value={citizenSearch}
                        onChange={(e) => setCitizenSearch(e.target.value)}
                        placeholder="Search citizens by name or job (e.g. Chef, Builder, Knight)..."
                        className="pixel-input w-full px-3 py-2 text-xs sm:max-w-md"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={citizenJobFilter}
                          onChange={(e) => setCitizenJobFilter(e.target.value)}
                          className="pixel-input px-2.5 py-2 text-xs"
                          aria-label="Filter citizens by job"
                        >
                          {citizenJobsInSnapshot.map((job) => (
                            <option key={job} value={job}>
                              {job === "All" ? "All Jobs" : job}
                            </option>
                          ))}
                        </select>
                        <select
                          value={citizenSort}
                          onChange={(e) =>
                            setCitizenSort(
                              e.target.value as
                                | "name"
                                | "job"
                                | "happiness-desc"
                                | "happiness-asc"
                            )
                          }
                          className="pixel-input px-2.5 py-2 text-xs"
                          aria-label="Sort citizens"
                        >
                          <option value="name">Sort: Name</option>
                          <option value="job">Sort: Job</option>
                          <option value="happiness-desc">Sort: Happiness ↓</option>
                          <option value="happiness-asc">Sort: Happiness ↑</option>
                        </select>
                        <PixelBadge tone="stone">
                          {filteredCitizens.length} /{" "}
                          {state.latestSnapshot.summary.citizens.length}
                        </PixelBadge>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse border-2 border-[#262d40] text-left text-xs">
                        <thead>
                          <tr className="bg-[#1c2230] font-pixel text-[#e6b83c]">
                            <th className="border border-[#262d40] px-3 py-2">Name</th>
                            <th className="border border-[#262d40] px-3 py-2">Job</th>
                            <th className="border border-[#262d40] px-3 py-2">
                              Happiness
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredCitizens.length === 0 ? (
                            <tr>
                              <td
                                colSpan={3}
                                className="border border-[#262d40] px-3 py-4 text-center text-[#98a3bc]"
                              >
                                No citizens match your search filter.
                              </td>
                            </tr>
                          ) : (
                            filteredCitizens.map((cit) => (
                              <tr key={cit.id} className="hover:bg-[#1a1f2c]">
                                <td className="border border-[#262d40] px-3 py-1.5 text-[#eef2fa]">
                                  {cit.name}
                                </td>
                                <td className="border border-[#262d40] px-3 py-1.5 text-[#70e6d8]">
                                  {cit.job}
                                </td>
                                <td className="border border-[#262d40] px-3 py-1.5 font-mono-code">
                                  {cit.happiness != null
                                    ? `${cit.happiness.toFixed(1)} / 10`
                                    : "—"}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </PixelPanel>
      )}

      {/* TAB: SETTINGS */}
      {tab === "settings" && (
        <PixelPanel title="Colony Profile & Danger Zone">
          <form onSubmit={handleSaveSettings} className="space-y-4 p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-pixel text-[11px] text-[#c3cde0]">
                  Colony Name
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="pixel-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block font-pixel text-[11px] text-[#c3cde0]">
                  Mayor Name
                </label>
                <input
                  type="text"
                  required
                  value={editOwner}
                  onChange={(e) => setEditOwner(e.target.value)}
                  className="pixel-input w-full px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-pixel text-[11px] text-[#c3cde0]">
                  Style
                </label>
                <select
                  value={editStyle}
                  onChange={(e) => setEditStyle(e.target.value)}
                  className="pixel-input w-full px-3 py-2 text-sm"
                >
                  {wikiStyles.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.source})
                    </option>
                  ))}
                </select>
              </div>
              {editStyle === "custom" && (
                <div>
                  <label className="mb-1 block font-pixel text-[11px] text-[#c3cde0]">
                    Custom Style Name
                  </label>
                  <input
                    type="text"
                    value={editCustomStyle}
                    onChange={(e) => setEditCustomStyle(e.target.value)}
                    className="pixel-input w-full px-3 py-2 text-sm"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block font-pixel text-[11px] text-[#c3cde0]">
                Colony Summary & Notes
              </label>
              <textarea
                rows={4}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="pixel-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <PixelButton
                type="button"
                variant="danger"
                size="sm"
                onClick={handleDeleteColony}
              >
                Delete Colony
              </PixelButton>
              <PixelButton type="submit" variant="emerald" disabled={busy}>
                Save Changes
              </PixelButton>
            </div>
          </form>
        </PixelPanel>
      )}
    </div>
  );
}
