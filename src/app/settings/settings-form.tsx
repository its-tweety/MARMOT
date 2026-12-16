"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { PixelPanel } from "@/components/pixel-ui/pixel-panel";
import { PixelButton } from "@/components/pixel-ui/pixel-button";
import type { Modloader, Workspace } from "@/core/types";

const MC_VERSIONS = [
  "1.21.4",
  "1.21.1",
  "1.20.4",
  "1.20.1",
  "1.19.2",
  "1.18.2",
];

export function SettingsForm({ workspace }: { workspace: Workspace }) {
  const router = useRouter();
  const [name, setName] = useState(workspace.name);
  const [mcVersion, setMcVersion] = useState(workspace.mcVersion);
  const [modloader, setModloader] = useState<Modloader>(workspace.modloader);
  const [hostingNotes, setHostingNotes] = useState(workspace.hostingNotes);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, mcVersion, modloader, hostingNotes }),
      });
      if (!res.ok) {
        const err = await res.json();
        setSavedMsg(`Error: ${err.error || "Failed to save"}`);
      } else {
        setSavedMsg("Server settings saved! AI Context & Modrinth lookups updated.");
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <PixelPanel
      title="Server Profile"
      subtitle="Used to filter Modrinth/CurseForge lookups, configure NBT parsing hints, and orient MARMOT AI."
    >
      <form onSubmit={onSubmit} className="space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block font-pixel text-[11px] text-[#c3cde0]">
              Server / World Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="pixel-input w-full px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block font-pixel text-[11px] text-[#c3cde0]">
              Modloader
            </label>
            <select
              value={modloader}
              onChange={(e) => setModloader(e.target.value as Modloader)}
              className="pixel-input w-full px-3 py-2 text-sm"
            >
              <option value="neoforge">NeoForge</option>
              <option value="forge">Forge</option>
              <option value="fabric">Fabric</option>
              <option value="quilt">Quilt</option>
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block font-pixel text-[11px] text-[#c3cde0]">
              Minecraft Version
            </label>
            <input
              type="text"
              list="mc-versions"
              required
              value={mcVersion}
              onChange={(e) => setMcVersion(e.target.value)}
              className="pixel-input w-full px-3 py-2 text-sm font-mono-code"
              placeholder="e.g. 1.21.1"
            />
            <datalist id="mc-versions">
              {MC_VERSIONS.map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
          </div>
          <div className="flex items-end">
            <p className="text-xs text-[#98a3bc]">
              Tip: Match your exact Campfire Hosting pack version so mod lookups and
              MineColonies mechanics stay accurate.
            </p>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block font-pixel text-[11px] text-[#c3cde0]">
            Hosting & World Notes
          </label>
          <textarea
            rows={3}
            value={hostingNotes}
            onChange={(e) => setHostingNotes(e.target.value)}
            className="pixel-input w-full px-3 py-2 text-sm"
            placeholder="Campfire Hosting details, modpack name, world seed, or shared server rules..."
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          {savedMsg ? (
            <span className="text-xs text-[#6bf0a0]">{savedMsg}</span>
          ) : (
            <span className="text-xs text-[#7f8ba6]">
              Changes apply immediately for both players.
            </span>
          )}
          <PixelButton type="submit" variant="emerald" disabled={saving}>
            {saving ? "Saving..." : "Save Settings"}
          </PixelButton>
        </div>
      </form>
    </PixelPanel>
  );
}
