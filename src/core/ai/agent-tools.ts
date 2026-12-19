import { tool } from "ai";
import { z } from "zod";
import { getDataStore } from "@/core/storage";
import {
  getWikiBuildings,
  getWikiResearch,
  readWikiPageBySlug,
  searchWiki,
} from "@/modules/minecolonies/knowledge";
import {
  findWorkerSkills,
  searchUniversityResearches,
} from "@/modules/minecolonies/source-knowledge";
import { resolveActiveGuardCount } from "@/modules/minecolonies/citizen-utils";
import { getFoodCatalog } from "@/modules/minecolonies-food/knowledge";
import {
  analyzeColonyFood,
  computeEffectiveSaturation,
} from "@/modules/minecolonies-food/solver";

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
          openRequests: (state.latestSnapshot?.summary.openRequests ?? [])
            .filter((r) => r.kind !== "pickup")
            .slice(0, 35),
          tavernVisitors: state.latestSnapshot?.summary.tavernVisitors ?? [],
          graves: state.latestSnapshot?.summary.graves ?? [],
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
                guardCount: resolveActiveGuardCount(state.latestSnapshot.summary),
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

    get_colony_food_plan: tool({
      description:
        "Run the exact 1.21 algorithmic MineColonies Food solver for the active colony (combines farm fields, herders, manual storage pantry, and Cookery/Bakery levels). Returns Recommended Menu, Tier 1-3 craftable recipes with derivative chains, almost-craftable foods, and highest-impact single-ingredient unlocks.",
      inputSchema: z.object({
        colonyId: z
          .string()
          .optional()
          .describe("Optional colony ID; omits to use the active colony."),
        overrideHomeLevel: z
          .number()
          .int()
          .min(1)
          .max(5)
          .optional()
          .describe("Optional Residence level 1-5 to simulate food rules for."),
      }),
      execute: async ({ colonyId, overrideHomeLevel }) => {
        const targetId = colonyId || params.defaultColonyId;
        if (!targetId) {
          return { error: "No active colony selected." };
        }
        const [state, pantry] = await Promise.all([
          store.getColonyFullState(targetId),
          store.getColonyFoodPantry(targetId),
        ]);
        if (!state) return { error: `Colony '${targetId}' not found.` };

        const catalog = getFoodCatalog();
        const analysis = analyzeColonyFood(
          state,
          pantry,
          catalog,
          overrideHomeLevel
        );

        return {
          colonyName: analysis.colonyName,
          targetHomeLevel: analysis.targetHomeLevel,
          detectedFields: analysis.detectedFields,
          foodHuts: analysis.colonyBuildings,
          manualPantry: pantry.manualIngredients,
          derivedIngredients: analysis.derivedIngredients.map((d) => ({
            name: d.name,
            via: d.sourceLabel,
          })),
          recommendedMenu: {
            status: analysis.recommendedMenu.status,
            diversity: `${analysis.recommendedMenu.diversityCount}/${analysis.recommendedMenu.minDiversityRequired}`,
            qualityMeals: `${analysis.recommendedMenu.qualityCount}/${analysis.recommendedMenu.minQualityRequired}`,
            hasTier3Bonus: analysis.recommendedMenu.hasTier3Bonus,
            diseaseMultiplier:
              analysis.recommendedMenu.predictedDiseaseMultiplier,
            notes: analysis.recommendedMenu.summaryNotes,
            selectedFoods: analysis.recommendedMenu.selectedFoods.map((f) => ({
              name: f.item.name,
              tier: f.item.tier,
              nutrition: f.item.nutrition,
              effectiveSaturation: f.effectiveSaturation,
              crafter: f.recipe
                ? `${f.recipe.crafterLabel} Lv ${f.recipe.minBuildingLevel}`
                : "Direct",
              buildingReady: f.buildingReady,
              blockers: f.buildingBlockers,
            })),
          },
          craftableTop25: analysis.craftableFoods.slice(0, 25).map((f) => ({
            name: f.item.name,
            tier: f.item.tier,
            nutrition: f.item.nutrition,
            effectiveSaturation: f.effectiveSaturation,
            buildingReady: f.buildingReady,
            blockers: f.buildingBlockers,
            biomes: f.requiredBiomeTags,
            steps: f.derivationChain.map(
              (s) =>
                `${s.outputName} (${s.crafterLabel} Lv ${s.minBuildingLevel}: ${s.inputs.map((i) => `${i.count}x ${i.name}`).join(" + ")})`
            ),
          })),
          topUnlockSuggestions: analysis.topUnlockSuggestions.slice(0, 8),
        };
      },
    }),

    lookup_food_recipe: tool({
      description:
        "Look up exact MineColonies 1.21 food items, recipes, derivative ingredients, food tiers (1-3), nutrition/saturation, and crop biome growing/drop requirements.",
      inputSchema: z.object({
        query: z
          .string()
          .describe("Food, crop, ingredient, or biome keyword (e.g. 'ramen', 'rice', 'butter', 'humid', 'tier 3')"),
      }),
      execute: async ({ query }) => {
        const catalog = getFoodCatalog();
        const q = query.trim().toLowerCase();
        const itemMap = new Map(catalog.items.map((i) => [i.id, i]));

        const matchingBiomes = catalog.biomeTags.filter(
          (b) =>
            b.name.toLowerCase().includes(q) ||
            b.id.toLowerCase().includes(q) ||
            b.biomes.some((bn) => bn.toLowerCase().includes(q))
        );

        const matchingItems = catalog.items
          .filter(
            (i) =>
              i.name.toLowerCase().includes(q) ||
              i.id.toLowerCase().includes(q) ||
              (i.cropPreferredBiome?.toLowerCase().includes(q) ?? false) ||
              (q === "tier 3" && i.tier === 3) ||
              (q === "tier 2" && i.tier === 2) ||
              (q === "tier 1" && i.tier === 1)
          )
          .slice(0, 12);

        return {
          items: matchingItems.map((item) => {
            const recs = catalog.recipes.filter((r) => r.outputId === item.id);
            return {
              id: item.id,
              name: item.name,
              category: item.category,
              tier: item.tier,
              nutrition: item.nutrition,
              effectiveSaturation: computeEffectiveSaturation(item),
              citizenEdible: item.citizenEdible,
              cropBiomeTag: item.cropBiomeTag,
              cropPreferredBiome: item.cropPreferredBiome,
              cropFarmland: item.cropFarmland,
              cropDroppedFrom: item.cropDroppedFrom,
              producedBy: item.producedBy,
              recipes: recs.map((r) => ({
                crafter: `${r.crafterLabel} Lv ${r.minBuildingLevel}`,
                outputCount: r.outputCount,
                researchId: r.researchId,
                inputs: r.inputs.map(
                  (inp) =>
                    `${inp.count}x ${itemMap.get(inp.itemId)?.name || inp.itemId}`
                ),
              })),
            };
          }),
          biomeTags: matchingBiomes.map((b) => ({
            id: b.id,
            name: b.name,
            crops: b.crops.map((cid) => itemMap.get(cid)?.name || cid),
            sampleBiomes: b.biomes.slice(0, 15),
          })),
        };
      },
    }),

    get_worker_skill_matrix: tool({
      description:
        "Look up the exact MineColonies 1.21 Primary & Secondary skills (and gameplay effects) for any worker/job, and optionally rank the active colony's citizens and Tavern visitors by how well their 11 skills match that job.",
      inputSchema: z.object({
        jobQuery: z
          .string()
          .optional()
          .describe("Job or building keyword, e.g. 'builder', 'chef', 'baker', 'knight', 'researcher'. Omit to list all 49 workers."),
        matchColonyCitizens: z
          .boolean()
          .optional()
          .describe("If true (and jobQuery matches a worker), ranks the active colony's citizens and Tavern visitors by Primary*2 + Secondary skill score."),
      }),
      execute: async ({ jobQuery, matchColonyCitizens }) => {
        const workers = findWorkerSkills(jobQuery);
        type RankedCandidate = {
          source: "citizen" | "tavern_visitor";
          name: string;
          currentJobOrCost: string;
          primaryLevel: number;
          secondaryLevel: number;
          score: number;
        };
        let citizenRanking: RankedCandidate[] | null = null;

        if (matchColonyCitizens && workers.length > 0 && params.defaultColonyId) {
          const state = await store.getColonyFullState(params.defaultColonyId);
          const target = workers[0];
          if (state?.latestSnapshot) {
            const ranked: RankedCandidate[] = [];
            for (const c of state.latestSnapshot.summary.citizens) {
              if (c.isChild || !c.skills) continue;
              const p = c.skills[target.primarySkill] ?? 0;
              const s = c.skills[target.secondarySkill] ?? 0;
              ranked.push({
                source: "citizen",
                name: c.name,
                currentJobOrCost: c.job,
                primaryLevel: p,
                secondaryLevel: s,
                score: p * 2 + s,
              });
            }
            for (const v of state.latestSnapshot.summary.tavernVisitors || []) {
              const p = v.skills[target.primarySkill] ?? 0;
              const s = v.skills[target.secondarySkill] ?? 0;
              ranked.push({
                source: "tavern_visitor",
                name: v.name,
                currentJobOrCost: `Recruit: ${v.recruitCostQty}x ${v.recruitItemLabel}`,
                primaryLevel: p,
                secondaryLevel: s,
                score: p * 2 + s,
              });
            }
            ranked.sort((a, b) => b.score - a.score);
            citizenRanking = ranked.slice(0, 10);
          }
        }

        return {
          matchedWorkers: workers.slice(0, 25).map((w) => ({
            jobId: w.jobId,
            name: w.name,
            buildingType: w.buildingType,
            buildingName: w.buildingName,
            primarySkill: w.primarySkill,
            secondarySkill: w.secondarySkill,
            primaryEffect: w.primaryEffect,
            secondaryEffect: w.secondaryEffect,
          })),
          citizenRanking,
        };
      },
    }),

    lookup_university_research: tool({
      description:
        "Search the complete 217-node MineColonies 1.21 University research tree for exact item costs, parent prerequisites, building requirements, University level, and unlocked effects.",
      inputSchema: z.object({
        query: z
          .string()
          .optional()
          .describe("Research name, effect, or unlocked building keyword (e.g. 'gourmand', 'outpost', 'hospital', 'citizen cap')"),
        branch: z
          .string()
          .optional()
          .describe("Optional branch: civilian, combat, technology, unlockable"),
      }),
      execute: async ({ query, branch }) => {
        const hits = searchUniversityResearches({ query, branch, limit: 15 });
        let unlockedIds = new Set<string>();
        if (params.defaultColonyId) {
          const state = await store.getColonyFullState(params.defaultColonyId);
          unlockedIds = new Set(
            (state?.research || [])
              .filter((r) => r.status === "unlocked")
              .flatMap((r) => [
                r.researchId.toLowerCase(),
                r.researchId.split("/").pop()?.toLowerCase() || "",
              ])
          );
        }

        return {
          results: hits.map((r) => ({
            id: r.id,
            name: r.name,
            branch: r.branch,
            universityLevel: r.researchLevel,
            parentResearch: r.parentResearch,
            alreadyUnlockedInColony:
              unlockedIds.has(r.id.toLowerCase()) ||
              unlockedIds.has(r.shortId.toLowerCase()) ||
              unlockedIds.has(`${r.branch}/${r.shortId}`.toLowerCase()),
            costs: r.costs.map((c) => `${c.count}x ${c.name}`),
            requirements: r.requirements.map((req) => req.label),
            effects: r.effects.map((e) => e.description),
          })),
        };
      },
    }),

    get_server_config: tool({
      description:
        "Read the synced Campfire Hosting server configuration (`minecolonies-server.toml` and safe `server.properties` gameplay settings) to answer questions using the server's actual rules.",
      inputSchema: z.object({
        query: z
          .string()
          .optional()
          .describe("Optional keyword to filter minecolonies-server.toml keys (e.g. 'raid', 'citizen', 'food', 'range')."),
      }),
      execute: async ({ query }) => {
        const cfg = await store.getSyncedServerConfig(params.workspaceId);
        if (!cfg) {
          return {
            message:
              "Server config has not been synced yet. Ask the user to click 'Sync Configs' in Server Settings.",
          };
        }
        const q = query?.trim().toLowerCase();
        const mcEntries = Object.entries(cfg.minecoloniesSettings).filter(
          ([k, v]) =>
            !q ||
            k.toLowerCase().includes(q) ||
            String(v).toLowerCase().includes(q)
        );
        return {
          syncedAt: cfg.syncedAt,
          minecoloniesConfigPath: cfg.minecoloniesConfigPath,
          serverProperties: cfg.serverProperties,
          minecoloniesSettings: Object.fromEntries(mcEntries.slice(0, 60)),
          totalMatchedSettings: mcEntries.length,
        };
      },
    }),
  };
}
