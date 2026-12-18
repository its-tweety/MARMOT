"use client";

import React, { useMemo, useState } from "react";
import { PixelPanel } from "@/components/pixel-ui/pixel-panel";
import { PixelBadge } from "@/components/pixel-ui/pixel-badge";
import type { FoodCatalog, FoodItem, FoodRecipe } from "../types";
import { computeEffectiveSaturation } from "../solver";

export function tierBadgeTone(
  tier: number
): "gold" | "amethyst" | "emerald" | "stone" {
  if (tier === 3) return "gold";
  if (tier === 2) return "amethyst";
  if (tier === 1) return "emerald";
  return "stone";
}

export function formatBiomeTagShort(tag: string | null): string {
  if (!tag) return "Any Biome";
  if (tag.includes("cold")) return "Cold Biomes";
  if (tag.includes("dry")) return "Dry Biomes";
  if (tag.includes("humid")) return "Humid Biomes";
  if (tag.includes("temperate")) return "Temperate Biomes";
  return tag.replace(/^minecolonies:/, "");
}

export function BiomesAndMechanicsTab({ catalog }: { catalog: FoodCatalog }) {
  const itemMap = useMemo(
    () => new Map(catalog.items.map((i) => [i.id, i])),
    [catalog.items]
  );

  const universalCrops = useMemo(
    () =>
      catalog.items.filter(
        (i) => i.category === "crop" && !i.cropBiomeTag && i.id.startsWith("minecolonies:")
      ),
    [catalog.items]
  );

  return (
    <div className="space-y-6">
      {/* Any-Biome MineColonies Crops */}
      <PixelPanel
        variant="stone"
        title="Universal MineColonies Crops (Grow in Any Biome)"
        subtitle="These 5 MineColonies crops drop from Short/Tall Grass and grow on MineColonies Farmland in every biome."
      >
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          {universalCrops.map((crop) => (
            <div key={crop.id} className="pixel-slot p-3">
              <div className="flex items-center justify-between gap-1">
                <span className="font-pixel text-xs text-[#6bf0a0]">
                  {crop.name}
                </span>
                <PixelBadge tone="emerald">Any</PixelBadge>
              </div>
              <p className="mt-1.5 text-[11px] text-[#98a3bc]">
                Drops:{" "}
                {crop.cropDroppedFrom
                  .map((b) => b.replace("minecraft:", "").replace(/_/g, " "))
                  .join(", ") || "Grass"}
              </p>
            </div>
          ))}
        </div>
      </PixelPanel>

      {/* 4 Climate-Restricted Biome Tags */}
      <div className="grid gap-4 lg:grid-cols-2">
        {catalog.biomeTags.map((bt) => {
          const crops = bt.crops
            .map((id) => itemMap.get(id))
            .filter((x): x is FoodItem => Boolean(x));
          const tone = bt.id.includes("cold")
            ? "lapis"
            : bt.id.includes("dry")
              ? "copper"
              : bt.id.includes("humid")
                ? "emerald"
                : "gold";

          return (
            <PixelPanel
              key={bt.id}
              variant="stone"
              title={bt.name}
              subtitle={bt.tooltip}
              headerRight={<PixelBadge tone={tone}>{crops.length} Crops</PixelBadge>}
            >
              <div className="space-y-3 p-4">
                <div className="space-y-2">
                  {crops.map((crop) => (
                    <div key={crop.id} className="pixel-slot p-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-pixel text-xs text-[#f7d665]">
                          {crop.name}
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {crop.cropFarmland === "flooded_farmland" && (
                            <PixelBadge tone="lapis">Flooded Farmland</PixelBadge>
                          )}
                          <PixelBadge tone="stone">Farmer Crop</PixelBadge>
                        </div>
                      </div>
                      <p className="mt-1 text-[11px] text-[#b7c2d9]">
                        Drops from:{" "}
                        <strong>
                          {crop.cropDroppedFrom
                            .map((d) => d.replace("minecraft:", "").replace(/_/g, " "))
                            .join(", ")}
                        </strong>{" "}
                        (use a Hoe for 2x–4x drops; avoid Shears/Silk Touch).
                      </p>
                    </div>
                  ))}
                </div>

                <div>
                  <p className="mb-1.5 font-pixel text-[10px] uppercase text-[#98a3bc]">
                    Included Vanilla Biomes ({bt.biomes.length})
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {bt.biomes.map((b) => (
                      <span
                        key={b}
                        className="border border-[#262d40] bg-[#131722] px-1.5 py-0.5 font-mono-code text-[10px] text-[#c3cde0]"
                      >
                        {b.replace("minecraft:", "").replace(/_/g, " ")}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </PixelPanel>
          );
        })}
      </div>

      {/* Cooking Biome Rules & Residence Level Table */}
      <PixelPanel
        variant="oak"
        title="MineColonies 1.21 Food & Residence Rules (Exact Source Mechanics)"
        subtitle="Cookery and Bakery recipes have NO biome lock — biome restrictions apply only to growing crops. Higher Residence levels demand better nutrition, diversity, and MineColonies meals."
      >
        <div className="space-y-4 p-4">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border-2 border-[#3b2919] text-left text-xs">
              <thead>
                <tr className="bg-[#2a1d12] font-pixel text-[#f7d665]">
                  <th className="border border-[#3b2919] px-3 py-2">Residence</th>
                  <th className="border border-[#3b2919] px-3 py-2">Min Nutrition</th>
                  <th className="border border-[#3b2919] px-3 py-2">Min Diversity</th>
                  <th className="border border-[#3b2919] px-3 py-2">Min MC Meals</th>
                  <th className="border border-[#3b2919] px-3 py-2">Hunger Rate</th>
                  <th className="border border-[#3b2919] px-3 py-2">Upgrade Requirement</th>
                </tr>
              </thead>
              <tbody>
                {catalog.mechanics.homeLevelRules
                  .filter((r) => r.homeLevel >= 1)
                  .map((r) => (
                    <tr key={r.homeLevel} className="bg-[#1b140e]/80">
                      <td className="border border-[#3b2919] px-3 py-1.5 font-pixel text-[#f7d665]">
                        Lv {r.homeLevel}
                      </td>
                      <td className="border border-[#3b2919] px-3 py-1.5 font-mono-code">
                        ≥ {r.minNutrition}
                      </td>
                      <td className="border border-[#3b2919] px-3 py-1.5 font-mono-code text-[#6bf0a0]">
                        {r.minDiversity} distinct
                      </td>
                      <td className="border border-[#3b2919] px-3 py-1.5 font-mono-code text-[#d8b4fe]">
                        {r.minQualityMinecoloniesFoods} / 10 eaten
                      </td>
                      <td className="border border-[#3b2919] px-3 py-1.5 font-mono-code">
                        {r.saturationConsumptionFactor}x
                      </td>
                      <td className="border border-[#3b2919] px-3 py-1.5 text-[#d9c8b4]">
                        {r.upgradeWarning || "Max level"}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-3 text-xs sm:grid-cols-3">
            <div className="pixel-slot p-3">
              <p className="font-pixel text-[11px] text-[#f7d665]">
                2x Saturation &amp; Tier 3 Boost
              </p>
              <p className="mt-1 text-[#c3cde0]">
                All MineColonies meals give <strong>2.0x saturation</strong>.
                Eating any <strong>Tier 3</strong> meal grants{" "}
                <strong className="text-[#6bf0a0]">+2.0 Great Food</strong>{" "}
                happiness for 5 days.
              </p>
            </div>
            <div className="pixel-slot p-3">
              <p className="font-pixel text-[11px] text-[#6bf0a0]">
                Food Diversity &amp; Disease
              </p>
              <p className="mt-1 text-[#c3cde0]">
                Citizens track their last <strong>10 foods</strong>. Higher
                variety reduces illness chance (5 distinct foods ={" "}
                <strong>0.5x</strong> disease risk; 10 distinct ={" "}
                <strong>0.25x</strong>).
              </p>
            </div>
            <div className="pixel-slot p-3">
              <p className="font-pixel text-[11px] text-[#98f2e8]">
                Cross-Biome Specialty Dishes
              </p>
              <p className="mt-1 text-[#c3cde0]">
                <strong>Congee</strong> (Cold+Humid), <strong>Kimchi</strong>{" "}
                (Cold+Dry), <strong>Stew Trencher</strong> (Cold+Temp),{" "}
                <strong>Stuffed Pepper</strong> (Humid+Temp), and{" "}
                <strong>Tacos</strong> (Dry+Temp) need crops from 2 climates.
              </p>
            </div>
          </div>
        </div>
      </PixelPanel>
    </div>
  );
}

export function FoodCodexTab({ catalog }: { catalog: FoodCatalog }) {
  const [search, setSearch] = useState("");
  const [tierFilter, setTierFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [crafterFilter, setCrafterFilter] = useState<string>("all");
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);

  const itemMap = useMemo(
    () => new Map(catalog.items.map((i) => [i.id, i])),
    [catalog.items]
  );

  const recipesByOutput = useMemo(() => {
    const map = new Map<string, FoodRecipe[]>();
    for (const r of catalog.recipes) {
      const arr = map.get(r.outputId) || [];
      arr.push(r);
      map.set(r.outputId, arr);
    }
    return map;
  }, [catalog.recipes]);

  const usedInByInput = useMemo(() => {
    const map = new Map<string, FoodRecipe[]>();
    for (const r of catalog.recipes) {
      for (const inp of r.inputs) {
        const ids = inp.alternatives && inp.alternatives.length > 0 ? inp.alternatives : [inp.itemId];
        for (const id of ids) {
          const arr = map.get(id) || [];
          if (!arr.some((x) => x.id === r.id)) arr.push(r);
          map.set(id, arr);
        }
      }
    }
    return map;
  }, [catalog.recipes]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.items
      .filter((item) => {
        if (tierFilter !== "all" && String(item.tier) !== tierFilter) return false;
        if (categoryFilter !== "all" && item.category !== categoryFilter) {
          return false;
        }
        if (crafterFilter !== "all") {
          const recs = recipesByOutput.get(item.id) || [];
          if (!recs.some((r) => r.crafter === crafterFilter)) return false;
        }
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          item.id.toLowerCase().includes(q) ||
          (item.cropPreferredBiome?.toLowerCase().includes(q) ?? false)
        );
      })
      .sort(
        (a, b) =>
          b.tier - a.tier ||
          Number(b.isMinecoloniesFood) - Number(a.isMinecoloniesFood) ||
          a.name.localeCompare(b.name)
      );
  }, [
    catalog.items,
    search,
    tierFilter,
    categoryFilter,
    crafterFilter,
    recipesByOutput,
  ]);

  return (
    <PixelPanel
      title={`MineColonies 1.21 Food Codex (${catalog.items.length} Items · ${catalog.recipes.length} Recipes)`}
      subtitle="Extracted directly from MineColonies 1.21 source. Click any item to inspect recipes and derivative uses."
    >
      <div className="space-y-4 p-4">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search any food, crop, ingredient, or biome (e.g. Ramen, Butter, Rice, Humid)..."
            className="pixel-input w-full px-3 py-2 text-xs lg:max-w-md"
          />
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value)}
              className="pixel-input px-2.5 py-2 text-xs"
            >
              <option value="all">All Tiers</option>
              <option value="3">Tier 3 (Great Food)</option>
              <option value="2">Tier 2</option>
              <option value="1">Tier 1</option>
              <option value="0">Raw / Ingredients / Vanilla</option>
            </select>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="pixel-input px-2.5 py-2 text-xs"
            >
              <option value="all">All Categories</option>
              <option value="meal">Meals</option>
              <option value="baked">Baked Goods</option>
              <option value="crop">Crops</option>
              <option value="ingredient">Ingredients &amp; Doughs</option>
              <option value="animal_product">Animal Products</option>
              <option value="plantation">Plantation</option>
              <option value="vanilla_food">Vanilla Foods</option>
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
              <option value="plantation">Plantation</option>
            </select>
            <PixelBadge tone="stone">
              {filteredItems.length} / {catalog.items.length}
            </PixelBadge>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => {
            const recs = recipesByOutput.get(item.id) || [];
            const usedIn = usedInByInput.get(item.id) || [];
            const expanded = expandedItemId === item.id;
            const effSat = computeEffectiveSaturation(item);

            return (
              <div
                key={item.id}
                className={`pixel-slot p-3 transition-colors ${
                  expanded ? "border-[#e6b83c]" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpandedItemId(expanded ? null : item.id)
                  }
                  className="w-full text-left"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-pixel text-xs text-[#f4f7ff]">
                      {item.name}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {item.tier > 0 && (
                        <PixelBadge tone={tierBadgeTone(item.tier)}>
                          Tier {item.tier}
                        </PixelBadge>
                      )}
                      {item.isExcludedFood && (
                        <PixelBadge tone="redstone">Player Only</PixelBadge>
                      )}
                    </div>
                  </div>

                  <div className="mt-1.5 flex flex-wrap gap-1 text-[10px]">
                    <PixelBadge tone="stone">{item.category}</PixelBadge>
                    {item.nutrition > 0 && (
                      <PixelBadge tone="emerald">
                        Nutr {item.nutrition} · Sat {effSat}
                      </PixelBadge>
                    )}
                    {item.cropBiomeTag && (
                      <PixelBadge tone="lapis">
                        {formatBiomeTagShort(item.cropBiomeTag)}
                      </PixelBadge>
                    )}
                    {recs.length > 0 && (
                      <PixelBadge tone="copper">
                        {recs[0].crafterLabel} Lv {recs[0].minBuildingLevel}
                      </PixelBadge>
                    )}
                  </div>
                </button>

                {expanded && (
                  <div className="mt-3 space-y-2 border-t border-[#262d40] pt-2.5 text-[11px]">
                    <p className="font-mono-code text-[10px] text-[#7f8ba6]">
                      {item.id}
                    </p>
                    {item.cropPreferredBiome && (
                      <p className="text-[#98f2e8]">{item.cropPreferredBiome}</p>
                    )}
                    {item.producedBy.length > 0 && (
                      <p className="text-[#c3cde0]">
                        Produced by:{" "}
                        <strong className="text-white">
                          {item.producedBy.join(", ")}
                        </strong>
                      </p>
                    )}

                    {recs.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="font-pixel text-[10px] text-[#f7d665]">
                          Recipes ({recs.length}):
                        </p>
                        {recs.map((r) => (
                          <div
                            key={r.id}
                            className="border border-[#262d40] bg-[#121621] p-2"
                          >
                            <p className="font-pixel text-[10px] text-[#6bf0a0]">
                              {r.crafterLabel} (Lv {r.minBuildingLevel}+) →{" "}
                              {r.outputCount}×
                              {r.researchId ? ` · Research: ${r.researchId}` : ""}
                            </p>
                            <ul className="mt-1 list-disc pl-4 text-[#c3cde0]">
                              {r.inputs.map((inp, idx) => {
                                const name =
                                  itemMap.get(inp.itemId)?.name || inp.itemId;
                                const altText =
                                  inp.alternatives && inp.alternatives.length > 1
                                    ? ` (or ${inp.alternatives
                                        .slice(1)
                                        .map((a) => itemMap.get(a)?.name || a)
                                        .join(" / ")})`
                                    : "";
                                return (
                                  <li key={idx}>
                                    {inp.count}× {name}
                                    {altText}
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        ))}
                      </div>
                    )}

                    {usedIn.length > 0 && (
                      <div>
                        <p className="font-pixel text-[10px] text-[#9ec0ff]">
                          Used in {usedIn.length} recipe(s):
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {usedIn.slice(0, 12).map((u) => {
                            const out = itemMap.get(u.outputId);
                            return (
                              <span
                                key={u.id}
                                className="border border-[#262d40] bg-[#121621] px-1.5 py-0.5 text-[10px] text-[#dce3f2]"
                              >
                                {out?.name || u.outputId}
                                {out && out.tier > 0 ? ` (T${out.tier})` : ""}
                              </span>
                            );
                          })}
                          {usedIn.length > 12 && (
                            <span className="text-[10px] text-[#7f8ba6]">
                              +{usedIn.length - 12} more
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </PixelPanel>
  );
}
