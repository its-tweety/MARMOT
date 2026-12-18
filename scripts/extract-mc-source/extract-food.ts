import fs from "node:fs";
import path from "node:path";
import type {
  BiomeTagInfo,
  FoodCatalog,
  FoodItem,
  FoodItemCategory,
  FoodRecipe,
  FoodRecipeInput,
} from "../../src/modules/minecolonies-food/types";
import {
  loadLangMap,
  readJson,
  resolveItemDisplayName,
  titleCaseSlug,
  writeJson,
} from "./utils";

interface RawTagJson {
  values?: string[];
  remove?: string[];
}

interface RawCrafterRecipeJson {
  type?: string;
  crafter?: string;
  inputs?: Array<{ id?: string; item?: string; count?: number }>;
  intermediate?: string;
  "min-building-level"?: number;
  "max-building-level"?: number;
  "research-id"?: string;
  "loot-table"?: string;
  result?: { id: string; count?: number };
}

interface RawLootTableJson {
  pools?: Array<{
    rolls?: number;
    entries?: Array<{
      type?: string;
      name?: string;
      weight?: number;
    }>;
  }>;
}

interface RawCraftingIngredient {
  item?: string;
  tag?: string;
}

interface RawCraftingRecipeJson {
  type: string;
  ingredients?: Array<RawCraftingIngredient | RawCraftingIngredient[]>;
  pattern?: string[];
  key?: Record<string, RawCraftingIngredient | RawCraftingIngredient[]>;
  result?: { id: string; count?: number };
}

interface ParsedCropDef {
  id: string;
  farmland: "farmland" | "flooded_farmland";
  droppedFrom: string[];
  biomeTag: string | null;
}

const CONTAINER_IDS = new Set([
  "minecolonies:large_empty_bottle",
  "minecraft:bowl",
  "minecraft:glass_bottle",
  "minecraft:bucket",
]);

const BIOME_TAG_META: Record<string, { name: string; tooltip: string }> = {
  "minecolonies:coldbiomes": {
    name: "Cold Biomes",
    tooltip: "Only suitable for Cold Biomes",
  },
  "minecolonies:drybiomes": {
    name: "Hot and Dry Biomes",
    tooltip: "Only suitable for Hot and Dry Biomes",
  },
  "minecolonies:humidbiomes": {
    name: "Hot and Humid Biomes",
    tooltip: "Only suitable for Hot and Humid Biomes",
  },
  "minecolonies:temperatebiomes": {
    name: "Temperate Biomes",
    tooltip: "Only suitable for Temperate Biomes",
  },
};

const MOD_TAG_TO_BIOME_ID: Record<string, string> = {
  coldBiomes: "minecolonies:coldbiomes",
  dryBiomes: "minecolonies:drybiomes",
  humidBiomes: "minecolonies:humidbiomes",
  temperateBiomes: "minecolonies:temperatebiomes",
};

const TAG_EXPANSIONS: Record<string, string[]> = {
  "c:foods/raw_meat": [
    "minecraft:beef",
    "minecraft:porkchop",
    "minecraft:mutton",
    "minecraft:chicken",
    "minecraft:rabbit",
  ],
  "c:foods/raw_fish": [
    "minecraft:cod",
    "minecraft:salmon",
    "minecraft:tropical_fish",
    "minecraft:pufferfish",
  ],
  "c:buckets/water": ["minecraft:water_bucket"],
  "minecraft:wooden_slabs": [
    "minecraft:oak_slab",
    "minecraft:spruce_slab",
    "minecraft:birch_slab",
    "minecraft:jungle_slab",
    "minecraft:acacia_slab",
    "minecraft:dark_oak_slab",
    "minecraft:mangrove_slab",
    "minecraft:cherry_slab",
    "minecraft:bamboo_slab",
  ],
  "minecraft:planks": [
    "minecraft:oak_planks",
    "minecraft:spruce_planks",
    "minecraft:birch_planks",
    "minecraft:jungle_planks",
    "minecraft:acacia_planks",
    "minecraft:dark_oak_planks",
    "minecraft:mangrove_planks",
    "minecraft:cherry_planks",
    "minecraft:bamboo_planks",
  ],
};

const CROP_CONST_TO_ID: Record<string, string> = {
  BELL_PEPPER: "bell_pepper",
  CABBAGE: "cabbage",
  CHICKPEA: "chickpea",
  DURUM: "durum",
  EGGPLANT: "eggplant",
  GARLIC: "garlic",
  ONION: "onion",
  SOYBEAN: "soybean",
  TOMATO: "tomato",
  RICE: "rice",
  BUTTERNUT_SQUASH: "butternut_squash",
  CORN: "corn",
  MINT: "mint",
  NETHER_PEPPER: "nether_pepper",
  PEAS: "peas",
};

/**
 * Standard vanilla Minecraft food, crop, animal product, plantation, and container items
 * referenced by MineColonies 1.21 food chains and citizen diet calculations.
 */
