import { gunzipSync, unzlibSync } from "fflate";
import {
  getBlockColor,
  isIgnoredSurfaceBlock,
  isWaterBlock,
  shadeColor,
  type RGB,
} from "./block-colors";

export interface RegionCoord {
  rx: number;
  rz: number;
  filename: string;
}

export interface TerrainBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface RenderedTerrainResult {
  minX: number;
  minZ: number;
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
  chunksParsed: number;
  blocksRendered: number;
  sourceFiles: string[];
}

export interface ColonyTerrainMap {
  minX: number;
  minZ: number;
  width: number;
  height: number;
  imageDataUrl: string;
  sourceFiles: string[];
  chunksParsed: number;
  renderedAt: string;
}

/**
 * Given colony building coordinates, computes the exact Minecraft Anvil region files
 * (`world/region/r.<rx>.<rz>.mca`) covering the colony plus a margin in blocks.
 */
export function computeRequiredRegionFiles(
  coords: Array<{ x?: number | null; z?: number | null }>,
  marginBlocks = 96
): { regions: RegionCoord[]; bounds: TerrainBounds | null } {
  const placed = coords.filter(
    (c): c is { x: number; z: number } => c.x != null && c.z != null
  );
  if (placed.length === 0) {
    return { regions: [], bounds: null };
  }

  const minX = Math.min(...placed.map((p) => p.x)) - marginBlocks;
  const maxX = Math.max(...placed.map((p) => p.x)) + marginBlocks;
  const minZ = Math.min(...placed.map((p) => p.z)) - marginBlocks;
  const maxZ = Math.max(...placed.map((p) => p.z)) + marginBlocks;

  const minRx = Math.floor(minX / 512);
  const maxRx = Math.floor(maxX / 512);
  const minRz = Math.floor(minZ / 512);
  const maxRz = Math.floor(maxZ / 512);

  const regions: RegionCoord[] = [];
  for (let rx = minRx; rx <= maxRx; rx++) {
    for (let rz = minRz; rz <= maxRz; rz++) {
      regions.push({ rx, rz, filename: `r.${rx}.${rz}.mca` });
    }
  }

  // Clamp total render width/height to 768x768 blocks centered on colony so PNG stays crisp & lightweight
  const MAX_SPAN = 768;
  const cx = Math.round((minX + maxX) / 2);
  const cz = Math.round((minZ + maxZ) / 2);
  const halfW = Math.min(Math.ceil((maxX - minX) / 2), MAX_SPAN / 2);
  const halfH = Math.min(Math.ceil((maxZ - minZ) / 2), MAX_SPAN / 2);

  // Align bounds to 16-block chunk boundaries
  const alignedMinX = Math.floor((cx - halfW) / 16) * 16;
  const alignedMaxX = Math.ceil((cx + halfW) / 16) * 16 - 1;
  const alignedMinZ = Math.floor((cz - halfH) / 16) * 16;
  const alignedMaxZ = Math.ceil((cz + halfH) / 16) * 16 - 1;

  return {
    regions,
    bounds: {
      minX: alignedMinX,
      maxX: alignedMaxX,
      minZ: alignedMinZ,
      maxZ: alignedMaxZ,
    },
  };
}

export function parseRegionCoordsFromFilename(
  filename: string
): { rx: number; rz: number } | null {
  const m = filename.match(/r\.(-?\d+)\.(-?\d+)\.mca$/i);
  if (!m) return null;
  return { rx: Number(m[1]), rz: Number(m[2]) };
}

// =============================================================================
// Lightweight Browser-Compatible Binary NBT Reader (All 12 Java Edition NBT Tags)
// =============================================================================
class NbtReader {
  private view: DataView;
  private bytes: Uint8Array;
  private offset = 0;
  private decoder = new TextDecoder("utf-8");

  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  private readU8(): number {
    return this.bytes[this.offset++];
  }

  private readI8(): number {
    const v = this.view.getInt8(this.offset);
    this.offset += 1;
    return v;
  }

  private readI16(): number {
    const v = this.view.getInt16(this.offset, false);
    this.offset += 2;
    return v;
  }

  private readU16(): number {
    const v = this.view.getUint16(this.offset, false);
    this.offset += 2;
    return v;
  }

  private readI32(): number {
    const v = this.view.getInt32(this.offset, false);
    this.offset += 4;
    return v;
  }

