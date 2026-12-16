import * as nbt from "prismarine-nbt";
import type {
  CitizenSnapshotItem,
  ColonyBuilding,
  ColonySnapshotSummary,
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

export interface ParsedMinecoloniesNbt {
  colonyName?: string;
  colonyId?: number;
  style?: string;
  buildings: ParsedNbtBuilding[];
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
  postbox: "warehouse",
  stash: "warehouse",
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
  // Minecraft 1.14+ packed BlockPos (64-bit BigInt: X 26 bits, Z 26 bits, Y 12 bits)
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
  // Wrapper with `data` tag (SavedData format)
  const root =
    simplified.data && typeof simplified.data === "object"
      ? (simplified.data as Record<string, unknown>)
      : simplified;

  // Multi-colony minecolonies.dat format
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
    const candidate = obj.type ?? obj.jobType ?? obj.name;
    if (typeof candidate === "string") return cleanJobName(candidate);
  }
  return "Unemployed";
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

  // Extract Buildings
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

  // Extract Citizens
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

    let happiness: number | undefined;
    if (typeof c.happiness === "number") {
      happiness = c.happiness;
    } else if (
      c.happinessHandler &&
      typeof c.happinessHandler === "object" &&
      typeof (c.happinessHandler as Record<string, unknown>).happiness === "number"
    ) {
      happiness = Number(
        (c.happinessHandler as Record<string, unknown>).happiness
      );
    }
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
  };

  return {
    colonyName,
    colonyId,
    style,
    buildings,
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