const VANILLA_FOOD_ITEMS: FoodItem[] = [
  // Vanilla crops
  {
    id: "minecraft:wheat",
    name: "Wheat",
    category: "crop",
    tier: 0,
    nutrition: 0,
    saturationModifier: 0,
    isEdible: false,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: "All biomes (vanilla crop)",
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["farmer"],
  },
  {
    id: "minecraft:carrot",
    name: "Carrot",
    category: "crop",
    tier: 0,
    nutrition: 3,
    saturationModifier: 0.6,
    isEdible: true,
    citizenEdible: true,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: "All biomes (vanilla crop)",
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["farmer"],
  },
  {
    id: "minecraft:potato",
    name: "Potato",
    category: "crop",
    tier: 0,
    nutrition: 1,
    saturationModifier: 0.3,
    isEdible: true,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: "All biomes (vanilla crop; raw cookable — citizens eat Baked Potato)",
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["farmer"],
  },
  {
    id: "minecraft:beetroot",
    name: "Beetroot",
    category: "crop",
    tier: 0,
    nutrition: 1,
    saturationModifier: 0.6,
    isEdible: true,
    citizenEdible: true,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: "All biomes (vanilla crop)",
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["farmer"],
  },
  {
    id: "minecraft:pumpkin",
    name: "Pumpkin",
    category: "crop",
    tier: 0,
    nutrition: 0,
    saturationModifier: 0,
    isEdible: false,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: "All biomes (vanilla crop)",
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["farmer"],
  },
  {
    id: "minecraft:melon_slice",
    name: "Melon Slice",
    category: "crop",
    tier: 0,
    nutrition: 2,
    saturationModifier: 0.3,
    isEdible: true,
    citizenEdible: true,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: "All biomes (vanilla crop)",
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["farmer"],
  },
  // Plantation & gathered plants
  {
    id: "minecraft:sugar_cane",
    name: "Sugar Cane",
    category: "plantation",
    tier: 0,
    nutrition: 0,
    saturationModifier: 0,
    isEdible: false,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["plantation"],
  },
  {
    id: "minecraft:sugar",
    name: "Sugar",
    category: "ingredient",
    tier: 0,
    nutrition: 0,
    saturationModifier: 0,
    isEdible: false,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: [],
  },
  {
    id: "minecraft:cocoa_beans",
    name: "Cocoa Beans",
    category: "plantation",
    tier: 0,
    nutrition: 0,
    saturationModifier: 0,
    isEdible: false,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["plantation"],
  },
  {
    id: "minecraft:kelp",
    name: "Kelp",
    category: "plantation",
    tier: 0,
    nutrition: 0,
    saturationModifier: 0,
    isEdible: false,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["plantation"],
  },
  {
    id: "minecraft:glow_berries",
    name: "Glow Berries",
    category: "plantation",
    tier: 0,
    nutrition: 2,
    saturationModifier: 0.1,
    isEdible: true,
    citizenEdible: true,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["plantation"],
  },
  {
    id: "minecraft:sweet_berries",
    name: "Sweet Berries",
    category: "plantation",
    tier: 0,
    nutrition: 2,
    saturationModifier: 0.1,
    isEdible: true,
    citizenEdible: true,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: [],
  },
  {
    id: "minecraft:apple",
    name: "Apple",
    category: "vanilla_food",
    tier: 0,
    nutrition: 4,
    saturationModifier: 0.3,
    isEdible: true,
    citizenEdible: true,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["lumberjack"],
  },
  {
    id: "minecraft:brown_mushroom",
    name: "Brown Mushroom",
    category: "plantation",
    tier: 0,
    nutrition: 0,
    saturationModifier: 0,
    isEdible: false,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["lumberjack", "netherworker"],
  },
  {
    id: "minecraft:red_mushroom",
    name: "Red Mushroom",
    category: "plantation",
    tier: 0,
    nutrition: 0,
    saturationModifier: 0,
    isEdible: false,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["lumberjack", "netherworker"],
  },
  {
    id: "minecraft:chorus_fruit",
    name: "Chorus Fruit",
    category: "vanilla_food",
    tier: 0,
    nutrition: 4,
    saturationModifier: 0.3,
    isEdible: true,
    citizenEdible: true,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: [],
  },
  // Animal products & fish
  {
    id: "minecraft:beef",
    name: "Raw Beef",
    category: "animal_product",
    tier: 0,
    nutrition: 3,
    saturationModifier: 0.3,
    isEdible: true,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["cowboy"],
  },
  {
    id: "minecraft:porkchop",
    name: "Raw Porkchop",
    category: "animal_product",
    tier: 0,
    nutrition: 3,
    saturationModifier: 0.3,
    isEdible: true,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["swineherder"],
  },
  {
    id: "minecraft:mutton",
    name: "Raw Mutton",
    category: "animal_product",
    tier: 0,
    nutrition: 2,
    saturationModifier: 0.3,
    isEdible: true,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["shepherd"],
  },
  {
    id: "minecraft:chicken",
    name: "Raw Chicken",
    category: "animal_product",
    tier: 0,
    nutrition: 2,
    saturationModifier: 0.3,
    isEdible: true,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["chickenherder"],
  },
  {
    id: "minecraft:rabbit",
    name: "Raw Rabbit",
    category: "animal_product",
    tier: 0,
    nutrition: 3,
    saturationModifier: 0.3,
    isEdible: true,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["rabbithutch"],
  },
  {
    id: "minecraft:cod",
    name: "Raw Cod",
    category: "animal_product",
    tier: 0,
    nutrition: 2,
    saturationModifier: 0.1,
    isEdible: true,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["fisherman"],
  },
  {
    id: "minecraft:salmon",
    name: "Raw Salmon",
    category: "animal_product",
    tier: 0,
    nutrition: 2,
    saturationModifier: 0.1,
    isEdible: true,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["fisherman"],
  },
  {
    id: "minecraft:tropical_fish",
    name: "Tropical Fish",
    category: "animal_product",
    tier: 0,
    nutrition: 1,
    saturationModifier: 0.1,
    isEdible: true,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: true,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["fisherman"],
  },
  {
    id: "minecraft:pufferfish",
    name: "Pufferfish",
    category: "animal_product",
    tier: 0,
    nutrition: 1,
    saturationModifier: 0.1,
    isEdible: true,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: true,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["fisherman"],
  },
  {
    id: "minecraft:egg",
    name: "Egg",
    category: "animal_product",
    tier: 0,
    nutrition: 0,
    saturationModifier: 0,
    isEdible: false,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["chickenherder"],
  },
  {
    id: "minecraft:milk_bucket",
    name: "Milk Bucket",
    category: "animal_product",
    tier: 0,
    nutrition: 0,
    saturationModifier: 0,
    isEdible: false,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: "minecraft:bucket",
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["cowboy"],
  },
  {
    id: "minecraft:honey_bottle",
    name: "Honey Bottle",
    category: "animal_product",
    tier: 0,
    nutrition: 6,
    saturationModifier: 0.1,
    isEdible: true,
    citizenEdible: true,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: "minecraft:glass_bottle",
    craftRemainder: "minecraft:glass_bottle",
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["beekeeper"],
  },
  // Cooked & crafted vanilla foods
  {
    id: "minecraft:cooked_beef",
    name: "Steak",
    category: "vanilla_food",
    tier: 0,
    nutrition: 8,
    saturationModifier: 0.8,
    isEdible: true,
    citizenEdible: true,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: [],
  },
  {
    id: "minecraft:cooked_porkchop",
    name: "Cooked Porkchop",
    category: "vanilla_food",
    tier: 0,
    nutrition: 8,
    saturationModifier: 0.8,
    isEdible: true,
    citizenEdible: true,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: [],
  },
  {
    id: "minecraft:cooked_mutton",
    name: "Cooked Mutton",
    category: "vanilla_food",
    tier: 0,
    nutrition: 6,
    saturationModifier: 0.8,
    isEdible: true,
    citizenEdible: true,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: [],
  },
  {
    id: "minecraft:cooked_chicken",
    name: "Cooked Chicken",
    category: "vanilla_food",
    tier: 0,
    nutrition: 6,
    saturationModifier: 0.6,
    isEdible: true,
    citizenEdible: true,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: [],
  },
  {
    id: "minecraft:cooked_rabbit",
    name: "Cooked Rabbit",
    category: "vanilla_food",
    tier: 0,
    nutrition: 5,
    saturationModifier: 0.6,
    isEdible: true,
    citizenEdible: true,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: [],
  },
  {
    id: "minecraft:cooked_cod",
    name: "Cooked Cod",
    category: "vanilla_food",
    tier: 0,
    nutrition: 5,
    saturationModifier: 0.6,
    isEdible: true,
    citizenEdible: true,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: [],
  },
  {
    id: "minecraft:cooked_salmon",
    name: "Cooked Salmon",
    category: "vanilla_food",
    tier: 0,
    nutrition: 6,
    saturationModifier: 0.8,
    isEdible: true,
    citizenEdible: true,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: [],
  },
  {
    id: "minecraft:baked_potato",
    name: "Baked Potato",
    category: "vanilla_food",
    tier: 0,
    nutrition: 5,
    saturationModifier: 0.6,
    isEdible: true,
    citizenEdible: true,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: [],
  },
  {
    id: "minecraft:dried_kelp",
    name: "Dried Kelp",
    category: "vanilla_food",
    tier: 0,
    nutrition: 1,
    saturationModifier: 0.3,
    isEdible: true,
    citizenEdible: true,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: [],
  },
  {
    id: "minecraft:bread",
    name: "Bread",
    category: "baked",
    tier: 0,
    nutrition: 5,
    saturationModifier: 0.6,
    isEdible: true,
    citizenEdible: true,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: [],
  },
  {
    id: "minecraft:cookie",
    name: "Cookie",
    category: "baked",
    tier: 0,
    nutrition: 2,
    saturationModifier: 0.1,
    isEdible: true,
    citizenEdible: true,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: [],
  },
  {
    id: "minecraft:cake",
    name: "Cake",
    category: "baked",
    tier: 0,
    nutrition: 0,
    saturationModifier: 0,
    isEdible: false,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: [],
  },
  {
    id: "minecraft:pumpkin_pie",
    name: "Pumpkin Pie",
    category: "baked",
    tier: 0,
    nutrition: 8,
    saturationModifier: 0.3,
    isEdible: true,
    citizenEdible: true,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: [],
  },
  {
    id: "minecraft:mushroom_stew",
    name: "Mushroom Stew",
    category: "vanilla_food",
    tier: 0,
    nutrition: 6,
    saturationModifier: 0.6,
    isEdible: true,
    citizenEdible: true,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: "minecraft:bowl",
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["cowboy"],
  },
  {
    id: "minecraft:beetroot_soup",
    name: "Beetroot Soup",
    category: "vanilla_food",
    tier: 0,
    nutrition: 6,
    saturationModifier: 0.6,
    isEdible: true,
    citizenEdible: true,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: "minecraft:bowl",
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: [],
  },
  {
    id: "minecraft:rabbit_stew",
    name: "Rabbit Stew",
    category: "vanilla_food",
    tier: 0,
    nutrition: 10,
    saturationModifier: 0.6,
    isEdible: true,
    citizenEdible: true,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: "minecraft:bowl",
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: [],
  },
  {
    id: "minecraft:golden_carrot",
    name: "Golden Carrot",
    category: "vanilla_food",
    tier: 0,
    nutrition: 6,
    saturationModifier: 1.2,
    isEdible: true,
    citizenEdible: true,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: [],
  },
  {
    id: "minecraft:golden_apple",
    name: "Golden Apple",
    category: "vanilla_food",
    tier: 0,
    nutrition: 4,
    saturationModifier: 1.2,
    isEdible: true,
    citizenEdible: true,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: [],
  },
  // Containers & crafting support ingredients
  {
    id: "minecraft:bowl",
    name: "Bowl",
    category: "container",
    tier: 0,
    nutrition: 0,
    saturationModifier: 0,
    isEdible: false,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: true,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: [],
  },
  {
    id: "minecraft:glass_bottle",
    name: "Glass Bottle",
    category: "container",
    tier: 0,
    nutrition: 0,
    saturationModifier: 0,
    isEdible: false,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: true,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: [],
  },
  {
    id: "minecraft:bucket",
    name: "Bucket",
    category: "container",
    tier: 0,
    nutrition: 0,
    saturationModifier: 0,
    isEdible: false,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: true,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: [],
  },
  {
    id: "minecraft:water_bucket",
    name: "Water Bucket",
    category: "ingredient",
    tier: 0,
    nutrition: 0,
    saturationModifier: 0,
    isEdible: false,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: "minecraft:bucket",
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: [],
  },
  {
    id: "minecraft:stick",
    name: "Stick",
    category: "ingredient",
    tier: 0,
    nutrition: 0,
    saturationModifier: 0,
    isEdible: false,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: [],
  },
  {
    id: "minecraft:gold_ingot",
    name: "Gold Ingot",
    category: "ingredient",
    tier: 0,
    nutrition: 0,
    saturationModifier: 0,
    isEdible: false,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["smeltery", "miner"],
  },
  {
    id: "minecraft:glass",
    name: "Glass",
    category: "ingredient",
    tier: 0,
    nutrition: 0,
    saturationModifier: 0,
    isEdible: false,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["glassblower"],
  },
  {
    id: "minecraft:glass_pane",
    name: "Glass Pane",
    category: "ingredient",
    tier: 0,
    nutrition: 0,
    saturationModifier: 0,
    isEdible: false,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["glassblower"],
  },
  {
    id: "minecraft:oak_slab",
    name: "Oak Slab",
    category: "ingredient",
    tier: 0,
    nutrition: 0,
    saturationModifier: 0,
    isEdible: false,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["sawmill"],
  },
  {
    id: "minecraft:oak_planks",
    name: "Oak Planks",
    category: "ingredient",
    tier: 0,
    nutrition: 0,
    saturationModifier: 0,
    isEdible: false,
    citizenEdible: false,
    isMinecoloniesFood: false,
    isExcludedFood: false,
    isContainer: false,
    usingConvertsTo: null,
    craftRemainder: null,
    cropBiomeTag: null,
    cropPreferredBiome: null,
    cropFarmland: null,
    cropDroppedFrom: [],
    producedBy: ["sawmill"],
  },
];

