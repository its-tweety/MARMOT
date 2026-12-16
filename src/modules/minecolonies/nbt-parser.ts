import * as nbt from "prismarine-nbt";
import type {
  CitizenSnapshotItem,
  ColonyBuilding,
  ColonySnapshotSummary,
  ColonyWorkOrder,
  WorkOrderAction,
} from "@/core/types";

export interface ParsedNbtBuilding {
  buildingType: string;
  rawType: string;
  displayName?: string | null;
  level: number;
  styleOverride?: string | null;
  x: number | null;
  y: number | null;
  z: number | null;
}

export interface ParsedNbtResearch {
  researchId: string;
  rawId: string;
  branch: string;
  status: "in_progress" | "unlocked";
  progress: number;
  depth: number;
}

export interface ParsedMinecoloniesNbt {
  colonyName?: string;
  colonyId?: number;
  style?: string;
  buildings: ParsedNbtBuilding[];
  research: ParsedNbtResearch[];
  workOrders: ColonyWorkOrder[];
  citizensSummary: ColonySnapshotSummary;
  availableColonies?: Array<{ id: number; name: string }>;
}

const BUILDING_TYPE_ALIASES: Record<string, string> = {
  townhall: "townhall",
  builder: "builder",
  citizen: "residence",
  home: "residence",
  residence: "residence",
  tavern: "tavern",
  warehouse: "warehouse",
  deliveryman: "deliveryman",
  courier: "deliveryman",
  guardtower: "guardtower",
  barracks: "barracks",
  barrackstower: "barrackstower",
  combatacademy: "combatacademy",
  archery: "archery",
  gatehouse: "gatehouse",
  cook: "cook",
  restaurant: "cook",
  kitchen: "kitchen",
  cookery: "kitchen",
  chef: "kitchen",
  baker: "baker",
  bakery: "baker",
  farmer: "farmer",
  farm: "farmer",
  fisherman: "fisherman",
  cowboy: "cowboy",
  shepherd: "shepherd",
  swineherder: "swineherder",
  chickenherder: "chickenherder",
  rabbithutch: "rabbithutch",
  beekeeper: "beekeeper",
  apiary: "beekeeper",
  plantation: "plantation",
  lumberjack: "lumberjack",
  forester: "lumberjack",
  miner: "miner",
  mine: "miner",
  quarry: "quarry",
  simplequarry: "quarry",
  mediumquarry: "quarry",
  netherworker: "netherworker",
  nethermine: "netherworker",
  florist: "florist",
  composter: "composter",
  sawmill: "sawmill",
  stonemason: "stonemason",
  stonesmeltery: "stonesmeltery",
  smeltery: "smeltery",
  blacksmith: "blacksmith",
  mechanic: "mechanic",
  crusher: "crusher",
  sifter: "sifter",
  fletcher: "fletcher",
  glassblower: "glassblower",
  dyer: "dyer",
  concretemixer: "concretemixer",
  alchemist: "alchemist",
  enchanter: "enchanter",
  hospital: "hospital",
  graveyard: "graveyard",
  mysticalsite: "mysticalsite",
  university: "university",
  school: "school",
  library: "library",
  stable: "stable",
  postbox: "postbox",
  stash: "stash",
};

const RESEARCH_BRANCH_ALIASES: Record<string, string> = {
  civilian: "civilian",
  technology: "technology",
  combat: "combat",
  unlockable: "unlockables",
  unlockables: "unlockables",
};

