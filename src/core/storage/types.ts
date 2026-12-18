import type { ColonyFoodPantry } from "@/modules/minecolonies-food/types";
import type {
  ChatMessageRecord,
  ChatSession,
  Colony,
  ColonyAutoSyncConfig,
  ColonyBuilding,
  ColonyFullState,
  ColonyGoal,
  ColonyResearch,
  ColonySnapshot,
  ColonySnapshotSummary,
  ColonyTerrainMapData,
  Modloader,
  ServerMod,
  SyncedServerConfig,
  Workspace,
  WorkspaceUser,
} from "@/core/types";

export interface UpdateWorkspaceInput {
  name?: string;
  mcVersion?: string;
  modloader?: Modloader;
  hostingNotes?: string;
}

export interface CreateColonyInput {
  workspaceId: string;
  ownerEmail: string;
  ownerName: string;
  name: string;
  styleId: string;
  customStyleName?: string | null;
  dimension?: string;
  summaryNotes?: string;
}

export interface UpdateColonyInput {
  name?: string;
  ownerName?: string;
  styleId?: string;
  customStyleName?: string | null;
  dimension?: string;
  summaryNotes?: string;
  lastNbtImportAt?: string | null;
}

export interface UpsertBuildingInput {
  id?: string;
  colonyId: string;
  buildingType: string;
  displayName?: string | null;
  level: number;
  styleOverride?: string | null;
  x?: number | null;
  y?: number | null;
  z?: number | null;
  notes?: string;
  source?: "manual" | "nbt";
}

export interface UpsertModInput {
  workspaceId: string;
  slug: string;
  name: string;
  version?: string;
  sourcePlatform?: ServerMod["sourcePlatform"];
  externalUrl?: string;
  wikiUrl?: string;
  iconUrl?: string;
  description?: string;
  categories?: string[];
  integratesMinecolonies?: boolean;
  integrationSummary?: string;
  customMarkdownNotes?: string;
}

export interface DataStore {
  getOrCreateWorkspace(user?: WorkspaceUser | null): Promise<Workspace>;
  updateWorkspace(workspaceId: string, input: UpdateWorkspaceInput): Promise<Workspace>;
  getSyncedServerConfig(workspaceId: string): Promise<SyncedServerConfig | null>;
  saveSyncedServerConfig(
    workspaceId: string,
    config: SyncedServerConfig
  ): Promise<SyncedServerConfig>;

  listColonies(workspaceId: string): Promise<Colony[]>;
  getColonyFullState(colonyId: string): Promise<ColonyFullState | null>;
  createColony(input: CreateColonyInput): Promise<Colony>;
  updateColony(colonyId: string, input: UpdateColonyInput): Promise<Colony>;
  deleteColony(colonyId: string): Promise<void>;

  upsertBuilding(input: UpsertBuildingInput): Promise<ColonyBuilding>;
  deleteBuilding(buildingId: string): Promise<void>;
  replaceNbtBuildings(
    colonyId: string,
    buildings: Omit<UpsertBuildingInput, "colonyId">[]
  ): Promise<ColonyBuilding[]>;

  setResearchStatus(
    colonyId: string,
    researchId: string,
    branch: string,
    status: "locked" | "in_progress" | "unlocked"
  ): Promise<ColonyResearch | null>;

  createGoal(input: {
    colonyId: string;
    title: string;
    description?: string;
    priority?: "low" | "medium" | "high";
  }): Promise<ColonyGoal>;
  updateGoal(
    goalId: string,
    input: Partial<Pick<ColonyGoal, "title" | "description" | "priority" | "completed">>
  ): Promise<ColonyGoal>;
  deleteGoal(goalId: string): Promise<void>;

  saveSnapshot(
    colonyId: string,
    sourceFilename: string,
    summary: ColonySnapshotSummary
  ): Promise<ColonySnapshot>;

  saveTerrainMap(
    colonyId: string,
    terrain: ColonyTerrainMapData
  ): Promise<ColonyTerrainMapData>;
  deleteTerrainMap(colonyId: string): Promise<void>;

  getColonyAutoSyncConfig(colonyId: string): Promise<ColonyAutoSyncConfig>;
  saveColonyAutoSyncConfig(
    colonyId: string,
    config: ColonyAutoSyncConfig
  ): Promise<ColonyAutoSyncConfig>;

  getColonyFoodPantry(colonyId: string): Promise<ColonyFoodPantry>;
  saveColonyFoodPantry(
    colonyId: string,
    pantry: ColonyFoodPantry
  ): Promise<ColonyFoodPantry>;

  listMods(workspaceId: string): Promise<ServerMod[]>;
  upsertMods(mods: UpsertModInput[]): Promise<ServerMod[]>;
  updateMod(
    modId: string,
    input: Partial<
      Pick<
        ServerMod,
        | "name"
        | "version"
        | "externalUrl"
        | "wikiUrl"
        | "description"
        | "categories"
        | "integratesMinecolonies"
        | "integrationSummary"
        | "customMarkdownNotes"
      >
    >
  ): Promise<ServerMod>;
  deleteMod(modId: string): Promise<void>;
  deleteMods(workspaceId: string, modIds?: string[]): Promise<number>;

  listChatSessions(workspaceId: string): Promise<ChatSession[]>;
  createChatSession(input: {
    workspaceId: string;
    colonyId?: string | null;
    title?: string;
    createdByEmail: string;
  }): Promise<ChatSession>;
  getChatMessages(sessionId: string): Promise<ChatMessageRecord[]>;
  appendChatMessage(input: {
    sessionId: string;
    role: "user" | "assistant" | "system";
    content: string;
    toolCalls?: ChatMessageRecord["toolCalls"];
  }): Promise<ChatMessageRecord>;
  deleteChatSession(sessionId: string): Promise<void>;
}
