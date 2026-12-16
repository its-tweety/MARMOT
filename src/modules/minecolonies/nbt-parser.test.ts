import { describe, expect, it } from "vitest";
import * as nbt from "prismarine-nbt";
import { gzipSync } from "node:zlib";
import {
  computeBuildingDiff,
  normalizeBuildingType,
  parseMinecoloniesNbtBuffer,
} from "./nbt-parser";

describe("MineColonies NBT Parser", () => {
  it("normalizes building identifiers while keeping postbox and stash distinct from warehouse", () => {
    expect(normalizeBuildingType("minecolonies:kitchen")).toBe("kitchen");
    expect(normalizeBuildingType("minecolonies:cookery")).toBe("kitchen");
    expect(
      normalizeBuildingType(
        "com.minecolonies.core.colony.buildings.workerbuildings.BuildingBuilder"
      )
    ).toBe("builder");
    expect(normalizeBuildingType("minecolonies:home")).toBe("residence");
    expect(normalizeBuildingType("minecolonies:townhall")).toBe("townhall");
    expect(normalizeBuildingType("minecolonies:postbox")).toBe("postbox");
    expect(normalizeBuildingType("minecolonies:stash")).toBe("stash");
    expect(normalizeBuildingType("minecolonies:warehouse")).toBe("warehouse");
  });

  it("parses buildings, postbox/stash, weighted newhappinesshandler citizen happiness, and University researchTree", async () => {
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
                    type: { type: nbt.TagType.String, value: "minecolonies:postbox" },
                    level: { type: nbt.TagType.Int, value: 0 },
                    location: {
                      type: nbt.TagType.Compound,
                      value: {
                        x: { type: nbt.TagType.Int, value: 130 },
                        y: { type: nbt.TagType.Int, value: 68 },
                        z: { type: nbt.TagType.Int, value: -40 },
                      },
                    },
                  },
                  {
                    type: { type: nbt.TagType.String, value: "minecolonies:stash" },
                    level: { type: nbt.TagType.Int, value: 0 },
                    location: {
                      type: nbt.TagType.Compound,
                      value: {
                        x: { type: nbt.TagType.Int, value: 135 },
                        y: { type: nbt.TagType.Int, value: 68 },
                        z: { type: nbt.TagType.Int, value: -38 },
                      },
                    },
                  },
                ],
              },
            },
          },
        },
        research: {
          type: nbt.TagType.Compound,
          value: {
            researchTree: {
              type: nbt.TagType.List,
              value: {
                type: nbt.TagType.Compound,
                value: [
                  {
                    Data: {
                      type: nbt.TagType.Compound,
                      value: {
                        id: { type: nbt.TagType.String, value: "minecolonies:civilian/stamina" },
                        branch: { type: nbt.TagType.String, value: "minecolonies:civilian" },
                        state: { type: nbt.TagType.Int, value: 2 },
                        progress: { type: nbt.TagType.Int, value: 100 },
                        depth: { type: nbt.TagType.Int, value: 1 },
                      },
                    },
                  },
                  {
                    Data: {
                      type: nbt.TagType.Compound,
                      value: {
                        id: { type: nbt.TagType.String, value: "minecolonies:technology/stonecake" },
                        branch: { type: nbt.TagType.String, value: "minecolonies:technology" },
                        state: { type: nbt.TagType.Int, value: 1 },
                        progress: { type: nbt.TagType.Int, value: 42 },
                        depth: { type: nbt.TagType.Int, value: 1 },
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
                    newhappinesshandler: {
                      type: nbt.TagType.List,
                      value: {
                        type: nbt.TagType.Compound,
                        value: [
                          {
                            id: { type: nbt.TagType.String, value: "food" },
                            weight: { type: nbt.TagType.Double, value: 2.0 },
                            supplier: {
                              type: nbt.TagType.Compound,
                              value: {
                                Value: { type: nbt.TagType.Double, value: 1.0 },
                              },
                            },
                          },
                          {
                            id: { type: nbt.TagType.String, value: "security" },
                            weight: { type: nbt.TagType.Double, value: 2.0 },
                            supplier: {
                              type: nbt.TagType.Compound,
                              value: {
                                Value: { type: nbt.TagType.Double, value: 0.6 },
                              },
                            },
                          },
                        ],
                      },
                    },
                  },
                  {
                    id: { type: nbt.TagType.Int, value: 2 },
                    name: { type: nbt.TagType.String, value: "Freya Shield" },
                    job: { type: nbt.TagType.String, value: "minecolonies:knight" },
                    happiness: { type: nbt.TagType.Double, value: 7.0 },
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
    expect(parsed.buildings.map((b) => b.buildingType)).toEqual([
      "townhall",
      "postbox",
      "stash",
    ]);

    // Research parsed & normalized
    expect(parsed.research).toHaveLength(2);
    expect(parsed.research).toContainEqual(
      expect.objectContaining({
        researchId: "civilian/stamina",
        branch: "civilian",
        status: "unlocked",
      })
    );
    expect(parsed.research).toContainEqual(
      expect.objectContaining({
        researchId: "technology/stone_cake",
        branch: "technology",
        status: "in_progress",
      })
    );

    // Weighted happiness: (1.0*2 + 0.6*2)/4 * 10 = 8.0; avg(8.0, 7.0) = 7.5
    expect(parsed.citizensSummary.citizens[0].happiness).toBe(8);
    expect(parsed.citizensSummary.citizens[1].happiness).toBe(7);
    expect(parsed.citizensSummary.averageHappiness).toBe(7.5);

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
    expect(diff.added).toHaveLength(2);
    expect(diff.updated).toHaveLength(1);
    expect(diff.updated[0].previousLevel).toBe(2);
  });
});
