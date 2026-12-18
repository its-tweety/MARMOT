import * as nbt from "prismarine-nbt";
import type {
  BuildingFootprint,
  CitizenHappinessModifier,
  CitizenSnapshotItem,
  ClaimedChunk,
  ColonyBuilding,
  ColonyChronicleEvent,
  ColonyField,
  ColonyGrave,
  ColonyOpenRequest,
  ColonyRaidEvent,
  ColonySnapshotSummary,
  ColonyStatSeries,
  ColonyTavernVisitor,
  ColonyWorkOrder,
  WorkOrderAction,
} from "@/core/types";

export const MINECOLONIES_SKILLS = [
  "Athletics",
  "Dexterity",
  "Strength",
  "Agility",
  "Stamina",
  "Mana",
  "Adaptability",
  "Focus",
  "Creativity",
  "Knowledge",
  "Intelligence",
] as const;

export interface ParsedNbtBuilding {
  buildingType: string;
  rawType: string;
  displayName?: string | null;
  level: number;
  styleOverride?: string | null;
  x: number | null;
  y: number | null;
  z: number | null;
  corner1?: { x: number; y: number; z: number } | null;
  corner2?: { x: number; y: number; z: number } | null;
  isBuilt?: boolean;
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
 * Extracts individual happiness modifiers and computes overall citizen happiness (0.0 - 10.0)
 * using MineColonies' CitizenHappinessHandler weighted average formula.
 * Inactive `expiration` modifiers (day <= 0) are marked inactive and excluded from weighting.
 */
export function parseCitizenHappiness(
  citizenObj: Record<string, unknown>
): { score?: number; modifiers: CitizenHappinessModifier[] } {
  const rawModifiers = asArray<Record<string, unknown>>(
    citizenObj.newhappinesshandler ?? citizenObj.newHappinessHandler
  );

  if (rawModifiers.length > 0) {
    let total = 0;
    let totalWeight = 0;
    const modifiers: CitizenHappinessModifier[] = [];

    for (const mod of rawModifiers) {
      const id = String(mod.id ?? "").trim();
      const weight = Number(mod.weight ?? 0);
      if (!id || !Number.isFinite(weight) || weight <= 0) continue;

      const modKind = String(mod.modifier ?? "").toLowerCase();
      const days = Number(mod.day ?? 0);
      const isExpiration = modKind.includes("expiration");
      const active = !isExpiration || days > 0;

      const supplier = (mod.supplier ?? {}) as Record<string, unknown>;
      const rawBase =
        supplier.Value ?? supplier.value ?? mod.Value ?? mod.value ?? mod.factor;
      let factor = Number(rawBase);
      if (!Number.isFinite(factor)) continue;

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

      modifiers.push({
        id,
        factor: Math.round(factor * 100) / 100,
        weight,
        active,
        ...(Number.isFinite(days) && days > 0 ? { days } : {}),
      });

      if (active) {
        total += factor * weight;
        totalWeight += weight;
      }
    }

    if (totalWeight > 0) {
      const score = Math.max(0, Math.min(10, (total / totalWeight) * 10));
      return { score: Math.round(score * 10) / 10, modifiers };
    }
    return { modifiers };
  }

  // Fallback for legacy / simplified formats
  if (typeof citizenObj.happiness === "number" && Number.isFinite(citizenObj.happiness)) {
    return {
      score: Math.max(0, Math.min(10, Math.round(citizenObj.happiness * 10) / 10)),
      modifiers: [],
    };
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
      return {
        score: Math.max(0, Math.min(10, Math.round(val * 10) / 10)),
        modifiers: [],
      };
    }
  }

  return { modifiers: [] };
}

export function computeCitizenHappiness(
  citizenObj: Record<string, unknown>
): number | undefined {
  return parseCitizenHappiness(citizenObj).score;
}

