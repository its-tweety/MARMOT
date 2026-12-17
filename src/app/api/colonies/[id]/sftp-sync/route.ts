import { NextResponse } from "next/server";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";
import {
  computeBuildingDiff,
  parseMinecoloniesNbtBuffer,
} from "@/modules/minecolonies/nbt-parser";
import {
  computeRequiredRegionFiles,
  renderSparseChunksToRgba,
} from "@/modules/minecolonies/mca-parser";
import { encodeRgbaToPngDataUrl } from "@/core/sftp/png-encoder";
import {
  discoverRemoteColonies,
  fetchRemoteColonyDat,
  fetchRemoteSparseTerrainChunks,
} from "@/core/sftp/campfire-sync";
import { getSftpStatusSummary } from "@/core/sftp/readonly-client";
import type { ColonyTerrainMapData } from "@/core/types";

export const maxDuration = 60;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const sftpStatus = getSftpStatusSummary();
  if (!sftpStatus.configured) {
    return NextResponse.json(
      {
        error:
          "Campfire SFTP is not configured. Set SFTP_HOST, SFTP_USERNAME, and SFTP_PASSWORD in .env.local or Vercel Environment Variables.",
      },
      { status: 503 }
    );
  }

  const { id: colonyId } = await params;
  const store = getDataStore();
  const state = await store.getColonyFullState(colonyId);
  if (!state) {
    return NextResponse.json({ error: "Colony not found" }, { status: 404 });
  }

  try {
    const body = (await request.json()) as {
      action?: "discover" | "preview" | "apply" | "sync-terrain";
      remotePath?: string;
      marginBlocks?: number;
    };
    const action = body.action || "discover";

    if (action === "discover") {
      const colonies = await discoverRemoteColonies();
      return NextResponse.json({ colonies, readOnly: true });
    }

    if (action === "sync-terrain") {
      const coords: Array<{ x?: number | null; z?: number | null }> =
        state.buildings.map((b) => ({ x: b.x, z: b.z }));

      // Also include claimed chunk centers so the 2D terrain covers the entire colony border
      const claimed = state.latestSnapshot?.summary.claimedChunks || [];
      for (const c of claimed) {
        coords.push({ x: c.cx * 16 + 8, z: c.cz * 16 + 8 });
      }

      const rawMargin = Number(body.marginBlocks ?? 64);
      const margin = Number.isFinite(rawMargin)
        ? Math.max(32, Math.min(256, Math.round(rawMargin)))
        : 64;

      const { regions, bounds } = computeRequiredRegionFiles(coords, margin);
      if (!bounds || regions.length === 0) {
        return NextResponse.json(
          {
            error:
              "Sync your colony .dat file first so MARMOT knows your buildings' X/Z coordinates.",
          },
          { status: 400 }
        );
      }

      const sparse = await fetchRemoteSparseTerrainChunks(
        state.colony.dimension,
        regions,
        bounds
      );

      if (sparse.sourceFiles.length === 0) {
        return NextResponse.json(
          {
            error: `None of the expected region files (${regions.map((r) => r.filename).join(", ")}) were found on the server.`,
          },
          { status: 404 }
        );
      }

      const rendered = renderSparseChunksToRgba(
        sparse.chunks,
        bounds,
        sparse.sourceFiles
      );
      if (rendered.chunksParsed === 0) {
        return NextResponse.json(
          {
            error:
              "Region headers were read, but no overlapping chunks were found at your colony coordinates.",
          },
          { status: 400 }
        );
      }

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

      const terrainMap = await store.saveTerrainMap(colonyId, payload);
      return NextResponse.json({
        ok: true,
        terrainMap,
        blocksRendered: rendered.blocksRendered,
        bytesDownloaded: sparse.bytesDownloaded,
        totalRegionFileBytes: sparse.totalRegionFileBytes,
      });
    }

    // Preview or Apply colony .dat sync
    let targetRemotePath = body.remotePath?.trim() || "";
    if (!targetRemotePath) {
      const discovered = await discoverRemoteColonies();
      if (discovered.length === 0) {
        return NextResponse.json(
          {
            error:
              "No colony*.dat files found under world/minecolonies/minecraft/<dimension>/.",
          },
          { status: 404 }
        );
      }
      targetRemotePath = discovered[0].remotePath;
    }

    const { filename, remotePath, buffer } =
      await fetchRemoteColonyDat(targetRemotePath);
    const parsed = await parseMinecoloniesNbtBuffer(buffer);
    const diff = computeBuildingDiff(state.buildings, parsed.buildings);

    if (action === "apply") {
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
      await store.saveSnapshot(colonyId, `sftp:${filename}`, parsed.citizensSummary);
      const updatedState = await store.getColonyFullState(colonyId);
      return NextResponse.json({
        applied: true,
        filename,
        remotePath,
        parsed,
        diff,
        state: updatedState,
      });
    }

    return NextResponse.json({
      applied: false,
      filename,
      remotePath,
      parsed,
      diff,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `SFTP sync failed: ${err.message}`
            : "SFTP sync failed.",
      },
      { status: 502 }
    );
  }
}
