"use client";

import React, { useState } from "react";
import { PixelBadge } from "@/components/pixel-ui/pixel-badge";
import { PixelButton } from "@/components/pixel-ui/pixel-button";
import type { SftpStatusSummary } from "@/core/sftp/readonly-client";
import type { SyncedServerConfig } from "@/core/types";

interface TestResult {
  colonies: Array<{ filename: string; dimension: string; sizeBytes: number }>;
  modsCount: number;
  worldRoot: string;
}

export function SftpStatusCard({
  status,
  initialServerConfig,
}: {
  status: SftpStatusSummary;
  initialServerConfig?: SyncedServerConfig | null;
}) {
  const [testing, setTesting] = useState(false);
  const [syncingCfg, setSyncingCfg] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);
  const [serverConfig, setServerConfig] = useState<SyncedServerConfig | null>(
    initialServerConfig ?? null
  );
  const [configMsg, setConfigMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleTest() {
    setTesting(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/sftp/status", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "SFTP connection test failed.");
      } else {
        setResult({
          colonies: data.colonies || [],
          modsCount: data.modsCount ?? 0,
          worldRoot: data.worldRoot || status.worldPath,
        });
      }
    } finally {
      setTesting(false);
    }
  }

  async function handleSyncConfigs() {
    setSyncingCfg(true);
    setError(null);
    setConfigMsg(null);
    try {
      const res = await fetch("/api/sftp/configs", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to sync server configs.");
      } else {
        setServerConfig(data.config as SyncedServerConfig);
        setConfigMsg(
          `Synced ${data.minecoloniesKeysCount} MineColonies settings & ${data.serverPropertiesCount} server properties.`
        );
      }
    } finally {
      setSyncingCfg(false);
    }
  }

  const mcCount = serverConfig
    ? Object.keys(serverConfig.minecoloniesSettings).length
    : 0;
  const propsCount = serverConfig
    ? Object.keys(serverConfig.serverProperties).length
    : 0;

  return (
    <div className="pixel-slot p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="font-pixel text-xs text-[#dce3f2]">Campfire SFTP</span>
        <PixelBadge tone={status.configured ? "emerald" : "stone"}>
          {status.configured ? "Connected" : "Not Configured"}
        </PixelBadge>
      </div>

      <p className="mt-2 text-xs text-[#98a3bc]">
        {status.configured
          ? `${status.host}:${status.port} · ${status.worldPath}/`
          : "Set SFTP_HOST, SFTP_USERNAME, and SFTP_PASSWORD."}
      </p>

      {serverConfig && (
        <p className="mt-1 font-mono-code text-[10px] text-[#70e6d8]">
          Configs: {mcCount} MC · {propsCount} props (
          {new Date(serverConfig.syncedAt).toLocaleDateString()})
        </p>
      )}

      {status.configured && (
        <div className="mt-3 space-y-2">
          <div className="flex flex-wrap gap-1.5">
            <PixelButton
              size="sm"
              variant="stone"
              disabled={testing || syncingCfg}
              onClick={() => void handleTest()}
            >
              {testing ? "Testing..." : "Test"}
            </PixelButton>
            <PixelButton
              size="sm"
              variant="emerald"
              disabled={testing || syncingCfg}
              onClick={() => void handleSyncConfigs()}
            >
              {syncingCfg ? "Syncing..." : "Sync Configs"}
            </PixelButton>
          </div>

          {result && (
            <div className="border border-[#2ec26b] bg-[#143622] px-2.5 py-2 font-mono-code text-[11px] text-[#8ef5b8]">
              Found {result.colonies.length} colony file(s) (
              {result.colonies.map((c) => c.filename).join(", ") || "none"}) and{" "}
              {result.modsCount} mod .jar(s).
            </div>
          )}

          {configMsg && (
            <div className="border border-[#2ec26b] bg-[#143622] px-2.5 py-2 font-mono-code text-[11px] text-[#8ef5b8]">
              {configMsg}
            </div>
          )}

          {error && (
            <div className="border border-[#d94c4c] bg-[#3f1616] px-2.5 py-2 text-[11px] text-[#ffb0b0]">
              {error}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