const RESEARCH_ID_ALIASES: Record<string, string> = {
  "civilian/stamina": "civilian/stamina",
  "civilian/bandaid": "civilian/band_aid",
  "civilian/band_aid": "civilian/band_aid",
  "civilian/keen": "civilian/keen",
  "civilian/higherlearning": "civilian/higher_learning",
  "civilian/higher_learning": "civilian/higher_learning",
  "civilian/firstaid": "civilian/first_aid",
  "civilian/first_aid": "civilian/first_aid",
  "civilian/remembrance": "civilian/remembrance",
  "civilian/resurrection": "civilian/resurrection",
  "civilian/gourmand": "civilian/gourmand",
  "civilian/monument": "civilian/monument",
  "civilian/outpost": "civilian/outpost",
  "civilian/hamlet": "civilian/outpost",
  "civilian/city": "civilian/outpost",
  "technology/woodwork": "technology/woodwork",
  "technology/stonecake": "technology/stone_cake",
  "technology/stone_cake": "technology/stone_cake",
  "technology/hot": "technology/hot_boots",
  "technology/hot_boots": "technology/hot_boots",
  "technology/blacksmithing": "technology/blacksmithing",
  "technology/stonesmelting": "technology/stone_smelting",
  "technology/stone_smelting": "technology/stone_smelting",
  "technology/hittingiron": "technology/hitting_iron",
  "technology/hitting_iron": "technology/hitting_iron",
  "technology/rockingroll": "technology/rocking_roll",
  "technology/rocking_roll": "technology/rocking_roll",
  "technology/sifting": "technology/sifting",
  "technology/glassblowing": "technology/glassblowing",
  "technology/concretemixing": "technology/concrete_mixing",
  "technology/concrete_mixing": "technology/concrete_mixing",
  "technology/stringwork": "technology/stringwork",
  "technology/rainbowheaven": "technology/rainbow_heaven",
  "technology/rainbow_heaven": "technology/rainbow_heaven",
  "technology/magicpotion": "technology/magic_potion",
  "technology/magic_potion": "technology/magic_potion",
  "technology/biodegradable": "technology/biodegradable",
  "technology/flowerpower": "technology/flower_power",
  "technology/flower_power": "technology/flower_power",
  "technology/warehousemaster": "technology/warehouse_master",
  "technology/warehouse_master": "technology/warehouse_master",
  "technology/deeppockets": "technology/deep_pockets",
  "technology/deep_pockets": "technology/deep_pockets",
  "technology/netherexpedition": "technology/nether_expedition",
  "technology/nether_expedition": "technology/nether_expedition",
  "combat/tactictraining": "combat/tactic_training",
  "combat/tactic_training": "combat/tactic_training",
  "combat/avoidance": "combat/avoidance",
  "combat/improvedswords": "combat/improved_swords",
  "combat/improved_swords": "combat/improved_swords",
  "combat/druids": "combat/druids",
  "combat/platearmor": "combat/plate_armor",
  "combat/plate_armor": "combat/plate_armor",
  "combat/archery": "combat/archery",
  "unlockables/enchanter": "unlockables/enchanter",
  "unlockables/quarry": "unlockables/quarry",
  "unlockables/plantation": "unlockables/plantation",
  "unlockables/beekeeper": "unlockables/beekeeper",
};

export function normalizeBuildingType(raw: string): string {
  let s = raw.trim().toLowerCase();
  if (s.includes(":")) {
    s = s.split(":").pop() || s;
  }
  if (s.includes(".")) {
    s = s.split(".").pop() || s;
  }
  s = s.replace(/^building/, "").replace(/[^a-z0-9]/g, "");
  return BUILDING_TYPE_ALIASES[s] || s || "unknown";
}

function stripNamespace(value: string): string {
  const trimmed = value.trim().toLowerCase();
  return trimmed.includes(":") ? trimmed.split(":").pop() || trimmed : trimmed;
}

export function normalizeResearchEntry(
  rawId: string,
  rawBranch?: string
): { researchId: string; branch: string } {
  const cleanId = stripNamespace(rawId);
  const rawBranchClean = stripNamespace(
    rawBranch || (cleanId.includes("/") ? cleanId.split("/")[0] : "general")
  );
  const branch = RESEARCH_BRANCH_ALIASES[rawBranchClean] || rawBranchClean || "general";
  const leaf = cleanId.includes("/") ? cleanId.split("/").slice(1).join("/") : cleanId;
  const candidate = `${branch}/${leaf}`;
  const researchId = RESEARCH_ID_ALIASES[candidate] || candidate;
  return { researchId, branch };
}

function extractCoords(loc: unknown): { x: number; y: number; z: number } | null {
  if (!loc) return null;
  if (Array.isArray(loc) && loc.length >= 3) {
    const [x, y, z] = loc.map(Number);
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
      return { x, y, z };
    }
  }
  if (typeof loc === "object") {
    const obj = loc as Record<string, unknown>;
    if ("x" in obj && "z" in obj) {
      const x = Number(obj.x);
      const y = Number(obj.y ?? 64);
      const z = Number(obj.z);
      if (Number.isFinite(x) && Number.isFinite(z)) {
        return { x, y: Number.isFinite(y) ? y : 64, z };
      }
    }
    if ("X" in obj && "Z" in obj) {
      const x = Number(obj.X);
      const y = Number(obj.Y ?? 64);
      const z = Number(obj.Z);
      if (Number.isFinite(x) && Number.isFinite(z)) {
        return { x, y: Number.isFinite(y) ? y : 64, z };
      }
    }
  }
  if (typeof loc === "bigint") {
    const x = Number(BigInt.asIntN(26, loc >> BigInt(38)));
    const z = Number(BigInt.asIntN(26, (loc << BigInt(26)) >> BigInt(38)));
    const y = Number(BigInt.asIntN(12, loc & BigInt(0xfff)));
    return { x, y, z };
  }
  return null;
}

