import { describe, expect, it } from "vitest";
import { getFoodCatalog } from "./knowledge";
import { analyzeColonyFood, resolveFieldCropToItemId } from "./solver";
import { DEFAULT_COLONY_FOOD_PANTRY } from "./types";
import type { ColonyFullState } from "@/core/types";

function makeMockColony(overrides?: Partial<ColonyFullState>): ColonyFullState {
  return {
    colony: {
      id: "col-test",
      workspaceId: "ws-1",
      ownerEmail: "mayor@test.local",
      ownerName: "Tommaso",
      name: "Test Colony",
      styleId: "medievaloak",
      dimension: "minecraft:overworld",
      summaryNotes: "",
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    },
    buildings: [
      {
        id: "b1",
        colonyId: "col-test",
        buildingType: "farmer",
        level: 2,
        notes: "",
        source: "nbt",
        createdAt: "",
        updatedAt: "",
      },
      {
        id: "b2",
        colonyId: "col-test",
        buildingType: "kitchen",
        level: 4,
        notes: "",
        source: "nbt",
        createdAt: "",
        updatedAt: "",
      },
      {
        id: "b3",
        colonyId: "col-test",
        buildingType: "baker",
        level: 3,
        notes: "",
        source: "nbt",
        createdAt: "",
        updatedAt: "",
      },
      {
        id: "b4",
        colonyId: "col-test",
        buildingType: "cook",
        level: 3,
        notes: "",
        source: "nbt",
        createdAt: "",
        updatedAt: "",
      },
      {
        id: "b5",
        colonyId: "col-test",
        buildingType: "citizen",
        level: 3,
        notes: "",
        source: "nbt",
        createdAt: "",
        updatedAt: "",
      },
    ],
    research: [],
    goals: [],
    latestSnapshot: {
      id: "snap-1",
      colonyId: "col-test",
      sourceFilename: "colony1.dat",
      importedAt: "2026-01-01T00:00:00Z",
      summary: {
        citizenCount: 20,
        guardCount: 4,
        unemployedCount: 1,
        jobBreakdown: {},
        citizens: [],
        fields: [
          {
            kind: "Farmfield",
            crop: "Durum",
            stage: "Planted",
            x: 100,
            y: 64,
            z: 100,
            radius: [4, 4, 4, 4],
          },
          {
            kind: "Farmfield",
            crop: "Garlic",
            stage: "Planted",
            x: 110,
            y: 64,
            z: 100,
            radius: [4, 4, 4, 4],
          },
        ],
      },
    },
    terrainMap: null,
    ...overrides,
  };
}

describe("MineColonies Food Algorithmic Solver", () => {
  it("loads the complete MineColonies 1.21 food catalog (150 items, 107 recipes, 4 biome tags)", () => {
    const catalog = getFoodCatalog();
    expect(catalog.items.length).toBe(150);
    expect(catalog.recipes.length).toBe(107);
    expect(catalog.biomeTags.length).toBe(4);
    expect(resolveFieldCropToItemId("Durum", catalog)).toBe("minecolonies:durum");
    expect(resolveFieldCropToItemId("Potato", catalog)).toBe("minecraft:potato");
    expect(resolveFieldCropToItemId("Bell Pepper", catalog)).toBe("minecolonies:bell_pepper");
  });

  it("resolves multi-step derivatives (Durum -> Raw Noodle, Milk -> Butter -> Pasta / Ramen) and sorts by Tier", () => {
    const catalog = getFoodCatalog();
    const colony = makeMockColony();
    // Add Cowboy + Swineherder + Onion & Soybean in manual pantry to unlock Butter, Soy Sauce, Raw Noodle -> Ramen (Tier 3)!
    colony.buildings.push(
      {
        id: "b6",
        colonyId: "col-test",
        buildingType: "cowboy",
        level: 2,
        notes: "",
        source: "nbt",
        createdAt: "",
        updatedAt: "",
      },
      {
        id: "b7",
        colonyId: "col-test",
        buildingType: "swineherder",
        level: 2,
        notes: "",
        source: "nbt",
        createdAt: "",
        updatedAt: "",
      }
    );

    const analysis = analyzeColonyFood(
      colony,
      {
        ...DEFAULT_COLONY_FOOD_PANTRY,
        manualIngredients: [
          "minecolonies:onion",
          "minecolonies:soybean",
          "minecolonies:tomato",
          "minecraft:kelp",
        ],
      },
      catalog
    );

    // Derivatives like Raw Noodle, Butter, Soy Sauce must be discovered transitively
    const derivedIds = new Set(analysis.derivedIngredients.map((d) => d.itemId));
    expect(derivedIds.has("minecolonies:raw_noodle")).toBe(true);
    expect(derivedIds.has("minecolonies:butter")).toBe(true);
    expect(derivedIds.has("minecolonies:soysauce")).toBe(true);

    // Tier 3 foods like Ramen, Cheese Pizza, Pasta Tomato, and Tier 1 Flatbread should be craftable
    const craftableIds = analysis.craftableFoods.map((f) => f.item.id);
    expect(craftableIds).toContain("minecolonies:ramen");
    expect(craftableIds).toContain("minecolonies:cheese_pizza");
    expect(craftableIds).toContain("minecolonies:pasta_plain");
    expect(craftableIds).toContain("minecolonies:pasta_tomato");
    expect(craftableIds).toContain("minecolonies:flatbread");

    // Verify Ramen has a multi-step derivative chain (Raw Noodle + Soy Sauce -> Ramen)
    const ramen = analysis.craftableFoods.find((f) => f.item.id === "minecolonies:ramen");
    expect(ramen?.derivationChain.length).toBeGreaterThanOrEqual(3);
    expect(ramen?.buildingReady).toBe(true);

    // Verify descending tier order
    for (let i = 1; i < analysis.craftableFoods.length; i++) {
      expect(analysis.craftableFoods[i - 1].item.tier).toBeGreaterThanOrEqual(
        analysis.craftableFoods[i].item.tier
      );
    }

    // Verify recommended menu detects diversity & quality
    expect(analysis.recommendedMenu.diversityCount).toBeGreaterThanOrEqual(3);
    expect(analysis.recommendedMenu.qualityCount).toBeGreaterThanOrEqual(1);
    expect(analysis.topUnlockSuggestions.length).toBeGreaterThan(0);
  });
});
