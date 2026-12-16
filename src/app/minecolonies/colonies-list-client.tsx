"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PixelPanel } from "@/components/pixel-ui/pixel-panel";
import { PixelButton } from "@/components/pixel-ui/pixel-button";
import { PixelBadge } from "@/components/pixel-ui/pixel-badge";
import { PixelIcon } from "@/components/pixel-ui/pixel-icons";
import type { Colony } from "@/core/types";
import type { WikiStyle } from "@/modules/minecolonies/knowledge";

interface ColonyCardItem {
  colony: Colony;
  buildingCount: number;
  maxBuildingLevel: number;
  researchUnlocked: number;
  openGoals: number;
  citizenCount: number | null;
}

export function ColoniesListClient({
  items,
  styles,
  defaultOwnerName,
}: {
  items: ColonyCardItem[];
  styles: WikiStyle[];
  defaultOwnerName: string;
}) {
  const router = useRouter();
  const [showCreate, setShowCreate] = useState(items.length === 0);
  const [name, setName] = useState("");
  const [ownerName, setOwnerName] = useState(defaultOwnerName);
  const [styleId, setStyleId] = useState("medievaloak");
  const [customStyleName, setCustomStyleName] = useState("");
  const [dimension, setDimension] = useState("minecraft:overworld");
  const [summaryNotes, setSummaryNotes] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const styleMap = new Map(styles.map((s) => [s.id, s]));

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/colonies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          ownerName,
          styleId,
          customStyleName: styleId === "custom" ? customStyleName : null,
          dimension,
          summaryNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create colony");
      } else {
        router.push(`/minecolonies/colonies/${data.colony.id}`);
        router.refresh();
      }
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <PixelIcon name="castle" size={26} />
            <h1 className="font-pixel text-2xl text-[#f7d665]">
              MineColonies Manager
            </h1>
          </div>
          <p className="mt-1 text-sm text-[#98a3bc]">
            Manage multiple colonies across your server, track buildings & levels,
            plot 2D maps, and import MineColonies NBT saves from Campfire Hosting.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href="/minecolonies/wiki">
            <PixelButton variant="stone" size="sm">
              Open Wiki Codex
            </PixelButton>
          </Link>
          <PixelButton
            variant="emerald"
            size="sm"
            onClick={() => setShowCreate((v) => !v)}
          >
            {showCreate ? "Hide Form" : "+ New Colony"}
          </PixelButton>
        </div>
      </div>

      {/* Create Colony Panel */}
      {showCreate && (
        <PixelPanel
          variant="oak"
          title="Found a New Colony"
          subtitle="Pick a name, mayor, and architectural style pack (including custom / Stylecolonies)."
        >
          <form onSubmit={handleCreate} className="space-y-4 p-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block font-pixel text-[11px] text-[#f0e0cc]">
                  Colony Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Oakhold, Ironvale..."
                  className="pixel-input w-full px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block font-pixel text-[11px] text-[#f0e0cc]">
                  Mayor / Owner
                </label>
                <input
                  type="text"
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="pixel-input w-full px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block font-pixel text-[11px] text-[#f0e0cc]">
                  Dimension
                </label>
                <select
                  value={dimension}
                  onChange={(e) => setDimension(e.target.value)}
                  className="pixel-input w-full px-3 py-2 text-sm"
                >
                  <option value="minecraft:overworld">Overworld</option>
                  <option value="minecraft:the_nether">The Nether</option>
                  <option value="minecraft:the_end">The End</option>
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-pixel text-[11px] text-[#f0e0cc]">
                  Architectural Style
                </label>
                <select
                  value={styleId}
                  onChange={(e) => setStyleId(e.target.value)}
                  className="pixel-input w-full px-3 py-2 text-sm"
                >
                  {styles.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.source})
                    </option>
                  ))}
                </select>
                {styleMap.get(styleId)?.description && (
                  <p className="mt-1 text-xs text-[#d6c2ab]">
                    {styleMap.get(styleId)?.description}
                  </p>
                )}
              </div>

              {styleId === "custom" ? (
                <div>
                  <label className="mb-1 block font-pixel text-[11px] text-[#f0e0cc]">
                    Custom / Modpack Style Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customStyleName}
                    onChange={(e) => setCustomStyleName(e.target.value)}
                    placeholder="e.g. Byzantium Extended / Town of Oak"
                    className="pixel-input w-full px-3 py-2 text-sm"
                  />
                </div>
              ) : (
                <div>
                  <label className="mb-1 block font-pixel text-[11px] text-[#f0e0cc]">
                    Colony Summary / Biome Notes
                  </label>
                  <input
                    type="text"
                    value={summaryNotes}
                    onChange={(e) => setSummaryNotes(e.target.value)}
                    placeholder="e.g. Built on a spruce plateau near a river..."
                    className="pixel-input w-full px-3 py-2 text-sm"
                  />
                </div>
              )}
            </div>

            {error && (
              <div className="border-2 border-[#d94c4c] bg-[#3f1616] p-2.5 text-xs text-[#ffb0b0]">
                {error}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <PixelButton
                type="button"
                variant="stone"
                size="sm"
                onClick={() => setShowCreate(false)}
              >
                Cancel
              </PixelButton>
              <PixelButton type="submit" variant="emerald" disabled={creating}>
                {creating ? "Creating..." : "Create Colony"}
              </PixelButton>
            </div>
          </form>
        </PixelPanel>
      )}

      {/* Colonies Grid */}
      {items.length > 0 && (
        <div className="grid gap-5 md:grid-cols-2">
          {items.map(
            ({
              colony,
              buildingCount,
              maxBuildingLevel,
              researchUnlocked,
              openGoals,
              citizenCount,
            }) => {
              const styleLabel =
                colony.customStyleName ||
                styleMap.get(colony.styleId)?.name ||
                colony.styleId;

              return (
                <Link
                  key={colony.id}
                  href={`/minecolonies/colonies/${colony.id}`}
                  className="block"
                >
                  <PixelPanel className="flex h-full flex-col justify-between p-5 transition-colors hover:border-[#2ec26b]">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h2 className="font-pixel text-lg text-[#f7d665]">
                            {colony.name}
                          </h2>
                          <p className="mt-0.5 text-xs text-[#98a3bc]">
                            Mayor: <strong className="text-[#dce3f2]">{colony.ownerName}</strong>{" "}
                            · Style: <strong className="text-[#70e6d8]">{styleLabel}</strong>
                          </p>
                        </div>
                        <PixelBadge tone="emerald">
                          {colony.dimension.replace("minecraft:", "")}
                        </PixelBadge>
                      </div>

                      {colony.summaryNotes && (
                        <p className="mt-2.5 line-clamp-2 text-xs text-[#b7c2d9]">
                          {colony.summaryNotes}
                        </p>
                      )}

                      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <MiniMetric label="Buildings" value={String(buildingCount)} />
                        <MiniMetric
                          label="Max Tier"
                          value={maxBuildingLevel > 0 ? `Lv ${maxBuildingLevel}` : "—"}
                        />
                        <MiniMetric
                          label="Research"
                          value={String(researchUnlocked)}
                        />
                        <MiniMetric
                          label={citizenCount !== null ? "Citizens" : "Open Goals"}
                          value={String(citizenCount ?? openGoals)}
                        />
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[#262d40] pt-3 text-xs">
                      <span className="font-mono-code text-[10px] text-[#7f8ba6]">
                        {colony.lastNbtImportAt
                          ? `Last NBT import: ${new Date(colony.lastNbtImportAt).toLocaleDateString()}`
                          : "Manual mode (NBT ready)"}
                      </span>
                      <span className="font-pixel text-[11px] text-[#6bf0a0]">
                        Open Colony →
                      </span>
                    </div>
                  </PixelPanel>
                </Link>
              );
            }
          )}
        </div>
      )}
    </div>
  );
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="pixel-slot px-2.5 py-2 text-center">
      <div className="font-pixel text-sm text-[#f4f7ff]">{value}</div>
      <div className="mt-0.5 text-[10px] text-[#98a3bc]">{label}</div>
    </div>
  );
}