function asArray<T = Record<string, unknown>>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  return [];
}

function extractColonyRoot(
  simplified: Record<string, unknown>,
  targetColonyId?: number
): {
  colonyObj: Record<string, unknown>;
  availableColonies?: Array<{ id: number; name: string }>;
} {
  const root =
    simplified.data && typeof simplified.data === "object"
      ? (simplified.data as Record<string, unknown>)
      : simplified;

  const manager = root.colonyManager as Record<string, unknown> | undefined;
  const coloniesList = asArray<Record<string, unknown>>(
    manager?.colonies ?? root.colonies
  );

  if (coloniesList.length > 0) {
    const availableColonies = coloniesList.map((c, idx) => ({
      id: Number(c.id ?? idx + 1),
      name: String(c.name ?? `Colony #${c.id ?? idx + 1}`),
    }));
    const chosen =
      (targetColonyId != null
        ? coloniesList.find((c) => Number(c.id) === targetColonyId)
        : undefined) || coloniesList[0];
    return { colonyObj: chosen, availableColonies };
  }

  return { colonyObj: root };
}

function cleanJobName(rawJob: unknown): string {
  if (!rawJob) return "Unemployed";
  if (typeof rawJob === "string") {
    const part = rawJob.includes(":") ? rawJob.split(":").pop() || rawJob : rawJob;
    return part.replace(/^job/i, "").replace(/[_-]+/g, " ").trim() || "Unemployed";
  }
  if (typeof rawJob === "object") {
    const obj = rawJob as Record<string, unknown>;
    const candidate = obj.type ?? obj.jobType ?? obj.name ?? obj.jobName;
    if (typeof candidate === "string") return cleanJobName(candidate);
  }
  return "Unemployed";
}

/**
 * Computes citizen happiness (0.0 - 10.0) using MineColonies' exact CitizenHappinessHandler
 * weighted average formula from `newhappinesshandler`, with fallbacks for older formats.
 */
export function computeCitizenHappiness(
  citizenObj: Record<string, unknown>
): number | undefined {
  // Modern MineColonies (1.19+ / 1.20+ / 1.21+): `newhappinesshandler` ListTag of modifiers
  const rawModifiers = asArray<Record<string, unknown>>(
    citizenObj.newhappinesshandler ?? citizenObj.newHappinessHandler
  );

  if (rawModifiers.length > 0) {
    let total = 0;
    let totalWeight = 0;

    for (const mod of rawModifiers) {
      const weight = Number(mod.weight ?? 0);
      if (!Number.isFinite(weight) || weight <= 0) continue;

      const supplier = (mod.supplier ?? {}) as Record<string, unknown>;
      const rawBase =
        supplier.Value ?? supplier.value ?? mod.Value ?? mod.value ?? mod.factor;
      let factor = Number(rawBase);
      if (!Number.isFinite(factor)) continue;

      // Apply TimeBasedHappinessModifier day multiplier curve if persisted
      const days = Number(mod.day ?? 0);
      const timeList = asArray<Record<string, unknown>>(mod.list);
      if (timeList.length > 0 && Number.isFinite(days)) {
        let matchedMultiplier: number | null = null;
        let highestThreshold = -Infinity;
        for (const entry of timeList) {
          const threshold = Number(entry.day ?? 0);
          const mult = Number(entry.Value ?? entry.value ?? 1);
          if (
            Number.isFinite(threshold) &&
            Number.isFinite(mult) &&
            days >= threshold &&
            threshold >= highestThreshold
          ) {
            highestThreshold = threshold;
            matchedMultiplier = mult;
          }
        }
        if (matchedMultiplier !== null) {
          factor = factor * matchedMultiplier;
        }
      }

      total += factor * weight;
      totalWeight += weight;
    }

    if (totalWeight > 0) {
      const score = Math.max(0, Math.min(10, (total / totalWeight) * 10));
      return Math.round(score * 10) / 10;
    }
  }

  // Fallback for legacy / simplified formats
  if (typeof citizenObj.happiness === "number" && Number.isFinite(citizenObj.happiness)) {
    return Math.max(0, Math.min(10, Math.round(citizenObj.happiness * 10) / 10));
  }
  if (
    citizenObj.happinessHandler &&
    typeof citizenObj.happinessHandler === "object" &&
    typeof (citizenObj.happinessHandler as Record<string, unknown>).happiness ===
      "number"
  ) {
    const val = Number(
      (citizenObj.happinessHandler as Record<string, unknown>).happiness
    );
    if (Number.isFinite(val)) {
      return Math.max(0, Math.min(10, Math.round(val * 10) / 10));
    }
  }

  return undefined;
}