  private readU64(): bigint {
    const v = this.view.getBigUint64(this.offset, false);
    this.offset += 8;
    return v;
  }

  private readString(): string {
    const len = this.readU16();
    const slice = this.bytes.subarray(this.offset, this.offset + len);
    this.offset += len;
    return this.decoder.decode(slice);
  }

  private readTagPayload(tagType: number): unknown {
    switch (tagType) {
      case 1: // Byte
        return this.readI8();
      case 2: // Short
        return this.readI16();
      case 3: // Int
        return this.readI32();
      case 4: // Long
        return this.readU64();
      case 5: {
        // Float
        const v = this.view.getFloat32(this.offset, false);
        this.offset += 4;
        return v;
      }
      case 6: {
        // Double
        const v = this.view.getFloat64(this.offset, false);
        this.offset += 8;
        return v;
      }
      case 7: {
        // ByteArray
        const len = this.readI32();
        const arr = this.bytes.subarray(this.offset, this.offset + len);
        this.offset += len;
        return arr;
      }
      case 8: // String
        return this.readString();
      case 9: {
        // List
        const childType = this.readU8();
        const len = this.readI32();
        const list: unknown[] = new Array(Math.max(0, len));
        for (let i = 0; i < len; i++) {
          list[i] = this.readTagPayload(childType);
        }
        return list;
      }
      case 10: {
        // Compound
        const obj: Record<string, unknown> = {};
        while (this.offset < this.bytes.length) {
          const childType = this.readU8();
          if (childType === 0) break;
          const name = this.readString();
          obj[name] = this.readTagPayload(childType);
        }
        return obj;
      }
      case 11: {
        // IntArray
        const len = this.readI32();
        const arr = new Int32Array(Math.max(0, len));
        for (let i = 0; i < len; i++) arr[i] = this.readI32();
        return arr;
      }
      case 12: {
        // LongArray (unsigned 64-bit BigInts for clean bit-shifting)
        const len = this.readI32();
        const arr: bigint[] = new Array(Math.max(0, len));
        for (let i = 0; i < len; i++) arr[i] = this.readU64();
        return arr;
      }
      default:
        throw new Error(`Unsupported NBT tag type: ${tagType}`);
    }
  }

  parseRoot(): Record<string, unknown> {
    const rootType = this.readU8();
    if (rootType !== 10) {
      throw new Error(`Expected root Compound tag (10), got ${rootType}`);
    }
    this.readString(); // root name
    return this.readTagPayload(10) as Record<string, unknown>;
  }
}

interface ParsedSection {
  y: number;
  palette: string[];
  data: bigint[] | null;
  bitsPerEntry: number;
  entriesPerLong: number;
  mask: bigint;
}

function extractChunkSections(root: Record<string, unknown>): ParsedSection[] {
  // 1.18+ stores `sections` at root; 1.16-1.17 stores `Level.Sections`
  const level = (root.Level as Record<string, unknown> | undefined) ?? root;
  const rawSections = (level.sections ?? level.Sections) as
    | Array<Record<string, unknown>>
    | undefined;
  if (!Array.isArray(rawSections)) return [];

  const parsed: ParsedSection[] = [];
  for (const sec of rawSections) {
    const y = Number(sec.Y);
    if (!Number.isFinite(y)) continue;

    // 1.18+ `block_states.palette` + `block_states.data` OR 1.16 `Palette` + `BlockStates`
    const blockStates = sec.block_states as Record<string, unknown> | undefined;
    const rawPalette = (blockStates?.palette ?? sec.Palette) as
      | Array<Record<string, unknown>>
      | undefined;
    if (!Array.isArray(rawPalette) || rawPalette.length === 0) continue;

    const palette = rawPalette.map((entry) =>
      String(entry?.Name ?? "minecraft:air")
    );
    const rawData = (blockStates?.data ?? sec.BlockStates) as
      | bigint[]
      | undefined;

    const bitsPerEntry = Math.max(4, Math.ceil(Math.log2(palette.length)));
    const entriesPerLong = Math.floor(64 / bitsPerEntry);
    const mask = (BigInt(1) << BigInt(bitsPerEntry)) - BigInt(1);

    parsed.push({
      y,
      palette,
      data: Array.isArray(rawData) && rawData.length > 0 ? rawData : null,
      bitsPerEntry,
      entriesPerLong,
      mask,
    });
  }

  // Sort top-down so we find the highest surface block first!
  parsed.sort((a, b) => b.y - a.y);
  return parsed;
}

