export type Modloader = "neoforge" | "forge" | "fabric" | "quilt";

export interface SyncedServerConfig {
  syncedAt: string;
  minecoloniesConfigPath: string | null;
  minecoloniesSettings: Record<string, string | number | boolean | string[]>;
  serverPropertiesPath: string | null;
  serverProperties: Record<string, string | number | boolean>;
}

export interface Workspace {
  id: string;
  slug: string;
  name: string;
  mcVersion: string;
  modloader: Modloader;
  hostingNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceUser {
  id: string;
  email: string;
  displayName: string;
  role: "owner" | "member";
  isLocalDev?: boolean;
}

export interface Colony {
  id: string;
  workspaceId: string;
  ownerEmail: string;
  ownerName: string;
  name: string;
  styleId: string;
  customStyleName?: string | null;
  dimension: string;
  summaryNotes: string;
  lastNbtImportAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ColonyBuilding {
  id: string;
  colonyId: string;
  buildingType: string;
  displayName?: string | null;
  level: number;
  styleOverride?: string | null;
  x?: number | null;
  y?: number | null;
  z?: number | null;
  notes: string;
  source: "manual" | "nbt";
  createdAt: string;
  updatedAt: string;
}

export interface ColonyResearch {
  id: string;
  colonyId: string;
  researchId: string;
  branch: string;
  status: "in_progress" | "unlocked";
  updatedAt: string;
}

export interface ColonyGoal {
  id: string;
  colonyId: string;
  title: string;
  description: string;
  priority: "low" | "medium" | "high";
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CitizenHappinessModifier {
  id: string;
  factor: number;
  weight: number;
  active: boolean;
  days?: number;
}

export interface CitizenSnapshotItem {
  id: number;
  name: string;
  job: string;
  happiness?: number;
  happinessModifiers?: CitizenHappinessModifier[];
  homePos?: { x: number; y: number; z: number } | null;
  workPos?: { x: number; y: number; z: number } | null;
  skills?: Record<string, number>;
  saturation?: number | null;
  isChild?: boolean;
  isAsleep?: boolean;
  isPaused?: boolean;
  isMourning?: boolean;
  diseaseName?: string | null;
  foodDiversity?: number;
}

export interface BuildingFootprint {
  buildingType: string;
  x: number;
  z: number;
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
  isBuilt: boolean;
  level: number;
}

export interface ClaimedChunk {
  cx: number;
  cz: number;
}

export interface ColonyRaidEvent {
  raidType: string;
  raiderAmount: number;
  lostCitizens: number;
  difficulty: number;
  spawns: Array<{ x: number; y: number; z: number; raidType: string }>;
}

export interface ColonyChronicleEvent {
  eventType: string;
  label: string;
  detail?: string;
  x?: number | null;
  y?: number | null;
  z?: number | null;
}

export interface ColonyStatSeries {
  id: string;
  label: string;
  total: number;
  recentDays: Array<{ day: number; value: number }>;
}

export interface ColonyField {
  kind: string;
  crop: string;
  stage: string;
  x: number;
  y: number;
  z: number;
  radius: [number, number, number, number];
  ownerPos?: { x: number; y: number; z: number } | null;
}

export type WorkOrderAction = "build" | "upgrade" | "repair" | "remove";

export interface ColonyWorkOrder {
  id: number;
  orderKind: string;
  action: WorkOrderAction;
  buildingType?: string | null;
  displayName: string;
  structurePack?: string | null;
  structurePath?: string | null;
  currentLevel: number;
  targetLevel: number;
  priority: number;
  x: number | null;
  y: number | null;
  z: number | null;
  claimedByBuilder: { x: number; y: number; z: number } | null;
  cleared: boolean;
  requested: boolean;
}

export interface ColonyOpenRequest {
  kind: "item" | "stack_list" | "tool" | "crafting" | "delivery" | "pickup";
  itemLabel: string;
  itemId?: string | null;
  count: number;
  state: "created" | "assigned" | "in_progress" | "failed" | "other";
  isBuildingResource: boolean;
  requesterLabel: string;
  requesterPos?: { x: number; y: number; z: number } | null;
}

export interface ColonyTavernVisitor {
  id: number;
  name: string;
  recruitItemId: string | null;
  recruitItemLabel: string;
  recruitCostQty: number;
  skills: Record<string, number>;
  topSkills: Array<{ skill: string; level: number }>;
}

export interface ColonyGrave {
  x: number;
  y: number;
  z: number;
  reserved: boolean;
}

export interface ColonySnapshotSummary {
  colonyNameFromNbt?: string;
  colonyIdFromNbt?: number;
  styleFromNbt?: string;
  colonyDay?: number | null;
  difficulty?: number | null;
  nightsSinceLastRaid?: number | null;
  citizenCount: number;
  averageHappiness?: number | null;
  happinessBreakdown?: Record<string, number>;
  guardCount: number;
  unemployedCount: number;
  jobBreakdown: Record<string, number>;
  citizens: CitizenSnapshotItem[];
  workOrders?: ColonyWorkOrder[];
  buildingFootprints?: BuildingFootprint[];
  claimedChunks?: ClaimedChunk[];
  raidHistory?: ColonyRaidEvent[];
  recentEvents?: ColonyChronicleEvent[];
  dailyStats?: ColonyStatSeries[];
  fields?: ColonyField[];
  openRequests?: ColonyOpenRequest[];
  tavernVisitors?: ColonyTavernVisitor[];
  graves?: ColonyGrave[];
}

export interface ColonySnapshot {
  id: string;
  colonyId: string;
  sourceFilename: string;
  importedAt: string;
  summary: ColonySnapshotSummary;
}

export interface ColonyTerrainMapData {
  minX: number;
  minZ: number;
  width: number;
  height: number;
  imageDataUrl: string;
  sourceFiles: string[];
  chunksParsed: number;
  renderedAt: string;
}

export interface ColonyAutoSyncConfig {
  enabled: boolean;
  /** Remote SFTP path e.g. "world/minecolonies/minecraft/overworld/colony1.dat" (empty = auto-pick first discovered colony) */
  remotePath: string;
  syncColonyData: boolean;
  syncTerrainMap: boolean;
  terrainMargin: number;
  /** 1 = daily, 2 = every 2 days, 3 = every 3 days, 7 = weekly */
  cadenceDays: number;
  lastRunAt?: string | null;
  lastRunStatus?: "ok" | "skipped" | "error" | null;
  lastRunMessage?: string | null;
  lastRunSource?: "cron" | "manual" | null;
}

export const DEFAULT_COLONY_AUTOSYNC_CONFIG: ColonyAutoSyncConfig = {
  enabled: false,
  remotePath: "",
  syncColonyData: true,
  syncTerrainMap: true,
  terrainMargin: 64,
  cadenceDays: 1,
  lastRunAt: null,
  lastRunStatus: null,
  lastRunMessage: null,
  lastRunSource: null,
};

export interface ColonyFullState {
  colony: Colony;
  buildings: ColonyBuilding[];
  research: ColonyResearch[];
  goals: ColonyGoal[];
  latestSnapshot: ColonySnapshot | null;
  terrainMap?: ColonyTerrainMapData | null;
}

export interface ServerMod {
  id: string;
  workspaceId: string;
  slug: string;
  name: string;
  version: string;
  sourcePlatform: "modrinth" | "curseforge" | "jar" | "manual";
  externalUrl: string;
  wikiUrl: string;
  iconUrl: string;
  description: string;
  categories: string[];
  integratesMinecolonies: boolean;
  integrationSummary: string;
  customMarkdownNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatSession {
  id: string;
  workspaceId: string;
  colonyId?: string | null;
  title: string;
  createdByEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessageRecord {
  id: string;
  sessionId: string;
  role: "user" | "assistant" | "system";
  content: string;
  toolCalls?: Array<{ toolName: string; args?: unknown; summary?: string }>;
  createdAt: string;
}
