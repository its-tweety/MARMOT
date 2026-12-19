import { getDataStore } from "@/core/storage";
import { REGISTERED_MODULES } from "@/core/modules/registry";
import {
  getWikiBuildings,
  getWikiMeta,
  getWikiPages,
  getWikiResearch,
  getWikiStyles,
} from "@/modules/minecolonies/knowledge";
import { getFoodCatalog } from "@/modules/minecolonies-food/knowledge";
import { analyzeColonyFood } from "@/modules/minecolonies-food/solver";
import {
  DEFAULT_COLONY_FOOD_PANTRY,
  type ColonyFoodPantry,
} from "@/modules/minecolonies-food/types";
import { pickHighlightedMinecoloniesSettings } from "@/core/sftp/server-config-parser";
import { resolveActiveGuardCount } from "@/modules/minecolonies/citizen-utils";
import type {
  ColonyFullState,
  ServerMod,
  SyncedServerConfig,
  Workspace,
} from "@/core/types";

export interface BuiltContextResult {
  markdown: string;
  generatedAt: string;
  workspace: Workspace;
  activeColony: ColonyFullState | null;
  stats: {
    coloniesCount: number;
    modsCount: number;
    minecoloniesIntegrationsCount: number;
    wikiPagesCount: number;
    estimatedChars: number;
  };
}

