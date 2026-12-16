"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { PixelPanel } from "@/components/pixel-ui/pixel-panel";
import { PixelButton } from "@/components/pixel-ui/pixel-button";
import { PixelBadge } from "@/components/pixel-ui/pixel-badge";
import type { ColonyBuilding } from "@/core/types";
import type { WikiBuilding } from "@/modules/minecolonies/knowledge";

const GROUP_COLORS: Record<string, { fill: string; stroke: string; label: string }> = {
  Core: { fill: "#e6b83c", stroke: "#fff0b3", label: "Core" },
  Defense: { fill: "#d94c4c", stroke: "#ffadad", label: "Defense" },
  "Food & Farming": { fill: "#2ec26b", stroke: "#99f5be", label: "Food & Farming" },
  Crafting: { fill: "#33a396", stroke: "#9ff0e7", label: "Crafting" },
  Logistics: { fill: "#4d80e6", stroke: "#b3ceff", label: "Logistics" },
  "Postbox / Stash": { fill: "#38d9f5", stroke: "#c7f7ff", label: "Postbox / Stash" },
  Residential: { fill: "#b87e4d", stroke: "#f0c9a3", label: "Residential" },
  Gathering: { fill: "#7db844", stroke: "#c7ed9f", label: "Gathering" },
  "Education & Research": { fill: "#9f6be0", stroke: "#dec7ff", label: "Research" },
  Services: { fill: "#e06b9f", stroke: "#ffc7df", label: "Services" },
  "Magic & Special": { fill: "#7a52d4", stroke: "#c9b5ff", label: "Magic" },
  Other: { fill: "#8b95ab", stroke: "#d4dceb", label: "Other" },
};

interface ColonyMap2DProps {
  colonyId: string;
  buildings: ColonyBuilding[];
  wikiBuildings: WikiBuilding[];
  onRefresh: () => Promise<void>;
}

