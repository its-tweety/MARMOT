"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { PixelPanel } from "@/components/pixel-ui/pixel-panel";
import { PixelButton } from "@/components/pixel-ui/pixel-button";
import { PixelBadge } from "@/components/pixel-ui/pixel-badge";
import { PixelIcon } from "@/components/pixel-ui/pixel-icons";
import type { ColonyFullState } from "@/core/types";
import {
  DEFAULT_COLONY_FOOD_PANTRY,
  type AnalyzedFoodOption,
  type ColonyFoodPantry,
  type FoodCatalog,
  type FoodItem,
} from "../types";
import { analyzeColonyFood } from "../solver";
import {
  BiomesAndMechanicsTab,
  FoodCodexTab,
  formatBiomeTagShort,
  tierBadgeTone,
} from "./food-codex-and-biomes";

export interface ColonyFoodBundle {
  state: ColonyFullState;
  pantry: ColonyFoodPantry;
}

type FoodTab = "planner" | "unlocks" | "biomes" | "codex";

export function FoodPlannerClient({
  catalog,
  colonies,
  initialColonyId,
}: {
  catalog: FoodCatalog;
  colonies: ColonyFoodBundle[];
  initialColonyId: string;
}) {
  const [selectedColonyId, setSelectedColonyId] = useState<string>(
    initialColonyId || colonies[0]?.state.colony.id || ""
  );
  const [pantriesByColony, setPantriesByColony] = useState<
    Record<string, ColonyFoodPantry>
  >(() =>
    Object.fromEntries(
      colonies.map((c) => [c.state.colony.id, c.pantry || DEFAULT_COLONY_FOOD_PANTRY])
    )
  );
  const [tab, setTab] = useState<FoodTab>("planner");
  const [overrideHomeLevel, setOverrideHomeLevel] = useState<number | null>(null);
  const [savingPantry, setSavingPantry] = useState(false);
  const [pantryFeedback, setPantryFeedback] = useState<string | null>(null);

  // Filters inside Planner tab
  const [recipeSearch, setRecipeSearch] = useState("");
  const [tierFilter, setTierFilter] = useState<string>("all");
  const [crafterFilter, setCrafterFilter] = useState<string>("all");
  const [onlyBuildingReady, setOnlyBuildingReady] = useState(false);
  const [expandedRecipeId, setExpandedRecipeId] = useState<string | null>(null);

  // Manual pantry picker search
  const [pantryOpen, setPantryOpen] = useState(false);
  const [pantrySearch, setPantrySearch] = useState("");

  const activeBundle = useMemo(
    () =>
      colonies.find((c) => c.state.colony.id === selectedColonyId) ||
      colonies[0] ||
      null,
    [colonies, selectedColonyId]
  );

  const activePantry: ColonyFoodPantry = useMemo(() => {
    if (!activeBundle) return DEFAULT_COLONY_FOOD_PANTRY;
    return (
      pantriesByColony[activeBundle.state.colony.id] || DEFAULT_COLONY_FOOD_PANTRY
    );
  }, [activeBundle, pantriesByColony]);

  // 100% algorithmic, deterministic analysis — runs in < 5 ms with zero AI calls!
  const analysis = useMemo(() => {
    if (!activeBundle) return null;
    return analyzeColonyFood(
      activeBundle.state,
      activePantry,
      catalog,
      overrideHomeLevel ?? undefined
    );
  }, [activeBundle, activePantry, catalog, overrideHomeLevel]);

  // Selectable manual pantry items (crops, animal products, plantation, ingredients & vanilla foods)
  const pantryCatalogGroups = useMemo(() => {
    const q = pantrySearch.trim().toLowerCase();
    const eligible = catalog.items.filter(
      (item) =>
        !item.isContainer &&
        !item.isExcludedFood &&
        (item.category === "crop" ||
          item.category === "animal_product" ||
          item.category === "plantation" ||
          item.category === "ingredient" ||
          item.category === "vanilla_food") &&
        (!q ||
          item.name.toLowerCase().includes(q) ||
          item.id.toLowerCase().includes(q) ||
          (item.cropPreferredBiome?.toLowerCase().includes(q) ?? false))
    );

    const groups: Array<{ label: string; items: FoodItem[] }> = [
      {
        label: "MineColonies & Vanilla Crops",
        items: eligible.filter((i) => i.category === "crop"),
      },
      {
        label: "Animal Products, Meat & Fish",
        items: eligible.filter((i) => i.category === "animal_product"),
      },
      {
        label: "Plantation, Wild & Sugar",
        items: eligible.filter(
          (i) => i.category === "plantation" || i.id === "minecraft:sugar"
        ),
      },
      {
        label: "Processed Ingredients & Dairy",
        items: eligible.filter(
          (i) => i.category === "ingredient" && i.id !== "minecraft:sugar"
        ),
      },
      {
        label: "Vanilla Ready Foods",
        items: eligible.filter((i) => i.category === "vanilla_food"),
      },
    ];
    return groups.filter((g) => g.items.length > 0);
  }, [catalog.items, pantrySearch]);

  async function savePantry(colonyId: string, next: ColonyFoodPantry) {
    setPantriesByColony((prev) => ({ ...prev, [colonyId]: next }));
    setSavingPantry(true);
    setPantryFeedback(null);
    try {
      const res = await fetch("/api/minecolonies-food/pantry", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          colonyId,
          manualIngredients: next.manualIngredients,
          assumeContainersAndWater: next.assumeContainersAndWater,
        }),
      });
      if (!res.ok) {
        setPantryFeedback("Failed to persist pantry changes.");
      }
    } finally {
      setSavingPantry(false);
    }
  }

  function handleToggleManualIngredient(itemId: string) {
    if (!activeBundle) return;
    const cid = activeBundle.state.colony.id;
    const set = new Set(activePantry.manualIngredients);
    if (set.has(itemId)) set.delete(itemId);
    else set.add(itemId);
    void savePantry(cid, {
      ...activePantry,
      manualIngredients: Array.from(set),
    });
  }

  function handleToggleContainers() {
    if (!activeBundle) return;
    const cid = activeBundle.state.colony.id;
    void savePantry(cid, {
      ...activePantry,
      assumeContainersAndWater: !activePantry.assumeContainersAndWater,
    });
  }

  function handleClearManualPantry() {
    if (!activeBundle) return;
    const cid = activeBundle.state.colony.id;
    void savePantry(cid, { ...activePantry, manualIngredients: [] });
  }

  const filteredCraftable = useMemo(() => {
    if (!analysis) return [];
    const q = recipeSearch.trim().toLowerCase();
    return analysis.craftableFoods.filter((f) => {
      if (tierFilter !== "all" && String(f.item.tier) !== tierFilter) return false;
      if (crafterFilter !== "all" && f.recipe?.crafter !== crafterFilter) {
        return false;
      }
      if (onlyBuildingReady && !f.buildingReady) return false;
      if (!q) return true;
      return (
        f.item.name.toLowerCase().includes(q) ||
        f.item.id.toLowerCase().includes(q) ||
        (f.recipe?.crafterLabel.toLowerCase().includes(q) ?? false) ||
        f.derivationChain.some((s) =>
          s.inputs.some((i) => i.name.toLowerCase().includes(q))
        )
      );
    });
  }, [analysis, recipeSearch, tierFilter, crafterFilter, onlyBuildingReady]);

  const itemMap = useMemo(
    () => new Map(catalog.items.map((i) => [i.id, i])),
    [catalog.items]
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <PixelPanel variant="oak" className="p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <PixelIcon name="wheat" size={34} className="mt-0.5 shrink-0" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-pixel text-2xl text-[#f7d665]">
                  MineColonies Food Planner
                </h1>
                <PixelBadge tone="gold">100% Algorithmic</PixelBadge>
                <PixelBadge tone="emerald">MC 1.21 Source Data</PixelBadge>
              </div>
              <p className="mt-1 text-xs text-[#e3d2be]">
                Deterministic multi-step recipe solver ({catalog.items.length} items,{" "}
                {catalog.recipes.length} recipes, 4 crop biome climates). Auto-detects
                your colony&apos;s fields, herders, and crafting huts — plus your
                personal storage pantry.
              </p>
            </div>
          </div>

          {colonies.length > 0 && activeBundle && analysis && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={activeBundle.state.colony.id}
                onChange={(e) => {
                  setSelectedColonyId(e.target.value);
                  setOverrideHomeLevel(null);
                }}
                className="pixel-input px-3 py-1.5 text-xs"
                aria-label="Select colony"
              >
                {colonies.map((c) => (
                  <option key={c.state.colony.id} value={c.state.colony.id}>
                    Colony: {c.state.colony.name} ({c.state.colony.ownerName})
                  </option>
                ))}
              </select>

              <select
                value={overrideHomeLevel ?? "auto"}
                onChange={(e) =>
                  setOverrideHomeLevel(
                    e.target.value === "auto" ? null : Number(e.target.value)
                  )
                }
                className="pixel-input px-3 py-1.5 text-xs"
                aria-label="Target residence level"
              >
                <option value="auto">
                  Residence Target: Auto (Lv {analysis.maxResidenceLevel})
                </option>
                {[1, 2, 3, 4, 5].map((lv) => (
                  <option key={lv} value={lv}>
                    Simulate Residence Lv {lv}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </PixelPanel>

      {/* Module Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {(
            [
              {
                id: "planner",
                label: analysis
                  ? `Colony Menu & Recipes (${analysis.craftableFoods.length})`
                  : "Colony Menu & Recipes",
              },
              {
                id: "unlocks",
                label: analysis
                  ? `Best Unlocks & Missing 1–2 (${analysis.almostCraftableFoods.length})`
                  : "Best Unlocks",
              },
              { id: "biomes", label: "Biomes & Crops Guide" },
              { id: "codex", label: `Full Food Codex (${catalog.items.length})` },
            ] as Array<{ id: FoodTab; label: string }>
          ).map((t) => (
            <PixelButton
              key={t.id}
              size="sm"
              variant={tab === t.id ? "gold" : "stone"}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </PixelButton>
          ))}
        </div>

        {activeBundle && (
          <label className="flex cursor-pointer items-center gap-2 border-2 border-[#2a3145] bg-[#141824] px-2.5 py-1.5 text-xs text-[#dce3f2]">
            <input
              type="checkbox"
              checked={activePantry.assumeContainersAndWater}
              onChange={handleToggleContainers}
              className="accent-[#e6b83c]"
            />
            <span>Assume Bowls, Bottles &amp; Water available</span>
          </label>
        )}
      </div>

      {/* Empty State if No Colonies */}
      {!analysis && (tab === "planner" || tab === "unlocks") && (
        <PixelPanel className="p-8 text-center">
          <p className="font-pixel text-sm text-[#f7d665]">
            No Colony Registered Yet
          </p>
          <p className="mt-1.5 text-xs text-[#98a3bc]">
            Create a colony and sync your <code className="font-mono-code">colony1.dat</code>{" "}
            in the MineColonies module to analyze its farms and herders, or explore
            the <strong>Biomes &amp; Crops Guide</strong> and{" "}
            <strong>Full Food Codex</strong> tabs right away.
          </p>
          <div className="mt-4">
            <Link href="/minecolonies">
              <PixelButton variant="emerald" size="sm">
                Go to Colonies →
              </PixelButton>
            </Link>
          </div>
        </PixelPanel>
      )}

      {/* TAB 1: COLONY MENU & CRAFTABLE RECIPES */}
      {tab === "planner" && analysis && activeBundle && (
        <div className="space-y-6">
          {/* Recommended Colony Menu Hero Card */}
          <PixelPanel
            variant="stone"
            title={`Recommended Menu for ${analysis.colonyName} (Residence Lv ${analysis.recommendedMenu.targetHomeLevel})`}
            subtitle="Optimizes MineColonies 1.21 food diversity, 2x saturation quality meals, and Tier 3 +2.0 Great Food happiness bonus."
            headerRight={
              <PixelBadge
                tone={
                  analysis.recommendedMenu.status === "optimal"
                    ? "emerald"
                    : analysis.recommendedMenu.status === "good"
                      ? "gold"
                      : "redstone"
                }
              >
                {analysis.recommendedMenu.status === "optimal"
                  ? "Optimal Menu"
                  : analysis.recommendedMenu.status === "good"
                    ? "Good Menu"
                    : "Needs More Variety / Meals"}
              </PixelBadge>
            }
          >
            <div className="space-y-4 p-4">
              {/* Metrics Strip */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="pixel-slot p-3 text-center">
                  <div className="font-pixel text-lg text-[#6bf0a0]">
                    {analysis.recommendedMenu.diversityCount} /{" "}
                    {analysis.recommendedMenu.minDiversityRequired}
                  </div>
                  <div className="text-[11px] text-[#98a3bc]">
                    Distinct Foods (Min Diversity)
                  </div>
                </div>
                <div className="pixel-slot p-3 text-center">
                  <div className="font-pixel text-lg text-[#d8b4fe]">
                    {analysis.recommendedMenu.qualityCount} /{" "}
                    {analysis.recommendedMenu.minQualityRequired}
                  </div>
                  <div className="text-[11px] text-[#98a3bc]">
                    MineColonies Meals (2x Sat)
                  </div>
                </div>
                <div className="pixel-slot p-3 text-center">
                  <div
                    className={`font-pixel text-lg ${
                      analysis.recommendedMenu.hasTier3Bonus
                        ? "text-[#f7d665]"
                        : "text-[#98a3bc]"
                    }`}
                  >
                    {analysis.recommendedMenu.hasTier3Bonus
                      ? "+2.0 Active"
                      : "Not Yet"}
                  </div>
                  <div className="text-[11px] text-[#98a3bc]">
                    Tier 3 &ldquo;Great Food&rdquo; Bonus
                  </div>
                </div>
                <div className="pixel-slot p-3 text-center">
                  <div className="font-pixel text-lg text-[#70e6d8]">
                    {analysis.recommendedMenu.predictedDiseaseMultiplier}x
                  </div>
                  <div className="text-[11px] text-[#98a3bc]">
                    Predicted Disease Risk
                  </div>
                </div>
              </div>

              {/* Algorithmic Advice Bullets */}
              <ul className="space-y-1 text-xs text-[#dce3f2]">
                {analysis.recommendedMenu.summaryNotes.map((note, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-[#f7d665]">▸</span>
                    <span>{note}</span>
                  </li>
                ))}
              </ul>

              {/* Top Menu Cards */}
              {analysis.recommendedMenu.selectedFoods.length > 0 ? (
                <div>
                  <p className="mb-2 font-pixel text-[10px] uppercase tracking-wider text-[#98a3bc]">
                    Best Foods to Put on Your Restaurant Menu Right Now
                  </p>
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {analysis.recommendedMenu.selectedFoods.map((opt) => (
                      <div
                        key={opt.item.id}
                        className={`pixel-slot p-3 ${
                          opt.item.tier === 3
                            ? "border-[#e6b83c]"
                            : opt.buildingReady
                              ? "border-[#2ec26b]/70"
                              : ""
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-pixel text-xs text-[#f4f7ff]">
                            {opt.item.name}
                          </span>
                          <PixelBadge tone={tierBadgeTone(opt.item.tier)}>
                            {opt.item.tier > 0 ? `Tier ${opt.item.tier}` : "Vanilla"}
                          </PixelBadge>
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          <PixelBadge tone="emerald">
                            Nutr {opt.item.nutrition} · Sat {opt.effectiveSaturation}
                          </PixelBadge>
                          {opt.recipe && (
                            <PixelBadge
                              tone={opt.buildingReady ? "lapis" : "redstone"}
                            >
                              {opt.recipe.crafterLabel} Lv{" "}
                              {opt.recipe.minBuildingLevel}
                            </PixelBadge>
                          )}
                        </div>
                        {opt.buildingBlockers.length > 0 && (
                          <p className="mt-1.5 text-[11px] text-[#ffb0b0]">
                            {opt.buildingBlockers[0]}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#f7d665]">
                  No eligible foods detected yet. Sync your colony NBT file (with
                  Farm fields/herders) or add ingredients from your personal chests
                  below!
                </p>
              )}
            </div>
          </PixelPanel>

          {/* Colony Detected Sources & Manual Storage Pantry */}
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Detected Crops, Herders & Derivatives */}
            <PixelPanel
              title="Detected Colony Farms, Herders & Derivatives"
              subtitle="Automatically read from your synced colony buildings and planted farm fields."
              headerRight={
                <Link href={`/minecolonies/colonies/${activeBundle.state.colony.id}`}>
                  <PixelButton size="sm" variant="stone">
                    Open Colony →
                  </PixelButton>
                </Link>
              }
            >
              <div className="space-y-4 p-4 text-xs">
                <div>
                  <p className="mb-1.5 font-pixel text-[10px] uppercase text-[#98a3bc]">
                    Planted Farm Fields ({analysis.detectedFields.length})
                  </p>
                  {analysis.detectedFields.length === 0 ? (
                    <p className="text-[#7f8ba6]">
                      No planted fields detected in latest NBT snapshot.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {analysis.detectedFields.map((f) => (
                        <PixelBadge key={f.cropLabel} tone="emerald">
                          {f.cropLabel} ×{f.count} ({f.stage})
                        </PixelBadge>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <p className="mb-1.5 font-pixel text-[10px] uppercase text-[#98a3bc]">
                    Food Huts &amp; Crafters ({analysis.colonyBuildings.length})
                  </p>
                  {analysis.colonyBuildings.length === 0 ? (
                    <p className="text-[#7f8ba6]">
                      No food huts tracked in this colony yet.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {analysis.colonyBuildings.map((b) => (
                        <PixelBadge key={b.buildingType} tone="copper">
                          {b.label} Lv {b.maxLevel}
                          {b.count > 1 ? ` (×${b.count})` : ""}
                        </PixelBadge>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <p className="mb-1.5 font-pixel text-[10px] uppercase text-[#98a3bc]">
                    Auto-Derived Intermediates ({analysis.derivedIngredients.length})
                  </p>
                  {analysis.derivedIngredients.length === 0 ? (
                    <p className="text-[#7f8ba6]">
                      No intermediate derivatives (like Raw Noodle, Butter, Soy Milk,
                      Doughs) unlocked yet.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {analysis.derivedIngredients.map((d) => (
                        <PixelBadge key={d.itemId} tone="lapis">
                          {d.name} ({d.sourceLabel})
                        </PixelBadge>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </PixelPanel>

            {/* Personal Storage Pantry (Manual Ingredients) */}
            <PixelPanel
              title={`Personal Storage Pantry (${activePantry.manualIngredients.length} Manual)`}
              subtitle="Add ingredients you already have in your own chests/storage (even if no colony hut produces them)."
              headerRight={
                <div className="flex gap-1.5">
                  {activePantry.manualIngredients.length > 0 && (
                    <PixelButton
                      size="sm"
                      variant="danger"
                      onClick={handleClearManualPantry}
                    >
                      Clear
                    </PixelButton>
                  )}
                  <PixelButton
                    size="sm"
                    variant={pantryOpen ? "gold" : "emerald"}
                    onClick={() => setPantryOpen((o) => !o)}
                  >
                    {pantryOpen ? "Hide Picker" : "+ Add Ingredients"}
                  </PixelButton>
                </div>
              }
            >
              <div className="space-y-3 p-4">
                {activePantry.manualIngredients.length === 0 ? (
                  <p className="text-xs text-[#98a3bc]">
                    No manual storage ingredients added yet. Click{" "}
                    <strong>+ Add Ingredients</strong> to include items from your
                    personal chests (e.g. Milk, Wheat, Garlic, Tomato, Eggs, Rice).
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {activePantry.manualIngredients.map((id) => {
                      const item = itemMap.get(id);
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => handleToggleManualIngredient(id)}
                          className="inline-flex items-center gap-1.5 border-2 border-[#e6b83c] bg-[#332912] px-2 py-1 font-pixel text-[10px] text-[#fae087] hover:border-[#d94c4c]"
                          title="Click to remove from manual pantry"
                        >
                          <span>{item?.name || id}</span>
                          <span className="text-[#ff9393]">✕</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {(savingPantry || pantryFeedback) && (
                  <p className="font-mono-code text-[10px] text-[#70e6d8]">
                    {savingPantry ? "Saving pantry..." : pantryFeedback}
                  </p>
                )}

                {pantryOpen && (
                  <div className="space-y-3 border-t-2 border-[#262d40] pt-3">
                    <input
                      type="search"
                      value={pantrySearch}
                      onChange={(e) => setPantrySearch(e.target.value)}
                      placeholder="Filter ingredients (e.g. Milk, Garlic, Rice, Egg, Butter, Wheat)..."
                      className="pixel-input w-full px-3 py-1.5 text-xs"
                    />
                    <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
                      {pantryCatalogGroups.map((grp) => (
                        <div key={grp.label}>
                          <p className="mb-1.5 font-pixel text-[10px] uppercase text-[#98a3bc]">
                            {grp.label}
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {grp.items.map((item) => {
                              const selected =
                                activePantry.manualIngredients.includes(item.id);
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() =>
                                    handleToggleManualIngredient(item.id)
                                  }
                                  className={`border-2 px-2 py-1 text-[11px] transition-colors ${
                                    selected
                                      ? "border-[#2ec26b] bg-[#143622] text-[#8ef5b8]"
                                      : "border-[#262d40] bg-[#131722] text-[#c3cde0] hover:border-[#556080]"
                                  }`}
                                >
                                  {selected ? "✓ " : "+ "}
                                  {item.name}
                                  {item.cropBiomeTag
                                    ? ` · ${formatBiomeTagShort(item.cropBiomeTag).replace(" Biomes", "")}`
                                    : ""}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </PixelPanel>
          </div>

          {/* All Craftable Foods List (Sorted by Tier DESC) */}
          <PixelPanel
            title={`Craftable Foods with Available Ingredients (${filteredCraftable.length})`}
            subtitle="Includes multi-step derivative chains (e.g. Durum → Raw Noodle → Pasta/Ramen, Milk → Butter → Cheese). Sorted by Tier 3 → Tier 2 → Tier 1."
          >
            <div className="space-y-4 p-4">
              {/* Filter Bar */}
              <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
                <input
                  type="search"
                  value={recipeSearch}
                  onChange={(e) => setRecipeSearch(e.target.value)}
                  placeholder="Search craftable recipes by name, ingredient, or crafter..."
                  className="pixel-input w-full px-3 py-2 text-xs lg:max-w-md"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={tierFilter}
                    onChange={(e) => setTierFilter(e.target.value)}
                    className="pixel-input px-2.5 py-2 text-xs"
                  >
                    <option value="all">All Tiers</option>
                    <option value="3">Tier 3 Only</option>
                    <option value="2">Tier 2 Only</option>
                    <option value="1">Tier 1 Only</option>
                    <option value="0">Vanilla Foods</option>
                  </select>
                  <select
                    value={crafterFilter}
                    onChange={(e) => setCrafterFilter(e.target.value)}
                    className="pixel-input px-2.5 py-2 text-xs"
                  >
                    <option value="all">All Crafters</option>
                    <option value="kitchen">Cookery (Chef&apos;s Kitchen)</option>
                    <option value="baker">Bakery</option>
                    <option value="cook">Restaurant</option>
                  </select>
                  <label className="flex cursor-pointer items-center gap-1.5 border-2 border-[#2a3145] bg-[#141824] px-2.5 py-1.5 text-xs text-[#6bf0a0]">
                    <input
                      type="checkbox"
                      checked={onlyBuildingReady}
                      onChange={(e) => setOnlyBuildingReady(e.target.checked)}
                      className="accent-[#2ec26b]"
                    />
                    <span className="font-pixel text-[10px]">
                      Hut Ready Only
                    </span>
                  </label>
                </div>
              </div>

              {filteredCraftable.length === 0 ? (
                <div className="pixel-slot p-6 text-center text-xs text-[#98a3bc]">
                  No craftable foods match your current filters. Try unchecking
                  &ldquo;Hut Ready Only&rdquo; or adding ingredients in the Personal
                  Storage Pantry above.
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredCraftable.map((opt) => (
                    <CraftableFoodCard
                      key={opt.item.id}
                      opt={opt}
                      expanded={expandedRecipeId === opt.item.id}
                      onToggle={() =>
                        setExpandedRecipeId(
                          expandedRecipeId === opt.item.id ? null : opt.item.id
                        )
                      }
                    />
                  ))}
                </div>
              )}
            </div>
          </PixelPanel>
        </div>
      )}

      {/* TAB 2: BEST UNLOCKS & ALMOST CRAFTABLE */}
      {tab === "unlocks" && analysis && activeBundle && (
        <div className="space-y-6">
          {/* Top Single-Ingredient Unlock Leaderboard */}
          <PixelPanel
            variant="oak"
            title="Highest-Impact Single Ingredients to Add Next"
            subtitle="Simulated algorithmically: adding just ONE of these items (via a new farm field, animal herder, or personal chest) unlocks the most high-tier recipes."
          >
            <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
              {analysis.topUnlockSuggestions.map((sug, idx) => (
                <div key={sug.itemId} className="pixel-slot flex flex-col justify-between p-3.5">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-pixel text-[10px] text-[#98a3bc]">
                          #{idx + 1} UNLOCK
                        </span>
                        <h3 className="font-pixel text-sm text-[#f7d665]">
                          {sug.name}
                        </h3>
                      </div>
                      <PixelBadge tone="emerald">
                        +{sug.unlockedCount} foods
                      </PixelBadge>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1">
                      {sug.unlockedTier3 > 0 && (
                        <PixelBadge tone="gold">
                          +{sug.unlockedTier3} Tier 3
                        </PixelBadge>
                      )}
                      {sug.unlockedTier2 > 0 && (
                        <PixelBadge tone="amethyst">
                          +{sug.unlockedTier2} Tier 2
                        </PixelBadge>
                      )}
                      {sug.unlockedTier1 > 0 && (
                        <PixelBadge tone="emerald">
                          +{sug.unlockedTier1} Tier 1
                        </PixelBadge>
                      )}
                      {sug.cropBiomeTag && (
                        <PixelBadge tone="lapis">
                          {formatBiomeTagShort(sug.cropBiomeTag)}
                        </PixelBadge>
                      )}
                    </div>

                    <p className="mt-2 text-[11px] text-[#c3cde0]">
                      Source:{" "}
                      <strong className="text-white">
                        {sug.producedBy.length > 0
                          ? sug.producedBy.join(", ")
                          : sug.cropPreferredBiome || "Forage / Chest"}
                      </strong>
                    </p>
                    <p className="mt-1 text-[11px] text-[#98a3bc]">
                      Unlocks: {sug.topUnlockedNames.join(", ")}
                    </p>
                  </div>

                  <div className="mt-3 pt-2 border-t border-[#262d40]">
                    <PixelButton
                      size="sm"
                      variant="emerald"
                      className="w-full"
                      onClick={() => handleToggleManualIngredient(sug.itemId)}
                    >
                      + Add {sug.name} to Pantry
                    </PixelButton>
                  </div>
                </div>
              ))}
            </div>
          </PixelPanel>

          {/* Almost Craftable Recipes (Missing 1-2 Ingredients) */}
          <PixelPanel
            title={`Almost Craftable Foods — Missing 1–2 Base Ingredients (${analysis.almostCraftableFoods.length})`}
            subtitle="Sorted by Tier. Click any missing ingredient badge to add it straight to your Personal Storage Pantry."
          >
            <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
              {analysis.almostCraftableFoods.map((opt) => (
                <div key={opt.item.id} className="pixel-slot p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-pixel text-xs text-[#f4f7ff]">
                      {opt.item.name}
                    </span>
                    <PixelBadge tone={tierBadgeTone(opt.item.tier)}>
                      {opt.item.tier > 0 ? `Tier ${opt.item.tier}` : "Vanilla"}
                    </PixelBadge>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    <PixelBadge tone="emerald">
                      Nutr {opt.item.nutrition} · Sat {opt.effectiveSaturation}
                    </PixelBadge>
                    {opt.recipe && (
                      <PixelBadge
                        tone={opt.buildingReady ? "lapis" : "stone"}
                      >
                        {opt.recipe.crafterLabel} Lv {opt.recipe.minBuildingLevel}
                      </PixelBadge>
                    )}
                  </div>

                  <div className="mt-2.5 space-y-1">
                    <p className="font-pixel text-[10px] text-[#ff9393]">
                      Missing ({opt.missingBaseIngredients.length}):
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {opt.missingBaseIngredients.map((m) => (
                        <button
                          key={m.itemId}
                          type="button"
                          onClick={() => handleToggleManualIngredient(m.itemId)}
                          className="border border-[#d94c4c] bg-[#3b1515] px-2 py-0.5 text-[11px] text-[#ffb0b0] hover:border-[#2ec26b] hover:bg-[#143622] hover:text-[#8ef5b8]"
                          title="Click to add to your manual storage pantry"
                        >
                          + {m.name}
                          {m.cropBiomeTag
                            ? ` (${formatBiomeTagShort(m.cropBiomeTag).replace(" Biomes", "")})`
                            : ""}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </PixelPanel>
        </div>
      )}

      {/* TAB 3: BIOMES & CROPS GUIDE */}
      {tab === "biomes" && <BiomesAndMechanicsTab catalog={catalog} />}

      {/* TAB 4: FULL FOOD CODEX */}
      {tab === "codex" && <FoodCodexTab catalog={catalog} />}
    </div>
  );
}

function CraftableFoodCard({
  opt,
  expanded,
  onToggle,
}: {
  opt: AnalyzedFoodOption;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <div
      className={`pixel-slot flex flex-col justify-between p-3.5 transition-colors ${
        expanded
          ? "border-[#e6b83c]"
          : opt.item.tier === 3 && opt.buildingReady
            ? "border-[#e6b83c]/60"
            : ""
      }`}
    >
      <button type="button" onClick={onToggle} className="w-full text-left">
        <div className="flex items-start justify-between gap-2">
          <span className="font-pixel text-xs text-[#f4f7ff]">
            {opt.item.name}
          </span>
          <div className="flex flex-wrap gap-1">
            <PixelBadge tone={tierBadgeTone(opt.item.tier)}>
              {opt.item.tier > 0 ? `Tier ${opt.item.tier}` : "Vanilla"}
            </PixelBadge>
            <PixelBadge tone={opt.buildingReady ? "emerald" : "gold"}>
              {opt.buildingReady ? "Ready" : "Upgrade Hut"}
            </PixelBadge>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap gap-1">
          <PixelBadge tone="stone">
            Nutr {opt.item.nutrition} · Sat {opt.effectiveSaturation}
            {opt.item.isMinecoloniesFood ? " (2x)" : ""}
          </PixelBadge>
          {opt.recipe ? (
            <PixelBadge tone="copper">
              {opt.recipe.crafterLabel} Lv {opt.recipe.minBuildingLevel}
            </PixelBadge>
          ) : (
            <PixelBadge tone="emerald">Direct Produce</PixelBadge>
          )}
          {opt.derivationChain.length > 1 && (
            <PixelBadge tone="lapis">
              {opt.derivationChain.length}-Step Chain
            </PixelBadge>
          )}
          {opt.requiredBiomeTags.map((tag) => (
            <PixelBadge key={tag} tone="stone">
              {formatBiomeTagShort(tag)}
            </PixelBadge>
          ))}
        </div>

        {!opt.meetsHomeLevel && (
          <p className="mt-1.5 text-[11px] text-[#f7d665]">
            Below nutrition minimum for target Residence level.
          </p>
        )}
        {opt.buildingBlockers.length > 0 && (
          <p className="mt-1.5 text-[11px] text-[#ffb0b0]">
            {opt.buildingBlockers.join(" · ")}
          </p>
        )}
      </button>

      {expanded && (
        <div className="mt-3 space-y-2 border-t border-[#262d40] pt-2.5 text-[11px]">
          {opt.derivationChain.length === 0 ? (
            <p className="text-[#6bf0a0]">
              Directly available from your colony or storage pantry — no crafting
              required!
            </p>
          ) : (
            <div className="space-y-1.5">
              <p className="font-pixel text-[10px] text-[#f7d665]">
                Crafting &amp; Derivative Chain:
              </p>
              {opt.derivationChain.map((step, idx) => (
                <div
                  key={step.recipeId}
                  className="border border-[#262d40] bg-[#121621] p-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="font-pixel text-[10px] text-[#6bf0a0]">
                      Step {idx + 1}: {step.outputName}
                    </span>
                    <span
                      className={`font-mono-code text-[10px] ${
                        step.buildingReady ? "text-[#70e6d8]" : "text-[#ffb0b0]"
                      }`}
                    >
                      {step.crafterLabel} Lv {step.minBuildingLevel}
                    </span>
                  </div>
                  <p className="mt-1 text-[#c3cde0]">
                    {step.inputs
                      .map(
                        (i) =>
                          `${i.count}× ${i.name}${i.isContainer ? " (container)" : ""}`
                      )
                      .join(" + ")}
                  </p>
                  {step.buildingNote && (
                    <p className="mt-0.5 text-[10px] text-[#ffb0b0]">
                      {step.buildingNote}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