/**
 * Extracts University research progression from MineColonies' `research.researchTree` NBT.
 */
export function extractResearchFromColonyNbt(
  colonyObj: Record<string, unknown>
): ParsedNbtResearch[] {
  const researchCompound = (colonyObj.research ??
    colonyObj.researchManager) as Record<string, unknown> | undefined;
  const rawList = asArray<Record<string, unknown>>(
    researchCompound?.researchTree ?? colonyObj.researchTree
  );

  const results: ParsedNbtResearch[] = [];
  const seen = new Map<string, ParsedNbtResearch>();

  for (const entry of rawList) {
    // StandardFactoryController wraps serialized LocalResearch inside `Data`
    const data =
      entry.Data && typeof entry.Data === "object"
        ? (entry.Data as Record<string, unknown>)
        : entry.data && typeof entry.data === "object"
          ? (entry.data as Record<string, unknown>)
          : entry;

    const rawId = typeof data.id === "string" ? data.id : "";
    if (!rawId) continue;

    const rawState = data.state;
    let status: "in_progress" | "unlocked" | null = null;
    if (rawState === 2 || String(rawState).toUpperCase() === "FINISHED") {
      status = "unlocked";
    } else if (
      rawState === 1 ||
      String(rawState).toUpperCase() === "IN_PROGRESS"
    ) {
      status = "in_progress";
    }
    if (!status) continue;

    const rawBranch = typeof data.branch === "string" ? data.branch : undefined;
    const { researchId, branch } = normalizeResearchEntry(rawId, rawBranch);

    const parsedEntry: ParsedNbtResearch = {
      researchId,
      rawId,
      branch,
      status,
      progress: Number(data.progress ?? 0) || 0,
      depth: Number(data.depth ?? 1) || 1,
    };

    const existing = seen.get(researchId);
    if (!existing || (existing.status === "in_progress" && status === "unlocked")) {
      seen.set(researchId, parsedEntry);
    }
  }

  for (const item of seen.values()) {
    results.push(item);
  }
  return results.sort((a, b) => a.researchId.localeCompare(b.researchId));
}

function parseWorkOrderAction(raw: unknown): WorkOrderAction {
  if (typeof raw === "number") {
    if (raw === 1) return "upgrade";
    if (raw === 2) return "repair";
    if (raw === 3) return "remove";
    return "build";
  }
  const s = String(raw || "").toUpperCase();
  if (s.includes("UPGRADE")) return "upgrade";
  if (s.includes("REPAIR")) return "repair";
  if (s.includes("REMOVE") || s.includes("DECONSTRUCT")) return "remove";
  return "build";
}

function inferWorkOrderBuildingType(
  rawOrder: Record<string, unknown>,
  matchedBuilding?: ParsedNbtBuilding
): string | null {
  if (matchedBuilding) return matchedBuilding.buildingType;

  const translationKey = String(rawOrder.translationKey ?? "");
  if (translationKey) {
    const hutMatch = translationKey.match(/blockhut([a-z0-9_]+)/i);
    if (hutMatch) {
      return normalizeBuildingType(hutMatch[1]);
    }
  }

  const structurePath = String(rawOrder.structurePath ?? "");
  if (structurePath) {
    const base = structurePath
      .replace(/\\/g, "/")
      .split("/")
      .pop()
      ?.replace(/\.blueprint$/i, "")
      .replace(/\d+$/, "");
    if (base && String(rawOrder.type ?? "").toLowerCase().includes("building")) {
      return normalizeBuildingType(base);
    }
  }

  return null;
}