const VANILLA_RECIPES: FoodRecipe[] = [
  {
    id: "plantation_sugar",
    outputId: "minecraft:sugar",
    outputCount: 1,
    crafter: "plantation",
    crafterLabel: "Plantation",
    sourceType: "vanilla_crafting",
    minBuildingLevel: 1,
    maxBuildingLevel: null,
    researchId: null,
    biomeTag: null,
    intermediate: null,
    inputs: [{ itemId: "minecraft:sugar_cane", count: 1 }],
  },
  {
    id: "sawmill_bowl",
    outputId: "minecraft:bowl",
    outputCount: 4,
    crafter: "sawmill",
    crafterLabel: "Sawmill",
    sourceType: "vanilla_crafting",
    minBuildingLevel: 1,
    maxBuildingLevel: null,
    researchId: null,
    biomeTag: null,
    intermediate: null,
    inputs: [
      {
        itemId: "minecraft:oak_planks",
        count: 3,
        alternatives: TAG_EXPANSIONS["minecraft:planks"],
      },
    ],
  },
  {
    id: "sawmill_stick",
    outputId: "minecraft:stick",
    outputCount: 4,
    crafter: "sawmill",
    crafterLabel: "Sawmill",
    sourceType: "vanilla_crafting",
    minBuildingLevel: 1,
    maxBuildingLevel: null,
    researchId: null,
    biomeTag: null,
    intermediate: null,
    inputs: [
      {
        itemId: "minecraft:oak_planks",
        count: 2,
        alternatives: TAG_EXPANSIONS["minecraft:planks"],
      },
    ],
  },
  {
    id: "glassblower_glass_bottle",
    outputId: "minecraft:glass_bottle",
    outputCount: 3,
    crafter: "glassblower",
    crafterLabel: "Glassblower's Hut",
    sourceType: "vanilla_crafting",
    minBuildingLevel: 1,
    maxBuildingLevel: null,
    researchId: null,
    biomeTag: null,
    intermediate: null,
    inputs: [{ itemId: "minecraft:glass", count: 3 }],
  },
  {
    id: "cook_cooked_beef",
    outputId: "minecraft:cooked_beef",
    outputCount: 1,
    crafter: "cook",
    crafterLabel: "Restaurant (or Cookery)",
    sourceType: "vanilla_smelting",
    minBuildingLevel: 1,
    maxBuildingLevel: null,
    researchId: null,
    biomeTag: null,
    intermediate: "minecraft:furnace",
    inputs: [{ itemId: "minecraft:beef", count: 1 }],
  },
  {
    id: "cook_cooked_porkchop",
    outputId: "minecraft:cooked_porkchop",
    outputCount: 1,
    crafter: "cook",
    crafterLabel: "Restaurant (or Cookery)",
    sourceType: "vanilla_smelting",
    minBuildingLevel: 1,
    maxBuildingLevel: null,
    researchId: null,
    biomeTag: null,
    intermediate: "minecraft:furnace",
    inputs: [{ itemId: "minecraft:porkchop", count: 1 }],
  },
  {
    id: "cook_cooked_mutton",
    outputId: "minecraft:cooked_mutton",
    outputCount: 1,
    crafter: "cook",
    crafterLabel: "Restaurant (or Cookery)",
    sourceType: "vanilla_smelting",
    minBuildingLevel: 1,
    maxBuildingLevel: null,
    researchId: null,
    biomeTag: null,
    intermediate: "minecraft:furnace",
    inputs: [{ itemId: "minecraft:mutton", count: 1 }],
  },
  {
    id: "cook_cooked_chicken",
    outputId: "minecraft:cooked_chicken",
    outputCount: 1,
    crafter: "cook",
    crafterLabel: "Restaurant (or Cookery)",
    sourceType: "vanilla_smelting",
    minBuildingLevel: 1,
    maxBuildingLevel: null,
    researchId: null,
    biomeTag: null,
    intermediate: "minecraft:furnace",
    inputs: [{ itemId: "minecraft:chicken", count: 1 }],
  },
  {
    id: "cook_cooked_rabbit",
    outputId: "minecraft:cooked_rabbit",
    outputCount: 1,
    crafter: "cook",
    crafterLabel: "Restaurant (or Cookery)",
    sourceType: "vanilla_smelting",
    minBuildingLevel: 1,
    maxBuildingLevel: null,
    researchId: null,
    biomeTag: null,
    intermediate: "minecraft:furnace",
    inputs: [{ itemId: "minecraft:rabbit", count: 1 }],
  },
  {
    id: "cook_cooked_cod",
    outputId: "minecraft:cooked_cod",
    outputCount: 1,
    crafter: "cook",
    crafterLabel: "Restaurant (or Cookery)",
    sourceType: "vanilla_smelting",
    minBuildingLevel: 1,
    maxBuildingLevel: null,
    researchId: null,
    biomeTag: null,
    intermediate: "minecraft:furnace",
    inputs: [{ itemId: "minecraft:cod", count: 1 }],
  },
  {
    id: "cook_cooked_salmon",
    outputId: "minecraft:cooked_salmon",
    outputCount: 1,
    crafter: "cook",
    crafterLabel: "Restaurant (or Cookery)",
    sourceType: "vanilla_smelting",
    minBuildingLevel: 1,
    maxBuildingLevel: null,
    researchId: null,
    biomeTag: null,
    intermediate: "minecraft:furnace",
    inputs: [{ itemId: "minecraft:salmon", count: 1 }],
  },
  {
    id: "cook_baked_potato",
    outputId: "minecraft:baked_potato",
    outputCount: 1,
    crafter: "cook",
    crafterLabel: "Restaurant (or Cookery)",
    sourceType: "vanilla_smelting",
    minBuildingLevel: 1,
    maxBuildingLevel: null,
    researchId: null,
    biomeTag: null,
    intermediate: "minecraft:furnace",
    inputs: [{ itemId: "minecraft:potato", count: 1 }],
  },
  {
    id: "cook_dried_kelp",
    outputId: "minecraft:dried_kelp",
    outputCount: 1,
    crafter: "cook",
    crafterLabel: "Restaurant (or Cookery)",
    sourceType: "vanilla_smelting",
    minBuildingLevel: 1,
    maxBuildingLevel: null,
    researchId: null,
    biomeTag: null,
    intermediate: "minecraft:furnace",
    inputs: [{ itemId: "minecraft:kelp", count: 1 }],
  },
  {
    id: "kitchen_mushroom_stew",
    outputId: "minecraft:mushroom_stew",
    outputCount: 1,
    crafter: "kitchen",
    crafterLabel: "Cookery (Chef's Kitchen)",
    sourceType: "vanilla_crafting",
    minBuildingLevel: 1,
    maxBuildingLevel: null,
    researchId: null,
    biomeTag: null,
    intermediate: null,
    inputs: [
      { itemId: "minecraft:brown_mushroom", count: 1 },
      { itemId: "minecraft:red_mushroom", count: 1 },
      { itemId: "minecraft:bowl", count: 1, isContainer: true },
    ],
  },
  {
    id: "kitchen_beetroot_soup",
    outputId: "minecraft:beetroot_soup",
    outputCount: 1,
    crafter: "kitchen",
    crafterLabel: "Cookery (Chef's Kitchen)",
    sourceType: "vanilla_crafting",
    minBuildingLevel: 1,
    maxBuildingLevel: null,
    researchId: null,
    biomeTag: null,
    intermediate: null,
    inputs: [
      { itemId: "minecraft:beetroot", count: 6 },
      { itemId: "minecraft:bowl", count: 1, isContainer: true },
    ],
  },
  {
    id: "kitchen_rabbit_stew",
    outputId: "minecraft:rabbit_stew",
    outputCount: 1,
    crafter: "kitchen",
    crafterLabel: "Cookery (Chef's Kitchen)",
    sourceType: "vanilla_crafting",
    minBuildingLevel: 1,
    maxBuildingLevel: null,
    researchId: null,
    biomeTag: null,
    intermediate: null,
    inputs: [
      { itemId: "minecraft:cooked_rabbit", count: 1 },
      { itemId: "minecraft:carrot", count: 1 },
      { itemId: "minecraft:baked_potato", count: 1 },
      {
        itemId: "minecraft:brown_mushroom",
        count: 1,
        alternatives: ["minecraft:brown_mushroom", "minecraft:red_mushroom"],
      },
      { itemId: "minecraft:bowl", count: 1, isContainer: true },
    ],
  },
];

