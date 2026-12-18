import type { ColonyFullState } from "@/core/types";
import type {
  AnalyzedFoodOption,
  ColonyFoodAnalysis,
  ColonyFoodPantry,
  ColonyProducedSource,
  FoodCatalog,
  FoodItem,
  FoodRecipe,
  NextUnlockSuggestion,
  RecipeChainStep,
  RecommendedMenuPlan,
} from "./types";

const WATER_AND_CONTAINERS = [
  "minecraft:water_bucket",
  "minecolonies:large_water_bottle",
  "minecolonies:large_empty_bottle",
  "minecraft:bowl",
  "minecraft:glass_bottle",
  "minecraft:bucket",
];

const FOOD_HUT_LABELS: Record<string, string> = {
  farmer: "Farm",
  plantation: "Plantation",
  cowboy: "Cowhand's Hut",
  swineherder: "Swineherd's Hut",
  shepherd: "Shepherd's Hut",
  chickenherder: "Chicken Herder's Hut",
  rabbithutch: "Rabbit Hutch",
  fisherman: "Fisher's Hut",
  beekeeper: "Apiary",
  lumberjack: "Forester's Hut",
  netherworker: "Nether Mine",
  kitchen: "Cookery (Chef's Kitchen)",
  baker: "Bakery",
  cook: "Restaurant",
  glassblower: "Glassblower's Hut",
  sawmill: "Sawmill",
};

/**
 * Direct raw items produced by colony huts (excluding Farm fields, which are detected
 * specifically from planted `fields` in NBT so we don't assume every crop is planted).
 */
const HUT_DIRECT_PRODUCTS: Record<string, string[]> = {
  cowboy: [
    "minecraft:beef",
    "minecraft:milk_bucket",
    "minecolonies:large_milk_bottle",
    "minecraft:mushroom_stew",
  ],
  swineherder: ["minecraft:porkchop"],
  shepherd: ["minecraft:mutton"],
  chickenherder: ["minecraft:chicken", "minecraft:egg"],
  rabbithutch: ["minecraft:rabbit"],
  fisherman: ["minecraft:cod", "minecraft:salmon"],
  beekeeper: ["minecraft:honey_bottle"],
  lumberjack: ["minecraft:apple"],
  netherworker: ["minecraft:brown_mushroom", "minecraft:red_mushroom"],
  glassblower: ["minecraft:glass_bottle", "minecolonies:large_empty_bottle"],
  sawmill: ["minecraft:bowl"],
};

const PLANTATION_DEFAULT_PRODUCTS = [
  "minecraft:sugar_cane",
  "minecraft:cocoa_beans",
  "minecraft:kelp",
  "minecraft:glow_berries",
];

/**
 * Normalizes a MineColonies NBT field crop label (e.g. "Durum", "Wheat Seeds", "Potato",
 * "Bell Pepper", "minecraft:carrots") into the canonical item ID from `food-catalog.json`.
 */
export function resolveFieldCropToItemId(
  rawCrop: string,
  catalog: FoodCatalog
): string | null {
  const cleaned = rawCrop
    .trim()
    .toLowerCase()
    .replace(/^minecolonies:/, "")
    .replace(/^minecraft:/, "")
    .replace(/_?seeds?$/, "")
    .replace(/\s+seeds?$/, "")
    .replace(/[\s-]+/g, "_")
    .replace(/^_+|_+$/g, "");

  if (!cleaned || cleaned === "empty" || cleaned === "none" || cleaned === "air") {
    return null;
  }

  const aliasMap: Record<string, string> = {
    wheat: "minecraft:wheat",
    carrot: "minecraft:carrot",
    carrots: "minecraft:carrot",
    potato: "minecraft:potato",
    potatoes: "minecraft:potato",
    beetroot: "minecraft:beetroot",
    beetroots: "minecraft:beetroot",
    pumpkin: "minecraft:pumpkin",
    melon: "minecraft:melon_slice",
    melon_slice: "minecraft:melon_slice",
    sugar_cane: "minecraft:sugar_cane",
    sugarcane: "minecraft:sugar_cane",
    cocoa: "minecraft:cocoa_beans",
    cocoa_beans: "minecraft:cocoa_beans",
    kelp: "minecraft:kelp",
    glow_berries: "minecraft:glow_berries",
    sweet_berries: "minecraft:sweet_berries",
    bell_pepper: "minecolonies:bell_pepper",
    bellpepper: "minecolonies:bell_pepper",
    butternut_squash: "minecolonies:butternut_squash",
    butternut: "minecolonies:butternut_squash",
    cabbage: "minecolonies:cabbage",
    chickpea: "minecolonies:chickpea",
    corn: "minecolonies:corn",
    durum: "minecolonies:durum",
    durum_wheat: "minecolonies:durum",
    eggplant: "minecolonies:eggplant",
    garlic: "minecolonies:garlic",
    mint: "minecolonies:mint",
    nether_pepper: "minecolonies:nether_pepper",
    onion: "minecolonies:onion",
    peas: "minecolonies:peas",
    pea: "minecolonies:peas",
    rice: "minecolonies:rice",
    soybean: "minecolonies:soybean",
    soybeans: "minecolonies:soybean",
    tomato: "minecolonies:tomato",
    tomatoes: "minecolonies:tomato",
  };

  if (aliasMap[cleaned]) return aliasMap[cleaned];

  // Fallback: match against catalog item IDs or names
  for (const item of catalog.items) {
    const bareId = item.id.replace(/^(minecolonies|minecraft):/, "").toLowerCase();
    const bareName = item.name.toLowerCase().replace(/[\s-]+/g, "_");
    if (bareId === cleaned || bareName === cleaned) {
      return item.id;
    }
  }

  return null;
}

