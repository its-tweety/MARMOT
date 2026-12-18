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
        colonyday: { type: nbt.TagType.Int, value: 153 },
        difficulty: { type: nbt.TagType.Int, value: 14 },
        nightsRaid: { type: nbt.TagType.Int, value: 5 },
        buildingManager: {
          type: nbt.TagType.Compound,
          value: {
            building_extensions: {
              type: nbt.TagType.List,
              value: {
                type: nbt.TagType.Compound,
                value: [
                  {
                    name: { type: nbt.TagType.String, value: "minecolonies:farmfield" },
                    position: {
                      type: nbt.TagType.Compound,
                      value: {
                        x: { type: nbt.TagType.Int, value: 150 },
                        y: { type: nbt.TagType.Int, value: 64 },
                        z: { type: nbt.TagType.Int, value: -30 },
                      },
                    },
                    data: {
                      type: nbt.TagType.Compound,
                      value: {
                        stage: { type: nbt.TagType.String, value: "PLANTED" },
                        seed: {
                          type: nbt.TagType.Compound,
                          value: {
                            id: { type: nbt.TagType.String, value: "minecolonies:durum" },
                          },
                        },
                      },
                    },
                  },
                ],
              },
            },
            buildings: {
              type: nbt.TagType.List,
              value: {
                type: nbt.TagType.Compound,
                value: [
                  {
                    type: { type: nbt.TagType.String, value: "minecolonies:townhall" },
                    level: { type: nbt.TagType.Int, value: 3 },
                    isBuilt: { type: nbt.TagType.Byte, value: 1 },
                    corner1: {
                      type: nbt.TagType.Compound,
                      value: {
                        x: { type: nbt.TagType.Int, value: 112 },
                        y: { type: nbt.TagType.Int, value: 64 },
                        z: { type: nbt.TagType.Int, value: -55 },
                      },
                    },
                    corner2: {
                      type: nbt.TagType.Compound,
                      value: {
                        x: { type: nbt.TagType.Int, value: 128 },
                        y: { type: nbt.TagType.Int, value: 80 },
                        z: { type: nbt.TagType.Int, value: -35 },
                      },
                    },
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
        work: {
          type: nbt.TagType.Compound,
          value: {
            workOrders: {
              type: nbt.TagType.List,
              value: {
                type: nbt.TagType.Compound,
                value: [
                  {
                    id: { type: nbt.TagType.Int, value: 11 },
                    type: { type: nbt.TagType.String, value: "building" },
                    workOrderType: { type: nbt.TagType.Int, value: 1 }, // UPGRADE
                    priority: { type: nbt.TagType.Int, value: 5 },
                    currentLevel: { type: nbt.TagType.Int, value: 3 },
                    targetLevel: { type: nbt.TagType.Int, value: 4 },
                    structurePack: { type: nbt.TagType.String, value: "medievaloak" },
                    structurePath: { type: nbt.TagType.String, value: "buildings/townhall4.blueprint" },
                    cleared: { type: nbt.TagType.Byte, value: 1 },
                    requested: { type: nbt.TagType.Byte, value: 1 },
                    location: {
                      type: nbt.TagType.Compound,
                      value: {
                        x: { type: nbt.TagType.Int, value: 120 },
                        y: { type: nbt.TagType.Int, value: 68 },
                        z: { type: nbt.TagType.Int, value: -45 },
                      },
                    },
                    claimedByBuilding: {
                      type: nbt.TagType.Compound,
                      value: {
                        x: { type: nbt.TagType.Int, value: 110 },
                        y: { type: nbt.TagType.Int, value: 68 },
                        z: { type: nbt.TagType.Int, value: -50 },
                      },
                    },
                  },
                  {
                    id: { type: nbt.TagType.Int, value: 12 },
                    type: { type: nbt.TagType.String, value: "decoration" },
                    workOrderType: { type: nbt.TagType.Int, value: 2 }, // REPAIR
                    priority: { type: nbt.TagType.Int, value: 2 },
                    currentLevel: { type: nbt.TagType.Int, value: 1 },
                    targetLevel: { type: nbt.TagType.Int, value: 1 },
                    structurePath: { type: nbt.TagType.String, value: "decorations/stone_bridge.blueprint" },
                    location: {
                      type: nbt.TagType.Compound,
                      value: {
                        x: { type: nbt.TagType.Int, value: 160 },
                        y: { type: nbt.TagType.Int, value: 64 },
                        z: { type: nbt.TagType.Int, value: -10 },
                      },
                    },
                    claimedByBuilding: {
                      type: nbt.TagType.Compound,
                      value: {
                        x: { type: nbt.TagType.Int, value: 0 },
                        y: { type: nbt.TagType.Int, value: 0 },
                        z: { type: nbt.TagType.Int, value: 0 },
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
                    saturation: { type: nbt.TagType.Double, value: 18.5 },
                    newSkills: {
                      type: nbt.TagType.Compound,
                      value: {
                        levelMap: {
                          type: nbt.TagType.List,
                          value: {
                            type: nbt.TagType.Compound,
                            value: [
                              {
                                skill: { type: nbt.TagType.Int, value: 8 },
                                level: { type: nbt.TagType.Int, value: 17 },
                              },
                              {
                                skill: { type: nbt.TagType.Int, value: 9 },
                                level: { type: nbt.TagType.Int, value: 12 },
                              },
                            ],
                          },
                        },
                      },
                    },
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

    // Active Work Orders parsed (upgrade claimed + repair queued)
    expect(parsed.workOrders).toHaveLength(2);
    expect(parsed.workOrders[0]).toMatchObject({
      id: 11,
      action: "upgrade",
      buildingType: "townhall",
      currentLevel: 3,
      targetLevel: 4,
      cleared: true,
      requested: true,
      claimedByBuilder: { x: 110, y: 68, z: -50 },
    });
    expect(parsed.workOrders[1]).toMatchObject({
      id: 12,
      action: "repair",
      orderKind: "decoration",
      claimedByBuilder: null,
    });
    expect(parsed.citizensSummary.workOrders).toHaveLength(2);

    // Weighted happiness: (1.0*2 + 0.6*2)/4 * 10 = 8.0; avg(8.0, 7.0) = 7.5
    expect(parsed.citizensSummary.citizens[0].happiness).toBe(8);
    expect(parsed.citizensSummary.citizens[0].skills).toMatchObject({
      Creativity: 17,
      Knowledge: 12,
    });
    expect(parsed.citizensSummary.citizens[0].saturation).toBe(18.5);
    expect(parsed.citizensSummary.colonyDay).toBe(153);
    expect(parsed.citizensSummary.difficulty).toBe(14);
    expect(parsed.citizensSummary.buildingFootprints).toHaveLength(1);
    expect(parsed.citizensSummary.buildingFootprints?.[0]).toMatchObject({
      buildingType: "townhall",
      minX: 112,
      maxX: 128,
      minZ: -55,
      maxZ: -35,
    });
    expect(parsed.citizensSummary.fields).toHaveLength(1);
    expect(parsed.citizensSummary.fields?.[0]).toMatchObject({
      crop: "Durum",
      stage: "Planted",
    });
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

  it("extracts open requests, tavern visitors, and unclaimed graves", async () => {
    const compound: nbt.NBT = {
      type: nbt.TagType.Compound,
      name: "",
      value: {
        id: { type: nbt.TagType.Int, value: 1 },
        name: { type: nbt.TagType.String, value: "Oakhold" },
        buildingManager: {
          type: nbt.TagType.Compound,
          value: {
            buildings: {
              type: nbt.TagType.List,
              value: {
                type: nbt.TagType.Compound,
                value: [
                  {
                    type: { type: nbt.TagType.String, value: "minecolonies:builder" },
                    level: { type: nbt.TagType.Int, value: 3 },
                    location: {
                      type: nbt.TagType.Compound,
                      value: {
                        x: { type: nbt.TagType.Int, value: 100 },
                        y: { type: nbt.TagType.Int, value: 64 },
                        z: { type: nbt.TagType.Int, value: -200 },
                      },
                    },
                  },
                ],
              },
            },
          },
        },
        visitManager: {
          type: nbt.TagType.Compound,
          value: {
            visitors: {
              type: nbt.TagType.List,
              value: {
                type: nbt.TagType.Compound,
                value: [
                  {
                    id: { type: nbt.TagType.Int, value: -10 },
                    name: { type: nbt.TagType.String, value: "Karter Gold" },
                    rcostqty: { type: nbt.TagType.Int, value: 26 },
                    rcost: {
                      type: nbt.TagType.Compound,
                      value: {
                        id: { type: nbt.TagType.String, value: "minecolonies:pasta_plain" },
                        count: { type: nbt.TagType.Int, value: 1 },
                      },
                    },
                    newSkills: {
                      type: nbt.TagType.Compound,
                      value: {
                        levelMap: {
                          type: nbt.TagType.List,
                          value: {
                            type: nbt.TagType.Compound,
                            value: [
                              {
                                skill: { type: nbt.TagType.Int, value: 6 },
                                level: { type: nbt.TagType.Int, value: 18 },
                              },
                              {
                                skill: { type: nbt.TagType.Int, value: 8 },
                                level: { type: nbt.TagType.Int, value: 14 },
                              },
                            ],
                          },
                        },
                      },
                    },
                  },
                ],
              },
            },
          },
        },
        graveManager: {
          type: nbt.TagType.Compound,
          value: {
            graves: {
              type: nbt.TagType.List,
              value: {
                type: nbt.TagType.Compound,
                value: [
                  {
                    pos: {
                      type: nbt.TagType.Compound,
                      value: {
                        x: { type: nbt.TagType.Int, value: 105 },
                        y: { type: nbt.TagType.Int, value: 64 },
                        z: { type: nbt.TagType.Int, value: -195 },
                      },
                    },
                    reserved: { type: nbt.TagType.Byte, value: 0 },
                  },
                ],
              },
            },
          },
        },
        requestManager: {
          type: nbt.TagType.Compound,
          value: {
            DataStores: {
              type: nbt.TagType.Compound,
              value: {
                Data: {
                  type: nbt.TagType.Compound,
                  value: {
                    List: {
                      type: nbt.TagType.List,
                      value: {
                        type: nbt.TagType.Compound,
                        value: [
                          {
                            Value: {
                              type: nbt.TagType.Compound,
                              value: {
                                NType: { type: nbt.TagType.Int, value: 32 },
                                Data: {
                                  type: nbt.TagType.Compound,
                                  value: {
                                    List: {
                                      type: nbt.TagType.List,
                                      value: {
                                        type: nbt.TagType.Compound,
                                        value: [
                                          {
                                            Request: {
                                              type: nbt.TagType.Compound,
                                              value: {
                                                NType: { type: nbt.TagType.Int, value: 5 },
                                                Data: {
                                                  type: nbt.TagType.Compound,
                                                  value: {
                                                    State: { type: nbt.TagType.Int, value: 4 },
                                                    Requested: {
                                                      type: nbt.TagType.Compound,
                                                      value: {
                                                        BuildingRes: { type: nbt.TagType.Byte, value: 1 },
                                                        Count: { type: nbt.TagType.Int, value: 12 },
                                                        Stack: {
                                                          type: nbt.TagType.Compound,
                                                          value: {
                                                            id: { type: nbt.TagType.String, value: "minecraft:bookshelf" },
                                                            count: { type: nbt.TagType.Int, value: 1 },
                                                          },
                                                        },
                                                      },
                                                    },
                                                  },
                                                },
                                              },
                                            },
                                          },
                                        ],
                                      },
                                    },
                                  },
                                },
                              },
                            },
                          },
                        ],
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    };

    const gz = gzipSync(nbt.writeUncompressed(compound));
    const parsed = await parseMinecoloniesNbtBuffer(gz);

    expect(parsed.citizensSummary.tavernVisitors).toHaveLength(1);
    expect(parsed.citizensSummary.tavernVisitors?.[0]).toMatchObject({
      name: "Karter Gold",
      recruitCostQty: 26,
      recruitItemLabel: "Pasta Plain",
    });
    expect(parsed.citizensSummary.tavernVisitors?.[0].topSkills[0]).toEqual({
      skill: "Adaptability",
      level: 18,
    });

    expect(parsed.citizensSummary.graves).toEqual([
      { x: 105, y: 64, z: -195, reserved: false },
    ]);

    expect(parsed.citizensSummary.openRequests).toHaveLength(1);
    expect(parsed.citizensSummary.openRequests?.[0]).toMatchObject({
      kind: "item",
      itemLabel: "Bookshelf",
      count: 12,
      isBuildingResource: true,
    });
  });
});
