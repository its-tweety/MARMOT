"use client";

import React, { useState } from "react";
import { PixelPanel } from "@/components/pixel-ui/pixel-panel";
import { PixelButton } from "@/components/pixel-ui/pixel-button";
import { PixelBadge } from "@/components/pixel-ui/pixel-badge";
import { PixelIcon } from "@/components/pixel-ui/pixel-icons";
import type {
  NbtBuildingDiff,
  ParsedMinecoloniesNbt,
} from "@/modules/minecolonies/nbt-parser";

interface PreviewResponse {
  filename: string;
  remotePath?: string;
  source: "upload" | "sftp";
  parsed: ParsedMinecoloniesNbt;
  diff: NbtBuildingDiff;
}

interface DiscoveredRemoteColony {
  remotePath: string;
  filename: string;
  dimension: string;
  colonyNumber: number | null;
  sizeBytes: number;
  modifiedAt: string;
}

export function NbtImporterPanel({
  colonyId,
  sftpConfigured = false,
  onApplied,
}: {
  colonyId: string;
  sftpConfigured?: boolean;
  onApplied: () => Promise<void>;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [targetColonyId, setTargetColonyId] = useState<string>("");
  const [remoteColonies, setRemoteColonies] = useState<DiscoveredRemoteColony[]>(
    []
  );
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [sftpLoading, setSftpLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  function buildSuccessSummary(
    parsed: ParsedMinecoloniesNbt,
    sourceLabel: string
  ): string {
    const unlockedRes = (parsed.research || []).filter(
      (r) => r.status === "unlocked"
    ).length;
    const inProgRes = (parsed.research || []).filter(
      (r) => r.status === "in_progress"
    ).length;
    const workOrdersCount = (parsed.workOrders || []).length;
    const claimsCount = (parsed.citizensSummary?.claimedChunks || []).length;
    const raidsCount = (parsed.citizensSummary?.raidHistory || []).length;
    const fieldsCount = (parsed.citizensSummary?.fields || []).length;
    return `Imported ${parsed.buildings.length} buildings, ${parsed.citizensSummary.citizenCount} citizens, ${workOrdersCount} work orders, ${unlockedRes} unlocked / ${inProgRes} in-progress researches, ${claimsCount} claimed chunks, ${fieldsCount} farm fields, and ${raidsCount} raids from ${sourceLabel}!`;
  }

  async function runUploadImport(
    mode: "preview" | "apply",
    chosenFile?: File,
    colId?: string
  ) {
    const activeFile = chosenFile ?? file;
    if (!activeFile) return;

    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", activeFile);
      fd.append("mode", mode);
      const cid = colId !== undefined ? colId : targetColonyId;
      if (cid) fd.append("targetColonyId", cid);

      const res = await fetch(`/api/colonies/${colonyId}/nbt-import`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "NBT import failed");
      } else if (mode === "preview") {
        setPreview({ ...(data as Omit<PreviewResponse, "source">), source: "upload" });
      } else {
        setPreview(null);
        setFile(null);
        setSuccessMsg(buildSuccessSummary(data.parsed, activeFile.name));
        await onApplied();
      }
    } finally {
      setLoading(false);
    }
  }

  async function runSftpDiscoverAndPreview() {
    setSftpLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/colonies/${colonyId}/sftp-sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "discover" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to connect via SFTP");
        return;
      }
      const list = (data.colonies || []) as DiscoveredRemoteColony[];
      setRemoteColonies(list);
      if (list.length === 0) {
        setError(
          "Connected to SFTP (read-only), but no colony*.dat files were found in world/minecolonies/minecraft/<dimension>/."
        );
        return;
      }
      if (list.length === 1) {
        await runSftpSync("preview", list[0].remotePath);
      }
    } finally {
      setSftpLoading(false);
    }
  }

  async function runSftpSync(mode: "preview" | "apply", remotePath: string) {
    setSftpLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/colonies/${colonyId}/sftp-sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: mode, remotePath }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "SFTP colony sync failed");
      } else if (mode === "preview") {
        setPreview({
          filename: data.filename,
          remotePath: data.remotePath,
          source: "sftp",
          parsed: data.parsed,
          diff: data.diff,
        });
      } else {
        setPreview(null);
        setSuccessMsg(
          buildSuccessSummary(data.parsed, `Campfire SFTP (${data.filename})`)
        );
        await onApplied();
      }
    } finally {
      setSftpLoading(false);
    }
  }

  const isBusy = loading || sftpLoading;

  return (
    <PixelPanel
      variant="stone"
      title="Sync MineColonies NBT Save (Campfire Hosting)"
      subtitle="Pull colony1.dat directly via strictly Read-Only SFTP, or upload a .dat file manually."
    >
      <div className="space-y-4 p-4">
        {/* Direct Read-Only SFTP Sync Box */}
        <div className="pixel-slot space-y-3 border-[#2ec26b]/60 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-pixel text-xs text-[#6bf0a0]">
                  Campfire Hosting Direct SFTP Sync
                </p>
                <PixelBadge tone="emerald">Read-Only</PixelBadge>
              </div>
              <p className="text-xs text-[#98a3bc]">
                {sftpConfigured
                  ? "Reads world/minecolonies/minecraft/<dimension>/colony*.dat directly from your server (works even when the Minecraft server is stopped)."
                  : "Set SFTP_HOST, SFTP_USERNAME, and SFTP_PASSWORD in .env.local or Vercel Environment Variables to enable 1-click Read-Only sync."}
              </p>
            </div>
            <PixelButton
              size="sm"
              variant={sftpConfigured ? "emerald" : "stone"}
              disabled={!sftpConfigured || isBusy}
              onClick={() => void runSftpDiscoverAndPreview()}
              className="shrink-0"
            >
              {sftpLoading ? "Connecting SFTP..." : "Pull from SFTP"}
            </PixelButton>
          </div>

          {remoteColonies.length > 1 && (
            <div className="space-y-1.5 border-t border-[#262d40] pt-2.5">
              <p className="font-pixel text-[10px] text-[#f7d665]">
                Found {remoteColonies.length} colonies on server — choose one to preview:
              </p>
              <div className="flex flex-wrap gap-2">
                {remoteColonies.map((rc) => (
                  <PixelButton
                    key={rc.remotePath}
                    size="sm"
                    variant={
                      preview?.remotePath === rc.remotePath ? "gold" : "stone"
                    }
                    disabled={isBusy}
                    onClick={() => void runSftpSync("preview", rc.remotePath)}
                  >
                    {rc.filename} ({rc.dimension.replace("minecraft:", "")} ·{" "}
                    {Math.round(rc.sizeBytes / 1024)} KB)
                  </PixelButton>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Manual .dat File Upload Fallback */}
        <div className="pixel-slot flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <PixelIcon name="upload" size={24} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-pixel text-xs text-[#f4f7ff]">
                Or upload a .dat file manually
              </p>
              <p className="mt-1 text-xs text-[#98a3bc]">
                Download{" "}
                <code className="font-mono-code text-[#f7d665]">
                  world/minecolonies/minecraft/overworld/colony1.dat
                </code>{" "}
                from FileZilla / Campfire File Manager. Manual notes are preserved by
                coordinates.
              </p>
            </div>
          </div>

          <label className="pixel-btn shrink-0 bg-[#33a396] px-4 py-2 text-xs text-[#071c1a]">
            <span>{loading ? "Parsing..." : "Choose .dat File"}</span>
            <input
              type="file"
              accept=".dat,.nbt"
              disabled={isBusy}
              className="hidden"
              onChange={(e) => {
                const picked = e.target.files?.[0];
                if (picked) {
                  setFile(picked);
                  setTargetColonyId("");
                  void runUploadImport("preview", picked, "");
                }
              }}
            />
          </label>
        </div>

        {error && (
          <div className="border-2 border-[#d94c4c] bg-[#3f1616] p-3 text-xs text-[#ffb0b0]">
            {error}
          </div>
        )}

        {successMsg && (
          <div className="border-2 border-[#2ec26b] bg-[#143622] p-3 text-xs text-[#8ef5b8]">
            {successMsg}
          </div>
        )}

        {preview && (
          <div className="space-y-4 border-2 border-[#e6b83c] bg-[#1a1d28] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-pixel text-sm text-[#f7d665]">
                    Import Diff Preview — {preview.filename}
                  </h3>
                  <PixelBadge
                    tone={preview.source === "sftp" ? "emerald" : "lapis"}
                  >
                    {preview.source === "sftp" ? "SFTP Read-Only" : "Manual Upload"}
                  </PixelBadge>
                </div>
                <p className="mt-0.5 text-xs text-[#98a3bc]">
                  Detected colony:{" "}
                  <strong className="text-white">
                    {preview.parsed.colonyName || "Unnamed"}
                  </strong>
                  {preview.parsed.style ? ` · Style: ${preview.parsed.style}` : ""}
                  {preview.remotePath ? ` · ${preview.remotePath}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <PixelBadge tone="emerald">
                  +{preview.diff.added.length} New
                </PixelBadge>
                <PixelBadge tone="gold">
                  {preview.diff.updated.length} Upgraded
                </PixelBadge>
                <PixelBadge tone="stone">
                  {preview.diff.unchangedCount} Unchanged
                </PixelBadge>
                <PixelBadge tone="lapis">
                  {preview.parsed.citizensSummary.citizenCount} Citizens
                </PixelBadge>
                {preview.parsed.citizensSummary.averageHappiness != null && (
                  <PixelBadge tone="emerald">
                    Happiness {preview.parsed.citizensSummary.averageHappiness.toFixed(1)}/10
                  </PixelBadge>
                )}
                {preview.parsed.workOrders.length > 0 && (
                  <PixelBadge tone="gold">
                    {preview.parsed.workOrders.length} Work Orders
                  </PixelBadge>
                )}
                {preview.parsed.research.length > 0 && (
                  <PixelBadge tone="amethyst">
                    {preview.parsed.research.filter((r) => r.status === "unlocked").length}{" "}
                    Researched /{" "}
                    {preview.parsed.research.filter((r) => r.status === "in_progress").length}{" "}
                    In Progress
                  </PixelBadge>
                )}
                {(preview.parsed.citizensSummary.claimedChunks?.length ?? 0) > 0 && (
                  <PixelBadge tone="emerald">
                    {preview.parsed.citizensSummary.claimedChunks?.length} Claimed Chunks
                  </PixelBadge>
                )}
                {(preview.parsed.citizensSummary.fields?.length ?? 0) > 0 && (
                  <PixelBadge tone="copper">
                    {preview.parsed.citizensSummary.fields?.length} Fields
                  </PixelBadge>
                )}
                {(preview.parsed.citizensSummary.raidHistory?.length ?? 0) > 0 && (
                  <PixelBadge tone="redstone">
                    {preview.parsed.citizensSummary.raidHistory?.length} Raids
                  </PixelBadge>
                )}
              </div>
            </div>

            {preview.source === "upload" &&
              preview.parsed.availableColonies &&
              preview.parsed.availableColonies.length > 1 && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-pixel text-[10px] text-[#c3cde0]">
                    Multiple colonies in file — choose one:
                  </span>
                  <select
                    value={targetColonyId || String(preview.parsed.colonyId ?? "")}
                    onChange={(e) => {
                      setTargetColonyId(e.target.value);
                      void runUploadImport("preview", file ?? undefined, e.target.value);
                    }}
                    className="pixel-input px-2.5 py-1 text-xs"
                  >
                    {preview.parsed.availableColonies.map((c) => (
                      <option key={c.id} value={c.id}>
                        #{c.id} — {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

            {(preview.diff.added.length > 0 || preview.diff.updated.length > 0) && (
              <div className="max-h-48 space-y-1 overflow-y-auto font-mono-code text-xs">
                {preview.diff.added.map((b, i) => (
                  <div key={`add-${i}`} className="text-[#6bf0a0]">
                    + {b.buildingType} (Lv {b.level}) @ [{b.x}, {b.y}, {b.z}]
                  </div>
                ))}
                {preview.diff.updated.map((u, i) => (
                  <div key={`upd-${i}`} className="text-[#f7d665]">
                    ~ {u.incoming.buildingType} (Lv {u.previousLevel} → Lv{" "}
                    {u.incoming.level}) @ [{u.incoming.x}, {u.incoming.y},{" "}
                    {u.incoming.z}]
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <PixelButton
                size="sm"
                variant="stone"
                onClick={() => {
                  setPreview(null);
                  setFile(null);
                }}
              >
                Cancel
              </PixelButton>
              <PixelButton
                size="sm"
                variant="emerald"
                disabled={isBusy}
                onClick={() => {
                  if (preview.source === "sftp" && preview.remotePath) {
                    void runSftpSync("apply", preview.remotePath);
                  } else {
                    void runUploadImport("apply");
                  }
                }}
              >
                Confirm &amp; Apply Sync
              </PixelButton>
            </div>
          </div>
        )}
      </div>
    </PixelPanel>
  );
}
