import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import {
  DEFAULT_COLONY_FOOD_PANTRY,
  type ColonyFoodPantry,
} from "@/modules/minecolonies-food/types";
import {
  DEFAULT_COLONY_AUTOSYNC_CONFIG,
  type ChatMessageRecord,
  type ChatSession,
  type Colony,
  type ColonyAutoSyncConfig,
  type ColonyBuilding,
  type ColonyFullState,
  type ColonyGoal,
  type ColonyResearch,
  type ColonySnapshot,
  type ColonySnapshotSummary,
  type ColonyTerrainMapData,
  type ServerMod,
  type SyncedServerConfig,
  type Workspace,
} from "@/core/types";
import type {
  CreateColonyInput,
  DataStore,
  UpdateColonyInput,
  UpdateWorkspaceInput,
  UpsertBuildingInput,
  UpsertModInput,
} from "./types";

interface LocalDbFile {
  workspace: Workspace;
  colonies: Colony[];
  buildings: ColonyBuilding[];
  research: ColonyResearch[];
  goals: ColonyGoal[];
  snapshots: ColonySnapshot[];
  terrainMaps?: Record<string, ColonyTerrainMapData>;
  autoSyncConfigs?: Record<string, ColonyAutoSyncConfig>;
  foodPantries?: Record<string, ColonyFoodPantry>;
  syncedServerConfig?: SyncedServerConfig | null;
  mods: ServerMod[];
  chatSessions: ChatSession[];
  chatMessages: ChatMessageRecord[];
}

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "marmot-data")
  : path.join(process.cwd(), ".marmot-data");
const DATA_FILE = path.join(DATA_DIR, "store.json");

function nowIso(): string {
  return new Date().toISOString();
}

function createInitialDb(): LocalDbFile {
  const now = nowIso();
  return {
    workspace: {
      id: "ws-default-marmot",
      slug: "default",
      name: "Campfire Realm",
      mcVersion: "1.21.1",
      modloader: "neoforge",
      hostingNotes: "Hosted on Campfire Hosting (2 players)",
      createdAt: now,
      updatedAt: now,
    },
    colonies: [],
    buildings: [],
    research: [],
    goals: [],
    snapshots: [],
    mods: [],
    chatSessions: [],
    chatMessages: [],
  };
}

function readDb(): LocalDbFile {
  if (!fs.existsSync(DATA_FILE)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const initial = createInitialDb();
    fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2), "utf-8");
    return initial;
  }
  const raw = fs.readFileSync(DATA_FILE, "utf-8");
  return JSON.parse(raw) as LocalDbFile;
}

function writeDb(db: LocalDbFile): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), "utf-8");
}

export class LocalJsonDataStore implements DataStore {
  async getOrCreateWorkspace(): Promise<Workspace> {
    return readDb().workspace;
  }

