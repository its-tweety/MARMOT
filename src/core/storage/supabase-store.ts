import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseSecretKey, getSupabaseUrl } from "@/core/auth/supabase-env";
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
  type Modloader,
  type ServerMod,
  type SyncedServerConfig,
  type Workspace,
  type WorkspaceUser,
} from "@/core/types";
import type {
  CreateColonyInput,
  DataStore,
  UpdateColonyInput,
  UpdateWorkspaceInput,
  UpsertBuildingInput,
  UpsertModInput,
} from "./types";

function createAdminClient(): SupabaseClient {
  const url = getSupabaseUrl();
  const secretKey = getSupabaseSecretKey();
  if (!url || !secretKey) {
    throw new Error("Supabase credentials missing");
  }
  return createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function mapWorkspace(row: Record<string, unknown>): Workspace {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    mcVersion: String(row.mc_version),
    modloader: String(row.modloader) as Modloader,
    hostingNotes: String(row.hosting_notes ?? ""),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapColony(row: Record<string, unknown>): Colony {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    ownerEmail: String(row.owner_email),
    ownerName: String(row.owner_name),
    name: String(row.name),
    styleId: String(row.style_id),
    customStyleName: (row.custom_style_name as string | null) ?? null,
    dimension: String(row.dimension ?? "minecraft:overworld"),
    summaryNotes: String(row.summary_notes ?? ""),
    lastNbtImportAt: (row.last_nbt_import_at as string | null) ?? null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapBuilding(row: Record<string, unknown>): ColonyBuilding {
  return {
    id: String(row.id),
    colonyId: String(row.colony_id),
    buildingType: String(row.building_type),
    displayName: (row.display_name as string | null) ?? null,
    level: Number(row.level ?? 0),
    styleOverride: (row.style_override as string | null) ?? null,
    x: row.x != null ? Number(row.x) : null,
    y: row.y != null ? Number(row.y) : null,
    z: row.z != null ? Number(row.z) : null,
    notes: String(row.notes ?? ""),
    source: (row.source as "manual" | "nbt") ?? "manual",
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapResearch(row: Record<string, unknown>): ColonyResearch {
  return {
    id: String(row.id),
    colonyId: String(row.colony_id),
    researchId: String(row.research_id),
    branch: String(row.branch ?? "general"),
    status: row.status as "in_progress" | "unlocked",
    updatedAt: String(row.updated_at),
  };
}

function mapGoal(row: Record<string, unknown>): ColonyGoal {
  return {
    id: String(row.id),
    colonyId: String(row.colony_id),
    title: String(row.title),
    description: String(row.description ?? ""),
    priority: (row.priority as "low" | "medium" | "high") ?? "medium",
    completed: Boolean(row.completed),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapSnapshot(row: Record<string, unknown>): ColonySnapshot {
  return {
    id: String(row.id),
    colonyId: String(row.colony_id),
    sourceFilename: String(row.source_filename ?? "minecolonies.dat"),
    importedAt: String(row.imported_at),
    summary: row.raw_summary_json as ColonySnapshotSummary,
  };
}

function mapMod(row: Record<string, unknown>): ServerMod {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    slug: String(row.slug),
    name: String(row.name),
    version: String(row.version ?? ""),
    sourcePlatform: (row.source_platform as ServerMod["sourcePlatform"]) ?? "manual",
    externalUrl: String(row.external_url ?? ""),
    wikiUrl: String(row.wiki_url ?? ""),
    iconUrl: String(row.icon_url ?? ""),
    description: String(row.description ?? ""),
    categories: Array.isArray(row.categories) ? (row.categories as string[]) : [],
    integratesMinecolonies: Boolean(row.integrates_minecolonies),
    integrationSummary: String(row.integration_summary ?? ""),
    customMarkdownNotes: String(row.custom_markdown_notes ?? ""),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapSession(row: Record<string, unknown>): ChatSession {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    colonyId: (row.colony_id as string | null) ?? null,
    title: String(row.title),
    createdByEmail: String(row.created_by_email ?? ""),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapMessage(row: Record<string, unknown>): ChatMessageRecord {
  return {
    id: String(row.id),
    sessionId: String(row.session_id),
    role: row.role as ChatMessageRecord["role"],
    content: String(row.content),
    toolCalls: Array.isArray(row.tool_calls_json)
      ? (row.tool_calls_json as ChatMessageRecord["toolCalls"])
      : [],
    createdAt: String(row.created_at),
  };
}

export class SupabaseDataStore implements DataStore {
  private db: SupabaseClient;

  constructor() {
    this.db = createAdminClient();
  }

  async getOrCreateWorkspace(user?: WorkspaceUser | null): Promise<Workspace> {
    const { data: existing, error: selectErr } = await this.db
      .from("workspaces")
      .select("*")
      .eq("slug", "default")
      .maybeSingle();

    if (selectErr) {
      throw new Error(
        `Supabase workspaces query failed (${selectErr.code || "ERR"}): ${selectErr.message}`
      );
    }

    let workspace: Workspace;
    if (existing) {
      workspace = mapWorkspace(existing);
    } else {
      const { data: created, error } = await this.db
        .from("workspaces")
        .upsert(
          {
            slug: "default",
            name: "Campfire Realm",
            mc_version: "1.21.1",
            modloader: "neoforge",
            hosting_notes: "Hosted on Campfire Hosting",
          },
          { onConflict: "slug" }
        )
        .select("*")
        .single();
      if (error || !created) {
        throw new Error(
          `Failed to create workspace (${error?.code || "ERR"}): ${error?.message || "Unknown error"}`
        );
      }
      workspace = mapWorkspace(created);
    }

    if (user && !user.isLocalDev) {
      const { error: memberErr } = await this.db
        .from("workspace_members")
        .upsert(
          {
            workspace_id: workspace.id,
            user_id: user.id,
            email: user.email,
            display_name: user.displayName,
            role: "member",
          },
          { onConflict: "workspace_id,email" }
        );
      if (memberErr) {
        console.error("[MARMOT] Failed to upsert workspace_member:", memberErr);
      }
    }

    return workspace;
  }

  async updateWorkspace(workspaceId: string, input: UpdateWorkspaceInput): Promise<Workspace> {
    const { data, error } = await this.db
      .from("workspaces")
      .update({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.mcVersion !== undefined ? { mc_version: input.mcVersion } : {}),
        ...(input.modloader !== undefined ? { modloader: input.modloader } : {}),
        ...(input.hostingNotes !== undefined ? { hosting_notes: input.hostingNotes } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq("id", workspaceId)
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message || "Failed to update workspace");
    return mapWorkspace(data);
  }

  async getSyncedServerConfig(
    workspaceId: string
  ): Promise<SyncedServerConfig | null> {
    const { data, error } = await this.db
      .from("server_mods")
      .select("custom_markdown_notes")
      .eq("workspace_id", workspaceId)
      .eq("slug", "__marmot_server_config__")
      .maybeSingle();
    if (error || !data?.custom_markdown_notes) return null;
    try {
      return JSON.parse(data.custom_markdown_notes) as SyncedServerConfig;
    } catch {
      return null;
    }
  }

  async saveSyncedServerConfig(
    workspaceId: string,
    config: SyncedServerConfig
  ): Promise<SyncedServerConfig> {
    const { error } = await this.db.from("server_mods").upsert(
      {
        workspace_id: workspaceId,
        slug: "__marmot_server_config__",
        name: "__marmot_server_config__",
        source_platform: "manual",
        custom_markdown_notes: JSON.stringify(config),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "workspace_id,slug" }
    );
    if (error) throw new Error(error.message);
    return config;
  }

  async listColonies(workspaceId: string): Promise<Colony[]> {
    const { data, error } = await this.db
      .from("colonies")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return (data || []).map(mapColony);
  }

  async getColonyFullState(colonyId: string): Promise<ColonyFullState | null> {
    const { data: colonyRow } = await this.db
      .from("colonies")
      .select("*")
      .eq("id", colonyId)
      .maybeSingle();
    if (!colonyRow) return null;

    const [buildingsRes, researchRes, goalsRes, snapshotsRes, terrainRes] =
      await Promise.all([
        this.db.from("colony_buildings").select("*").eq("colony_id", colonyId).order("building_type"),
        this.db.from("colony_research").select("*").eq("colony_id", colonyId),
        this.db
          .from("colony_goals")
          .select("*")
          .eq("colony_id", colonyId)
          .order("completed", { ascending: true })
          .order("created_at", { ascending: false }),
        this.db
          .from("colony_snapshots")
          .select("*")
          .eq("colony_id", colonyId)
          .not("source_filename", "like", "__marmot_%")
          .order("imported_at", { ascending: false })
          .limit(1),
        this.db
          .from("colony_snapshots")
          .select("*")
          .eq("colony_id", colonyId)
          .eq("source_filename", "__marmot_terrain_map__")
          .order("imported_at", { ascending: false })
          .limit(1),
      ]);

    const terrainRow = terrainRes.data?.[0];
    return {
      colony: mapColony(colonyRow),
      buildings: (buildingsRes.data || []).map(mapBuilding),
      research: (researchRes.data || []).map(mapResearch),
      goals: (goalsRes.data || []).map(mapGoal),
      latestSnapshot: snapshotsRes.data?.[0] ? mapSnapshot(snapshotsRes.data[0]) : null,
      terrainMap: terrainRow
        ? (terrainRow.raw_summary_json as ColonyTerrainMapData)
        : null,
    };
  }

  async createColony(input: CreateColonyInput): Promise<Colony> {
    const { data, error } = await this.db
      .from("colonies")
      .insert({
        workspace_id: input.workspaceId,
        owner_email: input.ownerEmail,
        owner_name: input.ownerName,
        name: input.name,
        style_id: input.styleId,
        custom_style_name: input.customStyleName ?? null,
        dimension: input.dimension || "minecraft:overworld",
        summary_notes: input.summaryNotes || "",
      })
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message || "Failed to create colony");
    return mapColony(data);
  }

  async updateColony(colonyId: string, input: UpdateColonyInput): Promise<Colony> {
    const { data, error } = await this.db
      .from("colonies")
      .update({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.ownerName !== undefined ? { owner_name: input.ownerName } : {}),
        ...(input.styleId !== undefined ? { style_id: input.styleId } : {}),
        ...(input.customStyleName !== undefined ? { custom_style_name: input.customStyleName } : {}),
        ...(input.dimension !== undefined ? { dimension: input.dimension } : {}),
        ...(input.summaryNotes !== undefined ? { summary_notes: input.summaryNotes } : {}),
        ...(input.lastNbtImportAt !== undefined ? { last_nbt_import_at: input.lastNbtImportAt } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq("id", colonyId)
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message || "Failed to update colony");
    return mapColony(data);
  }

  async deleteColony(colonyId: string): Promise<void> {
    const { error } = await this.db.from("colonies").delete().eq("id", colonyId);
    if (error) throw new Error(error.message);
  }

  async upsertBuilding(input: UpsertBuildingInput): Promise<ColonyBuilding> {
    const payload = {
      ...(input.id ? { id: input.id } : {}),
      colony_id: input.colonyId,
      building_type: input.buildingType,
      display_name: input.displayName ?? null,
      level: input.level,
      style_override: input.styleOverride ?? null,
      x: input.x ?? null,
      y: input.y ?? null,
      z: input.z ?? null,
      notes: input.notes ?? "",
      source: input.source ?? "manual",
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await this.db
      .from("colony_buildings")
      .upsert(payload)
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message || "Failed to save building");
    return mapBuilding(data);
  }

  async deleteBuilding(buildingId: string): Promise<void> {
    const { error } = await this.db.from("colony_buildings").delete().eq("id", buildingId);
    if (error) throw new Error(error.message);
  }

  async replaceNbtBuildings(
    colonyId: string,
    incoming: Omit<UpsertBuildingInput, "colonyId">[]
  ): Promise<ColonyBuilding[]> {
    const { data: existing } = await this.db
      .from("colony_buildings")
      .select("*")
      .eq("colony_id", colonyId);

    const notesByCoord = new Map<string, string>();
    for (const row of existing || []) {
      if (row.x != null && row.z != null && row.notes) {
        notesByCoord.set(`${row.x},${row.y ?? 0},${row.z}`, String(row.notes));
      }
    }

    await this.db
      .from("colony_buildings")
      .delete()
      .eq("colony_id", colonyId)
      .eq("source", "nbt");

    if (incoming.length > 0) {
      const rows = incoming.map((item) => ({
        colony_id: colonyId,
        building_type: item.buildingType,
        display_name: item.displayName ?? null,
        level: item.level,
        style_override: item.styleOverride ?? null,
        x: item.x ?? null,
        y: item.y ?? null,
        z: item.z ?? null,
        notes:
          item.notes ||
          notesByCoord.get(`${item.x ?? 0},${item.y ?? 0},${item.z ?? 0}`) ||
          "",
        source: "nbt",
      }));
      const { error } = await this.db.from("colony_buildings").insert(rows);
      if (error) throw new Error(error.message);
    }

    const { data: finalRows } = await this.db
      .from("colony_buildings")
      .select("*")
      .eq("colony_id", colonyId)
      .order("building_type");
    return (finalRows || []).map(mapBuilding);
  }

  async setResearchStatus(
    colonyId: string,
    researchId: string,
    branch: string,
    status: "locked" | "in_progress" | "unlocked"
  ): Promise<ColonyResearch | null> {
    if (status === "locked") {
      await this.db
        .from("colony_research")
        .delete()
        .eq("colony_id", colonyId)
        .eq("research_id", researchId);
      return null;
    }

    const { data, error } = await this.db
      .from("colony_research")
      .upsert(
        {
          colony_id: colonyId,
          research_id: researchId,
          branch,
          status,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "colony_id,research_id" }
      )
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message || "Failed to update research");
    return mapResearch(data);
  }

  async createGoal(input: {
    colonyId: string;
    title: string;
    description?: string;
    priority?: "low" | "medium" | "high";
  }): Promise<ColonyGoal> {
    const { data, error } = await this.db
      .from("colony_goals")
      .insert({
        colony_id: input.colonyId,
        title: input.title,
        description: input.description ?? "",
        priority: input.priority ?? "medium",
      })
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message || "Failed to create goal");
    return mapGoal(data);
  }

  async updateGoal(
    goalId: string,
    input: Partial<Pick<ColonyGoal, "title" | "description" | "priority" | "completed">>
  ): Promise<ColonyGoal> {
    const { data, error } = await this.db
      .from("colony_goals")
      .update({
        ...input,
        updated_at: new Date().toISOString(),
      })
      .eq("id", goalId)
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message || "Failed to update goal");
    return mapGoal(data);
  }

  async deleteGoal(goalId: string): Promise<void> {
    const { error } = await this.db.from("colony_goals").delete().eq("id", goalId);
    if (error) throw new Error(error.message);
  }

  async saveSnapshot(
    colonyId: string,
    sourceFilename: string,
    summary: ColonySnapshotSummary
  ): Promise<ColonySnapshot> {
    const now = new Date().toISOString();
    const { data, error } = await this.db
      .from("colony_snapshots")
      .insert({
        colony_id: colonyId,
        source_filename: sourceFilename,
        imported_at: now,
        raw_summary_json: summary,
      })
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message || "Failed to save snapshot");

    await this.db
      .from("colonies")
      .update({ last_nbt_import_at: now, updated_at: now })
      .eq("id", colonyId);

    return mapSnapshot(data);
  }

  async saveTerrainMap(
    colonyId: string,
    terrain: ColonyTerrainMapData
  ): Promise<ColonyTerrainMapData> {
    await this.db
      .from("colony_snapshots")
      .delete()
      .eq("colony_id", colonyId)
      .eq("source_filename", "__marmot_terrain_map__");

    const { error } = await this.db.from("colony_snapshots").insert({
      colony_id: colonyId,
      source_filename: "__marmot_terrain_map__",
      imported_at: terrain.renderedAt || new Date().toISOString(),
      raw_summary_json: terrain,
    });
    if (error) throw new Error(error.message);
    return terrain;
  }

  async deleteTerrainMap(colonyId: string): Promise<void> {
    const { error } = await this.db
      .from("colony_snapshots")
      .delete()
      .eq("colony_id", colonyId)
      .eq("source_filename", "__marmot_terrain_map__");
    if (error) throw new Error(error.message);
  }

  async getColonyAutoSyncConfig(colonyId: string): Promise<ColonyAutoSyncConfig> {
    const { data, error } = await this.db
      .from("colony_snapshots")
      .select("raw_summary_json")
      .eq("colony_id", colonyId)
      .eq("source_filename", "__marmot_autosync_config__")
      .order("imported_at", { ascending: false })
      .limit(1);
    if (error) throw new Error(error.message);
    const saved = data?.[0]?.raw_summary_json as
      | Partial<ColonyAutoSyncConfig>
      | undefined;
    return {
      ...DEFAULT_COLONY_AUTOSYNC_CONFIG,
      ...(saved || {}),
    };
  }

  async saveColonyAutoSyncConfig(
    colonyId: string,
    config: ColonyAutoSyncConfig
  ): Promise<ColonyAutoSyncConfig> {
    const merged: ColonyAutoSyncConfig = {
      ...DEFAULT_COLONY_AUTOSYNC_CONFIG,
      ...config,
    };
    await this.db
      .from("colony_snapshots")
      .delete()
      .eq("colony_id", colonyId)
      .eq("source_filename", "__marmot_autosync_config__");

    const { error } = await this.db.from("colony_snapshots").insert({
      colony_id: colonyId,
      source_filename: "__marmot_autosync_config__",
      imported_at: new Date().toISOString(),
      raw_summary_json: merged,
    });
    if (error) throw new Error(error.message);
    return merged;
  }

  async getColonyFoodPantry(colonyId: string): Promise<ColonyFoodPantry> {
    const { data, error } = await this.db
      .from("colony_snapshots")
      .select("raw_summary_json")
      .eq("colony_id", colonyId)
      .eq("source_filename", "__marmot_food_pantry__")
      .order("imported_at", { ascending: false })
      .limit(1);
    if (error) throw new Error(error.message);
    const saved = data?.[0]?.raw_summary_json as
      | Partial<ColonyFoodPantry>
      | undefined;
    return {
      ...DEFAULT_COLONY_FOOD_PANTRY,
      ...(saved || {}),
    };
  }

  async saveColonyFoodPantry(
    colonyId: string,
    pantry: ColonyFoodPantry
  ): Promise<ColonyFoodPantry> {
    const merged: ColonyFoodPantry = {
      ...DEFAULT_COLONY_FOOD_PANTRY,
      ...pantry,
      manualIngredients: Array.from(new Set(pantry.manualIngredients || [])),
    };
    await this.db
      .from("colony_snapshots")
      .delete()
      .eq("colony_id", colonyId)
      .eq("source_filename", "__marmot_food_pantry__");

    const { error } = await this.db.from("colony_snapshots").insert({
      colony_id: colonyId,
      source_filename: "__marmot_food_pantry__",
      imported_at: new Date().toISOString(),
      raw_summary_json: merged,
    });
    if (error) throw new Error(error.message);
    return merged;
  }

  async listMods(workspaceId: string): Promise<ServerMod[]> {
    const { data, error } = await this.db
      .from("server_mods")
      .select("*")
      .eq("workspace_id", workspaceId)
      .not("slug", "like", "__marmot_%")
      .order("integrates_minecolonies", { ascending: false })
      .order("name", { ascending: true });
    if (error) throw new Error(error.message);
    return (data || []).map(mapMod);
  }

  async upsertMods(mods: UpsertModInput[]): Promise<ServerMod[]> {
    if (mods.length === 0) return [];
    const now = new Date().toISOString();
    const rows = mods.map((m) => ({
      workspace_id: m.workspaceId,
      slug: m.slug,
      name: m.name,
      version: m.version ?? "",
      source_platform: m.sourcePlatform ?? "manual",
      external_url: m.externalUrl ?? "",
      wiki_url: m.wikiUrl ?? "",
      icon_url: m.iconUrl ?? "",
      description: m.description ?? "",
      categories: m.categories ?? [],
      integrates_minecolonies: m.integratesMinecolonies ?? false,
      integration_summary: m.integrationSummary ?? "",
      custom_markdown_notes: m.customMarkdownNotes ?? "",
      updated_at: now,
    }));

    const { data, error } = await this.db
      .from("server_mods")
      .upsert(rows, { onConflict: "workspace_id,slug" })
      .select("*");
    if (error) throw new Error(error.message);
    return (data || []).map(mapMod);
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
    const { data, error } = await this.db
      .from("server_mods")
      .update({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.version !== undefined ? { version: input.version } : {}),
        ...(input.externalUrl !== undefined ? { external_url: input.externalUrl } : {}),
        ...(input.wikiUrl !== undefined ? { wiki_url: input.wikiUrl } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.categories !== undefined ? { categories: input.categories } : {}),
        ...(input.integratesMinecolonies !== undefined
          ? { integrates_minecolonies: input.integratesMinecolonies }
          : {}),
        ...(input.integrationSummary !== undefined
          ? { integration_summary: input.integrationSummary }
          : {}),
        ...(input.customMarkdownNotes !== undefined
          ? { custom_markdown_notes: input.customMarkdownNotes }
          : {}),
        updated_at: new Date().toISOString(),
      })
      .eq("id", modId)
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message || "Failed to update mod");
    return mapMod(data);
  }

  async deleteMod(modId: string): Promise<void> {
    const { error } = await this.db.from("server_mods").delete().eq("id", modId);
    if (error) throw new Error(error.message);
  }

  async deleteMods(workspaceId: string, modIds?: string[]): Promise<number> {
    let query = this.db
      .from("server_mods")
      .delete({ count: "exact" })
      .eq("workspace_id", workspaceId)
      .not("slug", "like", "__marmot_%");
    if (modIds && modIds.length > 0) {
      query = query.in("id", modIds);
    }
    const { count, error } = await query;
    if (error) throw new Error(error.message);
    return count ?? 0;
  }

  async listChatSessions(workspaceId: string): Promise<ChatSession[]> {
    const { data, error } = await this.db
      .from("chat_sessions")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("updated_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []).map(mapSession);
  }

  async createChatSession(input: {
    workspaceId: string;
    colonyId?: string | null;
    title?: string;
    createdByEmail: string;
  }): Promise<ChatSession> {
    const { data, error } = await this.db
      .from("chat_sessions")
      .insert({
        workspace_id: input.workspaceId,
        colony_id: input.colonyId ?? null,
        title: input.title || "New Consultation",
        created_by_email: input.createdByEmail,
      })
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message || "Failed to create chat session");
    return mapSession(data);
  }

  async getChatMessages(sessionId: string): Promise<ChatMessageRecord[]> {
    const { data, error } = await this.db
      .from("chat_messages")
      .select("*")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return (data || []).map(mapMessage);
  }

  async appendChatMessage(input: {
    sessionId: string;
    role: "user" | "assistant" | "system";
    content: string;
    toolCalls?: ChatMessageRecord["toolCalls"];
  }): Promise<ChatMessageRecord> {
    const { data, error } = await this.db
      .from("chat_messages")
      .insert({
        session_id: input.sessionId,
        role: input.role,
        content: input.content,
        tool_calls_json: input.toolCalls ?? [],
      })
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message || "Failed to append message");

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (input.role === "user") {
      const { data: session } = await this.db
        .from("chat_sessions")
        .select("title")
        .eq("id", input.sessionId)
        .maybeSingle();
      if (session?.title === "New Consultation") {
        updates.title = input.content.slice(0, 64);
      }
    }
    await this.db.from("chat_sessions").update(updates).eq("id", input.sessionId);

    return mapMessage(data);
  }

  async deleteChatSession(sessionId: string): Promise<void> {
    const { error } = await this.db.from("chat_sessions").delete().eq("id", sessionId);
    if (error) throw new Error(error.message);
  }
}