function getSectionBlockName(
  sec: ParsedSection,
  lx: number,
  ly: number,
  lz: number
): string {
  if (sec.palette.length === 1 || !sec.data) {
    return sec.palette[0] || "minecraft:air";
  }
  const idx = (ly << 8) | (lz << 4) | lx;
  const longIdx = Math.floor(idx / sec.entriesPerLong);
  if (longIdx >= sec.data.length) return "minecraft:air";
  const bitOffset = BigInt((idx % sec.entriesPerLong) * sec.bitsPerEntry);
  const paletteIdx = Number((sec.data[longIdx] >> bitOffset) & sec.mask);
  return sec.palette[paletteIdx] || "minecraft:air";
}

export interface AnvilChunkLocation {
  localCx: number;
  localCz: number;
  worldMinX: number;
  worldMinZ: number;
  byteOffset: number;
  byteLength: number;
}

export interface CoalescedByteRange {
  start: number;
  length: number;
  chunks: Array<{
    worldMinX: number;
    worldMinZ: number;
    relativeOffset: number;
    byteLength: number;
  }>;
}

export interface SparseAnvilChunk {
  worldMinX: number;
  worldMinZ: number;
  sectorBytes: Uint8Array;
}

/**
 * Parses the 4,096-byte Anvil region header (location table) and returns ONLY the
 * byte ranges of chunks that overlap `bounds`. This allows SFTP to skip 80-95% of
 * each `.mca` file instead of downloading the entire region.
 */
export function parseAnvilLocationHeader(
  headerBytes: Uint8Array,
  rx: number,
  rz: number,
  bounds: TerrainBounds,
  fileSizeBytes?: number
): AnvilChunkLocation[] {
  if (headerBytes.byteLength < 4096) return [];

  const headerView = new DataView(
    headerBytes.buffer,
    headerBytes.byteOffset,
    headerBytes.byteLength
  );
  const regionBaseChunkX = rx * 32;
  const regionBaseChunkZ = rz * 32;
  const locations: AnvilChunkLocation[] = [];

  for (let localCz = 0; localCz < 32; localCz++) {
    const worldMinZ = (regionBaseChunkZ + localCz) * 16;
    const worldMaxZ = worldMinZ + 15;
    if (worldMaxZ < bounds.minZ || worldMinZ > bounds.maxZ) continue;

    for (let localCx = 0; localCx < 32; localCx++) {
      const worldMinX = (regionBaseChunkX + localCx) * 16;
      const worldMaxX = worldMinX + 15;
      if (worldMaxX < bounds.minX || worldMinX > bounds.maxX) continue;

      const headerIdx = (localCx + localCz * 32) * 4;
      const loc = headerView.getUint32(headerIdx, false);
      const sectorOffset = (loc >>> 8) * 4096;
      const sectorCount = loc & 0xff;
      if (sectorOffset < 8192 || sectorCount === 0) continue;

      const rawLength = sectorCount * 4096;
      if (fileSizeBytes != null && sectorOffset + 5 > fileSizeBytes) continue;
      const byteLength =
        fileSizeBytes != null
          ? Math.min(rawLength, fileSizeBytes - sectorOffset)
          : rawLength;
      if (byteLength < 5) continue;

      locations.push({
        localCx,
        localCz,
        worldMinX,
        worldMinZ,
        byteOffset: sectorOffset,
        byteLength,
      });
    }
  }

  return locations;
}

/**
 * Merges nearby chunk byte ranges into larger contiguous reads to minimize SFTP
 * round-trips while still skipping large unused regions of the `.mca` file.
 */
