"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { PixelPanel } from "@/components/pixel-ui/pixel-panel";
import { PixelButton } from "@/components/pixel-ui/pixel-button";
import { PixelBadge } from "@/components/pixel-ui/pixel-badge";
import type {
  BuildingFootprint,
  ClaimedChunk,
  ColonyBuilding,
  ColonyField,
  ColonyRaidEvent,
  ColonyTerrainMapData,
  ColonyWorkOrder,
} from "@/core/types";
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
  terrainMap?: ColonyTerrainMapData | null;
  workOrders?: ColonyWorkOrder[];
  buildingFootprints?: BuildingFootprint[];
  claimedChunks?: ClaimedChunk[];
  raidHistory?: ColonyRaidEvent[];
  fields?: ColonyField[];
  onRefresh: () => Promise<void>;
}

export function ColonyMap2D({
  colonyId,
  buildings,
  wikiBuildings,
  terrainMap,
  workOrders = [],
  buildingFootprints = [],
  claimedChunks = [],
  raidHistory = [],
  fields = [],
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

  const workOrderByCoord = useMemo(() => {
    const map = new Map<string, ColonyWorkOrder>();
    for (const wo of workOrders) {
      if (wo.x != null && wo.z != null) {
        map.set(`${wo.x},${wo.z}`, wo);
      }
    }
    return map;
  }, [workOrders]);

  const standaloneWorkOrders = useMemo(() => {
    const buildingCoords = new Set(
      placed.map((b) => `${b.x},${b.z}`)
    );
    return workOrders.filter(
      (wo) =>
        wo.x != null &&
        wo.z != null &&
        !buildingCoords.has(`${wo.x},${wo.z}`)
    );
  }, [workOrders, placed]);

  const footprintByCoord = useMemo(() => {
    const map = new Map<string, BuildingFootprint>();
    for (const fp of buildingFootprints) {
      map.set(`${fp.x},${fp.z}`, fp);
    }
    return map;
  }, [buildingFootprints]);

  const claimPerimeterSegments = useMemo(() => {
    if (claimedChunks.length === 0) return [];
    const set = new Set(claimedChunks.map((c) => `${c.cx},${c.cz}`));
    const segs: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    for (const { cx, cz } of claimedChunks) {
      const x0 = cx * 16;
      const z0 = cz * 16;
      const x1 = x0 + 16;
      const z1 = z0 + 16;
      if (!set.has(`${cx},${cz - 1}`)) segs.push({ x1: x0, y1: z0, x2: x1, y2: z0 });
      if (!set.has(`${cx},${cz + 1}`)) segs.push({ x1: x0, y1: z1, x2: x1, y2: z1 });
      if (!set.has(`${cx - 1},${cz}`)) segs.push({ x1: x0, y1: z0, x2: x0, y2: z1 });
      if (!set.has(`${cx + 1},${cz}`)) segs.push({ x1: x1, y1: z0, x2: x1, y2: z1 });
    }
    return segs;
  }, [claimedChunks]);

  const raidSpawns = useMemo(() => {
    const list: Array<{
      x: number;
      z: number;
      raidType: string;
      raiderAmount: number;
      lostCitizens: number;
    }> = [];
    for (const r of raidHistory) {
      for (const s of r.spawns) {
        list.push({
          x: s.x,
          z: s.z,
          raidType: s.raidType || r.raidType,
          raiderAmount: r.raiderAmount,
          lostCitizens: r.lostCitizens,
        });
      }
    }
    return list;
  }, [raidHistory]);

  const bounds = useMemo(() => {
    if (placed.length === 0) {
      if (terrainMap) {
        return {
          cx: Math.round(terrainMap.minX + terrainMap.width / 2),
          cz: Math.round(terrainMap.minZ + terrainMap.height / 2),
          span: Math.max(terrainMap.width, terrainMap.height),
        };
      }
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
  }, [placed, terrainMap]);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ dx: 0, dz: 0 });
  const [showTerrain, setShowTerrain] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [showFootprints, setShowFootprints] = useState(true);
  const [showClaims, setShowClaims] = useState(true);
  const [showRaids, setShowRaids] = useState(true);
  const [terrainOpacity, setTerrainOpacity] = useState(0.9);
  const [hoverCoords, setHoverCoords] = useState<{ x: number; z: number } | null>(
    null
  );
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

  // Compute chunk grid lines (plus 1-block grid when zoomed closely!)
  const gridLines = useMemo(() => {
    const step = viewSpan <= 44 ? 1 : viewSpan > 320 ? 32 : 16;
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
      x: Math.floor(viewMinX + rx * viewSpan),
      z: Math.floor(viewMinZ + rz * viewSpan),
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
    const world = clientToWorld(e.clientX, e.clientY);
    setHoverCoords(world);

    if (!dragging || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const scale = viewSpan / rect.width;
    setPan({
      dx: dragging.origDx - (e.clientX - dragging.startX) * scale,
      dz: dragging.origDz - (e.clientY - dragging.startY) * scale,
    });
  }

  const markerSize = Math.max(2.2, Math.min(viewSpan * 0.032, 9));

  return (
    <PixelPanel
      title="2D Interactive Colony Map (X / Z)"
      subtitle="Chunk & block-aligned map with optional real Minecraft terrain blocks (.mca) underneath your colony buildings."
      headerRight={
        <div className="flex flex-wrap items-center gap-1.5">
          {terrainMap && (
            <PixelButton
              size="sm"
              variant={showTerrain ? "emerald" : "stone"}
              onClick={() => setShowTerrain((v) => !v)}
            >
              {showTerrain ? "Blocks: ON" : "Blocks: OFF"}
            </PixelButton>
          )}
          {buildingFootprints.length > 0 && (
            <PixelButton
              size="sm"
              variant={showFootprints ? "gold" : "stone"}
              onClick={() => setShowFootprints((v) => !v)}
            >
              {showFootprints ? "Footprints: ON" : "Footprints: OFF"}
            </PixelButton>
          )}
          {claimedChunks.length > 0 && (
            <PixelButton
              size="sm"
              variant={showClaims ? "copper" : "stone"}
              onClick={() => setShowClaims((v) => !v)}
            >
              {showClaims ? `Claims (${claimedChunks.length})` : "Claims: OFF"}
            </PixelButton>
          )}
          {raidSpawns.length > 0 && (
            <PixelButton
              size="sm"
              variant={showRaids ? "danger" : "stone"}
              onClick={() => setShowRaids((v) => !v)}
            >
              {showRaids ? `Raids (${raidSpawns.length})` : "Raids: OFF"}
            </PixelButton>
          )}
          <PixelButton
            size="sm"
            variant={showGrid ? "stone" : "oak"}
            onClick={() => setShowGrid((v) => !v)}
          >
            {showGrid ? "Grid: ON" : "Grid: OFF"}
          </PixelButton>
          <PixelButton
            size="sm"
            variant="stone"
            onClick={() => setZoom((z) => Math.min(14, +(z * 1.4).toFixed(2)))}
          >
            Zoom +
          </PixelButton>
          <PixelButton
            size="sm"
            variant="stone"
            onClick={() => setZoom((z) => Math.max(0.35, +(z / 1.4).toFixed(2)))}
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
          {terrainMap && showTerrain && (
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#98a3bc]">
              <span>
                Terrain Blocks active ({terrainMap.width}×{terrainMap.height} blocks,
                1px = 1 block — zoom in to inspect individual blocks)
              </span>
              <label className="flex items-center gap-2">
                <span className="font-pixel text-[10px]">Opacity</span>
                <input
                  type="range"
                  min={0.3}
                  max={1}
                  step={0.05}
                  value={terrainOpacity}
                  onChange={(e) => setTerrainOpacity(Number(e.target.value))}
                  className="w-24 accent-[#2ec26b]"
                />
              </label>
            </div>
          )}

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
              N (-Z) ↑ · Grid: {gridLines.step} block{gridLines.step === 1 ? "" : "s"}
            </div>

            {/* Live World Coordinates Badge */}
            {hoverCoords && (
              <div className="pointer-events-none absolute top-2 right-2 z-10 border border-[#2d364c] bg-[#0e1118]/90 px-2 py-1 font-mono-code text-[11px] text-[#70e6d8]">
                X: {hoverCoords.x} · Z: {hoverCoords.z}
              </div>
            )}

            <svg
              ref={svgRef}
              viewBox={`${viewMinX} ${viewMinZ} ${viewSpan} ${viewSpan}`}
              className={`aspect-square max-h-[500px] w-full select-none ${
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
              onPointerLeave={() => {
                setDragging(null);
                setHoverCoords(null);
              }}
            >
              {/* Rendered Real Minecraft Terrain Blocks (1px = 1 block) */}
              {terrainMap && showTerrain && (
                <image
                  href={terrainMap.imageDataUrl}
                  x={terrainMap.minX}
                  y={terrainMap.minZ}
                  width={terrainMap.width}
                  height={terrainMap.height}
                  preserveAspectRatio="none"
                  opacity={terrainOpacity}
                  style={{ imageRendering: "pixelated" }}
                />
              )}

              {/* Colony Claimed Chunks & Exact Outer Border */}
              {showClaims && claimedChunks.length > 0 && (
                <g pointerEvents="none">
                  {claimedChunks.map((ch) => (
                    <rect
                      key={`cl-${ch.cx}-${ch.cz}`}
                      x={ch.cx * 16}
                      y={ch.cz * 16}
                      width={16}
                      height={16}
                      fill="rgba(46, 194, 107, 0.08)"
                    />
                  ))}
                  {claimPerimeterSegments.map((seg, i) => (
                    <line
                      key={`cseg-${i}`}
                      x1={seg.x1}
                      y1={seg.y1}
                      x2={seg.x2}
                      y2={seg.y2}
                      stroke="#2ec26b"
                      strokeWidth={Math.max(0.5, viewSpan * 0.006)}
                    />
                  ))}
                </g>
              )}

              {/* Farm Fields Overlay */}
              {showFootprints && fields.length > 0 && (
                <g pointerEvents="none">
                  {fields.map((f, idx) => {
                    const fx0 = f.x - f.radius[3];
                    const fz0 = f.z - f.radius[0];
                    const fw = f.radius[3] + f.radius[1] + 1;
                    const fh = f.radius[0] + f.radius[2] + 1;
                    return (
                      <g key={`field-${idx}`}>
                        <rect
                          x={fx0}
                          y={fz0}
                          width={fw}
                          height={fh}
                          fill="rgba(166, 206, 62, 0.22)"
                          stroke="#a6ce3e"
                          strokeWidth={Math.max(0.35, viewSpan * 0.004)}
                          strokeDasharray={`${viewSpan * 0.008} ${viewSpan * 0.005}`}
                        />
                        <text
                          x={f.x + 0.5}
                          y={f.z + 0.5}
                          textAnchor="middle"
                          fill="#dff79e"
                          stroke="#090b0f"
                          strokeWidth={Math.max(0.3, viewSpan * 0.0045)}
                          paintOrder="stroke"
                          fontSize={Math.max(1.4, viewSpan * 0.018)}
                          fontFamily="monospace"
                        >
                          {f.crop}
                        </text>
                      </g>
                    );
                  })}
                </g>
              )}

              {/* Real Building Footprints (corner1..corner2) */}
              {showFootprints && buildingFootprints.length > 0 && (
                <g>
                  {placed.map((b) => {
                    const fp = footprintByCoord.get(`${b.x},${b.z}`);
                    if (!fp) return null;
                    const meta = metaMap.get(b.buildingType);
                    const palette =
                      GROUP_COLORS[meta?.group || "Other"] || GROUP_COLORS.Other;
                    const isSelected = b.id === selectedId;
                    return (
                      <rect
                        key={`fp-${b.id}`}
                        x={fp.minX}
                        y={fp.minZ}
                        width={fp.maxX - fp.minX + 1}
                        height={fp.maxZ - fp.minZ + 1}
                        fill={palette.fill}
                        fillOpacity={isSelected ? 0.36 : 0.2}
                        stroke={isSelected ? "#ffffff" : palette.fill}
                        strokeWidth={
                          isSelected
                            ? Math.max(0.5, viewSpan * 0.006)
                            : Math.max(0.3, viewSpan * 0.0038)
                        }
                        strokeDasharray={
                          fp.isBuilt
                            ? undefined
                            : `${viewSpan * 0.01} ${viewSpan * 0.006}`
                        }
                        style={{ cursor: "pointer" }}
                        onClick={(ev) => {
                          if (placingId) return;
                          ev.stopPropagation();
                          setSelectedId(b.id);
                        }}
                      />
                    );
                  })}
                </g>
              )}

              {/* Chunk / Block Grid */}
              {showGrid && (
                <g>
                  {gridLines.xs.map((x) => {
                    const isChunkEdge = x % 16 === 0;
                    return (
                      <line
                        key={`gx-${x}`}
                        x1={x}
                        y1={viewMinZ}
                        x2={x}
                        y2={viewMinZ + viewSpan}
                        stroke={
                          x === 0
                            ? "rgba(230,184,60,0.45)"
                            : isChunkEdge
                              ? terrainMap && showTerrain
                                ? "rgba(255,255,255,0.2)"
                                : "#222c42"
                              : "rgba(255,255,255,0.1)"
                        }
                        strokeWidth={
                          isChunkEdge ? viewSpan * 0.0022 : viewSpan * 0.001
                        }
                      />
                    );
                  })}
                  {gridLines.zs.map((z) => {
                    const isChunkEdge = z % 16 === 0;
                    return (
                      <line
                        key={`gz-${z}`}
                        x1={viewMinX}
                        y1={z}
                        x2={viewMinX + viewSpan}
                        y2={z}
                        stroke={
                          z === 0
                            ? "rgba(230,184,60,0.45)"
                            : isChunkEdge
                              ? terrainMap && showTerrain
                                ? "rgba(255,255,255,0.2)"
                                : "#222c42"
                              : "rgba(255,255,255,0.1)"
                        }
                        strokeWidth={
                          isChunkEdge ? viewSpan * 0.0022 : viewSpan * 0.001
                        }
                      />
                    );
                  })}
                </g>
              )}

              {/* Building Markers */}
              {placed.map((b) => {
                const meta = metaMap.get(b.buildingType);
                const isLogisticsNode =
                  b.buildingType === "postbox" || b.buildingType === "stash";
                const palette = isLogisticsNode
                  ? GROUP_COLORS["Postbox / Stash"]
                  : GROUP_COLORS[meta?.group || "Other"] || GROUP_COLORS.Other;
                const isSelected = b.id === selectedId;
                const activeWo = workOrderByCoord.get(`${b.x},${b.z}`);
                const x = (b.x as number) + 0.5;
                const z = (b.z as number) + 0.5;
                const baseSize = isLogisticsNode ? markerSize * 0.8 : markerSize;
                const s = isSelected ? baseSize * 1.25 : baseSize;
                const labelBase =
                  b.displayName || meta?.name || b.buildingType;
                const markerLabel = isLogisticsNode
                  ? labelBase.slice(0, 14)
                  : activeWo
                    ? `${labelBase.slice(0, 12)} ${
                        activeWo.action === "upgrade"
                          ? `L${b.level}→${activeWo.targetLevel}`
                          : activeWo.action === "repair"
                            ? "REP"
                            : activeWo.action === "remove"
                              ? "DEL"
                              : `→L${activeWo.targetLevel}`
                      }`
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
                    {activeWo && (
                      <rect
                        x={x - s * 0.85}
                        y={z - s * 0.85}
                        width={s * 1.7}
                        height={s * 1.7}
                        fill="none"
                        stroke={
                          activeWo.claimedByBuilder ? "#f7d665" : "#fb923c"
                        }
                        strokeWidth={viewSpan * 0.0055}
                        strokeDasharray={`${viewSpan * 0.012} ${viewSpan * 0.008}`}
                      />
                    )}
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
                      fill="#ffffff"
                      stroke="#090b0f"
                      strokeWidth={Math.max(0.35, viewSpan * 0.0055)}
                      paintOrder="stroke"
                      fontSize={Math.max(1.6, viewSpan * 0.022)}
                      fontFamily="monospace"
                      fontWeight="bold"
                    >
                      {markerLabel}
                    </text>
                  </g>
                );
              })}

              {/* Standalone Work Orders (Decorations / New Sites without a Building marker yet) */}
              {standaloneWorkOrders.map((wo) => {
                const x = (wo.x as number) + 0.5;
                const z = (wo.z as number) + 0.5;
                const s = markerSize * 0.9;
                return (
                  <g key={`wo-${wo.id}`}>
                    <rect
                      x={x - s / 2}
                      y={z - s / 2}
                      width={s}
                      height={s}
                      fill="rgba(247, 214, 101, 0.25)"
                      stroke="#f7d665"
                      strokeWidth={viewSpan * 0.005}
                      strokeDasharray={`${viewSpan * 0.01} ${viewSpan * 0.006}`}
                    />
                    <text
                      x={x}
                      y={z - s * 0.78}
                      textAnchor="middle"
                      fill="#f7d665"
                      stroke="#090b0f"
                      strokeWidth={Math.max(0.35, viewSpan * 0.0055)}
                      paintOrder="stroke"
                      fontSize={Math.max(1.5, viewSpan * 0.02)}
                      fontFamily="monospace"
                      fontWeight="bold"
                    >
                      {wo.displayName.slice(0, 14)} ({wo.action.toUpperCase()})
                    </text>
                  </g>
                );
              })}
              {/* Past Raid Spawn Markers */}
              {showRaids && raidSpawns.length > 0 && (
                <g pointerEvents="none">
                  {raidSpawns.map((rs, idx) => {
                    const rSize = Math.max(2.4, viewSpan * 0.02);
                    return (
                      <g key={`raid-${idx}`}>
                        <circle
                          cx={rs.x + 0.5}
                          cy={rs.z + 0.5}
                          r={rSize * 0.8}
                          fill="rgba(217, 76, 76, 0.25)"
                          stroke="#d94c4c"
                          strokeWidth={viewSpan * 0.0045}
                        />
                        <line
                          x1={rs.x + 0.5 - rSize * 0.55}
                          y1={rs.z + 0.5 - rSize * 0.55}
                          x2={rs.x + 0.5 + rSize * 0.55}
                          y2={rs.z + 0.5 + rSize * 0.55}
                          stroke="#ff6b6b"
                          strokeWidth={viewSpan * 0.0055}
                        />
                        <line
                          x1={rs.x + 0.5 + rSize * 0.55}
                          y1={rs.z + 0.5 - rSize * 0.55}
                          x2={rs.x + 0.5 - rSize * 0.55}
                          y2={rs.z + 0.5 + rSize * 0.55}
                          stroke="#ff6b6b"
                          strokeWidth={viewSpan * 0.0055}
                        />
                        <text
                          x={rs.x + 0.5}
                          y={rs.z + 0.5 - rSize}
                          textAnchor="middle"
                          fill="#ff9393"
                          stroke="#090b0f"
                          strokeWidth={Math.max(0.35, viewSpan * 0.005)}
                          paintOrder="stroke"
                          fontSize={Math.max(1.5, viewSpan * 0.019)}
                          fontFamily="monospace"
                          fontWeight="bold"
                        >
                          RAID ({rs.raiderAmount})
                        </text>
                      </g>
                    );
                  })}
                </g>
              )}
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
                {selectedBuilding.x != null &&
                  selectedBuilding.z != null &&
                  workOrderByCoord.get(
                    `${selectedBuilding.x},${selectedBuilding.z}`
                  ) && (() => {
                    const wo = workOrderByCoord.get(
                      `${selectedBuilding.x},${selectedBuilding.z}`
                    )!;
                    return (
                      <div className="border-2 border-[#e6b83c] bg-[#2e2612] px-2.5 py-1.5 text-xs text-[#fae087]">
                        <strong>
                          {wo.action === "upgrade"
                            ? `Upgrading Lv ${wo.currentLevel} → ${wo.targetLevel}`
                            : wo.action === "build"
                              ? `Building Lv ${wo.targetLevel}`
                              : wo.action === "repair"
                                ? "Repairing"
                                : "Removing"}
                        </strong>{" "}
                        · {wo.claimedByBuilder ? "Builder assigned" : "Queued"}
                      </div>
                    );
                  })()}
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
