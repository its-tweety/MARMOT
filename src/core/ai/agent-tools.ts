import { tool } from "ai";
import { z } from "zod";
import { getDataStore } from "@/core/storage";
import {
  getWikiBuildings,
  getWikiResearch,
  readWikiPageBySlug,
  searchWiki,
} from "@/modules/minecolonies/knowledge";

/**
 * Read-only tools registered for the MARMOT AI Agent across active modules.
 * Strictly read-only: never mutates database state.
 */
export function createMarmotAgentTools(params: {
  workspaceId: string;
  defaultColonyId?: string | null;
}) {
  const store = getDataStore();

  return {
    search_wiki: tool({
      description:
        "Search the official MineColonies wiki (buildings, aliases like Chef's Kitchen, workers, systems, items, needs, tutorials) and curated MARMOT guides.",
      inputSchema: z.object({
        query: z.string().describe("Search terms, e.g. 'chef kitchen', 'warehouse', 'raids', 'happiness'"),
        category: z
          .string()
          .optional()
          .describe("Optional category filter: buildings, systems, needs, items, dependencies, tutorials, setup, misc, custom"),
      }),
      execute: async ({ query, category }) => {
        const hits = searchWiki(query, category, 8);
        return {
          results: hits.map((h) => ({
            slug: h.slug,
            title: h.title,
            aliases: h.aliases,
            category: h.categoryLabel,
            summary: h.summary,
            markdownPath: h.markdownPath,
          })),
        };
      },
    }),

    read_wiki_page: tool({
      description:
        "Read the full cleaned Markdown content of a specific MineColonies wiki page or curated guide by slug (e.g. 'buildings/kitchen', 'systems/raid', 'custom/colony-progression-guide').",
      inputSchema: z.object({
        slug: z.string().describe("Wiki page slug or building id"),
      }),
      execute: async ({ slug }) => {
        const entry = readWikiPageBySlug(slug);
        if (!entry) {
          return { error: `Wiki page not found for slug '${slug}'. Try search_wiki first.` };
        }
        return {
          slug: entry.page.slug,
          title: entry.page.title,
          aliases: entry.page.aliases,
          markdownPath: entry.page.markdownPath,
          building: entry.building
            ? {
                id: entry.building.id,
                group: entry.building.group,
                maxLevel: entry.building.maxLevel,
                unlockedByResearch: entry.research?.name ?? null,
              }
            : null,
          workers: entry.workers.map((w) => ({
            name: w.name,
            type: w.type,
            primaryTrait: w.primaryTrait,
            secondaryTrait: w.secondaryTrait,
          })),
          content: entry.content.slice(0, 12000),
        };
      },
    }),

    get_colony_state: tool({
      description:
        "Inspect the complete dynamic state of a MineColonies colony (buildings & levels, missing core buildings, unlocked/locked University researches, open goals, and latest NBT citizen stats).",
      inputSchema: z.object({
        colonyId: z
          .string()
          .optional()
          .describe("Colony ID. Omit to inspect the currently focused colony."),
      }),
      execute: async ({ colonyId }) => {
        const targetId = colonyId || params.defaultColonyId;
        if (!targetId) {
          const colonies = await store.listColonies(params.workspaceId);
          return {
            message: "No active colony selected.",
            availableColonies: colonies.map((c) => ({
              id: c.id,
              name: c.name,
              ownerName: c.ownerName,
              styleId: c.styleId,
            })),
          };
        }

        const state = await store.getColonyFullState(targetId);
        if (!state) return { error: `Colony '${targetId}' not found.` };

        const builtTypes = new Set(state.buildings.map((b) => b.buildingType));
        const unlockedResearch = new Set(
          state.research.filter((r) => r.status === "unlocked").map((r) => r.researchId)
        );
        const coreEarly = [
          "townhall",
          "builder",
          "tavern",
          "lumberjack",
          "miner",
          "farmer",
          "cook",
          "warehouse",
          "deliveryman",
          "guardtower",
          "university",
          "hospital",
          "sawmill",
          "stonemason",
          "blacksmith",
          "kitchen",
        ];
        const missingRecommended = coreEarly.filter((id) => !builtTypes.has(id));
        const buildingMap = new Map(getWikiBuildings().map((b) => [b.id, b.name]));
        const researchMap = new Map(getWikiResearch().map((r) => [r.id, r]));

        return {
          colony: state.colony,
          buildings: state.buildings.map((b) => ({
            type: b.buildingType,
            name: b.displayName || buildingMap.get(b.buildingType) || b.buildingType,
            level: b.level,
            coords: b.x != null && b.z != null ? { x: b.x, y: b.y, z: b.z } : null,
            notes: b.notes,
          })),
          missingCommonBuildings: missingRecommended.map((id) => ({
            id,
            name: buildingMap.get(id) || id,
          })),
          research: state.research.map((r) => ({
            id: r.researchId,
            name: researchMap.get(r.researchId)?.name || r.researchId,
            status: r.status,
          })),
          availableNextResearch: getWikiResearch()
            .filter((r) => !unlockedResearch.has(r.id))
            .slice(0, 12)
            .map((r) => ({
              id: r.id,
              name: r.name,
              branch: r.branch,
              tier: r.tier,
              unlocksBuilding: r.unlocksBuilding ?? null,
              requirements: r.requirements,
            })),
          openGoals: state.goals.filter((g) => !g.completed),
          activeWorkOrders: state.latestSnapshot?.summary.workOrders ?? [],
          fields: state.latestSnapshot?.summary.fields ?? [],
          raidOverview: state.latestSnapshot
            ? {
                colonyDay: state.latestSnapshot.summary.colonyDay ?? null,
                difficulty: state.latestSnapshot.summary.difficulty ?? null,
                nightsSinceLastRaid:
                  state.latestSnapshot.summary.nightsSinceLastRaid ?? null,
                raidHistory: state.latestSnapshot.summary.raidHistory ?? [],
              }
            : null,
          citizensSnapshot: state.latestSnapshot
            ? {
                citizenCount: state.latestSnapshot.summary.citizenCount,
                averageHappiness: state.latestSnapshot.summary.averageHappiness,
                happinessBreakdown:
                  state.latestSnapshot.summary.happinessBreakdown ?? null,
                guardCount: state.latestSnapshot.summary.guardCount,
                unemployedCount: state.latestSnapshot.summary.unemployedCount,
                jobBreakdown: state.latestSnapshot.summary.jobBreakdown,
                citizens: state.latestSnapshot.summary.citizens.map((c) => ({
                  name: c.name,
                  job: c.job,
                  happiness: c.happiness,
                  skills: c.skills,
                  saturation: c.saturation,
                  isChild: c.isChild,
                  diseaseName: c.diseaseName,
                  isMourning: c.isMourning,
                })),
              }
            : null,
        };
      },
    }),

    get_installed_mods: tool({
      description:
        "List or search mods installed on the Minecraft server, optionally filtering to mods that integrate or synergize with MineColonies.",
      inputSchema: z.object({
        query: z.string().optional().describe("Optional search keyword (mod name, slug, or category)"),
        minecoloniesOnly: z
          .boolean()
          .optional()
          .describe("If true, returns only mods flagged as integrating/synergizing with MineColonies"),
      }),
      execute: async ({ query, minecoloniesOnly }) => {
        let mods = await store.listMods(params.workspaceId);
        if (minecoloniesOnly) {
          mods = mods.filter((m) => m.integratesMinecolonies);
        }
        if (query?.trim()) {
          const q = query.trim().toLowerCase();
          mods = mods.filter(
            (m) =>
              m.name.toLowerCase().includes(q) ||
              m.slug.toLowerCase().includes(q) ||
              m.description.toLowerCase().includes(q) ||
              m.integrationSummary.toLowerCase().includes(q) ||
              m.categories.some((c) => c.toLowerCase().includes(q))
          );
        }
        return {
          totalMatched: mods.length,
          mods: mods.slice(0, 40).map((m) => ({
            slug: m.slug,
            name: m.name,
            version: m.version,
            description: m.description,
            integratesMinecolonies: m.integratesMinecolonies,
            integrationSummary: m.integrationSummary,
            hasCustomNotes: m.customMarkdownNotes.trim().length > 0,
            wikiUrl: m.wikiUrl,
          })),
        };
      },
    }),

    read_mod_notes: tool({
      description:
        "Read the full description, MineColonies integration details, links, and custom Markdown notes attached to a specific installed server mod.",
      inputSchema: z.object({
        modSlug: z.string().describe("Mod slug or name"),
      }),
      execute: async ({ modSlug }) => {
        const mods = await store.listMods(params.workspaceId);
        const q = modSlug.trim().toLowerCase();
        const mod =
          mods.find((m) => m.slug.toLowerCase() === q) ||
          mods.find((m) => m.name.toLowerCase().includes(q));
        if (!mod) {
          return { error: `Installed mod '${modSlug}' not found in server modlist.` };
        }
        return {
          slug: mod.slug,
          name: mod.name,
          version: mod.version,
          description: mod.description,
          externalUrl: mod.externalUrl,
          wikiUrl: mod.wikiUrl,
          integratesMinecolonies: mod.integratesMinecolonies,
          integrationSummary: mod.integrationSummary,
          customMarkdownNotes: mod.customMarkdownNotes,
        };
      },
    }),
  };
}
