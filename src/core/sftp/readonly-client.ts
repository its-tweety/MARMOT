import path from "node:path";
import SftpClient from "ssh2-sftp-client";

export interface SftpConfig {
  host: string;
  port: number;
  username: string;
  password: string;
  worldPath: string;
}

export interface SftpStatusSummary {
  configured: boolean;
  host: string | null;
  port: number;
  worldPath: string;
  readOnly: true;
}

export interface RemoteFileEntry {
  name: string;
  type: "file" | "dir" | "other";
  size: number;
  modifyTime: number;
}

export interface ByteRange {
  start: number;
  length: number;
}

/**
 * Minimal strictly read-only subset of ssh2's low-level SFTPWrapper used for
 * pipelined random-access reads (`open("r")` + `read` + `close`).
 */
interface RawReadOnlySftpWrapper {
  open(
    filename: string,
    mode: "r",
    cb: (err: Error | null | undefined, handle: Buffer) => void
  ): void;
  read(
    handle: Buffer,
    buffer: Buffer,
    offset: number,
    length: number,
    position: number,
    cb: (err: Error | null | undefined, bytesRead: number) => void
  ): void;
  close(handle: Buffer, cb: (err?: Error | null) => void): void;
}

const SFTP_PACKET_SIZE = 32 * 1024; // 32 KB standard SFTP v3 max read packet
const SFTP_READ_CONCURRENCY = 24; // Pipelined concurrent SFTP_READ packets in flight

/**
 * Strictly read-only SFTP facade.
 *
 * SECURITY INVARIANT:
 * This wrapper deliberately exposes ONLY read-only operations (list, exists, getFileSize,
 * readFileBuffer, readFileRanges) and NEVER exposes or invokes any write, upload, delete,
 * rename, chmod, or directory-creation calls.
 * Every requested remote path is normalized and validated against a strict allowlist of Minecraft
 * read-only directories before hitting the SFTP socket.
 */
export interface ReadOnlySftpHandle {
  readonly worldRoot: string;
  readonly modsRoot: string;
  listDirectory(remotePath: string): Promise<RemoteFileEntry[]>;
  exists(remotePath: string): Promise<boolean>;
  getFileSize(remotePath: string): Promise<number>;
  readFileBuffer(remotePath: string, maxBytes: number): Promise<Buffer>;
  readFileRanges(
    remotePath: string,
    ranges: ByteRange[],
    maxTotalBytes: number
  ): Promise<{ buffers: Buffer[]; fileSize: number; bytesRead: number }>;
}

export function getSftpConfig(): SftpConfig | null {
  const host = process.env.SFTP_HOST?.trim();
  const username = process.env.SFTP_USERNAME?.trim();
  const password = process.env.SFTP_PASSWORD?.trim();
  if (!host || !username || !password) {
    return null;
  }

  const rawPort = Number(process.env.SFTP_PORT || "30030");
  const port = Number.isFinite(rawPort) && rawPort > 0 ? Math.floor(rawPort) : 30030;
  const worldPath = sanitizeWorldPath(process.env.SFTP_WORLD_PATH || "world");

  return {
    host,
    port,
    username,
    password,
    worldPath,
  };
}

export function getSftpStatusSummary(): SftpStatusSummary {
  const cfg = getSftpConfig();
  return {
    configured: Boolean(cfg),
    host: cfg?.host ?? null,
    port: cfg?.port ?? 30030,
    worldPath: cfg?.worldPath ?? sanitizeWorldPath(process.env.SFTP_WORLD_PATH || "world"),
    readOnly: true,
  };
}

export function sanitizeWorldPath(raw: string): string {
  const trimmed = raw.trim().replace(/^\/+|\/+$/g, "");
  if (!trimmed || trimmed.includes("..") || trimmed.includes("\0")) {
    return "world";
  }
  return path.posix.normalize(trimmed);
}

/**
 * Validates and normalizes a remote POSIX path, ensuring it stays strictly inside
 * MARMOT's read-only allowlist (MineColonies saves, Anvil region folders, or `mods` listing).
 */