function formatWorkOrderDisplayName(
  rawOrder: Record<string, unknown>,
  buildingType: string | null,
  matchedBuilding?: ParsedNbtBuilding
): string {
  if (matchedBuilding?.displayName) return matchedBuilding.displayName;
  if (buildingType) {
    return buildingType.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  }
  const structurePath = String(rawOrder.structurePath ?? "");
  if (structurePath) {
    const leaf = structurePath
      .replace(/\\/g, "/")
      .split("/")
      .pop()
      ?.replace(/\.blueprint$/i, "")
      .replace(/[_-]+/g, " ")
      .trim();
    if (leaf) {
      return leaf.replace(/\b\w/g, (c) => c.toUpperCase());
    }
  }
  return String(rawOrder.type ?? "Work Order");
}

/**
 * Extracts active construction/upgrade/repair/removal Work Orders from
 * MineColonies' `work.workOrders` NBT compound.
 */
export function extractWorkOrdersFromColonyNbt(
  colonyObj: Record<string, unknown>,
  buildings: ParsedNbtBuilding[]
): ColonyWorkOrder[] {
  const workCompound = (colonyObj.work ??
    colonyObj.workManager) as Record<string, unknown> | undefined;
  const rawOrders = asArray<Record<string, unknown>>(
    workCompound?.workOrders ?? colonyObj.workOrders
  );

  const buildingByCoord = new Map<string, ParsedNbtBuilding>();
  for (const b of buildings) {
    if (b.x != null && b.z != null) {
      buildingByCoord.set(`${b.x},${b.z}`, b);
    }
  }

  const orders: ColonyWorkOrder[] = [];
  for (let i = 0; i < rawOrders.length; i++) {
    const raw = rawOrders[i];
    const loc = extractCoords(raw.location);
    const rawClaimed = extractCoords(raw.claimedByBuilding ?? raw.claimedBy);
    const claimedByBuilder =
      rawClaimed && !(rawClaimed.x === 0 && rawClaimed.y === 0 && rawClaimed.z === 0)
        ? rawClaimed
        : null;

    const matchedBuilding =
      loc != null ? buildingByCoord.get(`${loc.x},${loc.z}`) : undefined;
    const buildingType = inferWorkOrderBuildingType(raw, matchedBuilding);
    const displayName = formatWorkOrderDisplayName(
      raw,
      buildingType,
      matchedBuilding
    );

    const currentLevel = Math.max(0, Number(raw.currentLevel ?? 0) || 0);
    const targetLevel = Math.max(0, Number(raw.targetLevel ?? 0) || 0);

    orders.push({
      id: Number(raw.id ?? i + 1) || i + 1,
      orderKind: String(raw.type ?? "building"),
      action: parseWorkOrderAction(raw.workOrderType),
      buildingType,
      displayName,
      structurePack:
        typeof raw.structurePack === "string" && raw.structurePack
          ? raw.structurePack
          : null,
      structurePath:
        typeof raw.structurePath === "string" && raw.structurePath
          ? raw.structurePath
          : null,
      currentLevel,
      targetLevel,
      priority: Number(raw.priority ?? 0) || 0,
      x: loc?.x ?? null,
      y: loc?.y ?? null,
      z: loc?.z ?? null,
      claimedByBuilder,
      cleared: Boolean(raw.cleared),
      requested: Boolean(raw.requested),
    });
  }

  // Sort: claimed (in progress) first, then highest priority, then id
  return orders.sort(
    (a, b) =>
      Number(Boolean(b.claimedByBuilder)) - Number(Boolean(a.claimedByBuilder)) ||
      b.priority - a.priority ||
      a.id - b.id
  );
}