function extractCitizenSkills(
  citizenObj: Record<string, unknown>
): Record<string, number> | undefined {
  const newSkills = citizenObj.newSkills as Record<string, unknown> | undefined;
  const levelMap = asArray<Record<string, unknown>>(newSkills?.levelMap);
  if (levelMap.length === 0) return undefined;

  const skills: Record<string, number> = {};
  for (const entry of levelMap) {
    const idx = Number(entry.skill);
    const level = Number(entry.level ?? 0);
    if (
      Number.isInteger(idx) &&
      idx >= 0 &&
      idx < MINECOLONIES_SKILLS.length &&
      Number.isFinite(level)
    ) {
      skills[MINECOLONIES_SKILLS[idx]] = level;
    }
  }
  return Object.keys(skills).length > 0 ? skills : undefined;
}

function formatCleanLabel(raw: string): string {
  const stripped = raw
    .replace(/^com\.minecolonies\.building\./i, "")
    .replace(/^minecolonies:/i, "")
    .replace(/^minecraft:/i, "")
    .replace(/^[a-z0-9_]+:/i, "")
    .toLowerCase();
  return stripped
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

function extractClaimedChunks(
  colonyObj: Record<string, unknown>,
  colonyId?: number
): ClaimedChunk[] {
  const rawClaims = asArray<Record<string, unknown>>(colonyObj.colonyclaimdata);
  const chunks: ClaimedChunk[] = [];
  const seen = new Set<string>();

  for (const entry of rawClaims) {
    const claimData = entry.chunkclaimdata as Record<string, unknown> | undefined;
    const ownerId = claimData?.id != null ? Number(claimData.id) : 0;
    const coloniesArr = asArray<number>(claimData?.colonies).map(Number);

    const isOwned =
      colonyId != null
        ? ownerId === colonyId || coloniesArr.includes(colonyId)
        : ownerId > 0 || coloniesArr.length > 0;
    if (!isOwned) continue;

    // MineColonies serializes ChunkPos.asLong(x, z) as big-endian 64-bit long -> [hi=chunkZ, lo=chunkX]
    const pos = entry.chunkpos;
    let cx: number | null = null;
    let cz: number | null = null;
    if (Array.isArray(pos) && pos.length >= 2) {
      cz = Number(pos[0]);
      cx = Number(pos[1]);
    } else if (typeof pos === "bigint") {
      cx = Number(BigInt.asIntN(32, pos & BigInt(0xffffffff)));
      cz = Number(BigInt.asIntN(32, pos >> BigInt(32)));
    }
    if (cx != null && cz != null && Number.isFinite(cx) && Number.isFinite(cz)) {
      const key = `${cx},${cz}`;
      if (!seen.has(key)) {
        seen.add(key);
        chunks.push({ cx, cz });
      }
    }
  }

  return chunks;
}

function extractRaidHistory(colonyObj: Record<string, unknown>): ColonyRaidEvent[] {
  const rawRaids = asArray<Record<string, unknown>>(colonyObj.raidhistory);
  return rawRaids.map((r) => {
    const rawSpawns = asArray<Record<string, unknown>>(r.spawnInfo);
    const spawns = rawSpawns
      .map((s) => {
        const coords = extractCoords(s);
        if (!coords) return null;
        return {
          ...coords,
          raidType: formatCleanLabel(String(s.raidtype ?? "raid")),
        };
      })
      .filter(
        (s): s is { x: number; y: number; z: number; raidType: string } =>
          s !== null
      );

    return {
      raidType: spawns[0]?.raidType || "Raid",
      raiderAmount: Number(r.raiderAmount ?? 0) || 0,
      lostCitizens: Number(r.lostCitizens ?? 0) || 0,
      difficulty: Math.round((Number(r.difficulty ?? 0) || 0) * 100) / 100,
      spawns,
    };
  });
}

function extractChronicleEvents(
  colonyObj: Record<string, unknown>
): ColonyChronicleEvent[] {
  const manager = colonyObj.event_desc_manager as Record<string, unknown> | undefined;
  const rawEvents = asArray<Record<string, unknown>>(manager?.event_descs_list);
  // Keep latest 60 events, newest first
  return rawEvents
    .slice(-60)
    .reverse()
    .map((e) => {
      const eventType = String(e.name ?? "event");
      const pos = extractCoords(e.eventPos);
      const buildingName =
        typeof e.buildingName === "string" && e.buildingName
          ? formatCleanLabel(e.buildingName.split("/").pop() || e.buildingName)
          : "";
      const level = e.buildingLevel != null ? Number(e.buildingLevel) : null;
      const citizenName =
        typeof e.citizenName === "string" && e.citizenName
          ? e.citizenName
          : "";

      let detail = "";
      if (buildingName) {
        detail = level != null ? `${buildingName} (Lv ${level})` : buildingName;
      } else if (citizenName) {
        detail = citizenName;
      }

      return {
        eventType,
        label: formatCleanLabel(eventType),
        ...(detail ? { detail } : {}),
        x: pos?.x ?? null,
        y: pos?.y ?? null,
        z: pos?.z ?? null,
      };
    });
}

function extractDailyStats(colonyObj: Record<string, unknown>): ColonyStatSeries[] {
  const rawStats = asArray<Record<string, unknown>>(colonyObj.stat_manager);
  return rawStats
    .map((s) => {
      const id = String(s.id ?? "");
      if (!id) return null;
      const points = asArray<Record<string, unknown>>(s.stat)
        .map((p) => ({
          day: Number(p.time ?? 0) || 0,
          value: Number(p.quantity ?? 0) || 0,
        }))
        .sort((a, b) => a.day - b.day);
      const total = points.reduce((sum, p) => sum + p.value, 0);
      return {
        id,
        label: formatCleanLabel(id),
        total,
        recentDays: points.slice(-30),
      };
    })
    .filter((s): s is ColonyStatSeries => s !== null)
    .sort((a, b) => b.total - a.total);
}

function extractFields(colonyObj: Record<string, unknown>): ColonyField[] {
  const buildingManager = colonyObj.buildingManager as
    | Record<string, unknown>
    | undefined;
  const rawExtensions = asArray<Record<string, unknown>>(
    buildingManager?.building_extensions
  );

  const fields: ColonyField[] = [];
  for (const ext of rawExtensions) {
    const pos = extractCoords(ext.position);
    if (!pos) continue;
    const data = (ext.data ?? {}) as Record<string, unknown>;
    const seed = (data.seed ?? {}) as Record<string, unknown>;
    const rawRadius = Array.isArray(data.radius)
      ? (data.radius as unknown[]).map((v) => Number(v) || 0)
      : [4, 4, 4, 4];
    const radius: [number, number, number, number] = [
      rawRadius[0] ?? 4,
      rawRadius[1] ?? 4,
      rawRadius[2] ?? 4,
      rawRadius[3] ?? 4,
    ];

    fields.push({
      kind: formatCleanLabel(String(ext.name ?? "farmfield")),
      crop: seed.id ? formatCleanLabel(String(seed.id)) : "Empty / No Seed",
      stage: formatCleanLabel(String(data.stage ?? "EMPTY")),
      x: pos.x,
      y: pos.y,
      z: pos.z,
      radius,
      ownerPos: extractCoords(data.owner),
    });
  }
  return fields;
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

function decodePackedBlockPos(
  raw: unknown
): { x: number; y: number; z: number } | null {
  if (!Array.isArray(raw) || raw.length !== 2) return null;
  const hi = Number(raw[0]);
  const lo = Number(raw[1]);
  if (!Number.isFinite(hi) || !Number.isFinite(lo)) return null;
  const val = (BigInt(hi) << BigInt(32)) | (BigInt(lo) & BigInt(0xffffffff));
  const x = Number(BigInt.asIntN(26, val >> BigInt(38)));
  const z = Number(BigInt.asIntN(26, val >> BigInt(12)));
  const y = Number(BigInt.asIntN(12, val));
  return { x, y, z };
}

function formatStackWithDomum(stack: Record<string, unknown> | undefined): {
  itemId: string | null;
  label: string;
} {
  const id = typeof stack?.id === "string" ? stack.id : null;
  if (!id) return { itemId: null, label: "Item" };
  let label = formatCleanLabel(id);

  // Surface Domum Ornamentum material textures when present so players know exact planks/blocks needed
  const comps = stack?.components as Record<string, unknown> | undefined;
  const texData = comps?.["domum_ornamentum:texture_data"] as
    | Record<string, unknown>
    | undefined;
  if (texData && typeof texData === "object") {
    const mats = Array.from(
      new Set(
        Object.values(texData)
          .filter((v): v is string => typeof v === "string" && v.length > 0)
          .map((v) => formatCleanLabel(v))
      )
    );
    if (mats.length > 0) {
      label = `${label} (${mats.join(" / ")})`;
    }
  }
  return { itemId: id, label };
}

function mapRequestState(
  raw: unknown
): ColonyOpenRequest["state"] {
  const n = Number(raw);
  if (n === 0 || n === 1 || n === 2) return "created";
  if (n === 3) return "assigned";
  if (n === 4 || n === 5) return "in_progress";
  if (n === 6) return "failed";
  return "other";
}

function extractOpenRequests(
  colonyObj: Record<string, unknown>,
  buildings: ParsedNbtBuilding[]
): ColonyOpenRequest[] {
  const reqManager = colonyObj.requestManager as
    | Record<string, unknown>
    | undefined;
  const dataStores = reqManager?.DataStores as
    | Record<string, unknown>
    | undefined;
  const storeData = dataStores?.Data as Record<string, unknown> | undefined;
  const storeList = asArray<Record<string, unknown>>(storeData?.List);

  const reqStore = storeList.find((entry) => {
    const val = entry.Value as Record<string, unknown> | undefined;
    return Number(val?.NType) === 32;
  });
  const reqStoreVal = reqStore?.Value as Record<string, unknown> | undefined;
  const reqStoreInner = reqStoreVal?.Data as Record<string, unknown> | undefined;
  const rawRequests = asArray<Record<string, unknown>>(reqStoreInner?.List);

  const buildingByCoord = new Map<string, ParsedNbtBuilding>();
  for (const b of buildings) {
    if (b.x != null && b.z != null) {
      buildingByCoord.set(`${b.x},${b.z}`, b);
    }
  }

  const results: ColonyOpenRequest[] = [];
  for (const entry of rawRequests) {
    const reqObj = entry.Request as Record<string, unknown> | undefined;
    const ntype = Number(reqObj?.NType);
    const data = reqObj?.Data as Record<string, unknown> | undefined;
    if (!data) continue;

    // Skip already resolved/completed/cancelled requests (State >= 7)
    const stateNum = Number(data.State ?? 0);
    if (stateNum >= 7) continue;

    const requested = data.Requested as Record<string, unknown> | undefined;
    if (!requested) continue;

    // Resolve requester location & building name
    const requester = data.Requester as Record<string, unknown> | undefined;
    const reqInner = requester?.Data as Record<string, unknown> | undefined;
    const locObj = reqInner?.Location as Record<string, unknown> | undefined;
    const locData = locObj?.Data as Record<string, unknown> | undefined;
    const pos =
      decodePackedBlockPos(locData?.Pos) || extractCoords(locData?.Pos);

    let requesterLabel = "Colony";
    if (pos) {
      const matched = buildingByCoord.get(`${pos.x},${pos.z}`);
      if (matched) {
        const bName = matched.displayName || formatCleanLabel(matched.buildingType);
        requesterLabel = `${bName} Lv ${matched.level}`;
      } else {
        requesterLabel = `(${pos.x}, ${pos.z})`;
      }
    }

    const state = mapRequestState(stateNum);
    const isBuildingResource = Boolean(Number(requested.BuildingRes ?? 0));

    if (ntype === 9) {
      // Internal Courier Pickup
      const qtyObj = requested.qty as Record<string, unknown> | undefined;
      const qtyData = qtyObj?.Data as Record<string, unknown> | undefined;
      const count = Math.max(1, Number(qtyData?.Value ?? 1) || 1);
      results.push({
        kind: "pickup",
        itemLabel: "Courier Pickup",
        itemId: null,
        count,
        state,
        isBuildingResource: false,
        requesterLabel,
        requesterPos: pos,
      });
      continue;
    }

    if (ntype === 8) {
      // Courier Delivery
      const stack = requested.Stack as Record<string, unknown> | undefined;
      const { itemId, label } = formatStackWithDomum(stack);
      const count = Math.max(1, Number(stack?.count ?? 1) || 1);
      const targetObj = requested.Target as Record<string, unknown> | undefined;
      const targetData = targetObj?.Data as Record<string, unknown> | undefined;
      const targetPos = decodePackedBlockPos(targetData?.Pos);
      let destLabel = requesterLabel;
      if (targetPos) {
        const matched = buildingByCoord.get(`${targetPos.x},${targetPos.z}`);
        if (matched) {
          destLabel = `${matched.displayName || formatCleanLabel(matched.buildingType)} Lv ${matched.level}`;
        }
      }
      results.push({
        kind: "delivery",
        itemLabel: label,
        itemId,
        count,
        state,
        isBuildingResource: false,
        requesterLabel: destLabel,
        requesterPos: targetPos || pos,
      });
      continue;
    }

    if (ntype === 10) {
      // Tool request
      const toolType =
        typeof requested.Type === "string"
          ? formatCleanLabel(requested.Type)
          : "Tool";
      const minLv = Number(requested.MinLevel ?? 0) || 0;
      const maxLv = Number(requested.MaxLevel ?? 0) || 0;
      results.push({
        kind: "tool",
        itemLabel: `${toolType} (Tier ${minLv}–${maxLv})`,
        itemId: typeof requested.Type === "string" ? requested.Type : null,
        count: 1,
        state,
        isBuildingResource,
        requesterLabel,
        requesterPos: pos,
      });
      continue;
    }

    if (ntype === 6) {
      // StackList (e.g. Burnables / Food / Tag alternatives)
      const stackList = asArray<Record<string, unknown>>(requested.StackList);
      const desc =
        typeof requested.Desc === "string"
          ? requested.Desc.split(".").pop() || ""
          : "";
      const sampleNames = stackList
        .slice(0, 3)
        .map((s) => formatStackWithDomum(s).label);
      const itemLabel =
        sampleNames.length > 0
          ? `${desc ? `${formatCleanLabel(desc)}: ` : ""}${sampleNames.join(" / ")}${stackList.length > 3 ? ` +${stackList.length - 3}` : ""}`
          : formatCleanLabel(desc || "Item List");
      const count = Math.max(1, Number(requested.Count ?? 1) || 1);
      results.push({
        kind: "stack_list",
        itemLabel,
        itemId:
          typeof stackList[0]?.id === "string" ? stackList[0].id : null,
        count,
        state,
        isBuildingResource,
        requesterLabel,
        requesterPos: pos,
      });
      continue;
    }

    if (ntype === 41) {
      // Public/Private Crafting request
      const stack = requested.Stack as Record<string, unknown> | undefined;
      const { itemId, label } = formatStackWithDomum(stack);
      const count = Math.max(1, Number(requested.Count ?? stack?.count ?? 1) || 1);
      results.push({
        kind: "crafting",
        itemLabel: label,
        itemId,
        count,
        state,
        isBuildingResource,
        requesterLabel,
        requesterPos: pos,
      });
      continue;
    }

    // Default Stack / MinimumStack (NType 5, 60, etc.)
    const stack = requested.Stack as Record<string, unknown> | undefined;
    if (stack) {
      const { itemId, label } = formatStackWithDomum(stack);
      const count = Math.max(
        1,
        Number(requested.Count ?? stack.count ?? requested.MinCount ?? 1) || 1
      );
      results.push({
        kind: "item",
        itemLabel: label,
        itemId,
        count,
        state,
        isBuildingResource,
        requesterLabel,
        requesterPos: pos,
      });
    }
  }

  // Sort: Builder resources first, then non-logistics items/tools/crafting, then deliveries/pickups
  const kindRank: Record<ColonyOpenRequest["kind"], number> = {
    item: 0,
    tool: 1,
    stack_list: 2,
    crafting: 3,
    delivery: 4,
    pickup: 5,
  };
  return results.sort(
    (a, b) =>
      Number(b.isBuildingResource) - Number(a.isBuildingResource) ||
      kindRank[a.kind] - kindRank[b.kind] ||
      b.count - a.count
  );
}

function extractTavernVisitors(
  colonyObj: Record<string, unknown>
): ColonyTavernVisitor[] {
  const visitManager = colonyObj.visitManager as
    | Record<string, unknown>
    | undefined;
  const rawVisitors = asArray<Record<string, unknown>>(visitManager?.visitors);

  const visitors: ColonyTavernVisitor[] = [];
  for (let i = 0; i < rawVisitors.length; i++) {
    const v = rawVisitors[i];
    const name = typeof v.name === "string" && v.name.trim() ? v.name.trim() : `Visitor #${i + 1}`;
    const rcost = v.rcost as Record<string, unknown> | undefined;
    const recruitItemId = typeof rcost?.id === "string" ? rcost.id : null;
    const recruitItemLabel = recruitItemId
      ? formatCleanLabel(recruitItemId)
      : "Unknown Item";
    const recruitCostQty = Math.max(
      1,
      Number(v.rcostqty ?? rcost?.count ?? 1) || 1
    );
    const skills = extractCitizenSkills(v) || {};
    const topSkills = Object.entries(skills)
      .map(([skill, level]) => ({ skill, level }))
      .sort((a, b) => b.level - a.level)
      .slice(0, 3);

    visitors.push({
      id: Number(v.id ?? i) || i,
      name,
      recruitItemId,
      recruitItemLabel,
      recruitCostQty,
      skills,
      topSkills,
    });
  }
  return visitors;
}

function extractGraves(colonyObj: Record<string, unknown>): ColonyGrave[] {
  const graveManager = colonyObj.graveManager as
    | Record<string, unknown>
    | undefined;
  const rawGraves = asArray<Record<string, unknown>>(graveManager?.graves);

  const graves: ColonyGrave[] = [];
  for (const g of rawGraves) {
    const pos = extractCoords(g.pos) || decodePackedBlockPos(g.pos);
    if (!pos) continue;
    graves.push({
      x: pos.x,
      y: pos.y,
      z: pos.z,
      reserved: Boolean(g.reserved),
    });
  }
  return graves;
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
        corner1: extractCoords(b.corner1),
        corner2: extractCoords(b.corner2),
        isBuilt: b.isBuilt !== undefined ? Boolean(b.isBuilt) : true,
      };
    })
    .filter((b) => b.buildingType !== "unknown");

  const buildingFootprints: BuildingFootprint[] = buildings
    .filter(
      (b): b is ParsedNbtBuilding & {
        x: number;
        z: number;
        corner1: { x: number; y: number; z: number };
        corner2: { x: number; y: number; z: number };
      } => b.x != null && b.z != null && b.corner1 != null && b.corner2 != null
    )
    .map((b) => ({
      buildingType: b.buildingType,
      x: b.x,
      z: b.z,
      minX: Math.min(b.corner1.x, b.corner2.x),
      minZ: Math.min(b.corner1.z, b.corner2.z),
      maxX: Math.max(b.corner1.x, b.corner2.x),
      maxZ: Math.max(b.corner1.z, b.corner2.z),
      isBuilt: b.isBuilt ?? true,
      level: b.level,
    }));

  // Extract University Research, Work Orders, Claims, Raids, Chronicle, Daily Stats, Fields, Requests, Visitors & Graves
  const research = extractResearchFromColonyNbt(colonyObj);
  const workOrders = extractWorkOrdersFromColonyNbt(colonyObj, buildings);
  const claimedChunks = extractClaimedChunks(colonyObj, colonyId);
  const raidHistory = extractRaidHistory(colonyObj);
  const recentEvents = extractChronicleEvents(colonyObj);
  const dailyStats = extractDailyStats(colonyObj);
  const fields = extractFields(colonyObj);
  const openRequests = extractOpenRequests(colonyObj, buildings);
  const tavernVisitors = extractTavernVisitors(colonyObj);
  const graves = extractGraves(colonyObj);

  // Extract Citizens + Happiness Breakdown + 11 Skills + Vital Status
  const citizenManager = colonyObj.citizenManager as
    | Record<string, unknown>
    | undefined;
  const rawCitizens = asArray<Record<string, unknown>>(
    citizenManager?.citizens ?? colonyObj.citizens
  );

  const jobBreakdown: Record<string, number> = {};
  const modifierSums = new Map<string, { sum: number; count: number }>();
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

    const { score: happiness, modifiers } = parseCitizenHappiness(c);
    if (happiness != null && Number.isFinite(happiness)) {
      happinessSum += happiness;
      happinessCount++;
    }
    for (const m of modifiers) {
      if (!m.active) continue;
      const acc = modifierSums.get(m.id) || { sum: 0, count: 0 };
      acc.sum += m.factor;
      acc.count += 1;
      modifierSums.set(m.id, acc);
    }

    const diseaseObj = c.disease as Record<string, unknown> | undefined;
    const diseaseName =
      typeof diseaseObj?.disease === "string" && diseaseObj.disease
        ? formatCleanLabel(diseaseObj.disease)
        : null;

    const lastFoods = asArray<string>(c.lastfoods).filter(
      (f) => typeof f === "string" && !f.endsWith(":air") && f !== "air"
    );
    const foodDiversity = new Set(lastFoods).size;

    const rawSat = Number(c.saturation);
    const saturation =
      c.saturation != null && Number.isFinite(rawSat)
        ? Math.round(rawSat * 10) / 10
        : null;

    return {
      id,
      name,
      job,
      happiness,
      happinessModifiers: modifiers.length > 0 ? modifiers : undefined,
      homePos: extractCoords(c.homeBuilding ?? c.homePos),
      workPos: extractCoords(
        (c.job as Record<string, unknown> | undefined)?.workPos ??
          c.workBuilding ??
          c.workPos
      ),
      skills: extractCitizenSkills(c),
      saturation,
      isChild: Boolean(c.child),
      isAsleep: Boolean(c.asleep),
      isPaused: Boolean(c.paused),
      isMourning: Boolean(c.mourning),
      diseaseName,
      foodDiversity: lastFoods.length > 0 ? foodDiversity : undefined,
    };
  });

  const happinessBreakdown: Record<string, number> = {};
  for (const [modId, { sum, count }] of modifierSums.entries()) {
    happinessBreakdown[modId] = Math.round((sum / count) * 100) / 100;
  }

  const colonyDay =
    colonyObj.colonyday != null ? Number(colonyObj.colonyday) : null;
  const difficulty =
    colonyObj.difficulty != null ? Number(colonyObj.difficulty) : null;
  const nightsSinceLastRaid =
    colonyObj.nightsRaid != null ? Number(colonyObj.nightsRaid) : null;

  const citizensSummary: ColonySnapshotSummary = {
    colonyNameFromNbt: colonyName,
    colonyIdFromNbt: colonyId,
    styleFromNbt: style,
    colonyDay: Number.isFinite(colonyDay) ? colonyDay : null,
    difficulty: Number.isFinite(difficulty) ? difficulty : null,
    nightsSinceLastRaid: Number.isFinite(nightsSinceLastRaid)
      ? nightsSinceLastRaid
      : null,
    citizenCount: citizens.length,
    averageHappiness:
      happinessCount > 0 ? happinessSum / happinessCount : null,
    happinessBreakdown:
      Object.keys(happinessBreakdown).length > 0 ? happinessBreakdown : undefined,
    guardCount,
    unemployedCount,
    jobBreakdown,
    citizens,
    workOrders,
    buildingFootprints,
    claimedChunks,
    raidHistory,
    recentEvents,
    dailyStats,
    fields,
    openRequests,
    tavernVisitors,
    graves,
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
