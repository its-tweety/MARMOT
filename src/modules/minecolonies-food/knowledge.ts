import fs from "node:fs";
import path from "node:path";
import type { BiomeTagInfo, FoodCatalog, FoodItem } from "./types";

let cachedCatalog: FoodCatalog | null = null;
let cachedItemMap: Map<string, FoodItem> | null = null;
let cachedBiomeMap: Map<string, BiomeTagInfo> | null = null;

const CATALOG_PATH = path.join(
  process.cwd(),
  "knowledge",
  "minecolonies-food",
  "food-catalog.json"
);

export function getFoodCatalog(): FoodCatalog {
  if (cachedCatalog) return cachedCatalog;
  const raw = fs.readFileSync(CATALOG_PATH, "utf-8");
  cachedCatalog = JSON.parse(raw) as FoodCatalog;
  return cachedCatalog;
}

export function getFoodItemMap(): Map<string, FoodItem> {
  if (cachedItemMap) return cachedItemMap;
  const catalog = getFoodCatalog();
  cachedItemMap = new Map(catalog.items.map((item) => [item.id, item]));
  return cachedItemMap;
}

export function getFoodBiomeMap(): Map<string, BiomeTagInfo> {
  if (cachedBiomeMap) return cachedBiomeMap;
  const catalog = getFoodCatalog();
  cachedBiomeMap = new Map(catalog.biomeTags.map((tag) => [tag.id, tag]));
  return cachedBiomeMap;
}