export function computeEffectiveSaturation(item: FoodItem): number {
  // Exact MineColonies FoodUtils.getFoodValue formula:
  // vanilla saturation = nutrition * saturationModifier * 2;
  // IMinecoloniesFoodItem gets a 2.0x saturation bonus!
  const base = item.nutrition * item.saturationModifier * 2;
  return Number((item.isMinecoloniesFood ? base * 2 : base).toFixed(2));
}

function getBuildingLevelsMap(state: ColonyFullState): Map<string, { maxLevel: number; count: number }> {
  const map = new Map<string, { maxLevel: number; count: number }>();
  for (const b of state.buildings) {
    const key = b.buildingType.toLowerCase();
    const prev = map.get(key);
    if (!prev) {
      map.set(key, { maxLevel: b.level, count: 1 });
    } else {
      prev.maxLevel = Math.max(prev.maxLevel, b.level);
      prev.count += 1;
    }
  }
  return map;
}

function getUnlockedResearchSet(state: ColonyFullState): Set<string> {
  const set = new Set<string>();
  for (const r of state.research) {
    if (r.status === "unlocked") {
      set.add(r.researchId.toLowerCase());
      const bare = r.researchId.split("/").pop()?.toLowerCase();
      if (bare) set.add(bare);
    }
  }
  return set;
}

function checkRecipeBuildingReady(
  recipe: FoodRecipe,
  buildingLevels: Map<string, { maxLevel: number; count: number }>,
  unlockedResearch: Set<string>
): { ready: boolean; note: string | null } {
  if (recipe.crafter === "crafting") {
    return { ready: true, note: null };
  }

  const info = buildingLevels.get(recipe.crafter);
  const label = FOOD_HUT_LABELS[recipe.crafter] || recipe.crafterLabel;
  if (!info || info.maxLevel < 1) {
    return {
      ready: false,
      note: `Needs ${label} Lv ${recipe.minBuildingLevel} (not built)`,
    };
  }
  if (info.maxLevel < recipe.minBuildingLevel) {
    return {
      ready: false,
      note: `Needs ${label} Lv ${recipe.minBuildingLevel} (currently Lv ${info.maxLevel})`,
    };
  }
  if (recipe.researchId) {
    const req = recipe.researchId.toLowerCase();
    const reqBare = req.split("/").pop() || req;
    if (!unlockedResearch.has(req) && !unlockedResearch.has(reqBare)) {
      return {
        ready: false,
        note: `Needs University research: ${recipe.researchId}`,
      };
    }
  }

  return { ready: true, note: null };
}

interface DerivedInfo {
  recipe: FoodRecipe;
  depth: number;
  chain: RecipeChainStep[];
  buildingReady: boolean;
  buildingBlockers: string[];
  requiredBiomeTags: Set<string>;
}

/**
 * Pure fixpoint transitive closure over all recipes starting from `baseAvailable`.
 * Resolves multi-step derivative chains (e.g., Durum -> Raw Noodle -> Ramen,
 * Milk -> Butter -> Croissant, Soybean -> Soy Milk -> Tofu / Soy Sauce / Butter).
 */
