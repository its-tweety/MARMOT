import { describe, expect, it } from "vitest";
import {
  formatExternalColonyContextMarkdown,
  makeExternalContextFilename,
} from "./external-context-builder";

describe("External AI Colony Context Exporter", () => {
  it("builds a clean filename slug from colony name", () => {
    expect(makeExternalContextFilename("Titti & Travis' Colony <3")).toBe(
      "MARMOT_EXTERNAL_titti-travis-colony-3.md"
    );
    expect(makeExternalContextFilename(null)).toBe("MARMOT_EXTERNAL_colony.md");
  });

  it("generates a self-contained external AI dossier without internal MARMOT tool hints", () => {
    const md = formatExternalColonyContextMarkdown({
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
      colony: {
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
            level: 3,
            x: 100,
            y: 64,
            z: -20,
            notes: "Center plaza",
            source: "nbt",
            createdAt: "",
            updatedAt: "",
          },
          {
            id: "b2",
            colonyId: "col-1",
            buildingType: "university",
            level: 2,
            x: 120,
            y: 64,
            z: -10,
            notes: "",
            source: "nbt",
            createdAt: "",
            updatedAt: "",
          },
          {
            id: "b3",
            colonyId: "col-1",
            buildingType: "kitchen",
            level: 2,
            x: 112,
            y: 64,
            z: -15,
            notes: "Needs coal",
            source: "nbt",
            createdAt: "",
            updatedAt: "",
          },
        ],
        research: [
          {
            id: "r1",
            colonyId: "col-1",
            researchId: "civilian/keen",
            branch: "civilian",
            status: "unlocked",
            updatedAt: "",
          },
        ],
        goals: [
          {
            id: "g1",
            colonyId: "col-1",
            title: "Upgrade Warehouse to Lv 4",
            description: "More racks needed",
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
            colonyDay: 42,
            difficulty: 3,
            nightsSinceLastRaid: 4,
            citizenCount: 2,
            averageHappiness: 8.1,
            happinessBreakdown: { food: 1.5, security: 0.7 },
            guardCount: 1,
            unemployedCount: 0,
            jobBreakdown: { Chef: 1, Knight: 1 },
            citizens: [
              {
                id: 1,
                name: "Bramwell",
                job: "Chef",
                happiness: 8.5,
                saturation: 16.0,
                foodDiversity: 5,
                skills: { Knowledge: 14, Adaptability: 11 },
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
                skills: { Intelligence: 12, Knowledge: 9 },
                topSkills: [{ skill: "Intelligence", level: 12 }],
              },
            ],
            graves: [{ x: 104, y: 64, z: -12, reserved: false }],
          },
        },
      },
      colonyPantry: {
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
          customMarkdownNotes: "Cutting board recipes enabled for players.",
          createdAt: "",
          updatedAt: "",
        },
      ],
    });

    expect(md).toContain("MineColonies Full Colony Dossier — Oakhold");
    expect(md).toContain("Bramwell");
    expect(md).toContain("Kno:14");
    expect(md).toContain("MineColonies 1.21 Worker Skill Matrix");
    expect(md).toContain("16x **Honey Bottle**");
    expect(md).toContain("Alden Fairweather");
    expect(md).toContain("104, 64, -12");
    expect(md).toContain("1.21 Algorithmic Food Plan");
    expect(md).toContain("Currently Unlockable Next Researches");
    expect(md).toContain("citizens.maxcitizenpercolony");
    expect(md).toContain("Cutting board recipes enabled for players.");

    // Must NOT tell an external AI to call internal MARMOT tools
    expect(md).not.toContain("read_wiki_page");
    expect(md).not.toContain("get_colony_state");
    expect(md).not.toContain("get_server_config");
    expect(md).not.toContain("get_installed_mods");
  });
});
