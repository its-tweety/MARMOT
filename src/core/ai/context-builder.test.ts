import { describe, expect, it } from "vitest";
import { formatContextMarkdown } from "./context-builder";

describe("MARMOT Live Context Builder", () => {
  it("generates a structured CONTEXT.md referencing colony state, mods, and wiki files", () => {
    const md = formatContextMarkdown({
      workspace: {
        id: "ws-1",
        slug: "default",
        name: "Campfire Duo",
        mcVersion: "1.21.1",
        modloader: "neoforge",
        hostingNotes: "Campfire Hosting",
        createdAt: "",
        updatedAt: "",
      },
      allColoniesSummary: [
        {
          id: "col-1",
          name: "Oakhold",
          ownerName: "Tommaso",
          style: "Medieval Oak",
        },
      ],
      activeColony: {
        colony: {
          id: "col-1",
          workspaceId: "ws-1",
          ownerEmail: "t@example.com",
          ownerName: "Tommaso",
          name: "Oakhold",
          styleId: "medievaloak",
          dimension: "minecraft:overworld",
          summaryNotes: "River valley colony",
          createdAt: "",
          updatedAt: "",
        },
        buildings: [
          {
            id: "b1",
            colonyId: "col-1",
            buildingType: "townhall",
            level: 2,
            x: 100,
            y: 64,
            z: -20,
            notes: "",
            source: "manual",
            createdAt: "",
            updatedAt: "",
          },
          {
            id: "b2",
            colonyId: "col-1",
            buildingType: "kitchen",
            level: 1,
            x: 112,
            y: 64,
            z: -15,
            notes: "Needs fuel",
            source: "manual",
            createdAt: "",
            updatedAt: "",
          },
        ],
        research: [
          {
            id: "r1",
            colonyId: "col-1",
            researchId: "civilian/gourmand",
            branch: "civilian",
            status: "unlocked",
            updatedAt: "",
          },
        ],
        goals: [
          {
            id: "g1",
            colonyId: "col-1",
            title: "Build Hospital",
            description: "",
            priority: "high",
            completed: false,
            createdAt: "",
            updatedAt: "",
          },
        ],
        latestSnapshot: {
          id: "snap-1",
          colonyId: "col-1",
          sourceFilename: "colony1.dat",
          importedAt: "",
          summary: {
            citizenCount: 10,
            averageHappiness: 8.2,
            guardCount: 2,
            unemployedCount: 1,
            jobBreakdown: { Builder: 1, Chef: 1 },
            citizens: [],
            workOrders: [
              {
                id: 1,
                orderKind: "building",
                action: "upgrade",
                buildingType: "kitchen",
                displayName: "Cookery",
                currentLevel: 1,
                targetLevel: 2,
                priority: 5,
                x: 112,
                y: 64,
                z: -15,
                claimedByBuilder: { x: 100, y: 64, z: -20 },
                cleared: true,
                requested: true,
              },
            ],
            openRequests: [
              {
                kind: "item",
                itemLabel: "Honey Bottle",
                itemId: "minecraft:honey_bottle",
                count: 16,
                state: "in_progress",
                isBuildingResource: false,
                requesterLabel: "Bakery Lv 3",
                requesterPos: { x: 112, y: 64, z: -15 },
              },
            ],
            tavernVisitors: [
              {
                id: 101,
                name: "Alden Fairweather",
                recruitItemId: "minecraft:baked_potato",
                recruitItemLabel: "Baked Potato",
                recruitCostQty: 47,
                skills: { Intelligence: 12, Knowledge: 9, Athletics: 6 },
                topSkills: [
                  { skill: "Intelligence", level: 12 },
                  { skill: "Knowledge", level: 9 },
                ],
              },
            ],
            graves: [
              {
                x: 104,
                y: 64,
                z: -12,
                reserved: false,
              },
            ],
          },
        },
      },
      activeColonyPantry: {
        manualIngredients: ["minecraft:wheat", "minecraft:egg", "minecraft:milk_bucket"],
        assumeContainersAndWater: true,
      },
      syncedServerConfig: {
        syncedAt: "2026-12-18T02:00:00Z",
        minecoloniesConfigPath: "world/serverconfig/minecolonies-server.toml",
        minecoloniesSettings: {
          "citizens.maxcitizenpercolony": 50,
          "gameplay.foodmodifier": 1.0,
        },
        serverPropertiesPath: "server.properties",
        serverProperties: {
          difficulty: "hard",
          "view-distance": 12,
        },
      },
      mods: [
        {
          id: "m1",
          workspaceId: "ws-1",
          slug: "farmers-delight",
          name: "Farmer's Delight",
          version: "1.2.6",
          sourcePlatform: "modrinth",
          externalUrl: "",
          wikiUrl: "",
          iconUrl: "",
          description: "Cooking expansion",
          categories: ["food"],
          integratesMinecolonies: true,
          integrationSummary: "Synergizes with Cookery and Restaurant.",
          customMarkdownNotes: "Custom meals enabled",
          createdAt: "",
          updatedAt: "",
        },
      ],
    });

    expect(md).toContain("Campfire Duo");
    expect(md).toContain("1.21.1");
    expect(md).toContain("Oakhold");
    expect(md).toContain("Cookery");
    expect(md).toContain("Chef's Kitchen");
    expect(md).toContain("Farmer's Delight");
    expect(md).toContain("Build Hospital");
    expect(md).toContain("Active Work Orders");
    expect(md).toContain("UPGRADE Lv 1 -> Lv 2");
    expect(md).toContain("Open Colony Requests");
    expect(md).toContain("16x **Honey Bottle**");
    expect(md).toContain("Tavern Visitors");
    expect(md).toContain("Alden Fairweather");
    expect(md).toContain("47x Baked Potato");
    expect(md).toContain("Unclaimed Graves");
    expect(md).toContain("104, 64, -12");
    expect(md).toContain("Colony Food Plan");
    expect(md).toContain("Server Configuration (Synced via SFTP)");
    expect(md).toContain("maxcitizenpercolony");
    expect(md).toContain("difficulty");
    expect(md).toContain("Knowledge Base File Index");
    expect(md).toContain("worker-skills.json");
    expect(md).toContain("university-research.json");
  });
});
