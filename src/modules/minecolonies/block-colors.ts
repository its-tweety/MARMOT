export type RGB = [number, number, number];

const IGNORED_BLOCKS = new Set([
  "air",
  "cave_air",
  "void_air",
  "barrier",
  "light",
  "structure_void",
  "glass",
  "glass_pane",
  "tinted_glass",
  "iron_bars",
  "chain",
  "torch",
  "wall_torch",
  "soul_torch",
  "soul_wall_torch",
  "redstone_torch",
  "lantern",
  "soul_lantern",
  "vine",
  "glow_lichen",
  "short_grass",
  "grass",
  "tall_grass",
  "fern",
  "large_fern",
  "dead_bush",
  "seagrass",
  "tall_seagrass",
  "kelp",
  "kelp_plant",
  "lily_pad",
  "snow",
  "tripwire",
  "string",
  "lever",
  "redstone_wire",
]);

const EXACT_COLORS: Record<string, RGB> = {
  // Terrain & Natural
  grass_block: [106, 168, 79],
  podzol: [122, 86, 48],
  mycelium: [124, 108, 128],
  dirt: [134, 96, 67],
  coarse_dirt: [119, 85, 59],
  rooted_dirt: [144, 103, 76],
  dirt_path: [158, 134, 82],
  farmland: [110, 74, 44],
  mud: [60, 57, 61],
  clay: [158, 164, 176],
  sand: [219, 207, 163],
  red_sand: [189, 102, 44],
  sandstone: [216, 203, 155],
  red_sandstone: [181, 97, 36],
  gravel: [131, 127, 126],
  stone: [125, 125, 125],
  cobblestone: [118, 118, 118],
  mossy_cobblestone: [103, 121, 99],
  stone_bricks: [122, 122, 122],
  mossy_stone_bricks: [114, 126, 107],
  cracked_stone_bricks: [116, 116, 116],
  smooth_stone: [158, 158, 158],
  granite: [154, 107, 89],
  diorite: [188, 188, 188],
  andesite: [136, 136, 136],
  deepslate: [76, 76, 82],
  cobbled_deepslate: [72, 72, 78],
  deepslate_bricks: [70, 70, 76],
  deepslate_tiles: [54, 54, 60],
  tuff: [108, 109, 102],
  calcite: [223, 224, 220],
  dripstone_block: [134, 107, 92],
  moss_block: [89, 117, 45],
  moss_carpet: [94, 124, 48],
  snow_block: [244, 248, 250],
  powder_snow: [240, 246, 250],
  ice: [145, 183, 253],
  packed_ice: [141, 180, 250],
  blue_ice: [116, 167, 253],
  bedrock: [52, 52, 52],
  obsidian: [24, 18, 36],
  netherrack: [111, 54, 53],
  soul_sand: [81, 62, 50],
  soul_soil: [75, 57, 46],
  basalt: [80, 81, 86],
  blackstone: [42, 36, 42],
  end_stone: [219, 222, 158],

  // Water & Lava
  water: [56, 116, 206],
  lava: [217, 98, 24],

  // Trees & Leaves
  oak_leaves: [64, 114, 43],
  spruce_leaves: [52, 86, 56],
  birch_leaves: [86, 128, 66],
  jungle_leaves: [56, 122, 38],
  acacia_leaves: [88, 118, 42],
  dark_oak_leaves: [52, 92, 34],
  mangrove_leaves: [66, 108, 46],
  cherry_leaves: [228, 162, 186],
  azalea_leaves: [90, 126, 46],
  flowering_azalea_leaves: [128, 118, 96],

  // Wood & Planks
  oak_planks: [162, 130, 78],
  oak_log: [112, 86, 52],
  spruce_planks: [114, 84, 48],
  spruce_log: [59, 39, 20],
  birch_planks: [192, 175, 121],
  birch_log: [216, 214, 206],
  jungle_planks: [160, 115, 80],
  acacia_planks: [168, 90, 50],
  dark_oak_planks: [66, 43, 20],
  dark_oak_log: [52, 35, 18],
  mangrove_planks: [117, 54, 48],
  cherry_planks: [226, 178, 172],
  bamboo_planks: [193, 173, 80],
  crimson_planks: [101, 48, 70],
  warped_planks: [43, 104, 99],

  // Building Materials & Roofs
  bricks: [150, 97, 83],
  brick_stairs: [150, 97, 83],
  brick_slab: [150, 97, 83],
  mud_bricks: [137, 103, 79],
  terracotta: [152, 94, 67],
  copper_block: [192, 107, 79],
  exposed_copper: [161, 125, 103],
  weathered_copper: [108, 153, 110],
  oxidized_copper: [82, 162, 132],
  hay_block: [184, 148, 46],
  wheat: [176, 152, 52],
  carrots: [84, 144, 52],
  potatoes: [80, 140, 56],
  beetroots: [108, 136, 58],
  sugar_cane: [132, 180, 86],
  pumpkin: [198, 118, 24],
  melon: [114, 146, 30],
  cactus: [74, 114, 46],
  bookshelf: [148, 114, 72],
  crafting_table: [148, 104, 62],
  chest: [164, 118, 52],
  barrel: [136, 102, 62],
};