function runTransitiveClosure(
  baseAvailable: Set<string>,
  catalog: FoodCatalog,
  itemMap: Map<string, FoodItem>,
  buildingLevels: Map<string, { maxLevel: number; count: number }>,
  unlockedResearch: Set<string>,
  assumeContainersAndWater: boolean
): Map<string, DerivedInfo> {
  const derived = new Map<string, DerivedInfo>();

  const isAvailable = (id: string) => baseAvailable.has(id) || derived.has(id);

  const getBiomesForItem = (id: string): Set<string> => {
    const out = new Set<string>();
    const item = itemMap.get(id);
    if (item?.cropBiomeTag) out.add(item.cropBiomeTag);
    const d = derived.get(id);
    if (d) {
      for (const tag of d.requiredBiomeTags) out.add(tag);
    }
    return out;
  };

  // Run fixpoint up to 10 iterations (max recipe chain depth in MineColonies is ~4)
  for (let pass = 0; pass < 10; pass++) {
    let changed = false;

    for (const recipe of catalog.recipes) {
      const resolvedInputIds: Array<{ itemId: string; count: number; isContainer: boolean }> = [];
      let allInputsOk = true;

      for (const inp of recipe.inputs) {
        const isCont = Boolean(inp.isContainer || itemMap.get(inp.itemId)?.isContainer);
        if (isCont && assumeContainersAndWater) {
          resolvedInputIds.push({ itemId: inp.itemId, count: inp.count, isContainer: true });
          continue;
        }
        const alts = inp.alternatives && inp.alternatives.length > 0 ? inp.alternatives : [inp.itemId];
        // Prefer an alternative that is directly available or building-ready
        const availableAlts = alts.filter((a) => isAvailable(a));
        if (availableAlts.length === 0) {
          allInputsOk = false;
          break;
        }
        availableAlts.sort((a, b) => {
          const aBase = baseAvailable.has(a) ? 0 : 1;
          const bBase = baseAvailable.has(b) ? 0 : 1;
          if (aBase !== bBase) return aBase - bBase;
          const aReady = derived.get(a)?.buildingReady ? 0 : 1;
          const bReady = derived.get(b)?.buildingReady ? 0 : 1;
          return aReady - bReady;
        });
        resolvedInputIds.push({
          itemId: availableAlts[0],
          count: inp.count,
          isContainer: isCont,
        });
      }

      if (!allInputsOk) continue;

      // Build full transitive chain + building readiness + required biomes
      const stepCheck = checkRecipeBuildingReady(recipe, buildingLevels, unlockedResearch);
      const chainMap = new Map<string, RecipeChainStep>();
      const blockers = new Set<string>();
      const biomes = new Set<string>();
      let maxInputDepth = 0;

      for (const inp of resolvedInputIds) {
        for (const bTag of getBiomesForItem(inp.itemId)) biomes.add(bTag);
        if (!baseAvailable.has(inp.itemId)) {
          const sub = derived.get(inp.itemId);
          if (sub) {
            maxInputDepth = Math.max(maxInputDepth, sub.depth);
            for (const s of sub.chain) {
              chainMap.set(s.recipeId, s);
            }
            for (const bl of sub.buildingBlockers) blockers.add(bl);
          }
        }
      }

      if (!stepCheck.ready && stepCheck.note) {
        blockers.add(stepCheck.note);
      }

      const outputItem = itemMap.get(recipe.outputId);
      const thisStep: RecipeChainStep = {
        recipeId: recipe.id,
        outputId: recipe.outputId,
        outputName: outputItem?.name || recipe.outputId,
        crafter: recipe.crafter,
        crafterLabel: recipe.crafterLabel,
        minBuildingLevel: recipe.minBuildingLevel,
        buildingReady: stepCheck.ready,
        buildingNote: stepCheck.note,
        inputs: resolvedInputIds.map((ri) => ({
          itemId: ri.itemId,
          name: itemMap.get(ri.itemId)?.name || ri.itemId,
          count: ri.count,
          isContainer: ri.isContainer,
        })),
      };
      chainMap.set(thisStep.recipeId, thisStep);

      const candidate: DerivedInfo = {
        recipe,
        depth: maxInputDepth + 1,
        chain: Array.from(chainMap.values()),
        buildingReady: blockers.size === 0,
        buildingBlockers: Array.from(blockers),
        requiredBiomeTags: biomes,
      };

      const existing = derived.get(recipe.outputId);
      // Replace if newly discovered, or if this route is building-ready when previous wasn't,
      // or if both have same readiness and this route is shallower (fewer steps)
      const isBetter =
        !existing ||
        (candidate.buildingReady && !existing.buildingReady) ||
        (candidate.buildingReady === existing.buildingReady &&
          candidate.depth < existing.depth);

      if (isBetter) {
        derived.set(recipe.outputId, candidate);
        changed = true;
      }
    }

    if (!changed) break;
  }

  return derived;
}

