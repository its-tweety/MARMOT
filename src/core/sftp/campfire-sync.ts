import {
  withReadOnlySftp,
  type ReadOnlySftpHandle,
} from "./readonly-client";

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

export async function fetchRemoteTerrainRegions(
  dimension: string,
  filenames: string[]
): Promise<Array<{ filename: string; bytes: Uint8Array }>> {
  const unique = Array.from(new Set(filenames))
    .filter((name) => /^r\.-?\d+\.-?\d+\.mca$/i.test(name))
    .slice(0, MAX_MCA_FILES_PER_SYNC);

  if (unique.length === 0) {
    throw new Error("No valid Anvil region filenames (r.X.Z.mca) requested.");
  }

  return withReadOnlySftp(async (sftp) => {
    const regionDir = getRegionDirForDimension(sftp.worldRoot, dimension);
    if (!(await sftp.exists(regionDir))) {
      throw new Error(
        `Region directory "${regionDir}" was not found on the SFTP server.`
      );
    }

    const results: Array<{ filename: string; bytes: Uint8Array }> = [];
    for (const filename of unique) {
      const fullPath = `${regionDir}/${filename}`;
      if (!(await sftp.exists(fullPath))) continue;
      const buf = await sftp.readFileBuffer(fullPath, MAX_MCA_FILE_BYTES);
      results.push({
        filename,
        bytes: new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength),
      });
    }
    return results;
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
