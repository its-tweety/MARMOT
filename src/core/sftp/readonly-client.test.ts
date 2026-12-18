import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import { assertAllowedReadOnlyPath, sanitizeWorldPath } from "./readonly-client";
import { encodeRgbaToPngBuffer, encodeRgbaToPngDataUrl } from "./png-encoder";
import { getRegionDirForDimension } from "./campfire-sync";
import { shouldRunAutoSync } from "./auto-sync-runner";
import { DEFAULT_COLONY_AUTOSYNC_CONFIG } from "@/core/types";

describe("Read-only SFTP guardrails", () => {
  it("allows only whitelisted MineColonies, Anvil region, and mods paths", () => {
    expect(
      assertAllowedReadOnlyPath("world/minecolonies/minecraft/overworld/colony1.dat", "world")
    ).toBe("world/minecolonies/minecraft/overworld/colony1.dat");
    expect(
      assertAllowedReadOnlyPath("/world/region/r.0.-1.mca", "world")
    ).toBe("world/region/r.0.-1.mca");
    expect(
      assertAllowedReadOnlyPath("world/DIM-1/region/r.0.0.mca", "world")
    ).toBe("world/DIM-1/region/r.0.0.mca");
    expect(assertAllowedReadOnlyPath("mods", "world")).toBe("mods");
    expect(
      assertAllowedReadOnlyPath("world/serverconfig/minecolonies-server.toml", "world")
    ).toBe("world/serverconfig/minecolonies-server.toml");
    expect(
      assertAllowedReadOnlyPath("config/minecolonies-server.toml", "world")
    ).toBe("config/minecolonies-server.toml");
    expect(assertAllowedReadOnlyPath("server.properties", "world")).toBe(
      "server.properties"
    );
  });

  it("blocks path traversal and non-whitelisted sensitive server files", () => {
    expect(() =>
      assertAllowedReadOnlyPath("world/minecolonies/../../server.properties", "world")
    ).toThrow(/traversal/i);
    expect(() =>
      assertAllowedReadOnlyPath("config/other-secret.toml", "world")
    ).toThrow(/allowlist/i);
    expect(() =>
      assertAllowedReadOnlyPath("world/level.dat", "world")
    ).toThrow(/allowlist/i);
    expect(() =>
      assertAllowedReadOnlyPath("ops.json", "world")
    ).toThrow(/allowlist/i);
    expect(() =>
      assertAllowedReadOnlyPath("whitelist.json", "world")
    ).toThrow(/allowlist/i);
    expect(() =>
      assertAllowedReadOnlyPath("world/minecolonies\\colony1.dat", "world")
    ).toThrow(/invalid/i);
  });

  it("sanitizes worldPath safely and maps dimensions to region folders", () => {
    expect(sanitizeWorldPath("/world/")).toBe("world");
    expect(sanitizeWorldPath("../etc")).toBe("world");
    expect(getRegionDirForDimension("world", "minecraft:overworld")).toBe("world/region");
    expect(getRegionDirForDimension("world", "minecraft:the_nether")).toBe(
      "world/DIM-1/region"
    );
    expect(getRegionDirForDimension("world", "minecraft:the_end")).toBe(
      "world/DIM1/region"
    );
  });

  it("guarantees ZERO write/delete/modify SFTP calls exist anywhere in src/core/sftp", () => {
    const dir = path.resolve(process.cwd(), "src/core/sftp");
    const files = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));

    const forbiddenWriteCalls = [
      /\.\s*put\s*\(/,
      /\.\s*fastPut\s*\(/,
      /\.\s*append\s*\(/,
      /\.\s*delete\s*\(/,
      /\.\s*rmdir\s*\(/,
      /\.\s*mkdir\s*\(/,
      /\.\s*rename\s*\(/,
      /\.\s*posixRename\s*\(/,
      /\.\s*chmod\s*\(/,
      /\.\s*rcopy\s*\(/,
    ];

    for (const file of files) {
      const content = fs.readFileSync(path.join(dir, file), "utf-8");
      for (const pattern of forbiddenWriteCalls) {
        expect(
          pattern.test(content),
          `Forbidden write SFTP call ${pattern} detected in ${file}!`
        ).toBe(false);
      }
    }
  });
});

describe("Pure-Node PNG encoder for SFTP terrain sync", () => {
  it("produces a valid PNG header and base64 data URL", () => {
    const width = 4;
    const height = 2;
    const rgba = new Uint8ClampedArray(width * height * 4);
    rgba.fill(200);

    const png = encodeRgbaToPngBuffer(rgba, width, height);
    // PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
    expect(Array.from(png.subarray(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    // Width & height inside IHDR chunk
    expect(png.readUInt32BE(16)).toBe(width);
    expect(png.readUInt32BE(20)).toBe(height);

    const url = encodeRgbaToPngDataUrl(rgba, width, height);
    expect(url.startsWith("data:image/png;base64,")).toBe(true);
  });
});

describe("Auto-Sync cadence scheduler", () => {
  it("respects enabled flag, cadenceDays, grace window, and manual force override", () => {
    const now = new Date("2026-12-18T02:00:00Z");

    expect(
      shouldRunAutoSync({ ...DEFAULT_COLONY_AUTOSYNC_CONFIG, enabled: false }, now, false).run
    ).toBe(false);

    expect(
      shouldRunAutoSync({ ...DEFAULT_COLONY_AUTOSYNC_CONFIG, enabled: false }, now, true).run
    ).toBe(true);

    expect(
      shouldRunAutoSync(
        {
          ...DEFAULT_COLONY_AUTOSYNC_CONFIG,
          enabled: true,
          syncColonyData: false,
          syncTerrainMap: false,
        },
        now,
        true
      ).run
    ).toBe(false);

    // Every 2 days: 24h elapsed -> skip
    expect(
      shouldRunAutoSync(
        {
          ...DEFAULT_COLONY_AUTOSYNC_CONFIG,
          enabled: true,
          cadenceDays: 2,
          lastRunAt: "2026-12-17T02:00:00Z",
          lastRunStatus: "ok",
        },
        now,
        false
      ).run
    ).toBe(false);

    // Every 2 days: 47h elapsed (within 2h grace window of 48h) -> run!
    expect(
      shouldRunAutoSync(
        {
          ...DEFAULT_COLONY_AUTOSYNC_CONFIG,
          enabled: true,
          cadenceDays: 2,
          lastRunAt: "2026-12-16T03:00:00Z",
          lastRunStatus: "ok",
        },
        now,
        false
      ).run
    ).toBe(true);
  });
});
