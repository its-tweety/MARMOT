import {
  withReadOnlySftp,
  type ReadOnlySftpHandle,
} from "./readonly-client";
import {
  parseMinecoloniesServerToml,
  parseServerPropertiesSafe,
} from "./server-config-parser";
import type { SyncedServerConfig } from "@/core/types";
import {
  coalesceChunkByteRanges,
  parseAnvilLocationHeader,
  type RegionCoord,
  type SparseAnvilChunk,
  type TerrainBounds,
} from "@/modules/minecolonies/mca-parser";

export interface DiscoveredRemoteColony {
  remotePath: string;
  filename: string;
  dimension: string;
  colonyNumber: number | null;
  sizeBytes: number;
  modifiedAt: string;
}

export interface SftpConnectionTestResult {
  ok: true;
  worldRoot: string;
  colonies: DiscoveredRemoteColony[];
  modsCount: number;
  hasColoniesIndex: boolean;
}

const MAX_COLONY_DAT_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_MCA_FILE_BYTES = 25 * 1024 * 1024; // 25 MB
const MAX_MCA_FILES_PER_SYNC = 6;

async function scanColoniesWithHandle(
  sftp: ReadOnlySftpHandle
): Promise<{ colonies: DiscoveredRemoteColony[]; hasColoniesIndex: boolean }> {
  const mcDir = `${sftp.worldRoot}/minecolonies/minecraft`;
  const colonies: DiscoveredRemoteColony[] = [];

  const hasColoniesIndex = await sftp.exists(
    `${sftp.worldRoot}/minecolonies/colonies.dat`
  );

  if (await sftp.exists(mcDir)) {
    const dimEntries = await sftp.listDirectory(mcDir);
    for (const dim of dimEntries) {
      if (dim.type !== "dir") continue;
      // Only allow safe dimension directory names
      if (!/^[a-z0-9_.-]+$/i.test(dim.name)) continue;

      const dimPath = `${mcDir}/${dim.name}`;
      const files = await sftp.listDirectory(dimPath);
      for (const f of files) {
        if (f.type !== "file") continue;
        const match = f.name.match(/^colony(\d+)\.dat$/i);
        if (!match) continue;
        colonies.push({
          remotePath: `${dimPath}/${f.name}`,
          filename: f.name,
          dimension: `minecraft:${dim.name}`,
          colonyNumber: Number(match[1]),
          sizeBytes: f.size,
          modifiedAt: new Date(f.modifyTime).toISOString(),
        });
      }
    }
  }

  colonies.sort((a, b) => {
    if (a.dimension !== b.dimension) return a.dimension.localeCompare(b.dimension);
    return (a.colonyNumber ?? 999) - (b.colonyNumber ?? 999);
  });

  return { colonies, hasColoniesIndex };
}

export async function testCampfireSftpConnection(): Promise<SftpConnectionTestResult> {
  return withReadOnlySftp(async (sftp) => {
    const { colonies, hasColoniesIndex } = await scanColoniesWithHandle(sftp);
    let modsCount = 0;
    if (await sftp.exists(sftp.modsRoot)) {
      const modEntries = await sftp.listDirectory(sftp.modsRoot);
      modsCount = modEntries.filter(
        (e) => e.type === "file" && e.name.toLowerCase().endsWith(".jar")
      ).length;
    }
    return {
      ok: true,
      worldRoot: sftp.worldRoot,
      colonies,
      modsCount,
      hasColoniesIndex,
    };
  });
}

export async function discoverRemoteColonies(): Promise<DiscoveredRemoteColony[]> {
  return withReadOnlySftp(async (sftp) => {
    const { colonies } = await scanColoniesWithHandle(sftp);
    return colonies;
  });
}

export async function fetchRemoteColonyDat(remotePath: string): Promise<{
  filename: string;
  remotePath: string;
  buffer: Buffer;
}> {
  if (!/\/colony\d+\.dat$/i.test(remotePath)) {
    throw new Error(
      `Only MineColonies colonyN.dat files may be downloaded via SFTP (got "${remotePath}").`
    );
  }

  return withReadOnlySftp(async (sftp) => {
    const buffer = await sftp.readFileBuffer(remotePath, MAX_COLONY_DAT_BYTES);
    const filename = remotePath.split("/").pop() || "colony.dat";
    return { filename, remotePath, buffer };
  });
}

export function getRegionDirForDimension(
  worldRoot: string,
  dimension: string
): string {
  const norm = dimension.toLowerCase();
  if (norm.includes("nether")) return `${worldRoot}/DIM-1/region`;
  if (norm.includes("end")) return `${worldRoot}/DIM1/region`;
  return `${worldRoot}/region`;
}

export interface SparseTerrainFetchResult {
  chunks: SparseAnvilChunk[];
  sourceFiles: string[];
  bytesDownloaded: number;
  totalRegionFileBytes: number;
}

/**
 * Sparse, pipelined read-only terrain sync:
 * 1. Reads only the 4 KB Anvil location header from each overlapping `r.X.Z.mca` file.
 * 2. Computes the exact byte offsets of ONLY the chunks inside `bounds`.
 * 3. Coalesces nearby chunks and downloads them via pipelined concurrent SFTP_READ packets.
 * This typically skips 80-95% of each `.mca` file and avoids serverless timeouts on Vercel.
 */
