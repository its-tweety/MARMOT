import fs from "node:fs";
import path from "node:path";

export interface BuildingIndexEntry {
  id: string;
  name: string;
  plural?: string;
  aliases?: string[];
  group?: string;
  description?: string;
  workers?: string[];
  maxLevel?: number;
}

export function readJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
}

export function writeJson(filePath: string, data: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf-8");
}

export function walkJsonFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkJsonFiles(full));
    } else if (entry.name.endsWith(".json")) {
      results.push(full);
    }
  }
  return results.sort();
}

/**
 * Loads and merges MineColonies English localization files from the source tree.
 */
export function loadLangMap(sourceDir: string): Record<string, string> {
  const candidates = [
    path.join(
      sourceDir,
      "src/datagen/generated/minecolonies/assets/minecolonies/lang/default.json"
    ),
    path.join(
      sourceDir,
      "src/datagen/generated/minecolonies/assets/minecolonies/lang/tag.item.json"
    ),
    path.join(
      sourceDir,
      "src/main/resources/assets/minecolonies/lang/manual_en_us.json"
    ),
    path.join(
      sourceDir,
      "src/main/resources/assets/minecolonies/lang/en_us.json"
    ),
  ];

  const merged: Record<string, string> = {};
  for (const file of candidates) {
    if (fs.existsSync(file)) {
      Object.assign(merged, readJson<Record<string, string>>(file));
    }
  }
  return merged;
}

export function loadBuildingsIndex(
  repoRoot: string
): Map<string, BuildingIndexEntry> {
  const indexPath = path.join(
    repoRoot,
    "knowledge/minecolonies/index/buildings.json"
  );
  const map = new Map<string, BuildingIndexEntry>();
  if (!fs.existsSync(indexPath)) return map;
  const entries = readJson<BuildingIndexEntry[]>(indexPath);
  for (const entry of entries) {
    map.set(entry.id, entry);
  }
  return map;
}

/**
 * Canonical English display names for vanilla Minecraft items/tags whose
 * names differ from simple title-casing (e.g. cooked_beef -> Steak).
 */
export const VANILLA_DISPLAY_NAMES: Record<string, string> = {
  "minecraft:cooked_beef": "Steak",
  "minecraft:beef": "Raw Beef",
  "minecraft:porkchop": "Raw Porkchop",
  "minecraft:mutton": "Raw Mutton",
  "minecraft:chicken": "Raw Chicken",
  "minecraft:rabbit": "Raw Rabbit",
  "minecraft:cod": "Raw Cod",
  "minecraft:salmon": "Raw Salmon",
  "minecraft:melon_slice": "Melon Slice",
  "minecraft:milk_bucket": "Milk Bucket",
  "minecraft:water_bucket": "Water Bucket",
  "minecraft:honey_bottle": "Honey Bottle",
  "minecraft:glass_bottle": "Glass Bottle",
  "minecraft:hay_block": "Hay Bale",
  "minecraft:redstone": "Redstone Dust",
  "minecraft:gunpowder": "Gunpowder",
  "minecraft:tnt": "TNT",
  "minecraft:ender_pearl": "Ender Pearl",
  "minecraft:ender_eye": "Eye of Ender",
  "minecraft:nether_wart": "Nether Wart",
  "minecraft:blaze_rod": "Blaze Rod",
  "minecraft:chorus_fruit": "Chorus Fruit",
  "minecraft:popped_chorus_fruit": "Popped Chorus Fruit",
  "minecraft:chorus_flower": "Chorus Flower",
  "minecraft:totem_of_undying": "Totem of Undying",
  "minecraft:glistering_melon_slice": "Glistering Melon Slice",
  "minecraft:lapis_lazuli": "Lapis Lazuli",
  "minecraft:lapis_block": "Block of Lapis Lazuli",
  "minecraft:emerald_block": "Block of Emerald",
  "minecraft:diamond_block": "Block of Diamond",
  "minecraft:gold_block": "Block of Gold",
  "minecraft:iron_block": "Block of Iron",
  "minecraft:coal_block": "Block of Coal",
  "minecraft:redstone_block": "Block of Redstone",
  "minecraft:quartz_block": "Block of Quartz",
  "minecraft:netherite_ingot": "Netherite Ingot",
  "minecraft:netherite_block": "Block of Netherite",
  "minecraft:prismarine_crystals": "Prismarine Crystals",
  "minecraft:prismarine_shard": "Prismarine Shard",
  "minecraft:heart_of_the_sea": "Heart of the Sea",
  "minecraft:nautilus_shell": "Nautilus Shell",
  "minecraft:slime_ball": "Slimeball",
  "minecraft:magma_cream": "Magma Cream",
  "minecraft:ghast_tear": "Ghast Tear",
  "minecraft:phantom_membrane": "Phantom Membrane",
  "minecraft:fermented_spider_eye": "Fermented Spider Eye",
  "minecraft:spider_eye": "Spider Eye",
  "minecraft:rotten_flesh": "Rotten Flesh",
  "minecraft:flint_and_steel": "Flint and Steel",
  "minecraft:oak_planks": "Oak Planks",
  "minecraft:oak_slab": "Oak Slab",
  "minecraft:short_grass": "Short Grass",
  "minecraft:tall_grass": "Tall Grass",
  "minecraft:dead_bush": "Dead Bush",
  "minecraft:small_dripleaf": "Small Dripleaf",
  "#minecraft:planks": "Any Planks",
  "#minecraft:iron_ores": "Any Iron Ore",
  "#minecraft:gold_ores": "Any Gold Ore",
  "#minecraft:diamond_ores": "Any Diamond Ore",
  "#minecolonies:concrete": "Any Concrete",
};

export function titleCaseSlug(slug: string): string {
  return slug
    .replace(/^#/, "")
    .replace(/^[a-z0-9_]+:/, "")
    .split(/[_\-/]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function resolveItemDisplayName(
  itemOrTagId: string,
  lang: Record<string, string>
): string {
  if (VANILLA_DISPLAY_NAMES[itemOrTagId]) {
    return VANILLA_DISPLAY_NAMES[itemOrTagId];
  }

  if (itemOrTagId.startsWith("#")) {
    const clean = itemOrTagId.slice(1);
    const [ns, ...rest] = clean.split(":");
    const tagPath = rest.join(":");
    const tagKey = `tag.item.${ns}.${tagPath.replace(/\//g, ".")}`;
    if (lang[tagKey]) return lang[tagKey];
    return `Any ${titleCaseSlug(tagPath)}`;
  }

  const [ns, ...rest] = itemOrTagId.split(":");
  const itemPath = rest.join(":");
  if (ns && itemPath) {
    const itemKey = `item.${ns}.${itemPath}`;
    if (lang[itemKey]) return lang[itemKey];
    const blockKey = `block.${ns}.${itemPath}`;
    if (lang[blockKey]) return lang[blockKey];
  }

  return titleCaseSlug(itemOrTagId);
}