export function formatContextMarkdown(params: {
  workspace: Workspace;
  allColoniesSummary: Array<{
    id: string;
    name: string;
    ownerName: string;
    style: string;
  }>;
  activeColony: ColonyFullState | null;
  activeColonyPantry?: ColonyFoodPantry | null;
  syncedServerConfig?: SyncedServerConfig | null;
  mods: ServerMod[];
}): string {
  const {
    workspace,
    allColoniesSummary,
    activeColony,
    activeColonyPantry,
    syncedServerConfig,
    mods,
  } = params;
  const wikiMeta = getWikiMeta();
  const wikiPages = getWikiPages();
  const wikiBuildings = getWikiBuildings();
  const wikiResearch = getWikiResearch();
  const wikiStyles = getWikiStyles();

  const buildingNameMap = new Map(wikiBuildings.map((b) => [b.id, b]));
  const researchNameMap = new Map(wikiResearch.map((r) => [r.id, r]));
  const styleNameMap = new Map(wikiStyles.map((s) => [s.id, s.name]));

  const lines: string[] = [];

  lines.push("# MARMOT — Live AI Context Manifest (`CONTEXT.md`)");
  lines.push("");
  lines.push(`- **Generated At**: ${new Date().toISOString()}`);
  lines.push(`- **Server Workspace**: ${workspace.name}`);
  lines.push(`- **Minecraft Version**: ${workspace.mcVersion}`);
  lines.push(`- **Modloader**: ${workspace.modloader}`);
  if (workspace.hostingNotes) {
    lines.push(`- **Hosting Notes**: ${workspace.hostingNotes}`);
  }
  lines.push(
    `- **Active Modules**: ${REGISTERED_MODULES.map((m) => `${m.name} (\`${m.id}\`)`).join(", ")}`
  );
  lines.push("");

  // Section 1: Server Colonies Overview & Active Colony State
  lines.push("## 1. MineColonies State");
  lines.push("");
  if (allColoniesSummary.length === 0) {
    lines.push("_No colonies have been created yet in this workspace._");
  } else {
    lines.push("### All Registered Colonies");
    for (const c of allColoniesSummary) {
      const marker =
        activeColony?.colony.id === c.id ? " **(ACTIVE FOCUS)**" : "";
      lines.push(
        `- **${c.name}**${marker} — ID: \`${c.id}\` · Mayor: ${c.ownerName} · Style: ${c.style}`
      );
    }
  }
  lines.push("");

  if (activeColony) {
    const col = activeColony.colony;
    const styleLabel =
      col.customStyleName || styleNameMap.get(col.styleId) || col.styleId;

    lines.push(`### Active Colony Snapshot: ${col.name}`);
    lines.push(`- **Mayor**: ${col.ownerName}`);
    lines.push(`- **Style**: ${styleLabel}`);
    lines.push(`- **Dimension**: ${col.dimension}`);
    if (col.summaryNotes) {
      lines.push(`- **Notes**: ${col.summaryNotes}`);
    }
    if (col.lastNbtImportAt) {
      lines.push(`- **Last NBT Import**: ${col.lastNbtImportAt}`);
    }

    lines.push("");
    lines.push(`#### Constructed Buildings (${activeColony.buildings.length})`);
    if (activeColony.buildings.length === 0) {
      lines.push("_No buildings recorded yet._");
    } else {
      for (const b of activeColony.buildings) {
        const meta = buildingNameMap.get(b.buildingType);
        const label = b.displayName || meta?.name || b.buildingType;
        const coords =
          b.x != null && b.z != null ? ` @ (${b.x}, ${b.y ?? "?"}, ${b.z})` : "";
        const note = b.notes ? ` — _${b.notes}_` : "";
        lines.push(
          `- **${label}** (\`${b.buildingType}\`): Level ${b.level}${coords}${note}`
        );
      }
    }

    const unlocked = activeColony.research.filter((r) => r.status === "unlocked");
    const inProgress = activeColony.research.filter(
      (r) => r.status === "in_progress"
    );
    lines.push("");
    lines.push(
      `#### University Research (${unlocked.length} unlocked, ${inProgress.length} in progress)`
    );
    if (unlocked.length === 0 && inProgress.length === 0) {
      lines.push("_No University research tracked yet._");
    } else {
      if (unlocked.length > 0) {
        lines.push(
          `- **Unlocked**: ${unlocked
            .map((r) => researchNameMap.get(r.researchId)?.name || r.researchId)
            .join(", ")}`
        );
      }
      if (inProgress.length > 0) {
        lines.push(
          `- **In Progress**: ${inProgress
            .map((r) => researchNameMap.get(r.researchId)?.name || r.researchId)
            .join(", ")}`
        );
      }
    }

    const openGoals = activeColony.goals.filter((g) => !g.completed);
    lines.push("");
    lines.push(`#### Open Colony Goals (${openGoals.length})`);
    if (openGoals.length === 0) {
      lines.push("_No open goals._");
    } else {
      for (const g of openGoals) {
        lines.push(`- [${g.priority.toUpperCase()}] ${g.title}`);
      }
    }

    if (activeColony.latestSnapshot) {
      const snap = activeColony.latestSnapshot.summary;
      lines.push("");
      lines.push(
        `#### Latest NBT Citizen Snapshot (${activeColony.latestSnapshot.sourceFilename})`
      );
      if (snap.colonyDay != null || snap.difficulty != null) {
        lines.push(
          `- Colony Day: ${snap.colonyDay ?? "?"} · Raid Difficulty: ${snap.difficulty ?? "?"} · Nights Since Last Raid: ${snap.nightsSinceLastRaid ?? "?"} · Past Raids: ${snap.raidHistory?.length ?? 0} · Claimed Chunks: ${snap.claimedChunks?.length ?? 0}`
        );
      }
      lines.push(
        `- Citizens: ${snap.citizenCount} · Guards: ${resolveActiveGuardCount(snap)} · Unemployed: ${snap.unemployedCount}${
          snap.averageHappiness != null
            ? ` · Avg Happiness: ${snap.averageHappiness.toFixed(1)}/10`
            : ""
        }`
      );
      if (snap.happinessBreakdown && Object.keys(snap.happinessBreakdown).length > 0) {
        const sortedMods = Object.entries(snap.happinessBreakdown)
          .sort((a, b) => a[1] - b[1])
          .map(([k, v]) => `${k}: ${v.toFixed(2)}`)
          .join(", ");
        lines.push(`- Happiness Modifiers (lowest first): ${sortedMods}`);
      }
      const jobs = Object.entries(snap.jobBreakdown)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 15)
        .map(([job, count]) => `${job}: ${count}`)
        .join(", ");
      if (jobs) {
        lines.push(`- Job Breakdown: ${jobs}`);
      }
      if (snap.fields && snap.fields.length > 0) {
        lines.push(
          `- Farm Fields (${snap.fields.length}): ${snap.fields
            .map((f) => `${f.crop} (${f.stage}) @ (${f.x}, ${f.z})`)
            .join(" · ")}`
        );
      }

      const workOrders = snap.workOrders || [];
      if (workOrders.length > 0) {
        lines.push("");
        lines.push(
          `#### Active Work Orders — Under Construction / Upgrade / Repair (${workOrders.length})`
        );
        for (const wo of workOrders) {
          const meta = wo.buildingType ? buildingNameMap.get(wo.buildingType) : undefined;
          const label = meta?.name || wo.displayName;
          const status = wo.claimedByBuilder ? "In Progress (Builder assigned)" : "Queued";
          const actionDesc =
            wo.action === "upgrade"
              ? `UPGRADE Lv ${wo.currentLevel} -> Lv ${wo.targetLevel}`
              : wo.action === "build"
                ? `BUILD Lv ${wo.targetLevel}`
                : wo.action.toUpperCase();
          const coords =
            wo.x != null && wo.z != null ? ` @ (${wo.x}, ${wo.y ?? "?"}, ${wo.z})` : "";
          lines.push(`- **${label}**: ${actionDesc} — ${status}${coords}`);
        }
      }

      const openReqs = (snap.openRequests || []).filter(
        (r) => r.kind !== "pickup" && r.kind !== "delivery"
      );
      if (openReqs.length > 0) {
        lines.push("");
        lines.push(`#### Open Colony Requests / Clipboard (${openReqs.length})`);
        for (const req of openReqs.slice(0, 18)) {
          const flags = [
            req.isBuildingResource ? "Builder" : null,
            req.state === "failed" ? "Stuck" : null,
            req.kind !== "item" ? req.kind : null,
          ]
            .filter(Boolean)
            .join(", ");
          lines.push(
            `- ${req.count}x **${req.itemLabel}** (${req.requesterLabel}${flags ? ` · ${flags}` : ""})`
          );
        }
        if (openReqs.length > 18) {
          lines.push(
            `_...and ${openReqs.length - 18} more open requests (inspect via get_colony_state)._`
          );
        }
      }

      const visitors = snap.tavernVisitors || [];
      if (visitors.length > 0) {
        lines.push("");
        lines.push(`#### Tavern Visitors (${visitors.length})`);
        for (const v of visitors) {
          const skillsStr = v.topSkills
            .map((s) => `${s.skill} ${s.level}`)
            .join(", ");
          lines.push(
            `- **${v.name}** — Recruit: ${v.recruitCostQty}x ${v.recruitItemLabel}${skillsStr ? ` · Top skills: ${skillsStr}` : ""}`
          );
        }
      }

      const graves = snap.graves || [];
      if (graves.length > 0) {
        lines.push("");
        lines.push(`#### Unclaimed Graves (${graves.length})`);
        for (const g of graves) {
          lines.push(
            `- Grave @ (${g.x}, ${g.y}, ${g.z}) — ${g.reserved ? "Undertaker assigned" : "UNCLAIMED"}`
          );
        }
      }
    }

    // Algorithmic 1.21 Food Planner Summary for the active colony
    try {
      const foodCatalog = getFoodCatalog();
      const pantry = activeColonyPantry || DEFAULT_COLONY_FOOD_PANTRY;
      const foodAnalysis = analyzeColonyFood(activeColony, pantry, foodCatalog);
      const menu = foodAnalysis.recommendedMenu;
      lines.push("");
      lines.push("#### Colony Food Plan (Algorithmic 1.21 Analysis)");
      lines.push(
        `- **Menu Status**: ${menu.status.toUpperCase()} (Residence Lv ${menu.targetHomeLevel} · Diversity ${menu.diversityCount}/${menu.minDiversityRequired} · MC Quality Meals ${menu.qualityCount}/${menu.minQualityRequired} · Tier 3 Great Food: ${menu.hasTier3Bonus ? "Yes" : "No"} · Disease Risk: ${menu.predictedDiseaseMultiplier}x)`
      );
      if (pantry.manualIngredients.length > 0) {
        lines.push(
          `- **Manual Storage Pantry**: ${pantry.manualIngredients.join(", ")}`
        );
      }
      if (menu.selectedFoods.length > 0) {
        lines.push(
          `- **Best Ready/Craftable Foods**: ${menu.selectedFoods
            .map(
              (f) =>
                `${f.item.name} (${f.item.tier > 0 ? `T${f.item.tier}` : "Vanilla"}${f.buildingReady ? "" : ", needs hut upgrade"})`
            )
            .join(", ")}`
        );
      }
      if (foodAnalysis.topUnlockSuggestions.length > 0) {
        lines.push(
          `- **Top Next Single-Ingredient Unlocks**: ${foodAnalysis.topUnlockSuggestions
            .slice(0, 4)
            .map(
              (u) =>
                `${u.name} (+${u.unlockedCount} foods${u.unlockedTier3 > 0 ? `, +${u.unlockedTier3} T3` : ""})`
            )
            .join(" · ")}`
        );
      }
    } catch {
      // Keep CONTEXT.md resilient if food catalog is unavailable in tests
    }

    lines.push("");
  }

  // Server Configuration (synced read-only via SFTP)
  if (
    syncedServerConfig &&
    (Object.keys(syncedServerConfig.minecoloniesSettings).length > 0 ||
      Object.keys(syncedServerConfig.serverProperties).length > 0)
  ) {
    lines.push("## Server Configuration (Synced via SFTP)");
    lines.push("");
    lines.push(`- **Synced At**: ${syncedServerConfig.syncedAt}`);
    const propsEntries = Object.entries(syncedServerConfig.serverProperties);
    if (propsEntries.length > 0) {
      lines.push(
        `- **server.properties**: ${propsEntries
          .map(([k, v]) => `${k}=${String(v)}`)
          .join(" · ")}`
      );
    }
    const highlighted = pickHighlightedMinecoloniesSettings(
      syncedServerConfig.minecoloniesSettings
    );
    if (highlighted.length > 0) {
      lines.push(
        `- **minecolonies-server.toml**: ${highlighted
          .map(
            (h) =>
              `${h.key.split(".").pop()}=${Array.isArray(h.value) ? `[${h.value.join(",")}]` : String(h.value)}`
          )
          .join(" · ")}`
      );
    }
    lines.push(
      "_Use `get_server_config` tool to inspect any other minecolonies-server.toml settings._"
    );
    lines.push("");
  }

  // Section 2: Server Modlist & MineColonies Integrations
  lines.push("## 2. Installed Server Mods & Integrations");
  lines.push("");
  const integratingMods = mods.filter((m) => m.integratesMinecolonies);
  const modsWithNotes = mods.filter((m) => m.customMarkdownNotes.trim().length > 0);
  lines.push(
    `- **Total Installed Mods**: ${mods.length} (${integratingMods.length} integrate/synergize with MineColonies; ${modsWithNotes.length} have custom Markdown notes)`
  );
  lines.push("");

  if (integratingMods.length > 0) {
    lines.push("### MineColonies-Integrating & Synergy Mods");
    for (const m of integratingMods) {
      lines.push(
        `- **${m.name}** (\`${m.slug}\`${m.version ? ` v${m.version}` : ""}): ${
          m.integrationSummary || m.description || "Flagged as MineColonies integration."
        }${m.customMarkdownNotes.trim() ? " _(has custom AI notes)_" : ""}`
      );
    }
    lines.push("");
  }

  if (mods.length > 0) {
    const otherMods = mods.filter((m) => !m.integratesMinecolonies);
    if (otherMods.length > 0) {
      lines.push("### Other Installed Server Mods");
      lines.push(
        otherMods
          .slice(0, 80)
          .map(
            (m) =>
              `${m.name} (\`${m.slug}\`${m.customMarkdownNotes.trim() ? ", has notes" : ""})`
          )
          .join(" · ")
      );
      if (otherMods.length > 80) {
        lines.push(`_...and ${otherMods.length - 80} more (query via get_installed_mods tool)._`);
      }
      lines.push("");
    }
  }

  // Section 3: Knowledge Base File Index (for on-demand read tools & external agents)
  lines.push("## 3. Knowledge Base File Index");
  lines.push("");
  lines.push(
    `Official wiki: \`${wikiMeta.sourceRepo}\` (commit \`${wikiMeta.sourceCommit}\`, ${wikiPages.length} Markdown files).`
  );
  lines.push(
    "MineColonies 1.21 source-extracted catalogs: `food-catalog.json` (150 items, 107 recipes, 4 crop biome tags — use `get_colony_food_plan` & `lookup_food_recipe`), `worker-skills.json` (49 workers × 11 skills — use `get_worker_skill_matrix`), and `university-research.json` (217 researches with exact costs & prerequisites — use `lookup_university_research`)."
  );
  lines.push(
    "Use `search_wiki` and `read_wiki_page` for detailed wiki guides."
  );
  lines.push("");

  const byCat = new Map<string, typeof wikiPages>();
  for (const p of wikiPages) {
    const list = byCat.get(p.category) || [];
    list.push(p);
    byCat.set(p.category, list);
  }

  for (const [cat, catPages] of byCat.entries()) {
    lines.push(`### Category: ${catPages[0]?.categoryLabel || cat} (\`${cat}\`, ${catPages.length} files)`);
    const compact = catPages
      .map((p) => {
        const aliasTag = p.aliases.length > 0 ? ` [aka ${p.aliases.join("/")}]` : "";
        return `\`${p.slug}\` (${p.title}${aliasTag})`;
      })
      .join(", ");
    lines.push(compact);
    lines.push("");
  }

  return lines.join("\n").trim() + "\n";
}

