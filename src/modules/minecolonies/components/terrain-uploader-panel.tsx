"use client";

import React, { useMemo, useState } from "react";
import { PixelPanel } from "@/components/pixel-ui/pixel-panel";
import { PixelButton } from "@/components/pixel-ui/pixel-button";
import { PixelBadge } from "@/components/pixel-ui/pixel-badge";
import { PixelIcon } from "@/components/pixel-ui/pixel-icons";
import {
  computeRequiredRegionFiles,
  parseRegionCoordsFromFilename,
  renderRegionsToRgba,
  type TerrainBounds,
} from "@/modules/minecolonies/mca-parser";
import type { ColonyBuilding, ColonyTerrainMapData } from "@/core/types";

interface TerrainUploaderPanelProps {
  colonyId: string;
  buildings: ColonyBuilding[];
  existingTerrain?: ColonyTerrainMapData | null;
  sftpConfigured?: boolean;
  onUpdated: () => Promise<void>;
}

export function TerrainUploaderPanel({
  colonyId,
  buildings,
  existingTerrain,
  sftpConfigured = false,
  onUpdated,
}: TerrainUploaderPanelProps) {
  const [margin, setMargin] = useState<number>(64);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { regions, bounds } = useMemo(
    () => computeRequiredRegionFiles(buildings, margin),
    [buildings, margin]
  );

  async function handleSelectMcaFiles(fileList: FileList) {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setBusy(true);
    setError(null);
    setStatus(`Reading ${files.length} region file(s) in browser...`);

    try {
      const parsedInputs: Array<{ filename: string; bytes: Uint8Array }> = [];
      for (const f of files) {
        if (!parseRegionCoordsFromFilename(f.name)) {
          throw new Error(
            `File "${f.name}" must be named like r.X.Z.mca (from world/region/).`
          );
        }
        const buf = await f.arrayBuffer();
        parsedInputs.push({ filename: f.name, bytes: new Uint8Array(buf) });
      }

      // Compute bounds from colony buildings, or fall back to uploaded region center if colony has no coords yet
      let targetBounds: TerrainBounds | null = bounds;
      if (!targetBounds) {
        const first = parseRegionCoordsFromFilename(parsedInputs[0].filename)!;
        const cx = first.rx * 512 + 256;
        const cz = first.rz * 512 + 256;
        targetBounds = {
          minX: cx - 256,
          maxX: cx + 255,
          minZ: cz - 256,
          maxZ: cz + 255,
        };
      }

      setStatus("Decompressing Anvil chunks & shading surface blocks...");
      await new Promise((r) => setTimeout(r, 20));

      const rendered = renderRegionsToRgba(parsedInputs, targetBounds);
      if (rendered.chunksParsed === 0) {
        throw new Error(
          `No overlapping chunks found inside ${parsedInputs
            .map((p) => p.filename)
            .join(", ")} for your colony coordinates. Double-check the suggested r.X.Z.mca filenames above.`
        );
      }

      // Render RGBA pixels onto offscreen HTMLCanvasElement (1 pixel = 1 block)
      const canvas = document.createElement("canvas");
      canvas.width = rendered.width;
      canvas.height = rendered.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas 2D context unavailable.");
      const imageData = new ImageData(
        new Uint8ClampedArray(rendered.rgba),
        rendered.width,
        rendered.height
      );
      ctx.putImageData(imageData, 0, 0);
      const imageDataUrl = canvas.toDataURL("image/png");

      setStatus("Saving rendered block map to workspace...");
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

      const res = await fetch(`/api/colonies/${colonyId}/terrain`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save terrain map");
      }

      setStatus(
        `Rendered ${rendered.chunksParsed} chunks (${rendered.width}×${rendered.height} blocks) from ${rendered.sourceFiles.join(", ")}!`
      );
      await onUpdated();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to parse .mca region file."
      );
      setStatus(null);
    } finally {
      setBusy(false);
    }
  }

  async function handleSftpTerrainSync() {
    setBusy(true);
    setError(null);
    setStatus(
      "Reading 4 KB region headers & streaming only overlapping colony chunks via Read-Only SFTP..."
    );
    try {
      const res = await fetch(`/api/colonies/${colonyId}/sftp-sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync-terrain", marginBlocks: margin }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "SFTP terrain sync failed.");
      }
      const tm = data.terrainMap as ColonyTerrainMapData;
      const dlMb =
        typeof data.bytesDownloaded === "number"
          ? (data.bytesDownloaded / (1024 * 1024)).toFixed(2)
          : null;
      const totalMb =
        typeof data.totalRegionFileBytes === "number" && data.totalRegionFileBytes > 0
          ? (data.totalRegionFileBytes / (1024 * 1024)).toFixed(1)
          : null;
      const savedPct =
        typeof data.bytesDownloaded === "number" &&
        typeof data.totalRegionFileBytes === "number" &&
        data.totalRegionFileBytes > 0
          ? Math.max(
              0,
              Math.round((1 - data.bytesDownloaded / data.totalRegionFileBytes) * 100)
            )
          : null;
      const transferInfo =
        dlMb && totalMb
          ? ` — downloaded ${dlMb} MB of ${totalMb} MB${savedPct != null ? ` (${savedPct}% skipped)` : ""}`
          : "";
      setStatus(
        `Synced ${tm.chunksParsed} chunks (${tm.width}×${tm.height} blocks) from ${tm.sourceFiles.join(", ")}${transferInfo}!`
      );
      await onUpdated();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to sync terrain via SFTP."
      );
      setStatus(null);
    } finally {
      setBusy(false);
    }
  }

  async function handleClearTerrain() {
    if (!confirm("Remove the rendered terrain block layer from this colony map?")) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/colonies/${colonyId}/terrain`, {
        method: "DELETE",
      });
      if (res.ok) {
        setStatus("Terrain block layer removed.");
        await onUpdated();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <PixelPanel
      variant="stone"
      title="Load Real World Terrain Blocks (.mca Anvil Regions)"
      subtitle="Parsed locally in your browser (no file size limits!) and saved as a crisp 1px-per-block map under your colony markers."
      headerRight={
        existingTerrain ? (
          <PixelButton
            size="sm"
            variant="danger"
            disabled={busy}
            onClick={() => void handleClearTerrain()}
          >
            Remove Terrain
          </PixelButton>
        ) : undefined
      }
    >
      <div className="space-y-3 p-4">
        <div className="pixel-slot flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <PixelIcon name="map" size={24} className="mt-0.5 shrink-0" />
            <div className="space-y-1.5">
              <p className="font-pixel text-xs text-[#f4f7ff]">
                Upload Region File(s) from Campfire Hosting
              </p>
              {regions.length > 0 ? (
                <div className="text-xs text-[#98a3bc]">
                  <span>
                    Based on your building coordinates, download these file(s) from{" "}
                    <code className="font-mono-code text-[#f7d665]">
                      world/region/
                    </code>
                    :
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {regions.map((r) => (
                      <PixelBadge key={r.filename} tone="gold">
                        {r.filename}
                      </PixelBadge>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#98a3bc]">
                  Import your colony <code className="font-mono-code">.dat</code>{" "}
                  first (or place buildings on the map) so MARMOT can tell you the
                  exact <code className="font-mono-code">r.X.Z.mca</code> filenames
                  to download from <code className="font-mono-code">world/region/</code>.
                </p>
              )}

              {existingTerrain && (
                <p className="font-mono-code text-[11px] text-[#6bf0a0]">
                  Active terrain layer: {existingTerrain.width}×{existingTerrain.height}{" "}
                  blocks ({existingTerrain.chunksParsed} chunks from{" "}
                  {existingTerrain.sourceFiles.join(", ")})
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-end">
            <div className="flex items-center gap-2 text-xs">
              <label className="font-pixel text-[10px] text-[#98a3bc]">
                Margin:
              </label>
              <select
                value={margin}
                onChange={(e) => setMargin(Number(e.target.value))}
                className="pixel-input px-2 py-1 text-xs"
              >
                <option value={64}>±64 blocks</option>
                <option value={128}>±128 blocks</option>
                <option value={224}>±224 blocks</option>
              </select>
            </div>

            {sftpConfigured && (
              <PixelButton
                size="sm"
                variant="emerald"
                disabled={busy || regions.length === 0}
                onClick={() => void handleSftpTerrainSync()}
              >
                {busy ? "Syncing SFTP..." : "Sync Terrain via SFTP"}
              </PixelButton>
            )}

            <label className="pixel-btn bg-[#2ec26b] px-4 py-2 text-xs text-[#081b10]">
              <span>{busy ? "Rendering..." : "Choose .mca File(s)"}</span>
              <input
                type="file"
                accept=".mca"
                multiple
                disabled={busy}
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    void handleSelectMcaFiles(e.target.files);
                    e.target.value = "";
                  }
                }}
              />
            </label>
          </div>
        </div>

        {status && (
          <div className="border-2 border-[#2ec26b] bg-[#143622] px-3 py-2 text-xs text-[#8ef5b8]">
            {status}
          </div>
        )}
        {error && (
          <div className="border-2 border-[#d94c4c] bg-[#3f1616] px-3 py-2 text-xs text-[#ffb0b0]">
            {error}
          </div>
        )}
      </div>
    </PixelPanel>
  );
}