export async function parseMinecoloniesNbtBuffer(
  buffer: Buffer,
  targetColonyId?: number
): Promise<ParsedMinecoloniesNbt> {
  const { parsed } = await nbt.parse(buffer);
  const simplified = nbt.simplify(parsed) as Record<string, unknown>;
  const { colonyObj, availableColonies } = extractColonyRoot(
    simplified,
    targetColonyId
  );

  const colonyName =
    typeof colonyObj.name === "string" ? colonyObj.name : undefined;
  const colonyId =
    colonyObj.id != null ? Number(colonyObj.id) : undefined;
  const style =
    typeof colonyObj.pack === "string"
      ? colonyObj.pack
      : typeof colonyObj.style === "string"
        ? colonyObj.style
        : undefined;

  // Extract Buildings (preserving postbox & stash as distinct types!)
  const buildingManager = colonyObj.buildingManager as
    | Record<string, unknown>
    | undefined;
  const rawBuildings = asArray<Record<string, unknown>>(
    buildingManager?.buildings ?? colonyObj.buildings
  );

  const buildings: ParsedNbtBuilding[] = rawBuildings
    .map((b) => {
      const rawType = String(b.type ?? b.buildingType ?? b.name ?? "unknown");
      const buildingType = normalizeBuildingType(rawType);
      const level = Math.max(
        0,
        Math.min(5, Number(b.level ?? b.buildingLevel ?? 0) || 0)
      );
      const coords =
        extractCoords(b.location) ||
        extractCoords(b.pos) ||
        extractCoords(b.position);
      const styleOverride =
        typeof b.pack === "string"
          ? b.pack
          : typeof b.style === "string"
            ? b.style
            : null;
      const displayName =
        typeof b.customName === "string" && b.customName.trim()
          ? b.customName.trim()
          : null;

      return {
        buildingType,
        rawType,
        displayName,
        level,
        styleOverride,
        x: coords?.x ?? null,
        y: coords?.y ?? null,
        z: coords?.z ?? null,
      };
    })
    .filter((b) => b.buildingType !== "unknown");

  // Extract University Research & Active Work Orders
  const research = extractResearchFromColonyNbt(colonyObj);
  const workOrders = extractWorkOrdersFromColonyNbt(colonyObj, buildings);

  // Extract Citizens + Happiness
  const citizenManager = colonyObj.citizenManager as
    | Record<string, unknown>
    | undefined;
  const rawCitizens = asArray<Record<string, unknown>>(
    citizenManager?.citizens ?? colonyObj.citizens
  );

  const jobBreakdown: Record<string, number> = {};
  let happinessSum = 0;
  let happinessCount = 0;
  let guardCount = 0;
  let unemployedCount = 0;

  const citizens: CitizenSnapshotItem[] = rawCitizens.map((c, idx) => {
    const id = Number(c.id ?? idx + 1);
    const name = String(c.name ?? `Citizen #${id}`);
    const job = cleanJobName(c.job);
    jobBreakdown[job] = (jobBreakdown[job] || 0) + 1;

    const jobLower = job.toLowerCase();
    if (jobLower === "unemployed" || jobLower === "none") {
      unemployedCount++;
    }
    if (
      jobLower.includes("knight") ||
      jobLower.includes("archer") ||
      jobLower.includes("ranger") ||
      jobLower.includes("druid") ||
      jobLower.includes("guard")
    ) {
      guardCount++;
    }

    const happiness = computeCitizenHappiness(c);
    if (happiness != null && Number.isFinite(happiness)) {
      happinessSum += happiness;
      happinessCount++;
    }

    return {
      id,
      name,
      job,
      happiness,
      homePos: extractCoords(c.homeBuilding ?? c.homePos),
      workPos: extractCoords(c.workBuilding ?? c.workPos),
    };
  });

  const citizensSummary: ColonySnapshotSummary = {
    colonyNameFromNbt: colonyName,
    colonyIdFromNbt: colonyId,
    styleFromNbt: style,
    citizenCount: citizens.length,
    averageHappiness:
      happinessCount > 0 ? happinessSum / happinessCount : null,
    guardCount,
    unemployedCount,
    jobBreakdown,
    citizens,
    workOrders,
  };

  return {
    colonyName,
    colonyId,
    style,
    buildings,
    research,
    workOrders,
    citizensSummary,
    availableColonies,
  };
}

export interface NbtBuildingDiff {
  added: ParsedNbtBuilding[];
  updated: Array<{
    incoming: ParsedNbtBuilding;
    previousLevel: number;
  }>;
  unchangedCount: number;
}

export function computeBuildingDiff(
  existing: ColonyBuilding[],
  incoming: ParsedNbtBuilding[]
): NbtBuildingDiff {
  const byCoord = new Map<string, ColonyBuilding>();
  for (const b of existing) {
    if (b.x != null && b.z != null) {
      byCoord.set(`${b.x},${b.z}`, b);
    }
  }

  const added: ParsedNbtBuilding[] = [];
  const updated: Array<{ incoming: ParsedNbtBuilding; previousLevel: number }> = [];
  let unchangedCount = 0;

  for (const inc of incoming) {
    const key = inc.x != null && inc.z != null ? `${inc.x},${inc.z}` : null;
    const match = key ? byCoord.get(key) : undefined;
    if (!match) {
      added.push(inc);
    } else if (
      match.level !== inc.level ||
      match.buildingType !== inc.buildingType
    ) {
      updated.push({ incoming: inc, previousLevel: match.level });
    } else {
      unchangedCount++;
    }
  }

  return { added, updated, unchangedCount };
}
