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

/**
 * Strictly read-only SFTP facade.
 *
 * SECURITY INVARIANT:
 * This wrapper deliberately exposes ONLY read-only operations (list, exists, stat, readFileBuffer)
 * and NEVER exposes or invokes any write, upload, delete, rename, chmod, or directory-creation calls.
 * Every requested remote path is normalized and validated against a strict allowlist of Minecraft
 * read-only directories before hitting the SFTP socket.
 */
export interface ReadOnlySftpHandle {
  readonly worldRoot: string;
  readonly modsRoot: string;
  listDirectory(remotePath: string): Promise<RemoteFileEntry[]>;
  exists(remotePath: string): Promise<boolean>;
  readFileBuffer(remotePath: string, maxBytes: number): Promise<Buffer>;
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

  const isAllowed = allowedPrefixes.some(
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

      async readFileBuffer(remotePath: string, maxBytes: number): Promise<Buffer> {
        const target = resolveTarget(remotePath);
        const stat = await client.stat(target);
        if (stat.size > maxBytes) {
          throw new Error(
            `Remote file "${remotePath}" is ${(stat.size / (1024 * 1024)).toFixed(1)} MB, exceeding the ${(maxBytes / (1024 * 1024)).toFixed(0)} MB read-only safety limit.`
          );
        }

        // Passing undefined dst returns a Buffer via SFTP READ-only open flag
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