function parseMinecoloniesCrops(sourceDir: string): ParsedCropDef[] {
  const blocksInitPath = path.join(
    sourceDir,
    "src/main/java/com/minecolonies/apiimp/initializer/ModBlocksInitializer.java"
  );
  const text = fs.readFileSync(blocksInitPath, "utf-8");
  const crops: ParsedCropDef[] = [];

  const cropRegex =
    /new\s+MinecoloniesCropBlock\(\s*([A-Z0-9_]+)\s*,\s*ModBlocks\.([A-Za-z]+)\s*,\s*List\.of\(([^)]+)\)\s*,\s*(null|ModTags\.[A-Za-z]+)\s*\)/g;
  let match: RegExpExecArray | null;
  while ((match = cropRegex.exec(text)) !== null) {
    const constName = match[1];
    const farmlandField = match[2];
    const dropsRaw = match[3];
    const biomeRaw = match[4];

    const cropSlug = CROP_CONST_TO_ID[constName] ?? constName.toLowerCase();
    const droppedFrom = [...dropsRaw.matchAll(/Blocks\.([A-Z0-9_]+)/g)].map(
      (m) => `minecraft:${m[1].toLowerCase()}`
    );
    const biomeTag =
      biomeRaw === "null"
        ? null
        : (MOD_TAG_TO_BIOME_ID[biomeRaw.replace(/^ModTags\./, "")] ?? null);

    crops.push({
      id: `minecolonies:${cropSlug}`,
      farmland:
        farmlandField === "floodedFarmland" ? "flooded_farmland" : "farmland",
      droppedFrom,
      biomeTag,
    });
  }

  return crops;
}

