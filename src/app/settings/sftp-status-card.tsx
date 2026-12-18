"use client";

import React, { useState } from "react";
import { PixelBadge } from "@/components/pixel-ui/pixel-badge";
import { PixelButton } from "@/components/pixel-ui/pixel-button";
import type { SftpStatusSummary } from "@/core/sftp/readonly-client";

interface TestResult {
  colonies: Array<{ filename: string; dimension: string; sizeBytes: number }>;
  modsCount: number;
  worldRoot: string;
}

export function SftpStatusCard({ status }: { status: SftpStatusSummary }) {
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);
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

      {status.configured && (
        <div className="mt-3 space-y-2">
          <PixelButton
            size="sm"
            variant="stone"
            disabled={testing}
            onClick={() => void handleTest()}
          >
            {testing ? "Testing..." : "Test Connection"}
          </PixelButton>

          {result && (
            <div className="border border-[#2ec26b] bg-[#143622] px-2.5 py-2 font-mono-code text-[11px] text-[#8ef5b8]">
              Connected! Found {result.colonies.length} colony file(s) (
              {result.colonies.map((c) => c.filename).join(", ") || "none"}) and{" "}
              {result.modsCount} mod .jar(s).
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