  async updateWorkspace(_workspaceId: string, input: UpdateWorkspaceInput): Promise<Workspace> {
    const db = readDb();
    db.workspace = {
      ...db.workspace,
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.mcVersion !== undefined ? { mcVersion: input.mcVersion } : {}),
      ...(input.modloader !== undefined ? { modloader: input.modloader } : {}),
      ...(input.hostingNotes !== undefined ? { hostingNotes: input.hostingNotes } : {}),
      updatedAt: nowIso(),
    };
    writeDb(db);
    return db.workspace;
  }

  async getSyncedServerConfig(): Promise<SyncedServerConfig | null> {
    return readDb().syncedServerConfig ?? null;
  }

  async saveSyncedServerConfig(
    _workspaceId: string,
    config: SyncedServerConfig
  ): Promise<SyncedServerConfig> {
    const db = readDb();
    db.syncedServerConfig = config;
    writeDb(db);
    return config;
  }

  async listColonies(workspaceId: string): Promise<Colony[]> {
    return readDb()
      .colonies.filter((c) => c.workspaceId === workspaceId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async getColonyFullState(colonyId: string): Promise<ColonyFullState | null> {
    const db = readDb();
    const colony = db.colonies.find((c) => c.id === colonyId);
    if (!colony) return null;

    const buildings = db.buildings
      .filter((b) => b.colonyId === colonyId)
      .sort((a, b) => a.buildingType.localeCompare(b.buildingType));
    const research = db.research.filter((r) => r.colonyId === colonyId);
    const goals = db.goals
      .filter((g) => g.colonyId === colonyId)
      .sort((a, b) => Number(a.completed) - Number(b.completed) || b.createdAt.localeCompare(a.createdAt));
    const snapshots = db.snapshots
      .filter((s) => s.colonyId === colonyId && s.sourceFilename !== "__marmot_terrain_map__")
      .sort((a, b) => b.importedAt.localeCompare(a.importedAt));

    return {
      colony,
      buildings,
      research,
      goals,
      latestSnapshot: snapshots[0] ?? null,
      terrainMap: db.terrainMaps?.[colonyId] ?? null,
    };
  }

  async createColony(input: CreateColonyInput): Promise<Colony> {
    const db = readDb();
    const now = nowIso();
    const colony: Colony = {
      id: crypto.randomUUID(),
      workspaceId: input.workspaceId,
      ownerEmail: input.ownerEmail,
      ownerName: input.ownerName,
      name: input.name,
      styleId: input.styleId,
      customStyleName: input.customStyleName ?? null,
      dimension: input.dimension || "minecraft:overworld",
      summaryNotes: input.summaryNotes || "",
      lastNbtImportAt: null,
      createdAt: now,
      updatedAt: now,
    };
    db.colonies.push(colony);
    writeDb(db);
    return colony;
  }

  async updateColony(colonyId: string, input: UpdateColonyInput): Promise<Colony> {
    const db = readDb();
    const idx = db.colonies.findIndex((c) => c.id === colonyId);
    if (idx === -1) throw new Error("Colony not found");
    db.colonies[idx] = {
      ...db.colonies[idx],
      ...input,
      updatedAt: nowIso(),
    };
    writeDb(db);
    return db.colonies[idx];
  }

  async deleteColony(colonyId: string): Promise<void> {
    const db = readDb();
    db.colonies = db.colonies.filter((c) => c.id !== colonyId);
    db.buildings = db.buildings.filter((b) => b.colonyId !== colonyId);
    db.research = db.research.filter((r) => r.colonyId !== colonyId);
    db.goals = db.goals.filter((g) => g.colonyId !== colonyId);
    db.snapshots = db.snapshots.filter((s) => s.colonyId !== colonyId);
    if (db.terrainMaps) {
      delete db.terrainMaps[colonyId];
    }
    writeDb(db);
  }

  async upsertBuilding(input: UpsertBuildingInput): Promise<ColonyBuilding> {
    const db = readDb();
    const now = nowIso();
    if (input.id) {
      const idx = db.buildings.findIndex((b) => b.id === input.id);
      if (idx !== -1) {
        db.buildings[idx] = {
          ...db.buildings[idx],
          buildingType: input.buildingType,
          displayName: input.displayName ?? db.buildings[idx].displayName,
          level: input.level,
          styleOverride: input.styleOverride ?? null,
          x: input.x ?? null,
          y: input.y ?? null,
          z: input.z ?? null,
          notes: input.notes ?? db.buildings[idx].notes,
          source: input.source ?? db.buildings[idx].source,
          updatedAt: now,
        };
        writeDb(db);
        return db.buildings[idx];
      }
    }

    const building: ColonyBuilding = {
      id: input.id || crypto.randomUUID(),
      colonyId: input.colonyId,
      buildingType: input.buildingType,
      displayName: input.displayName ?? null,
      level: input.level,
      styleOverride: input.styleOverride ?? null,
      x: input.x ?? null,
      y: input.y ?? null,
      z: input.z ?? null,
      notes: input.notes ?? "",
      source: input.source ?? "manual",
      createdAt: now,
      updatedAt: now,
    };
    db.buildings.push(building);
    writeDb(db);
    return building;
  }

  async deleteBuilding(buildingId: string): Promise<void> {
    const db = readDb();
    db.buildings = db.buildings.filter((b) => b.id !== buildingId);
    writeDb(db);
  }

  async replaceNbtBuildings(
    colonyId: string,
    incoming: Omit<UpsertBuildingInput, "colonyId">[]
  ): Promise<ColonyBuilding[]> {
    const db = readDb();
    const now = nowIso();
    const existingForColony = db.buildings.filter((b) => b.colonyId === colonyId);
    const manualOnly = existingForColony.filter((b) => b.source === "manual");

    const notesByCoord = new Map<string, string>();
    for (const b of existingForColony) {
      if (b.x != null && b.z != null && b.notes) {
        notesByCoord.set(`${b.x},${b.y ?? 0},${b.z}`, b.notes);
      }
    }

    const nextNbt: ColonyBuilding[] = incoming.map((item) => {
      const coordKey = `${item.x ?? 0},${item.y ?? 0},${item.z ?? 0}`;
      return {
        id: crypto.randomUUID(),
        colonyId,
        buildingType: item.buildingType,
        displayName: item.displayName ?? null,
        level: item.level,
        styleOverride: item.styleOverride ?? null,
        x: item.x ?? null,
        y: item.y ?? null,
        z: item.z ?? null,
        notes: item.notes || notesByCoord.get(coordKey) || "",
        source: "nbt",
        createdAt: now,
        updatedAt: now,
      };
    });

    // Drop manual entries that match the exact same coordinates as an imported NBT building
    const importedCoords = new Set(
      nextNbt
        .filter((b) => b.x != null && b.z != null)
        .map((b) => `${b.x},${b.z}`)
    );
    const preservedManual = manualOnly.filter(
      (b) => b.x == null || b.z == null || !importedCoords.has(`${b.x},${b.z}`)
    );

    db.buildings = [
      ...db.buildings.filter((b) => b.colonyId !== colonyId),
      ...preservedManual,
      ...nextNbt,
    ];
    writeDb(db);
    return [...preservedManual, ...nextNbt];
  }

  async setResearchStatus(
    colonyId: string,
    researchId: string,
    branch: string,
    status: "locked" | "in_progress" | "unlocked"
  ): Promise<ColonyResearch | null> {
    const db = readDb();
    const existingIdx = db.research.findIndex(
      (r) => r.colonyId === colonyId && r.researchId === researchId
    );
    if (status === "locked") {
      if (existingIdx !== -1) {
        db.research.splice(existingIdx, 1);
        writeDb(db);
      }
      return null;
    }

    const now = nowIso();
    if (existingIdx !== -1) {
      db.research[existingIdx] = {
        ...db.research[existingIdx],
        branch,
        status,
        updatedAt: now,
      };
      writeDb(db);
      return db.research[existingIdx];
    }

    const record: ColonyResearch = {
      id: crypto.randomUUID(),
      colonyId,
      researchId,
      branch,
      status,
      updatedAt: now,
    };
    db.research.push(record);
    writeDb(db);
    return record;
  }

  async createGoal(input: {
    colonyId: string;
    title: string;
    description?: string;
    priority?: "low" | "medium" | "high";
  }): Promise<ColonyGoal> {
    const db = readDb();
    const now = nowIso();
    const goal: ColonyGoal = {
      id: crypto.randomUUID(),
      colonyId: input.colonyId,
      title: input.title,
      description: input.description ?? "",
      priority: input.priority ?? "medium",
      completed: false,
      createdAt: now,
      updatedAt: now,
    };
    db.goals.push(goal);
    writeDb(db);
    return goal;
  }

  async updateGoal(
    goalId: string,
    input: Partial<Pick<ColonyGoal, "title" | "description" | "priority" | "completed">>
  ): Promise<ColonyGoal> {
    const db = readDb();
    const idx = db.goals.findIndex((g) => g.id === goalId);
    if (idx === -1) throw new Error("Goal not found");
    db.goals[idx] = {
      ...db.goals[idx],
      ...input,
      updatedAt: nowIso(),
    };
    writeDb(db);
    return db.goals[idx];
  }

  async deleteGoal(goalId: string): Promise<void> {
    const db = readDb();
    db.goals = db.goals.filter((g) => g.id !== goalId);
    writeDb(db);
  }

  async saveSnapshot(
    colonyId: string,
    sourceFilename: string,
    summary: ColonySnapshotSummary
  ): Promise<ColonySnapshot> {
    const db = readDb();
    const now = nowIso();
    const snapshot: ColonySnapshot = {
      id: crypto.randomUUID(),
      colonyId,
      sourceFilename,
      importedAt: now,
      summary,
    };
    db.snapshots.push(snapshot);
    const colIdx = db.colonies.findIndex((c) => c.id === colonyId);
    if (colIdx !== -1) {
      db.colonies[colIdx].lastNbtImportAt = now;
      db.colonies[colIdx].updatedAt = now;
    }
    writeDb(db);
    return snapshot;
  }

  async saveTerrainMap(
    colonyId: string,
    terrain: ColonyTerrainMapData
  ): Promise<ColonyTerrainMapData> {
    const db = readDb();
    if (!db.terrainMaps) db.terrainMaps = {};
    db.terrainMaps[colonyId] = terrain;
    writeDb(db);
    return terrain;
  }

  async deleteTerrainMap(colonyId: string): Promise<void> {
    const db = readDb();
    if (db.terrainMaps) {
      delete db.terrainMaps[colonyId];
      writeDb(db);
    }
  }

  async getColonyAutoSyncConfig(colonyId: string): Promise<ColonyAutoSyncConfig> {
    const db = readDb();
    const saved = db.autoSyncConfigs?.[colonyId];
    return {
      ...DEFAULT_COLONY_AUTOSYNC_CONFIG,
      ...(saved || {}),
    };
  }

  async saveColonyAutoSyncConfig(
    colonyId: string,
    config: ColonyAutoSyncConfig
  ): Promise<ColonyAutoSyncConfig> {
    const db = readDb();
    if (!db.autoSyncConfigs) db.autoSyncConfigs = {};
    const merged: ColonyAutoSyncConfig = {
      ...DEFAULT_COLONY_AUTOSYNC_CONFIG,
      ...config,
    };
    db.autoSyncConfigs[colonyId] = merged;
    writeDb(db);
    return merged;
  }

  async getColonyFoodPantry(colonyId: string): Promise<ColonyFoodPantry> {
    const db = readDb();
    const saved = db.foodPantries?.[colonyId];
    return {
      ...DEFAULT_COLONY_FOOD_PANTRY,
      ...(saved || {}),
    };
  }

  async saveColonyFoodPantry(
    colonyId: string,
    pantry: ColonyFoodPantry
  ): Promise<ColonyFoodPantry> {
    const db = readDb();
    if (!db.foodPantries) db.foodPantries = {};
    const merged: ColonyFoodPantry = {
      ...DEFAULT_COLONY_FOOD_PANTRY,
      ...pantry,
      manualIngredients: Array.from(new Set(pantry.manualIngredients || [])),
    };
    db.foodPantries[colonyId] = merged;
    writeDb(db);
    return merged;
  }

  async listMods(workspaceId: string): Promise<ServerMod[]> {
    return readDb()
      .mods.filter((m) => m.workspaceId === workspaceId)
      .sort((a, b) => Number(b.integratesMinecolonies) - Number(a.integratesMinecolonies) || a.name.localeCompare(b.name));
  }

  async upsertMods(mods: UpsertModInput[]): Promise<ServerMod[]> {
    const db = readDb();
    const now = nowIso();
    const results: ServerMod[] = [];

    for (const input of mods) {
      const idx = db.mods.findIndex(
        (m) => m.workspaceId === input.workspaceId && m.slug === input.slug
      );
      if (idx !== -1) {
        const prev = db.mods[idx];
        db.mods[idx] = {
          ...prev,
          name: input.name || prev.name,
          version: input.version || prev.version,
          sourcePlatform: input.sourcePlatform || prev.sourcePlatform,
          externalUrl: input.externalUrl || prev.externalUrl,
          wikiUrl: input.wikiUrl || prev.wikiUrl,
          iconUrl: input.iconUrl || prev.iconUrl,
          description: input.description || prev.description,
          categories: input.categories?.length ? input.categories : prev.categories,
          integratesMinecolonies:
            input.integratesMinecolonies !== undefined
              ? input.integratesMinecolonies || prev.integratesMinecolonies
              : prev.integratesMinecolonies,
          integrationSummary: input.integrationSummary || prev.integrationSummary,
          customMarkdownNotes: input.customMarkdownNotes || prev.customMarkdownNotes,
          updatedAt: now,
        };
        results.push(db.mods[idx]);
      } else {
        const mod: ServerMod = {
          id: crypto.randomUUID(),
          workspaceId: input.workspaceId,
          slug: input.slug,
          name: input.name,
          version: input.version ?? "",
          sourcePlatform: input.sourcePlatform ?? "manual",
          externalUrl: input.externalUrl ?? "",
          wikiUrl: input.wikiUrl ?? "",
          iconUrl: input.iconUrl ?? "",
          description: input.description ?? "",
          categories: input.categories ?? [],
          integratesMinecolonies: input.integratesMinecolonies ?? false,
          integrationSummary: input.integrationSummary ?? "",
          customMarkdownNotes: input.customMarkdownNotes ?? "",
          createdAt: now,
          updatedAt: now,
        };
        db.mods.push(mod);
        results.push(mod);
      }
    }

    writeDb(db);
    return results;
  }

  async updateMod(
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
  ): Promise<ServerMod> {
    const db = readDb();
    const idx = db.mods.findIndex((m) => m.id === modId);
    if (idx === -1) throw new Error("Mod not found");
    db.mods[idx] = {
      ...db.mods[idx],
      ...input,
      updatedAt: nowIso(),
    };
    writeDb(db);
    return db.mods[idx];
  }

  async deleteMod(modId: string): Promise<void> {
    const db = readDb();
    db.mods = db.mods.filter((m) => m.id !== modId);
    writeDb(db);
  }

  async deleteMods(workspaceId: string, modIds?: string[]): Promise<number> {
    const db = readDb();
    const before = db.mods.length;
    if (modIds && modIds.length > 0) {
      const idSet = new Set(modIds);
      db.mods = db.mods.filter(
        (m) => !(m.workspaceId === workspaceId && idSet.has(m.id))
      );
    } else {
      db.mods = db.mods.filter((m) => m.workspaceId !== workspaceId);
    }
    writeDb(db);
    return before - db.mods.length;
  }

  async listChatSessions(workspaceId: string): Promise<ChatSession[]> {
    return readDb()
      .chatSessions.filter((s) => s.workspaceId === workspaceId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async createChatSession(input: {
    workspaceId: string;
    colonyId?: string | null;
    title?: string;
    createdByEmail: string;
  }): Promise<ChatSession> {
    const db = readDb();
    const now = nowIso();
    const session: ChatSession = {
      id: crypto.randomUUID(),
      workspaceId: input.workspaceId,
      colonyId: input.colonyId ?? null,
      title: input.title || "New Consultation",
      createdByEmail: input.createdByEmail,
      createdAt: now,
      updatedAt: now,
    };
    db.chatSessions.push(session);
    writeDb(db);
    return session;
  }

  async getChatMessages(sessionId: string): Promise<ChatMessageRecord[]> {
    return readDb()
      .chatMessages.filter((m) => m.sessionId === sessionId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async appendChatMessage(input: {
    sessionId: string;
    role: "user" | "assistant" | "system";
    content: string;
    toolCalls?: ChatMessageRecord["toolCalls"];
  }): Promise<ChatMessageRecord> {
    const db = readDb();
    const now = nowIso();
    const msg: ChatMessageRecord = {
      id: crypto.randomUUID(),
      sessionId: input.sessionId,
      role: input.role,
      content: input.content,
      toolCalls: input.toolCalls ?? [],
      createdAt: now,
    };
    db.chatMessages.push(msg);
    const sIdx = db.chatSessions.findIndex((s) => s.id === input.sessionId);
    if (sIdx !== -1) {
      db.chatSessions[sIdx].updatedAt = now;
      if (
        db.chatSessions[sIdx].title === "New Consultation" &&
        input.role === "user"
      ) {
        db.chatSessions[sIdx].title = input.content.slice(0, 64);
      }
    }
    writeDb(db);
    return msg;
  }

  async deleteChatSession(sessionId: string): Promise<void> {
    const db = readDb();
    db.chatSessions = db.chatSessions.filter((s) => s.id !== sessionId);
    db.chatMessages = db.chatMessages.filter((m) => m.sessionId !== sessionId);
    writeDb(db);
  }
}