/**
 * Recursively resolves the minimal set of missing BASE ingredients (raw crops, animal products,
 * plantation items) needed to craft `targetItemId`, preventing circular loops.
 */
function findMissingBaseIngredients(
  targetItemId: string,
  availableSet: Set<string>,
  recipesByOutput: Map<string, FoodRecipe[]>,
  itemMap: Map<string, FoodItem>,
  assumeContainersAndWater: boolean,
  visiting: Set<string> = new Set()
): Set<string> | null {
  if (availableSet.has(targetItemId)) return new Set();
  if (assumeContainersAndWater && WATER_AND_CONTAINERS.includes(targetItemId)) {
    return new Set();
  }
  if (visiting.has(targetItemId)) return null;

  const recipes = recipesByOutput.get(targetItemId);
  if (!recipes || recipes.length === 0) {
    // Leaf / base ingredient that is currently missing
    return new Set([targetItemId]);
  }

  const nextVisiting = new Set(visiting);
  nextVisiting.add(targetItemId);

  let bestMissing: Set<string> | null = null;

  for (const recipe of recipes) {
    const recipeMissing = new Set<string>();
    let impossible = false;

    for (const inp of recipe.inputs) {
      const isCont = Boolean(inp.isContainer || itemMap.get(inp.itemId)?.isContainer);
      if (isCont && assumeContainersAndWater) continue;

      const alts = inp.alternatives && inp.alternatives.length > 0 ? inp.alternatives : [inp.itemId];
      let bestAltMissing: Set<string> | null = null;

      for (const alt of alts) {
        const sub = findMissingBaseIngredients(
          alt,
          availableSet,
          recipesByOutput,
          itemMap,
          assumeContainersAndWater,
          nextVisiting
        );
        if (sub && (!bestAltMissing || sub.size < bestAltMissing.size)) {
          bestAltMissing = sub;
          if (sub.size === 0) break;
        }
      }

      if (!bestAltMissing) {
        impossible = true;
        break;
      }
      for (const m of bestAltMissing) recipeMissing.add(m);
    }

    if (!impossible && (!bestMissing || recipeMissing.size < bestMissing.size)) {
      bestMissing = recipeMissing;
    }
  }

  return bestMissing;
}

