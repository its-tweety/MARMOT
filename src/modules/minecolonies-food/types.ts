export type FoodItemCategory =
  | "meal"
  | "baked"
  | "ingredient"
  | "crop"
  | "animal_product"
  | "plantation"
  | "vanilla_food"
  | "container";

export interface FoodItem {
  id: string;
  name: string;
  category: FoodItemCategory;
  tier: 0 | 1 | 2 | 3;
  nutrition: number;
  saturationModifier: number;
  isEdible: boolean;
  citizenEdible: boolean;
  isMinecoloniesFood: boolean;
  isExcludedFood: boolean;
  isContainer: boolean;
  usingConvertsTo: string | null;
  craftRemainder: string | null;
  cropBiomeTag: string | null;
  cropPreferredBiome: string | null;
  cropFarmland: string | null;
  cropDroppedFrom: string[];
  producedBy: string[];
}

export interface FoodRecipeInput {
  itemId: string;
  count: number;
  alternatives?: string[];
  isContainer?: boolean;
}

export interface FoodRecipe {
  id: string;
  outputId: string;
  outputCount: number;
  crafter: string;
  crafterLabel: string;
  sourceType: string;
  minBuildingLevel: number;
  maxBuildingLevel: number | null;
  researchId: string | null;
  biomeTag: string | null;
  intermediate: string | null;
  inputs: FoodRecipeInput[];
  secondaryOutputs?: Array<{ itemId: string; count: number; chance?: number }>;
}

export interface BiomeTagInfo {
  id: string;
  name: string;
  tooltip: string;
  includedTags: string[];
  excludedTags: string[];
  biomes: string[];
  crops: string[];
}

export interface HomeLevelFoodRule {
  homeLevel: number;
  minNutrition: number;
  minDiversity: number;
  minQualityMinecoloniesFoods: number;
  saturationConsumptionFactor: number;
  upgradeWarning: string | null;
}

export interface FoodCatalog {
  meta: {
    source: string;
    minecraftVersion: string;
    generatedAt: string;
    buildingIdStandard: string;
    counts: Record<string, number>;
  };
  mechanics: {
    foodQueueSize: number;
    foodHappinessWeight: number;
    homeLevelRules: HomeLevelFoodRule[];
    tierRules: Record<string, string>;
    diversityAndQuality: Record<string, string>;
    cropRules: Record<string, string>;
    crafterBuildingRules: Record<string, string>;
  };
  biomeTags: BiomeTagInfo[];
  items: FoodItem[];
  recipes: FoodRecipe[];
}

export interface ColonyFoodPantry {
  manualIngredients: string[];
  assumeContainersAndWater: boolean;
}

export const DEFAULT_COLONY_FOOD_PANTRY: ColonyFoodPantry = {
  manualIngredients: [],
  assumeContainersAndWater: true,
};

export interface ColonyProducedSource {
  itemId: string;
  name: string;
  sourceKind: "field" | "herder" | "gatherer" | "plantation" | "manual" | "derived";
  sourceLabel: string;
  buildingType?: string;
  buildingLevel?: number;
}

export interface RecipeChainStep {
  recipeId: string;
  outputId: string;
  outputName: string;
  crafter: string;
  crafterLabel: string;
  minBuildingLevel: number;
  buildingReady: boolean;
  buildingNote: string | null;
  inputs: Array<{ itemId: string; name: string; count: number; isContainer: boolean }>;
}

export interface AnalyzedFoodOption {
  item: FoodItem;
  recipe: FoodRecipe | null;
  /** Effective saturation restored to a citizen (2x bonus for IMinecoloniesFoodItem) */
  effectiveSaturation: number;
  /** All ingredients (including multi-step derivatives) are available */
  ingredientsAvailable: boolean;
  /** Required crafting building + level + research are satisfied for EVERY step in the chain */
  buildingReady: boolean;
  /** Meets minNutrition for the target residence level */
  meetsHomeLevel: boolean;
  buildingBlockers: string[];
  missingBaseIngredients: Array<{
    itemId: string;
    name: string;
    cropBiomeTag: string | null;
    producedBy: string[];
  }>;
  derivationChain: RecipeChainStep[];
  requiredBiomeTags: string[];
  isDirectProduce: boolean;
}

export interface NextUnlockSuggestion {
  itemId: string;
  name: string;
  category: FoodItemCategory;
  cropBiomeTag: string | null;
  cropPreferredBiome: string | null;
  producedBy: string[];
  unlockedCount: number;
  unlockedTier3: number;
  unlockedTier2: number;
  unlockedTier1: number;
  topUnlockedNames: string[];
}

export interface RecommendedMenuPlan {
  targetHomeLevel: number;
  minNutritionRequired: number;
  minDiversityRequired: number;
  minQualityRequired: number;
  selectedFoods: AnalyzedFoodOption[];
  diversityCount: number;
  qualityCount: number;
  hasTier3Bonus: boolean;
  predictedDiseaseMultiplier: number;
  status: "optimal" | "good" | "needs_upgrade";
  summaryNotes: string[];
}

export interface ColonyFoodAnalysis {
  colonyId: string;
  colonyName: string;
  maxResidenceLevel: number;
  targetHomeLevel: number;
  colonyBuildings: Array<{
    buildingType: string;
    label: string;
    maxLevel: number;
    count: number;
  }>;
  detectedFields: Array<{
    cropLabel: string;
    itemId: string | null;
    stage: string;
    count: number;
  }>;
  availableSources: ColonyProducedSource[];
  derivedIngredients: ColonyProducedSource[];
  craftableFoods: AnalyzedFoodOption[];
  almostCraftableFoods: AnalyzedFoodOption[];
  topUnlockSuggestions: NextUnlockSuggestion[];
  recommendedMenu: RecommendedMenuPlan;
}
