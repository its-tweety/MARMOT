"use client";

import React, { useState } from "react";
import { PixelPanel } from "@/components/pixel-ui/pixel-panel";
import { PixelButton } from "@/components/pixel-ui/pixel-button";
import { PixelBadge } from "@/components/pixel-ui/pixel-badge";
import type { ColonyAutoSyncConfig } from "@/core/types";

export interface ColonyAutoSyncItem {
  colonyId: string;
  colonyName: string;
  ownerName: string;
  dimension: string;
  config: ColonyAutoSyncConfig;
}

interface RemoteColonyOption {
  remotePath: string;
  filename: string;
  dimension: string;
}

export function AutoSyncPanel({
  initialItems,
  sftpConfigured,
  cronSecretConfigured,
}: {
  initialItems: ColonyAutoSyncItem[];
  sftpConfigured: boolean;
  cronSecretConfigured: boolean;
}) {
  const [items, setItems] = useState<ColonyAutoSyncItem[]>(initialItems);
  const [remoteOptions, setRemoteOptions] = useState<RemoteColonyOption[]>([]);
  const [scanning, setScanning] = useState(false);
  const [busyColonyId, setBusyColonyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: "ok" | "err";
    text: string;
  } | null>(null);

  function updateLocalConfig(
    colonyId: string,
    patch: Partial<ColonyAutoSyncConfig>
  ) {
    setItems((prev) =>
      prev.map((item) =>
        item.colonyId === colonyId
          ? { ...item, config: { ...item.config, ...patch } }
          : item
      )
    );
  }

  async function handleScanRemote() {
    setScanning(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/sftp/status", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ tone: "err", text: data.error || "SFTP scan failed." });
      } else {
        const list = (data.colonies || []) as RemoteColonyOption[];
        setRemoteOptions(list);
        setFeedback({
          tone: "ok",
          text:
            list.length > 0
              ? `Found ${list.length} colony file(s) on Campfire SFTP: ${list.map((c) => c.filename).join(", ")}.`
              : "Connected via Read-Only SFTP, but no colony*.dat files were found.",
        });
      }
    } finally {
      setScanning(false);
    }
  }

  async function handleSave(item: ColonyAutoSyncItem) {
    setBusyColonyId(item.colonyId);
    setFeedback(null);
    try {
      const res = await fetch("/api/sftp/auto-sync", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          colonyId: item.colonyId,
          enabled: item.config.enabled,
          remotePath: item.config.remotePath,
          syncColonyData: item.config.syncColonyData,
          syncTerrainMap: item.config.syncTerrainMap,
          terrainMargin: item.config.terrainMargin,
          cadenceDays: item.config.cadenceDays,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ tone: "err", text: data.error || "Failed to save schedule." });
      } else {
        updateLocalConfig(item.colonyId, data.config as ColonyAutoSyncConfig);
        setFeedback({
          tone: "ok",
          text: `Saved auto-sync schedule for "${item.colonyName}".`,
        });
      }
    } finally {
      setBusyColonyId(null);
    }
  }

  async function handleRunNow(item: ColonyAutoSyncItem) {
    setBusyColonyId(item.colonyId);
    setFeedback(null);
    try {
      // Save any pending toggle changes first so "Run Now" uses the exact displayed settings
      await fetch("/api/sftp/auto-sync", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          colonyId: item.colonyId,
          enabled: item.config.enabled,
          remotePath: item.config.remotePath,
          syncColonyData: item.config.syncColonyData,
          syncTerrainMap: item.config.syncTerrainMap,
          terrainMargin: item.config.terrainMargin,
          cadenceDays: item.config.cadenceDays,
        }),
      });

      const res = await fetch("/api/sftp/auto-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ colonyId: item.colonyId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ tone: "err", text: data.error || "Auto-sync run failed." });
      } else {
        const first = data.results?.[0];
        if (first?.config) {
          updateLocalConfig(item.colonyId, first.config as ColonyAutoSyncConfig);
        }
        setFeedback({
          tone: first?.status === "error" ? "err" : "ok",
          text: `${item.colonyName}: ${first?.message || "Sync completed."}`,
        });
      }
    } finally {
      setBusyColonyId(null);
    }
  }

  return (
    <PixelPanel
      variant="stone"
      title="Automated SFTP Sync Schedule (Read-Only Cron)"
      subtitle="Runs automatically via Vercel Cron at 02:00 UTC (~03:00 Italy CET / 04:00 CEST) and also keeps Supabase Free awake."
      headerRight={
        sftpConfigured ? (
          <PixelButton
            size="sm"
            variant="stone"
            disabled={scanning}
            onClick={() => void handleScanRemote()}
          >
            {scanning ? "Scanning..." : "Scan Server .dat Files"}
          </PixelButton>
        ) : undefined
      }
    >
      <div className="space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <PixelBadge tone="lapis">Vercel Cron: 02:00 UTC (~03:00 IT)</PixelBadge>
          <PixelBadge tone={sftpConfigured ? "emerald" : "redstone"}>
            {sftpConfigured ? "SFTP Read-Only Ready" : "SFTP Not Configured"}
          </PixelBadge>
          <PixelBadge tone={cronSecretConfigured ? "emerald" : "gold"}>
            {cronSecretConfigured
              ? "CRON_SECRET Configured"
              : "Set CRON_SECRET on Vercel"}
          </PixelBadge>
        </div>

        {!cronSecretConfigured && (
          <div className="border-2 border-[#e6b83c] bg-[#332912] p-3 text-xs text-[#fae087]">
            <strong>Action needed on Vercel:</strong> Add a random{" "}
            <code className="font-mono-code">CRON_SECRET</code> environment variable
            (16+ alphanumeric chars) in Vercel Project Settings so Vercel Cron can
            authenticate <code className="font-mono-code">GET /api/cron/sftp-sync</code>.
            To change the exact hour, edit{" "}
            <code className="font-mono-code">schedule</code> in{" "}
            <code className="font-mono-code">vercel.json</code>.
          </div>
        )}

        {feedback && (
          <div
            className={`border-2 px-3 py-2 text-xs ${
              feedback.tone === "ok"
                ? "border-[#2ec26b] bg-[#143622] text-[#8ef5b8]"
                : "border-[#d94c4c] bg-[#3f1616] text-[#ffb0b0]"
            }`}
          >
            {feedback.text}
          </div>
        )}

        {items.length === 0 ? (
          <p className="text-xs text-[#98a3bc]">
            Create a colony in MineColonies first to configure automated SFTP syncing.
          </p>
        ) : (
          <div className="space-y-4">
            {items.map((item) => {
              const cfg = item.config;
              const isBusy = busyColonyId === item.colonyId;

              return (
                <div
                  key={item.colonyId}
                  className="pixel-slot space-y-4 p-4"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-pixel text-sm text-[#f7d665]">
                          {item.colonyName}
                        </span>
                        <PixelBadge tone="stone">
                          {item.dimension.replace("minecraft:", "")}
                        </PixelBadge>
                        <PixelBadge tone={cfg.enabled ? "emerald" : "stone"}>
                          {cfg.enabled ? "Auto-Sync ON" : "Paused"}
                        </PixelBadge>
                      </div>
                      <p className="mt-0.5 text-xs text-[#98a3bc]">
                        Mayor: {item.ownerName}
                      </p>
                    </div>

                    <label className="flex cursor-pointer items-center gap-2 border-2 border-[#2a3145] bg-[#141824] px-3 py-1.5 text-xs text-[#eef2fa]">
                      <input
                        type="checkbox"
                        checked={cfg.enabled}
                        onChange={(e) =>
                          updateLocalConfig(item.colonyId, {
                            enabled: e.target.checked,
                          })
                        }
                        className="h-4 w-4 accent-[#2ec26b]"
                      />
                      <span className="font-pixel text-[11px]">
                        Enable Daily Auto-Sync
                      </span>
                    </label>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block font-pixel text-[10px] text-[#98a3bc]">
                        Remote Colony .dat File
                      </label>
                      {remoteOptions.length > 0 ? (
                        <select
                          value={cfg.remotePath}
                          onChange={(e) =>
                            updateLocalConfig(item.colonyId, {
                              remotePath: e.target.value,
                            })
                          }
                          className="pixel-input w-full px-2.5 py-2 text-xs font-mono-code"
                        >
                          <option value="">Auto-detect first colony*.dat</option>
                          {remoteOptions.map((opt) => (
                            <option key={opt.remotePath} value={opt.remotePath}>
                              {opt.remotePath}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={cfg.remotePath}
                          onChange={(e) =>
                            updateLocalConfig(item.colonyId, {
                              remotePath: e.target.value,
                            })
                          }
                          placeholder="Auto-detect (or world/minecolonies/minecraft/overworld/colony1.dat)"
                          className="pixel-input w-full px-2.5 py-2 text-xs font-mono-code"
                        />
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block font-pixel text-[10px] text-[#98a3bc]">
                        Frequency
                      </label>
                      <select
                        value={cfg.cadenceDays}
                        onChange={(e) =>
                          updateLocalConfig(item.colonyId, {
                            cadenceDays: Number(e.target.value),
                          })
                        }
                        className="pixel-input w-full px-2.5 py-2 text-xs"
                      >
                        <option value={1}>Every day (~03:00)</option>
                        <option value={2}>Every 2 days</option>
                        <option value={3}>Every 3 days</option>
                        <option value={7}>Weekly (every 7 days)</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block font-pixel text-[10px] text-[#98a3bc]">
                        Terrain Margin
                      </label>
                      <select
                        value={cfg.terrainMargin}
                        onChange={(e) =>
                          updateLocalConfig(item.colonyId, {
                            terrainMargin: Number(e.target.value),
                          })
                        }
                        className="pixel-input w-full px-2.5 py-2 text-xs"
                      >
                        <option value={64}>±64 blocks (Fastest)</option>
                        <option value={128}>±128 blocks</option>
                        <option value={224}>±224 blocks (Wide)</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#262d40] pt-3">
                    <div className="flex flex-wrap items-center gap-4 text-xs text-[#dce3f2]">
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={cfg.syncColonyData}
                          onChange={(e) =>
                            updateLocalConfig(item.colonyId, {
                              syncColonyData: e.target.checked,
                            })
                          }
                          className="accent-[#2ec26b]"
                        />
                        <span>Sync Colony Data (.dat)</span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={cfg.syncTerrainMap}
                          onChange={(e) =>
                            updateLocalConfig(item.colonyId, {
                              syncTerrainMap: e.target.checked,
                            })
                          }
                          className="accent-[#2ec26b]"
                        />
                        <span>Sync 2D Terrain Map (.mca)</span>
                      </label>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <PixelButton
                        size="sm"
                        variant="stone"
                        disabled={isBusy}
                        onClick={() => void handleSave(item)}
                      >
                        {isBusy ? "Saving..." : "Save Schedule"}
                      </PixelButton>
                      <PixelButton
                        size="sm"
                        variant="emerald"
                        disabled={!sftpConfigured || isBusy}
                        onClick={() => void handleRunNow(item)}
                      >
                        {isBusy ? "Running..." : "Run Now"}
                      </PixelButton>
                    </div>
                  </div>

                  {cfg.lastRunAt && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-[#262d40] pt-2.5 text-[11px]">
                      <PixelBadge
                        tone={
                          cfg.lastRunStatus === "ok"
                            ? "emerald"
                            : cfg.lastRunStatus === "error"
                              ? "redstone"
                              : "stone"
                        }
                      >
                        Last Run: {cfg.lastRunStatus?.toUpperCase() || "UNKNOWN"}
                      </PixelBadge>
                      {cfg.lastRunSource && (
                        <PixelBadge tone="lapis">{cfg.lastRunSource}</PixelBadge>
                      )}
                      <span className="font-mono-code text-[#98a3bc]">
                        {new Date(cfg.lastRunAt).toLocaleString()}
                      </span>
                      {cfg.lastRunMessage && (
                        <span className="text-[#dce3f2]">
                          — {cfg.lastRunMessage}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </PixelPanel>
  );
}