function stripNamespace(fullBlockName: string): string {
  const lower = fullBlockName.toLowerCase();
  return lower.includes(":") ? lower.split(":").pop() || lower : lower;
}

export function isIgnoredSurfaceBlock(fullBlockName: string): boolean {
  const name = stripNamespace(fullBlockName);
  if (IGNORED_BLOCKS.has(name)) return true;
  if (name.endsWith("_air") || name.endsWith("_carpet") && name !== "moss_carpet") {
    return false;
  }
  if (name.includes("button") || name.includes("pressure_plate") || name.includes("sign")) {
    return true;
  }
  return false;
}

export function isWaterBlock(fullBlockName: string): boolean {
  const name = stripNamespace(fullBlockName);
  return name === "water" || name === "flowing_water" || name === "bubble_column";
}

/**
 * Resolves an RGB color for any vanilla or modded Minecraft block
 * (including Domum Ornamentum shingles/timber frames, MineColonies huts, biome mods, etc.).
 */
export function getBlockColor(fullBlockName: string): RGB {
  const name = stripNamespace(fullBlockName);
  if (EXACT_COLORS[name]) return EXACT_COLORS[name];

  // Keyword fallbacks for stairs/slabs/fences/walls/modded blocks
  if (name.includes("water")) return [56, 116, 206];
  if (name.includes("lava")) return [217, 98, 24];
  if (name.includes("leaves") || name.includes("foliage")) return [64, 114, 43];
  if (name.includes("grass") || name.includes("moss")) return [106, 168, 79];
  if (name.includes("shingle") || name.includes("roof")) return [134, 82, 58];
  if (name.includes("timber_frame") || name.includes("framed")) return [184, 152, 108];
  if (name.includes("blockhut") || name.includes("minecolonies")) return [214, 170, 72];
  if (name.includes("deepslate") || name.includes("slate")) return [72, 72, 80];
  if (name.includes("blackstone") || name.includes("basalt")) return [48, 44, 52];
  if (name.includes("cobble")) return [116, 116, 116];
  if (name.includes("sandstone")) return [214, 200, 152];
  if (name.includes("sand")) return [218, 206, 162];
  if (name.includes("brick")) return [144, 96, 82];
  if (name.includes("stone") || name.includes("andesite") || name.includes("tuff")) {
    return [126, 126, 128];
  }
  if (name.includes("diorite") || name.includes("quartz") || name.includes("calcite")) {
    return [212, 210, 206];
  }
  if (name.includes("granite")) return [152, 106, 88];
  if (name.includes("dark_oak")) return [68, 45, 22];
  if (name.includes("spruce")) return [108, 78, 46];
  if (name.includes("birch")) return [192, 175, 121];
  if (name.includes("cherry")) return [218, 164, 168];
  if (name.includes("acacia")) return [168, 92, 52];
  if (name.includes("oak") || name.includes("wood") || name.includes("plank") || name.includes("log")) {
    return [154, 120, 72];
  }
  if (name.includes("oxidized") || name.includes("weathered")) return [88, 158, 128];
  if (name.includes("copper")) return [188, 108, 78];
  if (name.includes("terracotta")) return [156, 98, 72];
  if (name.includes("snow") || name.includes("white")) return [236, 240, 244];
  if (name.includes("ice")) return [145, 183, 253];
  if (name.includes("red")) return [166, 52, 52];
  if (name.includes("blue") || name.includes("lapis")) return [62, 92, 178];
  if (name.includes("green") || name.includes("emerald")) return [76, 140, 62];
  if (name.includes("yellow") || name.includes("gold") || name.includes("hay")) {
    return [204, 176, 56];
  }
  if (name.includes("purple") || name.includes("amethyst")) return [124, 72, 168];
  if (name.includes("orange")) return [208, 122, 46];
  if (name.includes("cyan") || name.includes("prismarine")) return [68, 148, 152];
  if (name.includes("brown") || name.includes("dirt") || name.includes("mud")) {
    return [124, 88, 60];
  }
  if (name.includes("black")) return [34, 34, 40];
  if (name.includes("gray") || name.includes("grey") || name.includes("iron")) {
    return [136, 140, 148];
  }

  return [132, 136, 146];
}

export function shadeColor(rgb: RGB, shadeFactor: number): RGB {
  return [
    Math.max(0, Math.min(255, Math.round(rgb[0] * shadeFactor))),
    Math.max(0, Math.min(255, Math.round(rgb[1] * shadeFactor))),
    Math.max(0, Math.min(255, Math.round(rgb[2] * shadeFactor))),
  ];
}