function buildRecommendedMenu(
  craftableFoods: AnalyzedFoodOption[],
  targetHomeLevel: number,
  catalog: FoodCatalog
): RecommendedMenuPlan {
  const rule =
    catalog.mechanics.homeLevelRules.find((r) => r.homeLevel === targetHomeLevel) ||
    catalog.mechanics.homeLevelRules[3];

  // Prioritize: (1) ready to cook & meets home level, (2) MineColonies foods (2x sat & quality),
  // (3) Tier 3 first (grants +2.0 HADGREATFOOD bonus!), then Tier 2, Tier 1, then effective saturation
  const sorted = [...craftableFoods]
    .filter((f) => f.item.citizenEdible && !f.item.isExcludedFood)
    .sort((a, b) => {
      const aEligible = a.buildingReady && a.meetsHomeLevel ? 0 : a.meetsHomeLevel ? 1 : 2;
      const bEligible = b.buildingReady && b.meetsHomeLevel ? 0 : b.meetsHomeLevel ? 1 : 2;
      if (aEligible !== bEligible) return aEligible - bEligible;
      if (a.item.isMinecoloniesFood !== b.item.isMinecoloniesFood) {
        return a.item.isMinecoloniesFood ? -1 : 1;
      }
      if (a.item.tier !== b.item.tier) return b.item.tier - a.item.tier;
      return b.effectiveSaturation - a.effectiveSaturation;
    });

  // Select up to 6 diverse dishes (preferring ready & eligible ones)
  const readyEligible = sorted.filter((f) => f.buildingReady && f.meetsHomeLevel);
  const pool = readyEligible.length > 0 ? readyEligible : sorted.filter((f) => f.meetsHomeLevel);
  const selectedFoods = pool.slice(0, Math.max(6, rule.minDiversity + 1));

  const diversityCount = selectedFoods.length;
  const qualityCount = selectedFoods.filter((f) => f.item.isMinecoloniesFood).length;
  const hasTier3Bonus = selectedFoods.some((f) => f.item.tier === 3 && f.item.isMinecoloniesFood);

  // Exact MineColonies CitizenFoodHandler.getDiseaseModifier formula
  const predictedDiseaseMultiplier =
    diversityCount > 0
      ? Number((0.5 * Math.min(2.5, 5.0 / diversityCount)).toFixed(2))
      : 1.25;

  const summaryNotes: string[] = [];
  if (diversityCount < rule.minDiversity) {
    summaryNotes.push(
      `Diversity gap: Residence Lv ${targetHomeLevel} requires at least ${rule.minDiversity} distinct foods (currently ${diversityCount} ready).`
    );
  } else {
    summaryNotes.push(
      `Meets Residence Lv ${targetHomeLevel} diversity target (${diversityCount} / ${rule.minDiversity} distinct foods), reducing disease chance to ${predictedDiseaseMultiplier}x.`
    );
  }

  if (qualityCount < rule.minQualityMinecoloniesFoods) {
    summaryNotes.push(
      `Quality gap: Residence Lv ${targetHomeLevel} requires at least ${rule.minQualityMinecoloniesFoods} MineColonies meal(s) in the last 10 eaten (currently ${qualityCount} ready).`
    );
  } else if (rule.minQualityMinecoloniesFoods > 0) {
    summaryNotes.push(
      `Meets food quality requirement (${qualityCount} MineColonies meals with 2x saturation bonus).`
    );
  }

  if (hasTier3Bonus) {
    summaryNotes.push(
      "Tier 3 meal active: citizens receive the +2.0 'Great Food' happiness bonus for 5 days!"
    );
  } else if (craftableFoods.some((f) => f.item.tier === 3 && !f.buildingReady)) {
    summaryNotes.push(
      "You already have ingredients for a Tier 3 meal — upgrade your Cookery/Bakery to unlock the +2.0 'Great Food' happiness boost."
    );
  }

  const status: RecommendedMenuPlan["status"] =
    diversityCount >= rule.minDiversity &&
    qualityCount >= rule.minQualityMinecoloniesFoods &&
    readyEligible.length >= rule.minDiversity
      ? hasTier3Bonus || targetHomeLevel <= 2
        ? "optimal"
        : "good"
      : "needs_upgrade";

  return {
    targetHomeLevel,
    minNutritionRequired: rule.minNutrition,
    minDiversityRequired: rule.minDiversity,
    minQualityRequired: rule.minQualityMinecoloniesFoods,
    selectedFoods,
    diversityCount,
    qualityCount,
    hasTier3Bonus,
    predictedDiseaseMultiplier,
    status,
    summaryNotes,
  };
}

/**
 * Main 100% algorithmic MineColonies Food analysis engine.
 * Zero AI calls — purely deterministic graph closure over the 1.21 recipe catalog.
 */