function parseBiomeTags(
  sourceDir: string,
  crops: ParsedCropDef[]
): BiomeTagInfo[] {
  const biomeDir = path.join(
    sourceDir,
    "src/datagen/generated/minecolonies/data/minecolonies/tags/worldgen/biome"
  );
  const result: BiomeTagInfo[] = [];

  for (const file of fs.readdirSync(biomeDir).sort()) {
    if (!file.endsWith(".json")) continue;
    const slug = file.replace(/\.json$/, "");
    const id = `minecolonies:${slug}`;
    const raw = readJson<RawTagJson>(path.join(biomeDir, file));

    const includedTags: string[] = [];
    const biomes: string[] = [];
    const seenBiomes = new Set<string>();
    for (const val of raw.values ?? []) {
      if (val.startsWith("#")) {
        includedTags.push(val);
      } else if (!seenBiomes.has(val)) {
        seenBiomes.add(val);
        biomes.push(val);
      }
    }

    const excludedTags = [...(raw.remove ?? [])];
    const meta = BIOME_TAG_META[id] ?? {
      name: titleCaseSlug(slug),
      tooltip: `Only suitable for ${titleCaseSlug(slug)}`,
    };

    const tagCrops = crops
      .filter((c) => c.biomeTag === id)
      .map((c) => c.id);

    result.push({
      id,
      name: meta.name,
      tooltip: meta.tooltip,
      includedTags,
      excludedTags,
      biomes,
      crops: tagCrops,
    });
  }

  return result;
}

function parseSpecialBreadClass(
  sourceDir: string,
  className: string
): { nutrition: number; saturationModifier: number; tier: 1 | 2 | 3 } {
  const filePath = path.join(
    sourceDir,
    `src/main/java/com/minecolonies/core/items/${className}.java`
  );
  const text = fs.readFileSync(filePath, "utf-8");
  const nutMatch = text.match(/\.nutrition\(\s*(\d+)\s*\)/);
  const satMatch = text.match(/\.saturationModifier\(\s*([0-9.]+)[Ff]?\s*\)/);
  const tierMatch = text.match(/super\([^,]+,\s*([123])\s*\)/);
  return {
    nutrition: nutMatch ? Number.parseInt(nutMatch[1], 10) : 5,
    saturationModifier: satMatch ? Number.parseFloat(satMatch[1]) : 0.6,
    tier: (tierMatch ? Number.parseInt(tierMatch[1], 10) : 1) as 1 | 2 | 3,
  };
}

function parseLootTableSecondary(
  sourceDir: string,
  lootTableRef: string
): Array<{ itemId: string; count: number; chance?: number }> {
  const rel = lootTableRef.replace(/^minecolonies:/, "");
  const filePath = path.join(
    sourceDir,
    `src/datagen/generated/minecolonies/data/minecolonies/loot_table/${rel}.json`
  );
  if (!fs.existsSync(filePath)) return [];

  const table = readJson<RawLootTableJson>(filePath);
  const outputs: Array<{ itemId: string; count: number; chance?: number }> = [];

  for (const pool of table.pools ?? []) {
    const entries = pool.entries ?? [];
    const totalWeight = entries.reduce((sum, e) => sum + (e.weight ?? 1), 0);
    for (const entry of entries) {
      if (entry.type === "minecraft:item" && entry.name) {
        const chance =
          totalWeight > 0
            ? Math.round(((entry.weight ?? 1) / totalWeight) * 1000) / 1000
            : 1;
        outputs.push({
          itemId: entry.name,
          count: Math.round(pool.rolls ?? 1),
          chance,
        });
      }
    }
  }
  return outputs;
}

