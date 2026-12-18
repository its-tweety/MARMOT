import { getDataStore } from "@/core/storage";
import { parseMinecoloniesNbtBuffer } from "@/modules/minecolonies/nbt-parser";
import {
  computeRequiredRegionFiles,
  renderSparseChunksToRgba,
} from "@/modules/minecolonies/mca-parser";
import {
  discoverRemoteColonies,
  fetchRemoteColonyDat,
  fetchRemoteServerConfigs,
  fetchRemoteSparseTerrainChunks,
} from "./campfire-sync";
import { encodeRgbaToPngDataUrl } from "./png-encoder";
import { getSftpStatusSummary } from "./readonly-client";
import type {
  ColonyAutoSyncConfig,
  ColonyTerrainMapData,
} from "@/core/types";

export interface AutoSyncColonyResult {
  colonyId: string;
  colonyName: string;
  status: "ok" | "skipped" | "error";
  message: string;
  config: ColonyAutoSyncConfig;
}

export function shouldRunAutoSync(
  config: ColonyAutoSyncConfig,
  now: Date = new Date(),
  force = false
): { run: boolean; reason?: string } {
  if (!config.syncColonyData && !config.syncTerrainMap) {
    return { run: false, reason: "Nothing selected to sync (enable colony data or terrain)." };
  }
  if (force) {
    return { run: true };
  }
  if (!config.enabled) {
    return { run: false, reason: "Auto-sync disabled." };
  }

  const cadenceDays = Math.max(1, Math.floor(config.cadenceDays || 1));
  if (cadenceDays > 1 && config.lastRunAt && config.lastRunStatus === "ok") {
    const lastMs = Date.parse(config.lastRunAt);
    if (Number.isFinite(lastMs)) {
      const elapsedHours = (now.getTime() - lastMs) / (1000 * 60 * 60);
      // 2-hour grace window to absorb Vercel Hobby cron jitter
      const minHours = cadenceDays * 24 - 2;
      if (elapsedHours < minHours) {
        const remainingHours = Math.max(1, Math.ceil(minHours - elapsedHours));
        return {
          run: false,
          reason: `Cadence is every ${cadenceDays} days (next sync in ~${remainingHours}h).`,
        };
      }
    }
  }

  return { run: true };
}