export function coalesceChunkByteRanges(
  locations: AnvilChunkLocation[],
  maxGapBytes = 32 * 1024,
  maxMergedBytes = 512 * 1024
): CoalescedByteRange[] {
  if (locations.length === 0) return [];
  const sorted = [...locations].sort((a, b) => a.byteOffset - b.byteOffset);

  const merged: CoalescedByteRange[] = [];
  let currentStart = sorted[0].byteOffset;
  let currentEnd = sorted[0].byteOffset + sorted[0].byteLength;
  let currentItems: CoalescedByteRange["chunks"] = [
    {
      worldMinX: sorted[0].worldMinX,
      worldMinZ: sorted[0].worldMinZ,
      relativeOffset: 0,
      byteLength: sorted[0].byteLength,
    },
  ];

  for (let i = 1; i < sorted.length; i++) {
    const item = sorted[i];
    const itemEnd = item.byteOffset + item.byteLength;
    const gap = item.byteOffset - currentEnd;
    const proposedLen = Math.max(currentEnd, itemEnd) - currentStart;

    if (gap <= maxGapBytes && proposedLen <= maxMergedBytes) {
      currentItems.push({
        worldMinX: item.worldMinX,
        worldMinZ: item.worldMinZ,
        relativeOffset: item.byteOffset - currentStart,
        byteLength: item.byteLength,
      });
      currentEnd = Math.max(currentEnd, itemEnd);
    } else {
      merged.push({
        start: currentStart,
        length: currentEnd - currentStart,
        chunks: currentItems,
      });
      currentStart = item.byteOffset;
      currentEnd = itemEnd;
      currentItems = [
        {
          worldMinX: item.worldMinX,
          worldMinZ: item.worldMinZ,
          relativeOffset: 0,
          byteLength: item.byteLength,
        },
      ];
    }
  }

  merged.push({
    start: currentStart,
    length: currentEnd - currentStart,
    chunks: currentItems,
  });

  return merged;
}

/**
 * Renders pre-extracted sparse Anvil chunk sector buffers into a height-shaded
 * top-down RGBA terrain image (1 pixel = 1 block).
 */