function parseMinecoloniesItems(
  sourceDir: string,
  lang: Record<string, string>,
  crops: ParsedCropDef[],
  excludedSet: Set<string>,
  bakerProductSet: Set<string>,
  bakerCrafterOutputs: Set<string>
): FoodItem[] {
  const initPath = path.join(
    sourceDir,
    "src/main/java/com/minecolonies/apiimp/initializer/ModItemsInitializer.java"
  );
  const text = fs.readFileSync(initPath, "utf-8");

  // Map fieldName -> registry itemId (e.g. breadDough -> bread_dough)
  const fieldToId = new Map<string, string>();
  const regRegex =
    /Registry\.register\(\s*registry\s*,\s*new\s+ResourceLocation\([^,]+,\s*"([^"]+)"\)\s*,\s*ModItems\.([A-Za-z0-9_]+)\s*\)/g;
  let match: RegExpExecArray | null;
  while ((match = regRegex.exec(text)) !== null) {
    fieldToId.set(match[2], `minecolonies:${match[1]}`);
  }

  const mcFoods: FoodItem[] = [];
  const mcIngredients: FoodItem[] = [];

  // 1. Standard ItemFood declarations
  const itemFoodRegex =
    /ModItems\.([A-Za-z0-9_]+)\s*=\s*new\s+ItemFood\(([\s\S]*?),\s*([123])\s*\)\s*;/g;
  while ((match = itemFoodRegex.exec(text)) !== null) {
    const fieldName = match[1];
    const props = match[2];
    const tier = Number.parseInt(match[3], 10) as 1 | 2 | 3;
    const itemId = fieldToId.get(fieldName) ?? `minecolonies:${fieldName}`;
    const nutMatch = props.match(/\.nutrition\(\s*(\d+)\s*\)/);
    const satMatch = props.match(/\.saturationModifier\(\s*([0-9.]+)[Ff]?\s*\)/);
    const convMatch = props.match(/\.usingConvertsTo\(\s*Items\.([A-Z0-9_]+)\s*\)/);

    const isBaked =
      bakerProductSet.has(itemId) || bakerCrafterOutputs.has(itemId);
    const isExcluded = excludedSet.has(itemId);

    mcFoods.push({
      id: itemId,
      name: resolveItemDisplayName(itemId, lang),
      category: isBaked ? "baked" : "meal",
      tier,
      nutrition: nutMatch ? Number.parseInt(nutMatch[1], 10) : 0,
      saturationModifier: satMatch ? Number.parseFloat(satMatch[1]) : 0,
      isEdible: true,
      citizenEdible: !isExcluded,
      isMinecoloniesFood: true,
      isExcludedFood: isExcluded,
      isContainer: false,
      usingConvertsTo: convMatch
        ? `minecraft:${convMatch[1].toLowerCase()}`
        : null,
      craftRemainder: null,
      cropBiomeTag: null,
      cropPreferredBiome: null,
      cropFarmland: null,
      cropDroppedFrom: [],
      producedBy: [],
    });
  }

  // 2. Special Bread subclasses (ItemMilkyBread, ItemSugaryBread, ItemGoldenBread, ItemChorusBread)
  const specialBreads: Array<{ field: string; cls: string }> = [
    { field: "milkyBread", cls: "ItemMilkyBread" },
    { field: "sugaryBread", cls: "ItemSugaryBread" },
    { field: "goldenBread", cls: "ItemGoldenBread" },
    { field: "chorusBread", cls: "ItemChorusBread" },
  ];
  for (const { field, cls } of specialBreads) {
    const itemId = fieldToId.get(field);
    if (!itemId) continue;
    const parsed = parseSpecialBreadClass(sourceDir, cls);
    const isExcluded = excludedSet.has(itemId);
    mcFoods.push({
      id: itemId,
      name: resolveItemDisplayName(itemId, lang),
      category: "baked",
      tier: parsed.tier,
      nutrition: parsed.nutrition,
      saturationModifier: parsed.saturationModifier,
      isEdible: true,
      citizenEdible: !isExcluded,
      isMinecoloniesFood: true,
      isExcludedFood: isExcluded,
      isContainer: false,
      usingConvertsTo: null,
      craftRemainder: null,
      cropBiomeTag: null,
      cropPreferredBiome: null,
      cropFarmland: null,
      cropDroppedFrom: [],
      producedBy: [],
    });
  }

  // Sort MineColonies food items alphabetically by id
  mcFoods.sort((a, b) => a.id.localeCompare(b.id));

  // 3. MineColonies crops (15 crops from ModBlocksInitializer)
  const mcCrops: FoodItem[] = crops
    .map((crop) => {
      const dropNames = crop.droppedFrom
        .map((b) => resolveItemDisplayName(b, lang))
        .join(", ");
      const biomeLabel = crop.biomeTag
        ? `${BIOME_TAG_META[crop.biomeTag]?.name ?? titleCaseSlug(crop.biomeTag)} only`
        : "All biomes";
      const farmlandSuffix =
        crop.farmland === "flooded_farmland"
          ? " (requires Flooded Farmland)"
          : "";
      const preferredBiome = `${biomeLabel}${farmlandSuffix}; drops from ${dropNames} (and dungeon chests)`;

      return {
        id: crop.id,
        name: resolveItemDisplayName(crop.id, lang),
        category: "crop" as FoodItemCategory,
        tier: 0 as const,
        nutrition: 1,
        saturationModifier: 0.3,
        isEdible: true,
        citizenEdible: false,
        isMinecoloniesFood: false,
        isExcludedFood: false,
        isContainer: false,
        usingConvertsTo: null,
        craftRemainder: null,
        cropBiomeTag: crop.biomeTag,
        cropPreferredBiome: preferredBiome,
        cropFarmland: crop.farmland,
        cropDroppedFrom: crop.droppedFrom,
        producedBy: ["farmer"],
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id));

  // 4. MineColonies doughs, culinary ingredients, and large bottles
  const ingredientFields = [
    "breadDough",
    "cookieDough",
    "cakeBatter",
    "rawPumpkinPie",
    "muffin_dough",
    "manchet_dough",
    "raw_noodle",
    "butter",
    "cornmeal",
    "creamcheese",
    "soysauce",
    "large_empty_bottle",
    "large_water_bottle",
    "large_milk_bottle",
    "large_soy_milk_bottle",
  ];

  for (const field of ingredientFields) {
    const itemId = fieldToId.get(field);
    if (!itemId) continue;

    // Parse craftRemainder from ModItemsInitializer if present
    const assignRegex = new RegExp(
      `ModItems\\.${field}\\s*=\\s*[^;]+;`
    );
    const assignMatch = text.match(assignRegex);
    let craftRemainder: string | null = null;
    if (assignMatch) {
      const remMatch = assignMatch[0].match(
        /\.craftRemainder\(\s*ModItems\.([A-Za-z0-9_]+)\s*\)/
      );
      if (remMatch) {
        craftRemainder = fieldToId.get(remMatch[1]) ?? null;
      }
    }

    const isContainer = CONTAINER_IDS.has(itemId);
    const isLargeMilk = itemId === "minecolonies:large_milk_bottle";
    const category: FoodItemCategory = isContainer
      ? "container"
      : isLargeMilk
        ? "animal_product"
        : "ingredient";

    mcIngredients.push({
      id: itemId,
      name: resolveItemDisplayName(itemId, lang),
      category,
      tier: 0,
      nutrition: 0,
      saturationModifier: 0,
      isEdible: false,
      citizenEdible: false,
      isMinecoloniesFood: false,
      isExcludedFood: false,
      isContainer,
      usingConvertsTo: null,
      craftRemainder,
      cropBiomeTag: null,
      cropPreferredBiome: null,
      cropFarmland: null,
      cropDroppedFrom: [],
      producedBy: isLargeMilk ? ["cowboy"] : [],
    });
  }

  return [...mcFoods, ...mcCrops, ...mcIngredients];
}

function resolveCraftingIngredient(
  ing: RawCraftingIngredient | RawCraftingIngredient[],
  rawMeatTag: string[]
): { itemId: string; alternatives?: string[] } | null {
  if (Array.isArray(ing)) {
    const alts = ing
      .map((x) => x.item)
      .filter((x): x is string => Boolean(x));
    if (alts.length === 0) return null;
    return { itemId: alts[0], alternatives: alts };
  }
  if (ing.item) {
    return { itemId: ing.item };
  }
  if (ing.tag) {
    const alts =
      ing.tag === "minecolonies:rawmeat"
        ? rawMeatTag
        : (TAG_EXPANSIONS[ing.tag] ?? [ing.tag]);
    return { itemId: alts[0], alternatives: alts };
  }
  return null;
}

function parseFoodRecipes(
  sourceDir: string,
  itemsById: Map<string, FoodItem>,
  bakerProductSet: Set<string>,
  rawMeatTag: string[]
): FoodRecipe[] {
  const recipes: FoodRecipe[] = [];

  // 1. Crafter recipes: chef (kitchen) & baker
  const crafterDirs: Array<{
    dir: string;
    crafter: string;
    crafterLabel: string;
    prefix: string;
  }> = [
    {
      dir: path.join(
        sourceDir,
        "src/datagen/generated/minecolonies/data/minecolonies/crafterrecipes/chef"
      ),
      crafter: "kitchen",
      crafterLabel: "Cookery (Chef's Kitchen)",
      prefix: "kitchen_",
    },
    {
      dir: path.join(
        sourceDir,
        "src/datagen/generated/minecolonies/data/minecolonies/crafterrecipes/baker"
      ),
      crafter: "baker",
      crafterLabel: "Bakery",
      prefix: "baker_",
    },
  ];

  for (const cfg of crafterDirs) {
    if (!fs.existsSync(cfg.dir)) continue;
    for (const file of fs.readdirSync(cfg.dir).sort()) {
      if (!file.endsWith(".json")) continue;
      const slug = file.replace(/\.json$/, "");
      const raw = readJson<RawCrafterRecipeJson>(path.join(cfg.dir, file));
      const outputId = raw.result?.id;
      if (!outputId || !itemsById.has(outputId)) continue;

      const inputMap = new Map<string, FoodRecipeInput>();
      for (const inp of raw.inputs ?? []) {
        const itemId = inp.id ?? inp.item ?? "";
        if (!itemId) continue;
        const count = inp.count ?? 1;
        const existing = inputMap.get(itemId);
        if (existing) {
          existing.count += count;
        } else {
          const entry: FoodRecipeInput = { itemId, count };
          if (CONTAINER_IDS.has(itemId)) entry.isContainer = true;
          inputMap.set(itemId, entry);
        }
      }
      const inputs = [...inputMap.values()];

      const intermediate =
        raw.intermediate && raw.intermediate !== "minecraft:air"
          ? raw.intermediate
          : null;

      const secondaryOutputs = raw["loot-table"]
        ? parseLootTableSecondary(sourceDir, raw["loot-table"])
        : [];

      const recipe: FoodRecipe = {
        id: `${cfg.prefix}${slug}`,
        outputId,
        outputCount: raw.result?.count ?? 1,
        crafter: cfg.crafter,
        crafterLabel: cfg.crafterLabel,
        sourceType: "crafter_recipe",
        minBuildingLevel: raw["min-building-level"] ?? 1,
        maxBuildingLevel: raw["max-building-level"] ?? null,
        researchId: raw["research-id"] ?? null,
        biomeTag: null,
        intermediate,
        inputs,
      };
      if (secondaryOutputs.length > 0) {
        recipe.secondaryOutputs = secondaryOutputs;
      }
      recipes.push(recipe);
    }
  }

  // 2. Mod crafting recipes in data/minecolonies/recipe/*.json
  const recipeDir = path.join(
    sourceDir,
    "src/datagen/generated/minecolonies/data/minecolonies/recipe"
  );
  if (fs.existsSync(recipeDir)) {
    const allowedTypes = new Set([
      "minecraft:crafting_shapeless",
      "minecraft:crafting_shaped",
      "minecolonies:zero_waste",
    ]);

    for (const file of fs.readdirSync(recipeDir).sort()) {
      if (!file.endsWith(".json")) continue;
      const slug = file.replace(/\.json$/, "");
      const raw = readJson<RawCraftingRecipeJson>(path.join(recipeDir, file));
      if (!allowedTypes.has(raw.type)) continue;
      const outputId = raw.result?.id;
      if (!outputId || !itemsById.has(outputId)) continue;

      // Aggregate ingredients preserving first-seen order
      const inputMap = new Map<string, FoodRecipeInput>();
      const addIngredient = (
        ing: RawCraftingIngredient | RawCraftingIngredient[]
      ) => {
        const resolved = resolveCraftingIngredient(ing, rawMeatTag);
        if (!resolved) return;
        const existing = inputMap.get(resolved.itemId);
        if (existing) {
          existing.count += 1;
        } else {
          const entry: FoodRecipeInput = {
            itemId: resolved.itemId,
            count: 1,
          };
          if (resolved.alternatives) entry.alternatives = resolved.alternatives;
          if (CONTAINER_IDS.has(resolved.itemId)) entry.isContainer = true;
          inputMap.set(resolved.itemId, entry);
        }
      };

      if (raw.ingredients) {
        for (const ing of raw.ingredients) {
          addIngredient(ing);
        }
      } else if (raw.pattern && raw.key) {
        for (const row of raw.pattern) {
          for (const ch of row) {
            if (ch === " ") continue;
            const ing = raw.key[ch];
            if (ing) addIngredient(ing);
          }
        }
      }

      const inputs = [...inputMap.values()];

      // Determine crafter & min level
      let crafter = "kitchen";
      let crafterLabel = "Cookery (Chef's Kitchen)";
      let minBuildingLevel = 1;
      let prefix = "kitchen_";

      if (outputId === "minecolonies:large_empty_bottle") {
        crafter = "glassblower";
        crafterLabel = "Glassblower's Hut";
        prefix = "glassblower_";
      } else if (outputId === "minecolonies:large_water_bottle") {
        crafter = "crafting";
        crafterLabel = "Crafting Table (or Baker Water Jug)";
        prefix = "crafting_";
      } else if (bakerProductSet.has(outputId)) {
        crafter = "baker";
        crafterLabel = "Bakery";
        minBuildingLevel = 3;
        prefix = "baker_";
      }

      // Compute secondary outputs from craftRemainders (unless zero_waste)
      const secondaryMap = new Map<string, number>();
      if (raw.type !== "minecolonies:zero_waste") {
        for (const inp of inputs) {
          const itemDef = itemsById.get(inp.itemId);
          if (itemDef?.craftRemainder) {
            secondaryMap.set(
              itemDef.craftRemainder,
              (secondaryMap.get(itemDef.craftRemainder) ?? 0) + inp.count
            );
          }
        }
      }
      const secondaryOutputs = [...secondaryMap.entries()].map(
        ([itemId, count]) => ({ itemId, count, chance: 1 })
      );

      const recipe: FoodRecipe = {
        id: `${prefix}${slug}`,
        outputId,
        outputCount: raw.result?.count ?? 1,
        crafter,
        crafterLabel,
        sourceType: "mod_crafting",
        minBuildingLevel,
        maxBuildingLevel: null,
        researchId: null,
        biomeTag: null,
        intermediate: null,
        inputs,
      };
      if (secondaryOutputs.length > 0) {
        recipe.secondaryOutputs = secondaryOutputs;
      }
      recipes.push(recipe);
    }
  }

  // 3. Vanilla crafting & smelting recipes
  recipes.push(...VANILLA_RECIPES);

  return recipes;
}

function buildFoodMechanics(): FoodCatalog["mechanics"] {
  return {
    foodQueueSize: 10,
    foodHappinessWeight: 3,
    homeLevelRules: [
      {
        homeLevel: 0,
        minNutrition: 1,
        minDiversity: 0,
        minQualityMinecoloniesFoods: 0,
        saturationConsumptionFactor: 0.3,
        upgradeWarning: null,
      },
      {
        homeLevel: 1,
        minNutrition: 1,
        minDiversity: 1,
        minQualityMinecoloniesFoods: 0,
        saturationConsumptionFactor: 0.6,
        upgradeWarning:
          "Requires a Farmer's Hut or Fisher's Hut before upgrading to Level 2",
      },
      {
        homeLevel: 2,
        minNutrition: 1,
        minDiversity: 2,
        minQualityMinecoloniesFoods: 0,
        saturationConsumptionFactor: 0.725,
        upgradeWarning:
          "Requires a Restaurant menu with at least one Tier 1+ MineColonies food before upgrading to Level 3",
      },
      {
        homeLevel: 3,
        minNutrition: 4,
        minDiversity: 3,
        minQualityMinecoloniesFoods: 1,
        saturationConsumptionFactor: 1,
        upgradeWarning:
          "Requires a Restaurant menu with at least one Tier 2+ MineColonies food before upgrading to Level 4",
      },
      {
        homeLevel: 4,
        minNutrition: 5,
        minDiversity: 4,
        minQualityMinecoloniesFoods: 2,
        saturationConsumptionFactor: 1.2,
        upgradeWarning:
          "Requires a Restaurant menu with at least one Tier 2+ MineColonies food before upgrading to Level 5",
      },
      {
        homeLevel: 5,
        minNutrition: 6,
        minDiversity: 5,
        minQualityMinecoloniesFoods: 3,
        saturationConsumptionFactor: 1.5,
        upgradeWarning: null,
      },
    ],
    tierRules: {
      sourceMethod: "FoodUtils.getFoodTier",
      minecoloniesFoods:
        "IMinecoloniesFoodItem instances return their explicit tier (1, 2, or 3). They grant a 2.0x saturation bonus (FoodUtils.getFoodValue) and count toward the citizen food quality metric.",
      nonMinecoloniesFoods:
        "Non-MineColonies foods return tier 1 only if nutrition >= 12 AND saturation >= 0.8 (no standard vanilla food qualifies); otherwise tier 0. They give 1.0x saturation and do NOT count toward food quality.",
      tier3Bonus:
        "Eating any Tier 3 IMinecoloniesFoodItem grants the temporary HADGREATFOOD happiness modifier (weight 2.0, value 2.0, duration 5 days) in ItemStackUtils.",
      edibilityRestrictions:
        "Citizens cannot eat raw MineColonies crops (ItemCrop), raw cookable foods (ISCOOKABLE), poisonous foods (poisonousfood tag), or excluded foods (excluded_food tag: chorus_bread, golden_bread, enchanted_golden_apple, poisonous_potato, rotten_flesh, spider_eye, tropical_fish, pufferfish, suspicious_stew). At home level >= 3, food nutrition must be >= homeLevel + 1.",
    },
    diversityAndQuality: {
      trackingField: "lastfoods (EvictingQueue of last 10 eaten food items)",
      diversityMetric:
        "Count of distinct food items in the last 10 eaten foods (minimum 1). Minimum requirement = homeLevel (1..5). Urgent complaint below homeLevel/2; normal complaint below homeLevel.",
      qualityMetric:
        "Count of IMinecoloniesFoodItem meals eaten in the last 10 foods. Minimum requirement = max(0, homeLevel - 2) (0 for L1-2, 1 for L3, 2 for L4, 3 for L5).",
      happinessFormula:
        "diversityFactor = min(5.0, diversity / homeLevel); qualityFactor = min(5.0, quality / max(1.0, homeLevel - 2.0)); foodFactor = (diversityFactor + qualityFactor) / 2.0 (applies once 10 foods are in history; before that returns 1.0).",
      maxHappinessNote:
        "Because diversityFactor caps at 5.0 and qualityFactor caps at 5.0 (out of the 10-slot history), serving 5+ distinct MineColonies meals (ideally 6-10 unique items at L5) strongly boosts both happiness and disease resistance, and Tier 3 foods add the separate HADGREATFOOD bonus.",
      diseaseModifierFormula:
        "Once 10 foods are eaten: baseModifier * 0.5 * min(2.5, 5.0 / diversity). Higher diversity lowers disease chance (5 distinct foods = 0.5x; 10 distinct foods = 0.25x).",
    },
    cropRules: {
      biomeLock:
        "MineColonies crops (ItemCrop / MinecoloniesCropBlock) can only be planted by a Farmer and survive in biomes matching their preferredBiome tag (null = any biome). They also only drop from breaking grass/ferns/seagrass/etc. in matching biomes (plus 0.5% chance in dungeon chests regardless of biome).",
      recipeBiomeLock:
        "In MineColonies 1.21, Cookery and Bakery crafting recipes have NO recipe-level biome restriction; biome gating comes solely from which crops can be grown locally (cross-biome dishes like Congee, Kimchi, Stew Trencher, Stuffed Pepper, and Tacos require trading or multi-biome farming).",
      floodedFarmland:
        "Rice (minecolonies:rice) uniquely requires Flooded Farmland (minecolonies:flooded_farmland); all other 14 MineColonies crops use regular MineColonies Farmland.",
      hoeBonus:
        "Breaking drop-source blocks with a hoe increases crop drop chance (2x wood/stone, 2.5x gold, 3x iron, 3.5x diamond, 4x netherite; shears and silk touch prevent crop drops).",
    },
    crafterBuildingRules: {
      kitchen:
        "Cookery (Chef's Kitchen, id: kitchen, unlocked by civilian/gourmand) crafts all cook_product and edible food recipes from Level 1+, smelts cookable foods, and unlocks 15 built-in Tier 2/3 specialty recipes (crafterrecipes/chef) at Building Level 4+.",
      baker:
        "Bakery (id: baker) uses built-in crafterrecipes/baker from Level 1..5 (e.g. flatbread/manchet/muffin/lembas_scone/water_jug at L1, cookie at L2, bread_dough3/sugary_bread/pumpkin_pie at L3, milky_bread/cake/mintchoco_cheesecake/mushroom_pizza at L4, golden_bread at L5, chorus_bread with Knowledge of the End research). Teachable crafting/smelting recipes (cornmeal, cheese_pizza, plain_cheesecake, apple_pie) unlock at Building Level 3+.",
      cook: "Restaurant (id: cook) serves food on its configured menu to citizens and uses its furnaces to cook raw cookable items (meats, fish, potatoes, kelp) whose cooked outputs are on the menu.",
      cowboy:
        "Cowhand's Hut (id: cowboy) produces beef, milk_bucket (with bucket), large_milk_bottle (with large_empty_bottle), and mushroom_stew (from Mooshrooms with bowl).",
    },
  };
}

export function extractFoodCatalog(
  sourceDir: string,
  repoRoot: string
): FoodCatalog {
  const lang = loadLangMap(sourceDir);
  const tagsItemDir = path.join(
    sourceDir,
    "src/datagen/generated/minecolonies/data/minecolonies/tags/item"
  );

  const excludedTag = readJson<RawTagJson>(
    path.join(tagsItemDir, "excluded_food.json")
  );
  const excludedSet = new Set(excludedTag.values ?? []);

  const bakerProductTag = readJson<RawTagJson>(
    path.join(tagsItemDir, "baker_product.json")
  );
  const bakerProductSet = new Set(bakerProductTag.values ?? []);

  const rawMeatTagFile = path.join(tagsItemDir, "rawmeat.json");
  const rawMeatRawValues = fs.existsSync(rawMeatTagFile)
    ? (readJson<RawTagJson>(rawMeatTagFile).values ?? [])
    : [];
  const rawMeatTag: string[] = [];
  for (const val of rawMeatRawValues) {
    if (val.startsWith("#")) {
      const expanded = TAG_EXPANSIONS[val.slice(1)] ?? [];
      for (const item of expanded) {
        if (!rawMeatTag.includes(item)) rawMeatTag.push(item);
      }
    } else if (!rawMeatTag.includes(val)) {
      rawMeatTag.push(val);
    }
  }
  if (rawMeatTag.length === 0) {
    rawMeatTag.push(...TAG_EXPANSIONS["c:foods/raw_meat"]);
  }

  // Identify outputs produced by crafterrecipes/baker to classify baked foods
  const bakerDir = path.join(
    sourceDir,
    "src/datagen/generated/minecolonies/data/minecolonies/crafterrecipes/baker"
  );
  const bakerCrafterOutputs = new Set<string>();
  if (fs.existsSync(bakerDir)) {
    for (const file of fs.readdirSync(bakerDir)) {
      if (!file.endsWith(".json")) continue;
      const raw = readJson<RawCrafterRecipeJson>(path.join(bakerDir, file));
      if (raw.result?.id) bakerCrafterOutputs.add(raw.result.id);
    }
  }

  const crops = parseMinecoloniesCrops(sourceDir);
  const biomeTags = parseBiomeTags(sourceDir, crops);
  const mcItems = parseMinecoloniesItems(
    sourceDir,
    lang,
    crops,
    excludedSet,
    bakerProductSet,
    bakerCrafterOutputs
  );

  const items: FoodItem[] = [...mcItems, ...VANILLA_FOOD_ITEMS];
  const itemsById = new Map(items.map((item) => [item.id, item]));
  const recipes = parseFoodRecipes(
    sourceDir,
    itemsById,
    bakerProductSet,
    rawMeatTag
  );

  const mcFoods = items.filter((i) => i.isMinecoloniesFood);
  const counts: Record<string, number> = {
    totalItems: items.length,
    minecoloniesFoodItems: mcFoods.length,
    citizenEdibleMinecoloniesFoods: mcFoods.filter((i) => i.citizenEdible)
      .length,
    tier1Foods: mcFoods.filter((i) => i.tier === 1).length,
    tier2Foods: mcFoods.filter((i) => i.tier === 2).length,
    tier3Foods: mcFoods.filter((i) => i.tier === 3).length,
    minecoloniesCrops: crops.length,
    totalRecipes: recipes.length,
    biomeTags: biomeTags.length,
  };

  const catalog: FoodCatalog = {
    meta: {
      source: path.basename(path.resolve(sourceDir)),
      minecraftVersion: "1.21",
      generatedAt: new Date().toISOString(),
      buildingIdStandard: "knowledge/minecolonies/index/buildings.json",
      counts,
    },
    mechanics: buildFoodMechanics(),
    biomeTags,
    items,
    recipes,
  };

  const outPath = path.join(
    repoRoot,
    "knowledge/minecolonies-food/food-catalog.json"
  );
  writeJson(outPath, catalog);

  return catalog;
}