export function analyzeColonyFood(
  state: ColonyFullState,
  pantry: ColonyFoodPantry,
  catalog: FoodCatalog,
  overrideHomeLevel?: number
): ColonyFoodAnalysis {
  const itemMap = new Map(catalog.items.map((item) => [item.id, item]));
  const recipesByOutput = new Map<string, FoodRecipe[]>();
  for (const r of catalog.recipes) {
    const arr = recipesByOutput.get(r.outputId) || [];
    arr.push(r);
    recipesByOutput.set(r.outputId, arr);
  }

  const buildingLevels = getBuildingLevelsMap(state);
  const unlockedResearch = getUnlockedResearchSet(state);

  // Determine highest Residence level in colony (fallback to Town Hall level or 3)
  const residenceInfo = buildingLevels.get("citizen");
  const maxResidenceLevel = Math.max(
    1,
    Math.min(5, residenceInfo?.maxLevel || buildingLevels.get("townhall")?.maxLevel || 2)
  );
  const targetHomeLevel =
    overrideHomeLevel != null
      ? Math.max(1, Math.min(5, overrideHomeLevel))
      : maxResidenceLevel;

  const homeRule =
    catalog.mechanics.homeLevelRules.find((r) => r.homeLevel === targetHomeLevel) ||
    catalog.mechanics.homeLevelRules[3];

  // 1. Collect all colony food-related buildings
  const colonyBuildings = Array.from(buildingLevels.entries())
    .filter(([type]) => type in FOOD_HUT_LABELS)
    .map(([buildingType, info]) => ({
      buildingType,
      label: FOOD_HUT_LABELS[buildingType] || buildingType,
      maxLevel: info.maxLevel,
      count: info.count,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));

  // 2. Collect all base available ingredients from colony fields + huts + manual pantry
  const baseAvailable = new Set<string>();
  const availableSources: ColonyProducedSource[] = [];
  const seenSourceKey = new Set<string>();

  const addSource = (src: ColonyProducedSource) => {
    const key = `${src.itemId}|${src.sourceKind}|${src.sourceLabel}`;
    if (seenSourceKey.has(key)) return;
    seenSourceKey.add(key);
    baseAvailable.add(src.itemId);
    availableSources.push(src);
  };

  // 2a. Planted farm/plantation fields from NBT snapshot
  const fieldCounts = new Map<
    string,
    { cropLabel: string; itemId: string | null; stage: string; count: number }
  >();
  for (const f of state.latestSnapshot?.summary.fields || []) {
    const itemId = resolveFieldCropToItemId(f.crop, catalog);
    const key = `${f.crop.toLowerCase()}|${itemId || "unknown"}`;
    const prev = fieldCounts.get(key);
    if (prev) {
      prev.count += 1;
    } else {
      fieldCounts.set(key, {
        cropLabel: f.crop,
        itemId,
        stage: f.stage,
        count: 1,
      });
    }
    if (itemId) {
      const item = itemMap.get(itemId);
      addSource({
        itemId,
        name: item?.name || f.crop,
        sourceKind: "field",
        sourceLabel: `${f.kind} (${f.crop})`,
        buildingType: "farmer",
        buildingLevel: buildingLevels.get("farmer")?.maxLevel,
      });
    }
  }
  const detectedFields = Array.from(fieldCounts.values()).sort((a, b) =>
    a.cropLabel.localeCompare(b.cropLabel)
  );

  // 2b. Herders, gatherers, and plantation huts
  for (const [bType, products] of Object.entries(HUT_DIRECT_PRODUCTS)) {
    const info = buildingLevels.get(bType);
    if (!info || info.maxLevel < 1) continue;
    const isHerder = [
      "cowboy",
      "swineherder",
      "shepherd",
      "chickenherder",
      "rabbithutch",
      "beekeeper",
    ].includes(bType);
    for (const itemId of products) {
      const item = itemMap.get(itemId);
      if (!item) continue;
      addSource({
        itemId,
        name: item.name,
        sourceKind: isHerder ? "herder" : "gatherer",
        sourceLabel: `${FOOD_HUT_LABELS[bType] || bType} Lv ${info.maxLevel}`,
        buildingType: bType,
        buildingLevel: info.maxLevel,
      });
    }
  }

  const plantationInfo = buildingLevels.get("plantation");
  if (plantationInfo && plantationInfo.maxLevel >= 1) {
    for (const itemId of PLANTATION_DEFAULT_PRODUCTS) {
      const item = itemMap.get(itemId);
      if (!item) continue;
      addSource({
        itemId,
        name: item.name,
        sourceKind: "plantation",
        sourceLabel: `Plantation Lv ${plantationInfo.maxLevel}`,
        buildingType: "plantation",
        buildingLevel: plantationInfo.maxLevel,
      });
    }
  }

  // 2c. User's manual pantry ingredients (items in personal chests/storage)
  for (const manualId of pantry.manualIngredients || []) {
    const item = itemMap.get(manualId);
    if (!item) continue;
    addSource({
      itemId: item.id,
      name: item.name,
      sourceKind: "manual",
      sourceLabel: "Manual Storage Pantry",
    });
  }

  // 2d. Containers & water (if enabled)
  if (pantry.assumeContainersAndWater) {
    for (const id of WATER_AND_CONTAINERS) {
      baseAvailable.add(id);
    }
  }

  // 3. Run transitive multi-step closure
  const derivedMap = runTransitiveClosure(
    baseAvailable,
    catalog,
    itemMap,
    buildingLevels,
    unlockedResearch,
    pantry.assumeContainersAndWater
  );

  // List non-edible / intermediate derivatives unlocked (e.g. Raw Noodle, Butter, Soy Milk, Doughs, Sugar)
  const derivedIngredients: ColonyProducedSource[] = [];
  for (const [id, info] of derivedMap.entries()) {
    const item = itemMap.get(id);
    if (!item || item.citizenEdible || item.isContainer) continue;
    if (baseAvailable.has(id)) continue;
    derivedIngredients.push({
      itemId: id,
      name: item.name,
      sourceKind: "derived",
      sourceLabel: `${info.recipe.crafterLabel} Lv ${info.recipe.minBuildingLevel}`,
      buildingType: info.recipe.crafter,
      buildingLevel: info.recipe.minBuildingLevel,
    });
  }
  derivedIngredients.sort((a, b) => a.name.localeCompare(b.name));

  // 4. Classify every citizen-edible food in the catalog
  const allAvailableSet = new Set<string>([
    ...baseAvailable,
    ...derivedMap.keys(),
  ]);

  const craftableFoods: AnalyzedFoodOption[] = [];
  const almostCraftableFoods: AnalyzedFoodOption[] = [];

  for (const item of catalog.items) {
    if (!item.citizenEdible || item.isExcludedFood) continue;

    const effectiveSaturation = computeEffectiveSaturation(item);
    const meetsHomeLevel = item.nutrition >= homeRule.minNutrition;
    const derived = derivedMap.get(item.id);
    const directlyAvailable = baseAvailable.has(item.id);

    if (derived || directlyAvailable) {
      const biomes = new Set<string>();
      if (item.cropBiomeTag) biomes.add(item.cropBiomeTag);
      if (derived) {
        for (const t of derived.requiredBiomeTags) biomes.add(t);
      }

      craftableFoods.push({
        item,
        recipe: derived?.recipe ?? null,
        effectiveSaturation,
        ingredientsAvailable: true,
        buildingReady: directlyAvailable ? true : Boolean(derived?.buildingReady),
        meetsHomeLevel,
        buildingBlockers: directlyAvailable ? [] : derived?.buildingBlockers || [],
        missingBaseIngredients: [],
        derivationChain: directlyAvailable && !derived ? [] : derived?.chain || [],
        requiredBiomeTags: Array.from(biomes),
        isDirectProduce: directlyAvailable && !derived,
      });
    } else {
      // Find minimal missing base ingredients
      const missingSet = findMissingBaseIngredients(
        item.id,
        allAvailableSet,
        recipesByOutput,
        itemMap,
        pantry.assumeContainersAndWater
      );
      if (missingSet && missingSet.size > 0 && missingSet.size <= 2) {
        const bestRecipe = (recipesByOutput.get(item.id) || [])[0] ?? null;
        const missingDetails = Array.from(missingSet).map((mid) => {
          const mItem = itemMap.get(mid);
          return {
            itemId: mid,
            name: mItem?.name || mid,
            cropBiomeTag: mItem?.cropBiomeTag ?? null,
            producedBy: mItem?.producedBy || [],
          };
        });
        const biomes = new Set<string>();
        for (const md of missingDetails) {
          if (md.cropBiomeTag) biomes.add(md.cropBiomeTag);
        }
        const bCheck = bestRecipe
          ? checkRecipeBuildingReady(bestRecipe, buildingLevels, unlockedResearch)
          : { ready: true, note: null };

        almostCraftableFoods.push({
          item,
          recipe: bestRecipe,
          effectiveSaturation,
          ingredientsAvailable: false,
          buildingReady: bCheck.ready,
          meetsHomeLevel,
          buildingBlockers: !bCheck.ready && bCheck.note ? [bCheck.note] : [],
          missingBaseIngredients: missingDetails,
          derivationChain: [],
          requiredBiomeTags: Array.from(biomes),
          isDirectProduce: false,
        });
      }
    }
  }

  // Sort craftableFoods: Tier DESC -> Building Ready first -> MineColonies food first -> Effective Saturation DESC
  craftableFoods.sort((a, b) => {
    if (a.item.tier !== b.item.tier) return b.item.tier - a.item.tier;
    if (a.buildingReady !== b.buildingReady) return a.buildingReady ? -1 : 1;
    if (a.item.isMinecoloniesFood !== b.item.isMinecoloniesFood) {
      return a.item.isMinecoloniesFood ? -1 : 1;
    }
    if (a.effectiveSaturation !== b.effectiveSaturation) {
      return b.effectiveSaturation - a.effectiveSaturation;
    }
    return a.item.name.localeCompare(b.item.name);
  });

  // Sort almostCraftableFoods: Tier DESC -> fewest missing ASC -> Effective Saturation DESC
  almostCraftableFoods.sort((a, b) => {
    if (a.item.tier !== b.item.tier) return b.item.tier - a.item.tier;
    if (a.missingBaseIngredients.length !== b.missingBaseIngredients.length) {
      return a.missingBaseIngredients.length - b.missingBaseIngredients.length;
    }
    return b.effectiveSaturation - a.effectiveSaturation;
  });

  // 5. Simulate adding each missing raw ingredient 1-by-1 to rank highest-impact unlocks
  const alreadyCraftableFoodIds = new Set(craftableFoods.map((f) => f.item.id));
  const candidateRawItems = catalog.items.filter(
    (item) =>
      !allAvailableSet.has(item.id) &&
      !item.isContainer &&
      (item.category === "crop" ||
        item.category === "animal_product" ||
        item.category === "plantation" ||
        item.id === "minecraft:sweet_berries" ||
        item.id === "minecraft:brown_mushroom" ||
        item.id === "minecraft:red_mushroom" ||
        item.id === "minecraft:apple" ||
        item.id === "minecraft:sugar")
  );

  const unlockSuggestions: NextUnlockSuggestion[] = [];
  for (const candidate of candidateRawItems) {
    const simulatedBase = new Set(baseAvailable);
    simulatedBase.add(candidate.id);
    const simDerived = runTransitiveClosure(
      simulatedBase,
      catalog,
      itemMap,
      buildingLevels,
      unlockedResearch,
      pantry.assumeContainersAndWater
    );

    const newlyUnlocked: FoodItem[] = [];
    if (candidate.citizenEdible && !candidate.isExcludedFood && !alreadyCraftableFoodIds.has(candidate.id)) {
      newlyUnlocked.push(candidate);
    }
    for (const outId of simDerived.keys()) {
      if (alreadyCraftableFoodIds.has(outId)) continue;
      const outItem = itemMap.get(outId);
      if (outItem && outItem.citizenEdible && !outItem.isExcludedFood) {
        newlyUnlocked.push(outItem);
      }
    }

    if (newlyUnlocked.length === 0) continue;
    newlyUnlocked.sort(
      (a, b) =>
        b.tier - a.tier ||
        computeEffectiveSaturation(b) - computeEffectiveSaturation(a)
    );

    unlockSuggestions.push({
      itemId: candidate.id,
      name: candidate.name,
      category: candidate.category,
      cropBiomeTag: candidate.cropBiomeTag,
      cropPreferredBiome: candidate.cropPreferredBiome,
      producedBy: candidate.producedBy,
      unlockedCount: newlyUnlocked.length,
      unlockedTier3: newlyUnlocked.filter((i) => i.tier === 3).length,
      unlockedTier2: newlyUnlocked.filter((i) => i.tier === 2).length,
      unlockedTier1: newlyUnlocked.filter((i) => i.tier === 1).length,
      topUnlockedNames: newlyUnlocked.slice(0, 4).map((i) => `${i.name}${i.tier > 0 ? ` (T${i.tier})` : ""}`),
    });
  }

  unlockSuggestions.sort((a, b) => {
    const scoreA = a.unlockedTier3 * 6 + a.unlockedTier2 * 3 + a.unlockedTier1 * 1.5 + a.unlockedCount;
    const scoreB = b.unlockedTier3 * 6 + b.unlockedTier2 * 3 + b.unlockedTier1 * 1.5 + b.unlockedCount;
    return scoreB - scoreA;
  });

  // 6. Build algorithmic Recommended Colony Menu
  const recommendedMenu = buildRecommendedMenu(
    craftableFoods,
    targetHomeLevel,
    catalog
  );

  return {
    colonyId: state.colony.id,
    colonyName: state.colony.name,
    maxResidenceLevel,
    targetHomeLevel,
    colonyBuildings,
    detectedFields,
    availableSources: availableSources.sort((a, b) => a.name.localeCompare(b.name)),
    derivedIngredients,
    craftableFoods,
    almostCraftableFoods,
    topUnlockSuggestions: unlockSuggestions.slice(0, 10),
    recommendedMenu,
  };
}