export function renderSparseChunksToRgba(
  chunks: SparseAnvilChunk[],
  bounds: TerrainBounds,
  sourceFiles: string[]
): RenderedTerrainResult {
  const width = bounds.maxX - bounds.minX + 1;
  const height = bounds.maxZ - bounds.minZ + 1;
  if (width <= 0 || height <= 0 || width > 2048 || height > 2048) {
    throw new Error(`Invalid terrain bounds (${width}x${height}).`);
  }

  const totalPixels = width * height;
  const surfaceHeights = new Int16Array(totalPixels);
  surfaceHeights.fill(-32768);
  const baseColors = new Uint8Array(totalPixels * 3);
  const hasBlock = new Uint8Array(totalPixels);
  const waterDepth = new Uint8Array(totalPixels);

  let chunksParsed = 0;
  let blocksRendered = 0;

  for (const chunk of chunks) {
    const { worldMinX, worldMinZ, sectorBytes } = chunk;
    if (sectorBytes.byteLength < 5) continue;

    const view = new DataView(
      sectorBytes.buffer,
      sectorBytes.byteOffset,
      sectorBytes.byteLength
    );
    const chunkLen = view.getUint32(0, false);
    const compression = sectorBytes[4];
    const payloadStart = 5;
    const payloadEnd = Math.min(
      sectorBytes.byteLength,
      payloadStart + Math.max(0, chunkLen - 1)
    );
    if (payloadEnd <= payloadStart) continue;

    const compressed = sectorBytes.subarray(payloadStart, payloadEnd);
    let rawNbt: Uint8Array;
    try {
      if (compression === 1) {
        rawNbt = gunzipSync(compressed);
      } else if (compression === 2) {
        rawNbt = unzlibSync(compressed);
      } else if (compression === 3) {
        rawNbt = compressed;
      } else {
        continue;
      }
    } catch {
      continue;
    }

    let root: Record<string, unknown>;
    try {
      root = new NbtReader(rawNbt).parseRoot();
    } catch {
      continue;
    }

    const sections = extractChunkSections(root);
    if (sections.length === 0) continue;
    chunksParsed++;

    for (let lz = 0; lz < 16; lz++) {
      const wz = worldMinZ + lz;
      if (wz < bounds.minZ || wz > bounds.maxZ) continue;
      const py = wz - bounds.minZ;

      for (let lx = 0; lx < 16; lx++) {
        const wx = worldMinX + lx;
        if (wx < bounds.minX || wx > bounds.maxX) continue;
        const px = wx - bounds.minX;
        const pixelIdx = py * width + px;

        let foundWaterTop: number | null = null;
        let depth = 0;

        outer: for (const sec of sections) {
          // Fast-skip all-air single-palette sections
          if (
            sec.palette.length === 1 &&
            isIgnoredSurfaceBlock(sec.palette[0])
          ) {
            continue;
          }
          const baseY = sec.y * 16;
          for (let ly = 15; ly >= 0; ly--) {
            const blockName = getSectionBlockName(sec, lx, ly, lz);
            if (isIgnoredSurfaceBlock(blockName)) continue;

            const wy = baseY + ly;
            if (isWaterBlock(blockName)) {
              if (foundWaterTop === null) foundWaterTop = wy;
              depth++;
              if (depth >= 12) {
                const c = getBlockColor("minecraft:water");
                baseColors[pixelIdx * 3] = c[0];
                baseColors[pixelIdx * 3 + 1] = c[1];
                baseColors[pixelIdx * 3 + 2] = c[2];
                surfaceHeights[pixelIdx] = foundWaterTop;
                waterDepth[pixelIdx] = depth;
                hasBlock[pixelIdx] = 1;
                blocksRendered++;
                break outer;
              }
              continue;
            }

            const c =
              foundWaterTop !== null
                ? getBlockColor("minecraft:water")
                : getBlockColor(blockName);
            baseColors[pixelIdx * 3] = c[0];
            baseColors[pixelIdx * 3 + 1] = c[1];
            baseColors[pixelIdx * 3 + 2] = c[2];
            surfaceHeights[pixelIdx] = foundWaterTop ?? wy;
            waterDepth[pixelIdx] = depth;
            hasBlock[pixelIdx] = 1;
            blocksRendered++;
            break outer;
          }
        }
      }
    }
  }

  // Apply classic Minecraft map height shading (compare each block to north neighbor z-1)
  const rgba = new Uint8ClampedArray(totalPixels * 4);
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      const idx = py * width + px;
      if (!hasBlock[idx]) {
        rgba[idx * 4 + 3] = 0;
        continue;
      }

      const rgb: RGB = [
        baseColors[idx * 3],
        baseColors[idx * 3 + 1],
        baseColors[idx * 3 + 2],
      ];

      let shade = 1.0;
      const wDepth = waterDepth[idx];
      if (wDepth > 0) {
        // Subtle water depth darkening
        shade = Math.max(0.68, 1.08 - wDepth * 0.032);
      } else if (py > 0 && hasBlock[(py - 1) * width + px]) {
        const diff = surfaceHeights[idx] - surfaceHeights[(py - 1) * width + px];
        if (diff > 0) shade = 1.14;
        else if (diff < 0) shade = 0.82;
      }

      const finalRgb = shadeColor(rgb, shade);
      rgba[idx * 4] = finalRgb[0];
      rgba[idx * 4 + 1] = finalRgb[1];
      rgba[idx * 4 + 2] = finalRgb[2];
      rgba[idx * 4 + 3] = 255;
    }
  }

  return {
    minX: bounds.minX,
    minZ: bounds.minZ,
    width,
    height,
    rgba,
    chunksParsed,
    blocksRendered,
    sourceFiles,
  };
}

/**
 * Parses one or more Minecraft Anvil `.mca` region files and renders a top-down
 * height-shaded RGBA pixel buffer (1 pixel = 1 Minecraft block) for `bounds`.
 */
export function renderRegionsToRgba(
  regionFiles: Array<{ filename: string; bytes: Uint8Array }>,
  bounds: TerrainBounds
): RenderedTerrainResult {
  const sourceFiles: string[] = [];
  const sparseChunks: SparseAnvilChunk[] = [];

  for (const file of regionFiles) {
    const regionCoords = parseRegionCoordsFromFilename(file.filename);
    if (!regionCoords) continue;
    if (file.bytes.byteLength < 8192) continue;

    sourceFiles.push(file.filename);
    const locations = parseAnvilLocationHeader(
      file.bytes.subarray(0, 4096),
      regionCoords.rx,
      regionCoords.rz,
      bounds,
      file.bytes.byteLength
    );

    for (const loc of locations) {
      sparseChunks.push({
        worldMinX: loc.worldMinX,
        worldMinZ: loc.worldMinZ,
        sectorBytes: file.bytes.subarray(
          loc.byteOffset,
          loc.byteOffset + loc.byteLength
        ),
      });
    }
  }

  return renderSparseChunksToRgba(sparseChunks, bounds, sourceFiles);
}