export function assertAllowedReadOnlyPath(
  remotePath: string,
  worldPath: string
): string {
  if (!remotePath || remotePath.includes("\0") || remotePath.includes("\\")) {
    throw new Error("Invalid remote SFTP path.");
  }

  const rawSegments = remotePath.split("/");
  if (rawSegments.some((seg) => seg === "..")) {
    throw new Error("Path traversal ('..') is forbidden in SFTP paths.");
  }

  const cleanWorld = sanitizeWorldPath(worldPath);
  const normalized = path.posix.normalize(remotePath).replace(/^\/+/, "");
  if (!normalized || normalized.startsWith("..")) {
    throw new Error("Remote SFTP path escaped allowed root.");
  }

  const allowedPrefixes = [
    `${cleanWorld}/minecolonies`,
    `${cleanWorld}/data/minecolonies`,
    `${cleanWorld}/region`,
    `${cleanWorld}/DIM-1/region`,
    `${cleanWorld}/DIM1/region`,
    "mods",
  ];

  const allowedExactFiles = new Set([
    `${cleanWorld}/serverconfig/minecolonies-server.toml`,
    "config/minecolonies-server.toml",
    "server.properties",
  ]);

  const isAllowed =
    allowedExactFiles.has(normalized) ||
    allowedPrefixes.some(
      (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
    );

  if (!isAllowed) {
    throw new Error(
      `Access denied by MARMOT read-only SFTP allowlist for path "${normalized}".`
    );
  }

  return normalized;
}

function toLeadingSlashVariant(relPath: string, useLeadingSlash: boolean): string {
  const stripped = relPath.replace(/^\/+/, "");
  return useLeadingSlash ? `/${stripped}` : stripped;
}

function openReadOnlyHandle(
  rawSftp: RawReadOnlySftpWrapper,
  target: string
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    rawSftp.open(target, "r", (err, handle) => {
      if (err) reject(err);
      else resolve(handle);
    });
  });
}

function closeHandle(
  rawSftp: RawReadOnlySftpWrapper,
  handle: Buffer
): Promise<void> {
  return new Promise((resolve) => {
    rawSftp.close(handle, () => resolve());
  });
}

function readExactSlice(
  rawSftp: RawReadOnlySftpWrapper,
  handle: Buffer,
  buf: Buffer,
  bufOffset: number,
  length: number,
  filePos: number
): Promise<number> {
  return new Promise((resolve, reject) => {
    let done = 0;
    const step = () => {
      if (done >= length) {
        resolve(done);
        return;
      }
      rawSftp.read(
        handle,
        buf,
        bufOffset + done,
        length - done,
        filePos + done,
        (err, bytesRead) => {
          if (err) {
            reject(err);
            return;
          }
          if (!bytesRead || bytesRead <= 0) {
            resolve(done);
            return;
          }
          done += bytesRead;
          step();
        }
      );
    };
    step();
  });
}

async function readRangesPipelined(
  rawSftp: RawReadOnlySftpWrapper,
  target: string,
  fileSize: number,
  ranges: ByteRange[],
  maxTotalBytes: number
): Promise<{ buffers: Buffer[]; bytesRead: number }> {
  const clamped = ranges.map((r) => {
    const start = Math.max(0, Math.min(fileSize, Math.floor(r.start)));
    const end = Math.max(start, Math.min(fileSize, start + Math.floor(r.length)));
    return { start, length: end - start };
  });

  const totalRequested = clamped.reduce((sum, r) => sum + r.length, 0);
  if (totalRequested > maxTotalBytes) {
    throw new Error(
      `Requested ${(totalRequested / (1024 * 1024)).toFixed(1)} MB from "${target}", exceeding the ${(maxTotalBytes / (1024 * 1024)).toFixed(0)} MB safety limit.`
    );
  }

  const buffers = clamped.map((r) => Buffer.allocUnsafe(r.length));
  if (totalRequested === 0) {
    return { buffers, bytesRead: 0 };
  }

  interface ReadJob {
    buf: Buffer;
    bufOffset: number;
    length: number;
    filePos: number;
  }

  const jobs: ReadJob[] = [];
  for (let i = 0; i < clamped.length; i++) {
    const r = clamped[i];
    const buf = buffers[i];
    for (let off = 0; off < r.length; off += SFTP_PACKET_SIZE) {
      const len = Math.min(SFTP_PACKET_SIZE, r.length - off);
      jobs.push({
        buf,
        bufOffset: off,
        length: len,
        filePos: r.start + off,
      });
    }
  }

  const handle = await openReadOnlyHandle(rawSftp, target);
  let totalRead = 0;
  try {
    let cursor = 0;
    const workers = Array.from(
      { length: Math.min(SFTP_READ_CONCURRENCY, jobs.length) },
      async () => {
        while (true) {
          const idx = cursor++;
          if (idx >= jobs.length) break;
          const job = jobs[idx];
          const n = await readExactSlice(
            rawSftp,
            handle,
            job.buf,
            job.bufOffset,
            job.length,
            job.filePos
          );
          totalRead += n;
        }
      }
    );
    await Promise.all(workers);
  } finally {
    await closeHandle(rawSftp, handle);
  }

  return { buffers, bytesRead: totalRead };
}