export async function fetchRemoteSparseTerrainChunks(
  dimension: string,
  regions: RegionCoord[],
  bounds: TerrainBounds
): Promise<SparseTerrainFetchResult> {
  const validRegions = regions
    .filter((r) => /^r\.-?\d+\.-?\d+\.mca$/i.test(r.filename))
    .slice(0, MAX_MCA_FILES_PER_SYNC);

  if (validRegions.length === 0) {
    throw new Error("No valid Anvil region files (r.X.Z.mca) requested.");
  }

  return withReadOnlySftp(async (sftp) => {
    const regionDir = getRegionDirForDimension(sftp.worldRoot, dimension);
    if (!(await sftp.exists(regionDir))) {
      throw new Error(
        `Region directory "${regionDir}" was not found on the SFTP server.`
      );
    }

    const chunks: SparseAnvilChunk[] = [];
    const sourceFiles: string[] = [];
    let bytesDownloaded = 0;
    let totalRegionFileBytes = 0;

    // Fetch each region's 4 KB header in parallel, then pull only the overlapping chunks
    const regionTasks = validRegions.map(async (region) => {
      const fullPath = `${regionDir}/${region.filename}`;
      if (!(await sftp.exists(fullPath))) return null;

      const headerRes = await sftp.readFileRanges(
        fullPath,
        [{ start: 0, length: 4096 }],
        4096
      );
      const headerBuf = headerRes.buffers[0];
      if (!headerBuf || headerBuf.length < 4096 || headerRes.fileSize < 8192) {
        return null;
      }

      const locations = parseAnvilLocationHeader(
        new Uint8Array(
          headerBuf.buffer,
          headerBuf.byteOffset,
          headerBuf.byteLength
        ),
        region.rx,
        region.rz,
        bounds,
        headerRes.fileSize
      );

      if (locations.length === 0) {
        return {
          filename: region.filename,
          fileSize: headerRes.fileSize,
          bytesRead: headerRes.bytesRead,
          chunks: [] as SparseAnvilChunk[],
        };
      }

      const mergedRanges = coalesceChunkByteRanges(locations);
      const chunkRes = await sftp.readFileRanges(
        fullPath,
        mergedRanges.map((r) => ({ start: r.start, length: r.length })),
        MAX_MCA_FILE_BYTES
      );

      const regionChunks: SparseAnvilChunk[] = [];
      for (let i = 0; i < mergedRanges.length; i++) {
        const range = mergedRanges[i];
        const buf = chunkRes.buffers[i];
        if (!buf) continue;
        const rangeBytes = new Uint8Array(
          buf.buffer,
          buf.byteOffset,
          buf.byteLength
        );
        for (const item of range.chunks) {
          const end = Math.min(
            rangeBytes.byteLength,
            item.relativeOffset + item.byteLength
          );
          if (end - item.relativeOffset < 5) continue;
          regionChunks.push({
            worldMinX: item.worldMinX,
            worldMinZ: item.worldMinZ,
            sectorBytes: rangeBytes.subarray(item.relativeOffset, end),
          });
        }
      }

      return {
        filename: region.filename,
        fileSize: headerRes.fileSize,
        bytesRead: headerRes.bytesRead + chunkRes.bytesRead,
        chunks: regionChunks,
      };
    });

    const completed = await Promise.all(regionTasks);
    for (const res of completed) {
      if (!res) continue;
      sourceFiles.push(res.filename);
      totalRegionFileBytes += res.fileSize;
      bytesDownloaded += res.bytesRead;
      chunks.push(...res.chunks);
    }

    return {
      chunks,
      sourceFiles,
      bytesDownloaded,
      totalRegionFileBytes,
    };
  });
}

export async function listRemoteServerModJars(): Promise<string[]> {
  return withReadOnlySftp(async (sftp) => {
    if (!(await sftp.exists(sftp.modsRoot))) {
      throw new Error(`Directory "${sftp.modsRoot}" was not found on the SFTP server.`);
    }
    const entries = await sftp.listDirectory(sftp.modsRoot);
    return entries
      .filter((e) => e.type === "file" && e.name.toLowerCase().endsWith(".jar"))
      .map((e) => e.name)
      .sort((a, b) => a.localeCompare(b));
  });
}

const MAX_CONFIG_FILE_BYTES = 512 * 1024; // 512 KB

/**
 * Strictly read-only fetch of `minecolonies-server.toml` (checking NeoForge's
 * `world/serverconfig/` first, then `config/`) and allowlisted gameplay keys from
 * `server.properties`.
 */
export async function fetchRemoteServerConfigs(): Promise<SyncedServerConfig> {
  return withReadOnlySftp(async (sftp) => {
    let minecoloniesConfigPath: string | null = null;
    let minecoloniesSettings: SyncedServerConfig["minecoloniesSettings"] = {};

    const mcCandidates = [
      `${sftp.worldRoot}/serverconfig/minecolonies-server.toml`,
      "config/minecolonies-server.toml",
    ];
    for (const candidate of mcCandidates) {
      if (await sftp.exists(candidate)) {
        const buf = await sftp.readFileBuffer(candidate, MAX_CONFIG_FILE_BYTES);
        minecoloniesConfigPath = candidate;
        minecoloniesSettings = parseMinecoloniesServerToml(buf.toString("utf-8"));
        break;
      }
    }

    let serverPropertiesPath: string | null = null;
    let serverProperties: SyncedServerConfig["serverProperties"] = {};
    if (await sftp.exists("server.properties")) {
      const buf = await sftp.readFileBuffer(
        "server.properties",
        MAX_CONFIG_FILE_BYTES
      );
      serverPropertiesPath = "server.properties";
      serverProperties = parseServerPropertiesSafe(buf.toString("utf-8"));
    }

    return {
      syncedAt: new Date().toISOString(),
      minecoloniesConfigPath,
      minecoloniesSettings,
      serverPropertiesPath,
      serverProperties,
    };
  });
}