export async function buildLiveContext(options?: {
  colonyId?: string | null;
}): Promise<BuiltContextResult> {
  const store = getDataStore();
  const workspace = await store.getOrCreateWorkspace();
  const [colonies, mods, syncedServerConfig] = await Promise.all([
    store.listColonies(workspace.id),
    store.listMods(workspace.id),
    store.getSyncedServerConfig(workspace.id),
  ]);

  const targetColonyId = options?.colonyId || colonies[0]?.id || null;
  const [activeColony, activeColonyPantry] = targetColonyId
    ? await Promise.all([
        store.getColonyFullState(targetColonyId),
        store.getColonyFoodPantry(targetColonyId),
      ])
    : [null, null];

  const styleMap = new Map(getWikiStyles().map((s) => [s.id, s.name]));
  const allColoniesSummary = colonies.map((c) => ({
    id: c.id,
    name: c.name,
    ownerName: c.ownerName,
    style: c.customStyleName || styleMap.get(c.styleId) || c.styleId,
  }));

  const markdown = formatContextMarkdown({
    workspace,
    allColoniesSummary,
    activeColony,
    activeColonyPantry,
    syncedServerConfig,
    mods,
  });

  return {
    markdown,
    generatedAt: new Date().toISOString(),
    workspace,
    activeColony,
    stats: {
      coloniesCount: colonies.length,
      modsCount: mods.length,
      minecoloniesIntegrationsCount: mods.filter((m) => m.integratesMinecolonies)
        .length,
      wikiPagesCount: getWikiPages().length,
      estimatedChars: markdown.length,
    },
  };
}