/**
 * Connects to the configured Campfire Hosting SFTP server in strictly read-only mode,
 * executes `fn`, and guarantees socket teardown in `finally`.
 */
export async function withReadOnlySftp<T>(
  fn: (sftp: ReadOnlySftpHandle) => Promise<T>
): Promise<T> {
  const cfg = getSftpConfig();
  if (!cfg) {
    throw new Error(
      "Campfire SFTP is not configured. Set SFTP_HOST, SFTP_USERNAME, and SFTP_PASSWORD in .env.local or Vercel Environment Variables."
    );
  }

  const client = new SftpClient();
  try {
    await client.connect({
      host: cfg.host,
      port: cfg.port,
      username: cfg.username,
      password: cfg.password,
      readyTimeout: 10_000,
    });

    const rawSftp = (
      client as unknown as { sftp?: RawReadOnlySftpWrapper }
    ).sftp;

    // Detect whether this SFTP root expects relative paths ("world/...") or leading-slash paths ("/world/...")
    let useLeadingSlash = false;
    const relExists = await client.exists(cfg.worldPath);
    if (!relExists) {
      const absExists = await client.exists(`/${cfg.worldPath}`);
      if (absExists) {
        useLeadingSlash = true;
      }
    }

    const resolveTarget = (remotePath: string): string => {
      const safeRel = assertAllowedReadOnlyPath(remotePath, cfg.worldPath);
      return toLeadingSlashVariant(safeRel, useLeadingSlash);
    };

    const handle: ReadOnlySftpHandle = {
      worldRoot: cfg.worldPath,
      modsRoot: "mods",

      async exists(remotePath: string): Promise<boolean> {
        const target = resolveTarget(remotePath);
        return Boolean(await client.exists(target));
      },

      async getFileSize(remotePath: string): Promise<number> {
        const target = resolveTarget(remotePath);
        const stat = await client.stat(target);
        return stat.size;
      },

      async listDirectory(remotePath: string): Promise<RemoteFileEntry[]> {
        const target = resolveTarget(remotePath);
        const list = await client.list(target);
        return list.map((item) => ({
          name: item.name,
          type: item.type === "d" ? "dir" : item.type === "-" ? "file" : "other",
          size: item.size,
          modifyTime: item.modifyTime,
        }));
      },

      async readFileRanges(
        remotePath: string,
        ranges: ByteRange[],
        maxTotalBytes: number
      ): Promise<{ buffers: Buffer[]; fileSize: number; bytesRead: number }> {
        const target = resolveTarget(remotePath);
        const stat = await client.stat(target);
        if (!rawSftp) {
          throw new Error("Low-level SFTP session handle is unavailable.");
        }
        const { buffers, bytesRead } = await readRangesPipelined(
          rawSftp,
          target,
          stat.size,
          ranges,
          maxTotalBytes
        );
        return { buffers, fileSize: stat.size, bytesRead };
      },

      async readFileBuffer(remotePath: string, maxBytes: number): Promise<Buffer> {
        const target = resolveTarget(remotePath);
        const stat = await client.stat(target);
        if (stat.size > maxBytes) {
          throw new Error(
            `Remote file "${remotePath}" is ${(stat.size / (1024 * 1024)).toFixed(1)} MB, exceeding the ${(maxBytes / (1024 * 1024)).toFixed(0)} MB read-only safety limit.`
          );
        }

        if (rawSftp && stat.size > 0) {
          const { buffers } = await readRangesPipelined(
            rawSftp,
            target,
            stat.size,
            [{ start: 0, length: stat.size }],
            maxBytes
          );
          return buffers[0];
        }

        // Fallback via SFTP READ-only open flag
        const data = await client.get(target);
        if (Buffer.isBuffer(data)) return data;
        if (typeof data === "string") return Buffer.from(data, "binary");
        throw new Error(`Unexpected SFTP read response for "${remotePath}".`);
      },
    };

    return await fn(handle);
  } finally {
    try {
      await client.end();
    } catch {
      // Ignore disconnect errors during cleanup
    }
  }
}
