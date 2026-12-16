import { describe, expect, it } from "vitest";
import * as nbt from "prismarine-nbt";
import { gzipSync } from "node:zlib";
import {
  computeBuildingDiff,
  normalizeBuildingType,
  parseMinecoloniesNbtBuffer,
} from "./nbt-parser";

describe("MineColonies NBT Parser", () => {
  it("normalizes modern and legacy MineColonies building identifiers", () => {
    expect(normalizeBuildingType("minecolonies:kitchen")).toBe("kitchen");
    expect(normalizeBuildingType("minecolonies:cookery")).toBe("kitchen");
    expect(
      normalizeBuildingType(
        "com.minecolonies.core.colony.buildings.workerbuildings.BuildingBuilder"
      )
    ).toBe("builder");
    expect(normalizeBuildingType("minecolonies:home")).toBe("residence");
    expect(normalizeBuildingType("minecolonies:townhall")).toBe("townhall");
  });

  it("parses gzipped MineColonies colony NBT with buildings, coordinates, and citizens", async () => {
    const compound: nbt.NBT = {
      type: nbt.TagType.Compound,
      name: "",
      value: {
        id: { type: nbt.TagType.Int, value: 1 },
        name: { type: nbt.TagType.String, value: "Oakhold" },
        pack: { type: nbt.TagType.String, value: "medievaloak" },
        buildingManager: {
          type: nbt.TagType.Compound,
          value: {
            buildings: {
              type: nbt.TagType.List,
              value: {
                type: nbt.TagType.Compound,
                value: [
                  {
                    type: { type: nbt.TagType.String, value: "minecolonies:townhall" },
                    level: { type: nbt.TagType.Int, value: 3 },
                    location: {
                      type: nbt.TagType.Compound,
                      value: {
                        x: { type: nbt.TagType.Int, value: 120 },
                        y: { type: nbt.TagType.Int, value: 68 },
                        z: { type: nbt.TagType.Int, value: -45 },
                      },
                    },
                  },
                  {
                    type: { type: nbt.TagType.String, value: "minecolonies:kitchen" },
                    level: { type: nbt.TagType.Int, value: 2 },
                    location: {
                      type: nbt.TagType.Compound,
                      value: {
                        x: { type: nbt.TagType.Int, value: 142 },
                        y: { type: nbt.TagType.Int, value: 68 },
                        z: { type: nbt.TagType.Int, value: -30 },
                      },
                    },
                  },
                ],
              },
            },
          },
        },
        citizenManager: {
          type: nbt.TagType.Compound,
          value: {
            citizens: {
              type: nbt.TagType.List,
              value: {
                type: nbt.TagType.Compound,
                value: [
                  {
                    id: { type: nbt.TagType.Int, value: 1 },
                    name: { type: nbt.TagType.String, value: "Aldric Oak" },
                    job: { type: nbt.TagType.String, value: "minecolonies:chef" },
                    happiness: { type: nbt.TagType.Double, value: 8.5 },
                  },
                  {
                    id: { type: nbt.TagType.Int, value: 2 },
                    name: { type: nbt.TagType.String, value: "Freya Shield" },
                    job: { type: nbt.TagType.String, value: "minecolonies:knight" },
                    happiness: { type: nbt.TagType.Double, value: 7.5 },
                  },
                ],
              },
            },
          },
        },
      },
    };

    const uncompressed = nbt.writeUncompressed(compound);
    const gzipped = gzipSync(uncompressed);

    const parsed = await parseMinecoloniesNbtBuffer(gzipped);
    expect(parsed.colonyName).toBe("Oakhold");
    expect(parsed.style).toBe("medievaloak");
    expect(parsed.buildings).toHaveLength(2);
    expect(parsed.buildings[0]).toMatchObject({
      buildingType: "townhall",
      level: 3,
      x: 120,
      y: 68,
      z: -45,
    });
    expect(parsed.buildings[1]).toMatchObject({
      buildingType: "kitchen",
      level: 2,
      x: 142,
      z: -30,
    });
    expect(parsed.citizensSummary.citizenCount).toBe(2);
    expect(parsed.citizensSummary.guardCount).toBe(1);
    expect(parsed.citizensSummary.averageHappiness).toBe(8);

    const diff = computeBuildingDiff(
      [
        {
          id: "b1",
          colonyId: "c1",
          buildingType: "townhall",
          level: 2,
          x: 120,
          y: 68,
          z: -45,
          notes: "",
          source: "manual",
          createdAt: "",
          updatedAt: "",
        },
      ],
      parsed.buildings
    );
    expect(diff.added).toHaveLength(1);
    expect(diff.updated).toHaveLength(1);
    expect(diff.updated[0].previousLevel).toBe(2);
  });
});