export async function runAutoSyncForColony(
  colonyId: string,
  options: { force?: boolean; source: "cron" | "manual" }
): Promise<AutoSyncColonyResult> {
  const store = getDataStore();
  const state = await store.getColonyFullState(colonyId);
  if (!state) {
    throw new Error(`Colony ${colonyId} not found.`);
  }

  const config = await store.getColonyAutoSyncConfig(colonyId);
  const now = new Date();
  const decision = shouldRunAutoSync(config, now, Boolean(options.force));

  if (!decision.run) {
    return {
      colonyId,
      colonyName: state.colony.name,
      status: "skipped",
      message: decision.reason || "Skipped.",
      config,
    };
  }

  if (!getSftpStatusSummary().configured) {
    const msg = "Campfire SFTP credentials are not configured.";
    const updated = await store.saveColonyAutoSyncConfig(colonyId, {
      ...config,
      lastRunAt: now.toISOString(),
      lastRunStatus: "error",
      lastRunMessage: msg,
      lastRunSource: options.source,
    });
    return {
      colonyId,
      colonyName: state.colony.name,
      status: "error",
      message: msg,
      config: updated,
    };
  }

  const summaryParts: string[] = [];
  let effectiveRemotePath = config.remotePath?.trim() || "";

  try {
    if (config.syncColonyData) {
      if (!effectiveRemotePath) {
        const discovered = await discoverRemoteColonies();
        if (discovered.length === 0) {
          throw new Error(
            "No colony*.dat files found under world/minecolonies/minecraft/<dimension>/."
          );
        }
        effectiveRemotePath = discovered[0].remotePath;
      }

      const { filename, buffer } = await fetchRemoteColonyDat(effectiveRemotePath);
      const parsed = await parseMinecoloniesNbtBuffer(buffer);

      await store.replaceNbtBuildings(
        colonyId,
        parsed.buildings.map((b) => ({
          buildingType: b.buildingType,
          displayName: b.displayName ?? null,
          level: b.level,
          styleOverride: b.styleOverride ?? null,
          x: b.x,
          y: b.y,
          z: b.z,
          notes: "",
          source: "nbt",
        }))
      );
      for (const r of parsed.research) {
        await store.setResearchStatus(
          colonyId,
          r.researchId,
          r.branch,
          r.status
        );
      }
      await store.saveSnapshot(
        colonyId,
        `sftp-auto:${filename}`,
        parsed.citizensSummary
      );
      summaryParts.push(
        `${filename}: ${parsed.buildings.length} buildings, ${parsed.citizensSummary.citizenCount} citizens`
      );
    }

    if (config.syncTerrainMap) {
      const freshState = (await store.getColonyFullState(colonyId)) || state;
      const coords: Array<{ x?: number | null; z?: number | null }> =
        freshState.buildings.map((b) => ({ x: b.x, z: b.z }));
      for (const c of freshState.latestSnapshot?.summary.claimedChunks || []) {
        coords.push({ x: c.cx * 16 + 8, z: c.cz * 16 + 8 });
      }

      const margin = Math.max(
        32,
        Math.min(256, Math.round(config.terrainMargin || 64))
      );
      const { regions, bounds } = computeRequiredRegionFiles(coords, margin);

      if (!bounds || regions.length === 0) {
        summaryParts.push("terrain skipped (no coordinates yet)");
      } else {
        const sparse = await fetchRemoteSparseTerrainChunks(
          freshState.colony.dimension,
          regions,
          bounds
        );
        if (sparse.sourceFiles.length === 0) {
          summaryParts.push("terrain skipped (region files not found)");
        } else {
          const rendered = renderSparseChunksToRgba(
            sparse.chunks,
            bounds,
            sparse.sourceFiles
          );
          if (rendered.chunksParsed > 0) {
            const imageDataUrl = encodeRgbaToPngDataUrl(
              rendered.rgba,
              rendered.width,
              rendered.height
            );
            const payload: ColonyTerrainMapData = {
              minX: rendered.minX,
              minZ: rendered.minZ,
              width: rendered.width,
              height: rendered.height,
              imageDataUrl,
              sourceFiles: rendered.sourceFiles,
              chunksParsed: rendered.chunksParsed,
              renderedAt: new Date().toISOString(),
            };
            await store.saveTerrainMap(colonyId, payload);
            const dlMb = (sparse.bytesDownloaded / (1024 * 1024)).toFixed(2);
            summaryParts.push(
              `terrain: ${rendered.chunksParsed} chunks (${dlMb} MB)`
            );
          } else {
            summaryParts.push("terrain skipped (0 overlapping chunks)");
          }
        }
      }
    }

    const message = summaryParts.join(" · ") || "Synced.";
    const updated = await store.saveColonyAutoSyncConfig(colonyId, {
      ...config,
      remotePath: effectiveRemotePath || config.remotePath,
      lastRunAt: new Date().toISOString(),
      lastRunStatus: "ok",
      lastRunMessage: message,
      lastRunSource: options.source,
    });

    return {
      colonyId,
      colonyName: state.colony.name,
      status: "ok",
      message,
      config: updated,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected auto-sync failure.";
    const updated = await store.saveColonyAutoSyncConfig(colonyId, {
      ...config,
      lastRunAt: new Date().toISOString(),
      lastRunStatus: "error",
      lastRunMessage: message,
      lastRunSource: options.source,
    });
    return {
      colonyId,
      colonyName: state.colony.name,
      status: "error",
      message,
      config: updated,
    };
  }
}

export async function runAutoSyncForWorkspace(
  workspaceId: string,
  options: { force?: boolean; source: "cron" | "manual"; onlyColonyId?: string }
): Promise<AutoSyncColonyResult[]> {
  const store = getDataStore();
  const colonies = await store.listColonies(workspaceId);
  const targets = options.onlyColonyId
    ? colonies.filter((c) => c.id === options.onlyColonyId)
    : colonies;

  const results: AutoSyncColonyResult[] = [];
  for (const col of targets) {
    const res = await runAutoSyncForColony(col.id, {
      force: options.force,
      source: options.source,
    });
    results.push(res);
  }

  // Opportunistically refresh server configs when running workspace cron (non-fatal)
  if (!options.onlyColonyId && getSftpStatusSummary().configured) {
    try {
      const cfg = await fetchRemoteServerConfigs();
      if (cfg.minecoloniesConfigPath || cfg.serverPropertiesPath) {
        await store.saveSyncedServerConfig(workspaceId, cfg);
      }
    } catch (err) {
      console.error("[MARMOT AutoSync] Server config sync skipped:", err);
    }
  }

  return results;
}
