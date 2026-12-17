import { describe, expect, it } from "vitest";
import * as nbt from "prismarine-nbt";
import { deflateSync } from "node:zlib";
import {
  coalesceChunkByteRanges,
  computeRequiredRegionFiles,
  parseAnvilLocationHeader,
  parseRegionCoordsFromFilename,
  renderRegionsToRgba,
  renderSparseChunksToRgba,
} from "./mca-parser";

function buildSingleChunkMca(
  localCx: number,
  localCz: number,
  blockGrid: Array<{ lx: number; ly: number; lz: number; name: string }>
): Uint8Array {
  // Build palette + 4-bit packed LongArray (16 entries per 64-bit long)
  const paletteNames = ["minecraft:air"];
  const indexOf = (name: string) => {
    let idx = paletteNames.indexOf(name);
    if (idx === -1) {
      idx = paletteNames.length;
      paletteNames.push(name);
    }
    return idx;
  };

  const blockIndices = new Array<number>(4096).fill(0);
  for (const b of blockGrid) {
    const idx = (b.ly << 8) | (b.lz << 4) | b.lx;
    blockIndices[idx] = indexOf(b.name);
  }

  // Pack 4 bits per entry (16 entries per 64-bit long -> 256 longs)
  const longs: bigint[] = new Array(256).fill(BigInt(0));
  for (let i = 0; i < 4096; i++) {
    const longIdx = Math.floor(i / 16);
    const bitOffset = BigInt((i % 16) * 4);
    longs[longIdx] |= BigInt(blockIndices[i] & 0xf) << bitOffset;
  }

  // Convert 64-bit BigInts into signed [hi, lo] pairs expected by prismarine-nbt's LongArray type
  const longPairs: [number, number][] = longs.map((v) => [
    Number(BigInt.asIntN(32, v >> BigInt(32))),
    Number(BigInt.asIntN(32, v & BigInt(0xffffffff))),
  ]);

  const compound: nbt.NBT = {
    type: nbt.TagType.Compound,
    name: "",
    value: {
      sections: {
        type: nbt.TagType.List,
        value: {
          type: nbt.TagType.Compound,
          value: [
            {
              Y: { type: nbt.TagType.Byte, value: 4 },
              block_states: {
                type: nbt.TagType.Compound,
                value: {
                  palette: {
                    type: nbt.TagType.List,
                    value: {
                      type: nbt.TagType.Compound,
                      value: paletteNames.map((name) => ({
                        Name: { type: nbt.TagType.String, value: name },
                      })),
                    },
                  },
                  data: {
                    type: nbt.TagType.LongArray,
                    value: longPairs,
                  },
                },
              },
            },
          ],
        },
      },
    },
  };

  const rawNbt = nbt.writeUncompressed(compound);
  const zlibData = deflateSync(rawNbt);

  // Build minimal valid 3-sector (12288-byte) .mca region file
  const mca = new Uint8Array(4096 * 3);
  const view = new DataView(mca.buffer);
  const headerIdx = (localCx + localCz * 32) * 4;
  // Sector offset = 2, sector count = 1
  view.setUint32(headerIdx, (2 << 8) | 1, false);

  const chunkOffset = 4096 * 2;
  view.setUint32(chunkOffset, zlibData.byteLength + 1, false);
  mca[chunkOffset + 4] = 2; // zlib compression
  mca.set(zlibData, chunkOffset + 5);

  return mca;
}

