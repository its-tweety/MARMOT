import { getDataStore } from "@/core/storage";
import { REGISTERED_MODULES } from "@/core/modules/registry";
import {
  getWikiBuildings,
  getWikiMeta,
  getWikiPages,
  getWikiResearch,
  getWikiStyles,
} from "@/modules/minecolonies/knowledge";
import type { ColonyFullState, ServerMod, Workspace } from "@/core/types";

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
  mods: ServerMod[];
}): string {
  const { workspace, allColoniesSummary, activeColony, mods } = params;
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
        `- Citizens: ${snap.citizenCount} · Guards: ${snap.guardCount} · Unemployed: ${snap.unemployedCount}${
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
    }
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
    `Official source: \`${wikiMeta.sourceRepo}\` (commit \`${wikiMeta.sourceCommit}\`, ${wikiPages.length} indexed Markdown files).`
  );
  lines.push(
    "Use `search_wiki` and `read_wiki_page` to read full details before answering specific mechanics questions."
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
  const [colonies, mods] = await Promise.all([
    store.listColonies(workspace.id),
    store.listMods(workspace.id),
  ]);

  const targetColonyId = options?.colonyId || colonies[0]?.id || null;
  const activeColony = targetColonyId
    ? await store.getColonyFullState(targetColonyId)
    : null;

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