export function ColonyMap2D({
  colonyId,
  buildings,
  wikiBuildings,
  onRefresh,
}: ColonyMap2DProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const metaMap = useMemo(
    () => new Map(wikiBuildings.map((b) => [b.id, b])),
    [wikiBuildings]
  );

  const placed = useMemo(
    () => buildings.filter((b) => b.x != null && b.z != null),
    [buildings]
  );
  const unplaced = useMemo(
    () => buildings.filter((b) => b.x == null || b.z == null),
    [buildings]
  );

  const bounds = useMemo(() => {
    if (placed.length === 0) {
      return { cx: 0, cz: 0, span: 160 };
    }
    const xs = placed.map((b) => b.x as number);
    const zs = placed.map((b) => b.z as number);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minZ = Math.min(...zs);
    const maxZ = Math.max(...zs);
    const cx = Math.round((minX + maxX) / 2);
    const cz = Math.round((minZ + maxZ) / 2);
    const span = Math.max(96, Math.max(maxX - minX, maxZ - minZ) + 64);
    return { cx, cz, span };
  }, [placed]);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ dx: 0, dz: 0 });
  const [selectedId, setSelectedId] = useState<string | null>(
    placed[0]?.id ?? null
  );
  const [placingId, setPlacingId] = useState<string | null>(null);
  const [dragging, setDragging] = useState<{
    startX: number;
    startY: number;
    origDx: number;
    origDz: number;
  } | null>(null);

  const viewSpan = bounds.span / zoom;
  const viewMinX = bounds.cx + pan.dx - viewSpan / 2;
  const viewMinZ = bounds.cz + pan.dz - viewSpan / 2;

  const selectedBuilding =
    buildings.find((b) => b.id === selectedId) || null;
  const selectedMeta = selectedBuilding
    ? metaMap.get(selectedBuilding.buildingType)
    : null;

  // Compute 16-block Minecraft chunk grid lines
  const gridLines = useMemo(() => {
    const step = viewSpan > 320 ? 32 : 16;
    const startX = Math.floor(viewMinX / step) * step;
    const endX = Math.ceil((viewMinX + viewSpan) / step) * step;
    const startZ = Math.floor(viewMinZ / step) * step;
    const endZ = Math.ceil((viewMinZ + viewSpan) / step) * step;
    const xs: number[] = [];
    const zs: number[] = [];
    for (let x = startX; x <= endX; x += step) xs.push(x);
    for (let z = startZ; z <= endZ; z += step) zs.push(z);
    return { xs, zs, step };
  }, [viewMinX, viewMinZ, viewSpan]);

  function clientToWorld(clientX: number, clientY: number) {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    const rx = (clientX - rect.left) / rect.width;
    const rz = (clientY - rect.top) / rect.height;
    return {
      x: Math.round(viewMinX + rx * viewSpan),
      z: Math.round(viewMinZ + rz * viewSpan),
    };
  }

  async function handleCanvasClick(e: React.MouseEvent<SVGSVGElement>) {
    if (!placingId) return;
    const target = buildings.find((b) => b.id === placingId);
    if (!target) return;
    const coords = clientToWorld(e.clientX, e.clientY);
    if (!coords) return;

    const res = await fetch(`/api/colonies/${colonyId}/buildings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: target.id,
        buildingType: target.buildingType,
        displayName: target.displayName,
        level: target.level,
        styleOverride: target.styleOverride,
        x: coords.x,
        y: target.y ?? 64,
        z: coords.z,
        notes: target.notes,
        source: target.source,
      }),
    });
    if (res.ok) {
      setPlacingId(null);
      setSelectedId(target.id);
      await onRefresh();
    }
  }

  function handlePointerDown(e: React.PointerEvent<SVGSVGElement>) {
    if (placingId) return;
    setDragging({
      startX: e.clientX,
      startY: e.clientY,
      origDx: pan.dx,
      origDz: pan.dz,
    });
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!dragging || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const scale = viewSpan / rect.width;
    setPan({
      dx: dragging.origDx - (e.clientX - dragging.startX) * scale,
      dz: dragging.origDz - (e.clientY - dragging.startY) * scale,
    });
  }

  const markerSize = Math.max(4, viewSpan * 0.032);

  return (
    <PixelPanel
      title="2D Interactive Colony Map (X / Z)"
      subtitle="Chunk-aligned map plotted from NBT coordinates or manual placement. Drag to pan, zoom to inspect."
      headerRight={
        <div className="flex flex-wrap items-center gap-1.5">
          <PixelButton
            size="sm"
            variant="stone"
            onClick={() => setZoom((z) => Math.min(5, +(z * 1.35).toFixed(2)))}
          >
            Zoom +
          </PixelButton>
          <PixelButton
            size="sm"
            variant="stone"
            onClick={() => setZoom((z) => Math.max(0.35, +(z / 1.35).toFixed(2)))}
          >
            Zoom -
          </PixelButton>
          <PixelButton
            size="sm"
            variant="copper"
            onClick={() => {
              setZoom(1);
              setPan({ dx: 0, dz: 0 });
            }}
          >
            Reset View
          </PixelButton>
        </div>
      }
    >
      <div className="grid gap-4 p-4 lg:grid-cols-3">
        {/* Map Canvas */}
        <div className="lg:col-span-2">
          {placingId && (
            <div className="mb-2 flex items-center justify-between border-2 border-[#e6b83c] bg-[#332912] px-3 py-2 text-xs text-[#fae087]">
              <span>
                Click anywhere on the map grid to place{" "}
                <strong>
                  {metaMap.get(
                    buildings.find((b) => b.id === placingId)?.buildingType || ""
                  )?.name || "building"}
                </strong>
                .
              </span>
              <button
                type="button"
                onClick={() => setPlacingId(null)}
                className="font-pixel text-[10px] underline"
              >
                Cancel
              </button>
            </div>
          )}

          <div className="pixel-slot relative overflow-hidden bg-[#0c1118]">
            {/* Compass Badge */}
            <div className="pointer-events-none absolute top-2 left-2 z-10 border border-[#2d364c] bg-[#0e1118]/90 px-2 py-1 font-pixel text-[10px] text-[#f7d665]">
              N (-Z) ↑ · Grid: {gridLines.step} blocks
            </div>

            <svg
              ref={svgRef}
              viewBox={`${viewMinX} ${viewMinZ} ${viewSpan} ${viewSpan}`}
              className={`aspect-square max-h-[460px] w-full select-none ${
                placingId
                  ? "cursor-crosshair"
                  : dragging
                    ? "cursor-grabbing"
                    : "cursor-grab"
              }`}
              onClick={handleCanvasClick}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={() => setDragging(null)}
              onPointerLeave={() => setDragging(null)}
            >
              {/* Chunk Grid */}
              {gridLines.xs.map((x) => (
                <line
                  key={`gx-${x}`}
                  x1={x}
                  y1={viewMinZ}
                  x2={x}
                  y2={viewMinZ + viewSpan}
                  stroke={x === 0 ? "#3c4a6b" : "#1c2436"}
                  strokeWidth={viewSpan * 0.002}
                />
              ))}
              {gridLines.zs.map((z) => (
                <line
                  key={`gz-${z}`}
                  x1={viewMinX}
                  y1={z}
                  x2={viewMinX + viewSpan}
                  y2={z}
                  stroke={z === 0 ? "#3c4a6b" : "#1c2436"}
                  strokeWidth={viewSpan * 0.002}
                />
              ))}

              {/* Building Markers */}
              {placed.map((b) => {
                const meta = metaMap.get(b.buildingType);
                const isLogisticsNode =
                  b.buildingType === "postbox" || b.buildingType === "stash";
                const palette = isLogisticsNode
                  ? GROUP_COLORS["Postbox / Stash"]
                  : GROUP_COLORS[meta?.group || "Other"] || GROUP_COLORS.Other;
                const isSelected = b.id === selectedId;
                const x = b.x as number;
                const z = b.z as number;
                const baseSize = isLogisticsNode ? markerSize * 0.8 : markerSize;
                const s = isSelected ? baseSize * 1.25 : baseSize;
                const labelBase =
                  b.displayName || meta?.name || b.buildingType;
                const markerLabel = isLogisticsNode
                  ? labelBase.slice(0, 14)
                  : `${labelBase.slice(0, 14)} L${b.level}`;

                return (
                  <g
                    key={b.id}
                    onClick={(ev) => {
                      if (placingId) return;
                      ev.stopPropagation();
                      setSelectedId(b.id);
                    }}
                    style={{ cursor: "pointer" }}
                  >
                    {isLogisticsNode ? (
                      <polygon
                        points={`${x},${z - s * 0.65} ${x + s * 0.65},${z} ${x},${z + s * 0.65} ${x - s * 0.65},${z}`}
                        fill={b.buildingType === "stash" ? "#f59e0b" : palette.fill}
                        stroke={isSelected ? "#ffffff" : "#090b0f"}
                        strokeWidth={viewSpan * 0.0045}
                      />
                    ) : (
                      <rect
                        x={x - s / 2}
                        y={z - s / 2}
                        width={s}
                        height={s}
                        fill={palette.fill}
                        stroke={isSelected ? "#ffffff" : "#090b0f"}
                        strokeWidth={viewSpan * 0.0045}
                      />
                    )}
                    <text
                      x={x}
                      y={z - s * 0.78}
                      textAnchor="middle"
                      fill="#eef2fa"
                      fontSize={Math.max(2.6, viewSpan * 0.022)}
                      fontFamily="monospace"
                      fontWeight="bold"
                    >
                      {markerLabel}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Legend */}
          <div className="mt-2.5 flex flex-wrap gap-2">
            {Object.values(GROUP_COLORS).map((g) => (
              <span
                key={g.label}
                className="inline-flex items-center gap-1.5 text-[10px] text-[#98a3bc]"
              >
                <span
                  className="inline-block h-2.5 w-2.5 border border-[#090b0f]"
                  style={{ backgroundColor: g.fill }}
                />
                {g.label}
              </span>
            ))}
          </div>
        </div>

        {/* Right Side Inspector & Unplaced Queue */}
        <div className="space-y-4">
          <div className="pixel-slot p-3.5">
            <div className="font-pixel text-[10px] uppercase text-[#98a3bc]">
              Selected Building
            </div>
            {selectedBuilding ? (
              <div className="mt-2 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-pixel text-sm text-[#f7d665]">
                    {selectedBuilding.displayName ||
                      selectedMeta?.name ||
                      selectedBuilding.buildingType}
                  </span>
                  <PixelBadge tone="emerald">
                    Lv {selectedBuilding.level}
                  </PixelBadge>
                </div>
                <p className="font-mono-code text-xs text-[#70e6d8]">
                  X: {selectedBuilding.x ?? "—"} · Y: {selectedBuilding.y ?? "—"} ·
                  Z: {selectedBuilding.z ?? "—"}
                </p>
                {selectedBuilding.notes && (
                  <p className="text-xs text-[#b7c2d9]">
                    {selectedBuilding.notes}
                  </p>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  <PixelButton
                    size="sm"
                    variant="stone"
                    onClick={() => setPlacingId(selectedBuilding.id)}
                  >
                    Move on Map
                  </PixelButton>
                  {selectedMeta && (
                    <Link href={`/minecolonies/wiki/${selectedMeta.wikiSlug}`}>
                      <PixelButton size="sm" variant="copper">
                        Wiki →
                      </PixelButton>
                    </Link>
                  )}
                </div>
              </div>
            ) : (
              <p className="mt-2 text-xs text-[#98a3bc]">
                Click any marker on the map to inspect its details, or place unmapped
                buildings below.
              </p>
            )}
          </div>

          <div className="pixel-slot p-3.5">
            <div className="flex items-center justify-between">
              <span className="font-pixel text-[10px] uppercase text-[#98a3bc]">
                Unmapped Buildings ({unplaced.length})
              </span>
            </div>
            {unplaced.length === 0 ? (
              <p className="mt-2 text-xs text-[#6bf0a0]">
                All tracked buildings have coordinates on the map!
              </p>
            ) : (
              <div className="mt-2 max-h-56 space-y-1.5 overflow-y-auto">
                {unplaced.map((b) => {
                  const meta = metaMap.get(b.buildingType);
                  return (
                    <div
                      key={b.id}
                      className="flex items-center justify-between gap-2 border border-[#262d40] bg-[#161a24] px-2.5 py-1.5 text-xs"
                    >
                      <span className="truncate text-[#dce3f2]">
                        {meta?.name || b.buildingType} (Lv {b.level})
                      </span>
                      <button
                        type="button"
                        onClick={() => setPlacingId(b.id)}
                        className="font-pixel text-[10px] text-[#f7d665] hover:underline"
                      >
                        Place →
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </PixelPanel>
  );
}