describe("Minecraft Anvil .mca Terrain Parser", () => {
  it("calculates exact r.X.Z.mca filenames covering colony coordinates", () => {
    const { regions, bounds } = computeRequiredRegionFiles(
      [
        { x: 10, z: -20 },
        { x: 520, z: -10 },
      ],
      64
    );
    expect(regions.map((r) => r.filename)).toEqual([
      "r.-1.-1.mca",
      "r.-1.0.mca",
      "r.0.-1.mca",
      "r.0.0.mca",
      "r.1.-1.mca",
      "r.1.0.mca",
    ]);
    expect(bounds).not.toBeNull();
    expect(parseRegionCoordsFromFilename("world/region/r.-2.3.mca")).toEqual({
      rx: -2,
      rz: 3,
    });
  });

  it("extracts surface blocks, colors, and elevation shading from compressed 1.21 Anvil .mca", () => {
    const mca = buildSingleChunkMca(0, 0, [
      { lx: 2, ly: 4, lz: 2, name: "minecraft:grass_block" },
      { lx: 2, ly: 6, lz: 3, name: "minecraft:stone" }, // higher than z=2 -> brighter shade!
      { lx: 4, ly: 5, lz: 4, name: "minecraft:water" },
      { lx: 4, ly: 4, lz: 4, name: "minecraft:sand" },
    ]);

    const res = renderRegionsToRgba([{ filename: "r.0.0.mca", bytes: mca }], {
      minX: 0,
      maxX: 15,
      minZ: 0,
      maxZ: 15,
    });

    expect(res.chunksParsed).toBe(1);
    expect(res.blocksRendered).toBe(3);

    // Grass block at (2, 2): alpha 255, green-dominant
    const grassIdx = (2 * 16 + 2) * 4;
    expect(res.rgba[grassIdx + 3]).toBe(255);
    expect(res.rgba[grassIdx + 1]).toBeGreaterThan(res.rgba[grassIdx]);

    // Elevated stone at (2, 3): brighter than base stone [125,125,125] -> ~143
    const stoneIdx = (3 * 16 + 2) * 4;
    expect(res.rgba[stoneIdx]).toBeGreaterThan(130);

    // Water at (4, 4): blue-dominant
    const waterIdx = (4 * 16 + 4) * 4;
    expect(res.rgba[waterIdx + 2]).toBeGreaterThan(res.rgba[waterIdx]);
  });

  it("parses sparse 4 KB headers, coalesces nearby byte ranges, and renders identically to full .mca", () => {
    const mca = buildSingleChunkMca(1, 2, [
      { lx: 3, ly: 5, lz: 3, name: "minecraft:oak_planks" },
      { lx: 3, ly: 5, lz: 4, name: "minecraft:grass_block" },
    ]);
    const bounds = { minX: 16, maxX: 31, minZ: 32, maxZ: 47 };

    const locs = parseAnvilLocationHeader(
      mca.subarray(0, 4096),
      0,
      0,
      bounds,
      mca.byteLength
    );
    expect(locs).toHaveLength(1);
    expect(locs[0]).toMatchObject({
      localCx: 1,
      localCz: 2,
      worldMinX: 16,
      worldMinZ: 32,
      byteOffset: 8192,
      byteLength: 4096,
    });

    // Coalescing test: nearby ranges merge, distant ranges stay separate
    const coalesced = coalesceChunkByteRanges(
      [
        { localCx: 0, localCz: 0, worldMinX: 0, worldMinZ: 0, byteOffset: 8192, byteLength: 4096 },
        { localCx: 1, localCz: 0, worldMinX: 16, worldMinZ: 0, byteOffset: 16384, byteLength: 4096 },
        { localCx: 2, localCz: 0, worldMinX: 32, worldMinZ: 0, byteOffset: 200000, byteLength: 4096 },
      ],
      8192,
      100000
    );
    expect(coalesced).toHaveLength(2);
    expect(coalesced[0].start).toBe(8192);
    expect(coalesced[0].length).toBe(12288);
    expect(coalesced[0].chunks).toHaveLength(2);
    expect(coalesced[1].start).toBe(200000);

    // Sparse render must be bit-for-bit identical to full renderRegionsToRgba
    const full = renderRegionsToRgba([{ filename: "r.0.0.mca", bytes: mca }], bounds);
    const sparse = renderSparseChunksToRgba(
      locs.map((l) => ({
        worldMinX: l.worldMinX,
        worldMinZ: l.worldMinZ,
        sectorBytes: mca.subarray(l.byteOffset, l.byteOffset + l.byteLength),
      })),
      bounds,
      ["r.0.0.mca"]
    );
    expect(Array.from(sparse.rgba)).toEqual(Array.from(full.rgba));
    expect(sparse.blocksRendered).toBe(2);
  });
});
