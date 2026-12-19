import { getDataStore } from "@/core/storage";
import {
  getWikiBuildings,
  getWikiStyles,
} from "@/modules/minecolonies/knowledge";
import {
  getUniversityResearchCatalog,
  getWorkerSkillsCatalog,
} from "@/modules/minecolonies/source-knowledge";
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

export interface BuiltExternalContextResult {
  markdown: string;
  filename: string;
  generatedAt: string;
  colonyName: string | null;
  stats: {
    buildingsCount: number;
    citizensCount: number;
    openRequestsCount: number;
    modsCount: number;
    minecoloniesIntegrationsCount: number;
    estimatedChars: number;
    estimatedTokens: number;
  };
}

export function makeExternalContextFilename(colonyName?: string | null): string {
  const slug = (colonyName || "colony")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `MARMOT_EXTERNAL_${slug || "colony"}.md`;
}

function escapeTableCell(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\r?\n/g, " ").trim();
}

function normalizeResearchId(id: string): string {
  return id
    .trim()
    .toLowerCase()
    .replace(/^minecolonies:/, "");
}

function formatTomlValue(value: string | number | boolean | string[]): string {
  return Array.isArray(value) ? `[${value.join(", ")}]` : String(value);
}

/**
 * Generates a self-contained, deeply detailed Markdown dossier for a single colony,
 * purpose-built for external AI agents (Claude, ChatGPT, Gemini, Cursor, etc.)
 * that do NOT have access to MARMOT's internal wiki/database tools.
 */
export function formatExternalColonyContextMarkdown(params: {
  workspace: Workspace;
  colony: ColonyFullState | null;
  colonyPantry?: ColonyFoodPantry | null;
  syncedServerConfig?: SyncedServerConfig | null;
  mods: ServerMod[];
}): string {
  const { workspace, colony, colonyPantry, syncedServerConfig, mods } = params;
  const wikiBuildings = getWikiBuildings();
  const wikiStyles = getWikiStyles();
  const buildingNameMap = new Map(wikiBuildings.map((b) => [b.id, b]));
  const styleNameMap = new Map(wikiStyles.map((s) => [s.id, s.name]));

  const workerCatalog = (() => {
    try {
      return getWorkerSkillsCatalog();
    } catch {
      return null;
    }
  })();

  const researchCatalog = (() => {
    try {
      return getUniversityResearchCatalog();
    } catch {
      return null;
    }
  })();

  const lines: string[] = [];
  const colName = colony?.colony.name || "No Colony Selected";

  lines.push(`# MineColonies Full Colony Dossier — ${colName}`);
  lines.push("");
  lines.push(
    "> **Self-Contained External AI Context** exported from MARMOT. All live colony data (extracted from `colony*.dat` NBT), MineColonies 1.21 exact mechanics (worker skills, food planner chains, University tree), synced server configs, and installed mods are embedded directly below. You do not need any external tools to answer in full depth."
  );
  lines.push("");
  lines.push("## 0. Server & Advisor Briefing");
  lines.push(`- **Exported At**: ${new Date().toISOString()}`);
  lines.push(`- **Server Workspace**: ${workspace.name}`);
  lines.push(`- **Minecraft Version**: ${workspace.mcVersion} (${workspace.modloader})`);
  if (workspace.hostingNotes) {
    lines.push(`- **Hosting Notes**: ${workspace.hostingNotes}`);
  }
  lines.push(
    "- **Important 1.21 MineColonies Rules**: Keep advice grounded in MineColonies 1.21 (NeoForge) mechanics — e.g. food diversity/quality tiers by Residence level, exact 1.21 worker Primary/Secondary skills below, Warehouse/Courier delivery priorities, Builder level caps, and synergy with the installed mods listed in Section 10."
  );
  lines.push("");

  if (!colony) {
    lines.push("_No colony is currently selected or created in this workspace._");
    lines.push("");
    return lines.join("\n").trim() + "\n";
  }

  const col = colony.colony;
  const styleLabel =
    col.customStyleName || styleNameMap.get(col.styleId) || col.styleId;
  const snap = colony.latestSnapshot?.summary || null;

  // Section 1: Colony Profile & Health
  lines.push("## 1. Colony Overview & Health");
  lines.push("");
  lines.push(`- **Colony Name**: ${col.name}`);
  lines.push(`- **Mayor / Owner**: ${col.ownerName}`);
  lines.push(`- **Style Pack**: ${styleLabel}`);
  lines.push(`- **Dimension**: ${col.dimension}`);
  if (col.summaryNotes) {
    lines.push(`- **Mayor Notes**: ${col.summaryNotes}`);
  }
  if (col.lastNbtImportAt) {
    lines.push(
      `- **Last NBT Sync**: ${col.lastNbtImportAt}${colony.latestSnapshot?.sourceFilename ? ` (\`${colony.latestSnapshot.sourceFilename}\`)` : ""}`
    );
  }

  if (snap) {
    const metaBits = [
      snap.colonyDay != null ? `Colony Day: ${snap.colonyDay}` : null,
      snap.difficulty != null ? `Raid Difficulty: ${snap.difficulty}` : null,
      snap.nightsSinceLastRaid != null
        ? `Nights Since Last Raid: ${snap.nightsSinceLastRaid}`
        : null,
      snap.claimedChunks ? `Claimed Chunks: ${snap.claimedChunks.length}` : null,
      snap.raidHistory ? `Recorded Raids: ${snap.raidHistory.length}` : null,
    ].filter(Boolean);
    if (metaBits.length > 0) {
      lines.push(`- **Colony Status**: ${metaBits.join(" · ")}`);
    }
    lines.push(
      `- **Population**: ${snap.citizenCount} total · ${resolveActiveGuardCount(snap)} guards · ${snap.unemployedCount} unemployed${
        snap.averageHappiness != null
          ? ` · Avg Happiness: ${snap.averageHappiness.toFixed(2)}/10`
          : ""
      }`
    );

    if (snap.happinessBreakdown && Object.keys(snap.happinessBreakdown).length > 0) {
      const sortedMods = Object.entries(snap.happinessBreakdown)
        .sort((a, b) => a[1] - b[1])
        .map(([k, v]) => `${k}: ${v.toFixed(2)}`)
        .join(" · ");
      lines.push(`- **Happiness Modifiers (lowest → highest)**: ${sortedMods}`);
    }

    const jobs = Object.entries(snap.jobBreakdown)
      .sort((a, b) => b[1] - a[1])
      .map(([job, count]) => `${job}: ${count}`)
      .join(", ");
    if (jobs) {
      lines.push(`- **Job Distribution**: ${jobs}`);
    }
  }

  const openGoals = colony.goals.filter((g) => !g.completed);
  if (openGoals.length > 0) {
    lines.push("");
    lines.push(`### Open Mayor Goals (${openGoals.length})`);
    for (const g of openGoals) {
      lines.push(
        `- [${g.priority.toUpperCase()}] **${g.title}**${g.description ? ` — ${g.description}` : ""}`
      );
    }
  }
  lines.push("");

  // Section 2: Constructed Buildings & Active Work Orders
  lines.push(`## 2. Constructed Buildings (${colony.buildings.length}) & Work Orders`);
  lines.push("");
  if (colony.buildings.length === 0) {
    lines.push("_No buildings recorded yet._");
  } else {
    const footprintByCoord = new Map<string, string>();
    for (const fp of snap?.buildingFootprints || []) {
      const w = Math.abs(fp.maxX - fp.minX) + 1;
      const d = Math.abs(fp.maxZ - fp.minZ) + 1;
      footprintByCoord.set(`${fp.x},${fp.z}`, `${w}×${d}`);
    }

    const sortedBuildings = [...colony.buildings].sort((a, b) => {
      if (a.buildingType !== b.buildingType) {
        return a.buildingType.localeCompare(b.buildingType);
      }
      return b.level - a.level;
    });

    lines.push("| Building | Type ID | Level | Coordinates | Size | Notes |");
    lines.push("| --- | --- | :---: | --- | :---: | --- |");
    for (const b of sortedBuildings) {
      const meta = buildingNameMap.get(b.buildingType);
      const label = b.displayName || meta?.name || b.buildingType;
      const coords =
        b.x != null && b.z != null ? `(${b.x}, ${b.y ?? "?"}, ${b.z})` : "—";
      const size =
        b.x != null && b.z != null
          ? footprintByCoord.get(`${b.x},${b.z}`) || "—"
          : "—";
      lines.push(
        `| ${escapeTableCell(label)} | \`${escapeTableCell(b.buildingType)}\` | ${b.level} | ${coords} | ${size} | ${escapeTableCell(b.notes || "—")} |`
      );
    }
  }

  const workOrders = snap?.workOrders || [];
  if (workOrders.length > 0) {
    lines.push("");
    lines.push(`### Active Work Orders (${workOrders.length})`);
    for (const wo of workOrders) {
      const meta = wo.buildingType ? buildingNameMap.get(wo.buildingType) : undefined;
      const label = meta?.name || wo.displayName;
      const actionDesc =
        wo.action === "upgrade"
          ? `UPGRADE Lv ${wo.currentLevel} → Lv ${wo.targetLevel}`
          : wo.action === "build"
            ? `BUILD Lv ${wo.targetLevel}`
            : wo.action.toUpperCase();
      const status = wo.claimedByBuilder
        ? `In Progress (Builder @ ${wo.claimedByBuilder.x}, ${wo.claimedByBuilder.y}, ${wo.claimedByBuilder.z})`
        : "Queued (Unassigned)";
      const coords =
        wo.x != null && wo.z != null ? ` @ (${wo.x}, ${wo.y ?? "?"}, ${wo.z})` : "";
      lines.push(
        `- **${label}** — ${actionDesc} · Priority ${wo.priority} · ${status}${coords}${wo.cleared ? " · Cleared" : ""}`
      );
    }
  }
  lines.push("");

  // Section 3: Citizens & Complete Skill Breakdown
  const citizens = snap?.citizens || [];
  lines.push(`## 3. Citizens & Individual Skills (${citizens.length})`);
  lines.push("");
  if (citizens.length === 0) {
    lines.push("_No individual citizen data imported yet (sync `colony*.dat` to populate)._");
  } else {
    const sortedCitizens = [...citizens].sort((a, b) => {
      if ((a.isChild ? 1 : 0) !== (b.isChild ? 1 : 0)) {
        return (a.isChild ? 1 : 0) - (b.isChild ? 1 : 0);
      }
      return a.job.localeCompare(b.job) || a.name.localeCompare(b.name);
    });

    lines.push("| Name | Job | Status | Happy | Sat / Div | Skills |");
    lines.push("| --- | --- | --- | :---: | :---: | --- |");
    for (const c of sortedCitizens) {
      const flags = [
        c.isChild ? "Child" : null,
        c.diseaseName ? `Sick: ${c.diseaseName}` : null,
        c.isMourning ? "Mourning" : null,
        c.isPaused ? "Paused" : null,
      ].filter(Boolean);
      const statusStr = flags.length > 0 ? flags.join(", ") : "OK";
      const happyStr = c.happiness != null ? c.happiness.toFixed(1) : "—";
      const satStr =
        c.saturation != null
          ? `${c.saturation.toFixed(1)}${c.foodDiversity != null ? ` / ${c.foodDiversity}d` : ""}`
          : c.foodDiversity != null
            ? `— / ${c.foodDiversity}d`
            : "—";

      const skillsStr = c.skills
        ? Object.entries(c.skills)
            .filter(([, lvl]) => lvl > 0)
            .sort((a, b) => b[1] - a[1])
            .map(([skill, lvl]) => `${skill.slice(0, 3)}:${lvl}`)
            .join(", ")
        : "—";

      lines.push(
        `| ${escapeTableCell(c.name)} | ${escapeTableCell(c.job)} | ${escapeTableCell(statusStr)} | ${happyStr} | ${satStr} | ${escapeTableCell(skillsStr || "—")} |`
      );
    }
    lines.push("");
    lines.push(
      "_Skill abbreviations: Ath=Athletics, Dex=Dexterity, Str=Strength, Agi=Agility, Sta=Stamina, Man=Mana, Ada=Adaptability, Foc=Focus, Cre=Creativity, Kno=Knowledge, Int=Intelligence._"
    );
  }
  lines.push("");

  // Section 4: Official 1.21 Worker Skill Matrix (filtered to colony buildings + key workers)
  if (workerCatalog && workerCatalog.workers.length > 0) {
    const colonyBuildingTypes = new Set(
      colony.buildings.map((b) => b.buildingType.toLowerCase())
    );
    const relevantWorkers = workerCatalog.workers.filter(
      (w) =>
        colonyBuildingTypes.size === 0 ||
        colonyBuildingTypes.has(w.buildingType.toLowerCase()) ||
        w.buildings.some((bt) => colonyBuildingTypes.has(bt.toLowerCase()))
    );
    const workersToList =
      relevantWorkers.length > 0 ? relevantWorkers : workerCatalog.workers;

    lines.push(
      `## 4. MineColonies 1.21 Worker Skill Matrix (${workersToList.length} Colony-Relevant Jobs)`
    );
    lines.push("");
    lines.push("| Worker | Building | Primary Skill | Secondary Skill | Effects |");
    lines.push("| --- | --- | --- | --- | --- |");
    for (const w of workersToList) {
      const effects = [
        w.primaryEffect ? `1st: ${w.primaryEffect}` : null,
        w.secondaryEffect ? `2nd: ${w.secondaryEffect}` : null,
      ]
        .filter(Boolean)
        .join("; ");
      lines.push(
        `| ${escapeTableCell(w.name)} | ${escapeTableCell(w.buildingName)} | ${escapeTableCell(w.primarySkill)} | ${escapeTableCell(w.secondarySkill)} | ${escapeTableCell(effects || w.skillsDescription || "—")} |`
      );
    }
    lines.push("");
  }

  // Section 5: Open Requests, Tavern Visitors, Graves
  const allReqs = snap?.openRequests || [];
  const actionableReqs = allReqs.filter(
    (r) => r.kind !== "pickup" && r.kind !== "delivery"
  );
  const courierReqsCount = allReqs.length - actionableReqs.length;
  const visitors = snap?.tavernVisitors || [];
  const graves = snap?.graves || [];

  lines.push("## 5. Open Requests (Clipboard), Tavern Visitors & Graves");
  lines.push("");
  lines.push(
    `### Open Requests (${actionableReqs.length} actionable${courierReqsCount > 0 ? ` · ${courierReqsCount} courier pickup/delivery tasks` : ""})`
  );
  if (actionableReqs.length === 0) {
    lines.push("_No open crafting/item/tool requests._");
  } else {
    for (const req of actionableReqs) {
      const flags = [
        req.isBuildingResource ? "Builder" : null,
        req.state === "failed" ? "STUCK/FAILED" : req.state,
        req.kind !== "item" ? req.kind : null,
      ]
        .filter(Boolean)
        .join(", ");
      const pos = req.requesterPos
        ? ` @ (${req.requesterPos.x}, ${req.requesterPos.y}, ${req.requesterPos.z})`
        : "";
      lines.push(
        `- ${req.count}x **${req.itemLabel}**${req.itemId ? ` (\`${req.itemId}\`)` : ""} — ${req.requesterLabel}${pos} [${flags}]`
      );
    }
  }

  if (visitors.length > 0) {
    lines.push("");
    lines.push(`### Tavern Visitors (${visitors.length})`);
    for (const v of visitors) {
      const allSkills = Object.entries(v.skills || {})
        .filter(([, lvl]) => lvl > 0)
        .sort((a, b) => b[1] - a[1])
        .map(([skill, lvl]) => `${skill} ${lvl}`)
        .join(", ");
      lines.push(
        `- **${v.name}** — Recruit Cost: ${v.recruitCostQty}x ${v.recruitItemLabel}${allSkills ? ` · Skills: ${allSkills}` : ""}`
      );
    }
  }

  if (graves.length > 0) {
    lines.push("");
    lines.push(`### Unclaimed Graves (${graves.length})`);
    for (const g of graves) {
      lines.push(
        `- Grave @ (${g.x}, ${g.y}, ${g.z}) — ${g.reserved ? "Undertaker assigned" : "UNCLAIMED"}`
      );
    }
  }
  lines.push("");

  // Section 6: Farm Fields & Complete Food Plan
  lines.push("## 6. Farm Fields & MineColonies 1.21 Food Plan");
  lines.push("");
  const fields = snap?.fields || [];
  if (fields.length > 0) {
    lines.push(`### Farm Fields (${fields.length})`);
    for (const f of fields) {
      lines.push(
        `- **${f.crop}** (${f.kind}, ${f.stage}) @ (${f.x}, ${f.y}, ${f.z}) · radius [${f.radius.join(",")}]`
      );
    }
    lines.push("");
  }

  try {
    const foodCatalog = getFoodCatalog();
    const pantry = colonyPantry || DEFAULT_COLONY_FOOD_PANTRY;
    const analysis = analyzeColonyFood(colony, pantry, foodCatalog);
    const menu = analysis.recommendedMenu;

    lines.push("### 1.21 Algorithmic Food Plan");
    lines.push(
      `- **Menu Status**: ${menu.status.toUpperCase()} (Target Residence Lv ${menu.targetHomeLevel} · Min Nutrition ${menu.minNutritionRequired} · Diversity ${menu.diversityCount}/${menu.minDiversityRequired} · MC Quality Meals ${menu.qualityCount}/${menu.minQualityRequired} · Tier 3 Great Food: ${menu.hasTier3Bonus ? "Yes" : "No"} · Predicted Disease Risk: ${menu.predictedDiseaseMultiplier}x)`
    );
    if (menu.summaryNotes.length > 0) {
      for (const note of menu.summaryNotes) {
        lines.push(`- ${note}`);
      }
    }

    const colonySources = analysis.availableSources.filter(
      (s) => s.sourceKind !== "manual"
    );
    if (colonySources.length > 0) {
      lines.push(
        `- **Colony-Produced Base Ingredients (${colonySources.length})**: ${colonySources
          .map((s) => `${s.name} (${s.sourceLabel})`)
          .join(", ")}`
      );
    }
    if (pantry.manualIngredients.length > 0) {
      lines.push(
        `- **Manual Storage Pantry (${pantry.manualIngredients.length})**: ${pantry.manualIngredients.join(", ")}`
      );
    }
    if (analysis.derivedIngredients.length > 0) {
      lines.push(
        `- **Auto-Derivable Intermediate Ingredients**: ${analysis.derivedIngredients
          .map((d) => d.name)
          .join(", ")}`
      );
    }

    if (analysis.craftableFoods.length > 0) {
      lines.push("");
      lines.push(`### Ready / Craftable Foods (${analysis.craftableFoods.length})`);
      lines.push("| Food | Tier | Eff. Sat | Crafter / Building | Ready | Notes / Chain |");
      lines.push("| --- | :---: | :---: | --- | :---: | --- |");
      for (const f of analysis.craftableFoods.slice(0, 45)) {
        const tierStr = f.item.tier > 0 ? `T${f.item.tier}` : "Vanilla";
        const crafter = f.recipe
          ? `${f.recipe.crafterLabel} Lv ${f.recipe.minBuildingLevel}+`
          : "Direct Produce";
        const chain =
          f.derivationChain.length > 0
            ? f.derivationChain
                .map(
                  (step) =>
                    `${step.outputName} (${step.inputs.map((i) => `${i.count}x ${i.name}`).join(" + ")})`
                )
                .join(" → ")
            : "Direct";
        const blockerNote =
          f.buildingBlockers.length > 0
            ? `Blocked: ${f.buildingBlockers.join("; ")}`
            : chain;
        lines.push(
          `| ${escapeTableCell(f.item.name)} | ${tierStr} | ${f.effectiveSaturation.toFixed(1)} | ${escapeTableCell(crafter)} | ${f.buildingReady ? "Yes" : "No"} | ${escapeTableCell(blockerNote)} |`
        );
      }
    }

    if (analysis.topUnlockSuggestions.length > 0) {
      lines.push("");
      lines.push("### Top Single-Ingredient Food Unlocks");
      for (const u of analysis.topUnlockSuggestions.slice(0, 10)) {
        const biome = u.cropPreferredBiome || u.cropBiomeTag || "Any biome";
        lines.push(
          `- **${u.name}** (${biome}${u.producedBy.length > 0 ? ` · ${u.producedBy.join("/")}` : ""}): unlocks +${u.unlockedCount} foods (+${u.unlockedTier3} T3, +${u.unlockedTier2} T2) — e.g. ${u.topUnlockedNames.slice(0, 4).join(", ")}`
        );
      }
    }
  } catch {
    lines.push("_Food catalog unavailable._");
  }
  lines.push("");

  // Section 7: University Research (Unlocked, In Progress, & Next Unlockable)
  const unlockedIds = new Set(
    colony.research
      .filter((r) => r.status === "unlocked")
      .map((r) => normalizeResearchId(r.researchId))
  );
  const inProgressIds = new Set(
    colony.research
      .filter((r) => r.status === "in_progress")
      .map((r) => normalizeResearchId(r.researchId))
  );
  const uniLevel = colony.buildings
    .filter((b) => b.buildingType.toLowerCase() === "university")
    .reduce((max, b) => Math.max(max, b.level), 0);

  lines.push(
    `## 7. University Research (University Lv ${uniLevel} · ${unlockedIds.size} Unlocked · ${inProgressIds.size} In Progress)`
  );
  lines.push("");

  const catalogById = new Map(
    (researchCatalog?.researches || []).map((r) => [normalizeResearchId(r.id), r])
  );
  const catalogByShort = new Map(
    (researchCatalog?.researches || []).map((r) => [
      normalizeResearchId(r.shortId),
      r,
    ])
  );

  const resolveResearch = (rawId: string) => {
    const norm = normalizeResearchId(rawId);
    return catalogById.get(norm) || catalogByShort.get(norm) || null;
  };

  if (unlockedIds.size === 0 && inProgressIds.size === 0) {
    lines.push("_No University research tracked yet._");
  } else {
    if (inProgressIds.size > 0) {
      lines.push("### In Progress");
      for (const id of inProgressIds) {
        const entry = resolveResearch(id);
        const eff = entry?.effects.map((e) => e.description).join("; ");
        lines.push(
          `- **${entry?.name || id}** (\`${entry?.branch || "?"}\`, Lv ${entry?.researchLevel ?? "?"})${eff ? ` — ${eff}` : ""}`
        );
      }
      lines.push("");
    }

    if (unlockedIds.size > 0) {
      lines.push("### Unlocked Researches");
      const byBranch = new Map<string, string[]>();
      for (const id of unlockedIds) {
        const entry = resolveResearch(id);
        const branch = entry?.branch || id.split("/")[0] || "other";
        const label = entry?.name || id;
        const list = byBranch.get(branch) || [];
        list.push(label);
        byBranch.set(branch, list);
      }
      for (const [branch, names] of byBranch.entries()) {
        lines.push(`- **${branch}** (${names.length}): ${names.sort().join(", ")}`);
      }
    }
  }

  if (researchCatalog && uniLevel > 0) {
    const unlockedNormalized = new Set<string>();
    for (const id of unlockedIds) {
      unlockedNormalized.add(id);
      const entry = resolveResearch(id);
      if (entry) {
        unlockedNormalized.add(normalizeResearchId(entry.id));
        unlockedNormalized.add(normalizeResearchId(entry.shortId));
      }
    }

    const availableNext = researchCatalog.researches.filter((r) => {
      const nid = normalizeResearchId(r.id);
      const nshort = normalizeResearchId(r.shortId);
      if (unlockedNormalized.has(nid) || unlockedNormalized.has(nshort)) {
        return false;
      }
      if (inProgressIds.has(nid) || inProgressIds.has(nshort)) return false;
      if (r.researchLevel > uniLevel) return false;
      if (!r.parentResearch) return true;
      const nparent = normalizeResearchId(r.parentResearch);
      return unlockedNormalized.has(nparent);
    });

    if (availableNext.length > 0) {
      lines.push("");
      lines.push(
        `### Currently Unlockable Next Researches (University Lv ≤ ${uniLevel} · ${availableNext.length} available)`
      );
      for (const r of availableNext.slice(0, 40)) {
        const costs = r.costs.map((c) => `${c.count}x ${c.name}`).join(", ");
        const reqs = r.requirements.map((req) => req.label).join(", ");
        const eff = r.effects.map((e) => e.description).join("; ");
        lines.push(
          `- **${r.name}** (\`${r.branch}\`, Lv ${r.researchLevel}) — ${eff || r.subtitle || "—"}${reqs ? ` · Req: ${reqs}` : ""}${costs ? ` · Cost: ${costs}` : ""}`
        );
      }
    }
  }
  lines.push("");

  // Section 8: Raid History, Chronicle & Daily Stats
  const raids = snap?.raidHistory || [];
  const events = snap?.recentEvents || [];
  const dailyStats = snap?.dailyStats || [];
  if (raids.length > 0 || events.length > 0 || dailyStats.length > 0) {
    lines.push("## 8. Raid History, Recent Chronicle & Daily Stats");
    lines.push("");
    if (raids.length > 0) {
      lines.push(`### Recent Raids (${raids.length})`);
      for (const r of raids.slice(-10)) {
        lines.push(
          `- **${r.raidType}** · Raiders: ${r.raiderAmount} · Difficulty: ${r.difficulty} · Lost Citizens: ${r.lostCitizens}`
        );
      }
      lines.push("");
    }
    if (events.length > 0) {
      lines.push(`### Recent Chronicle Events (${Math.min(events.length, 20)})`);
      for (const ev of events.slice(0, 20)) {
        const pos =
          ev.x != null && ev.z != null ? ` @ (${ev.x}, ${ev.y ?? "?"}, ${ev.z})` : "";
        lines.push(
          `- [${ev.eventType}] ${ev.label}${ev.detail ? ` — ${ev.detail}` : ""}${pos}`
        );
      }
      lines.push("");
    }
    if (dailyStats.length > 0) {
      lines.push("### Colony Statistics Totals");
      for (const st of dailyStats.slice(0, 15)) {
        const recent = st.recentDays
          .slice(-5)
          .map((d) => `D${d.day}:${d.value}`)
          .join(", ");
        lines.push(
          `- **${st.label}**: total ${st.total}${recent ? ` (recent: ${recent})` : ""}`
        );
      }
      lines.push("");
    }
  }

  // Section 9: Server Configuration (Synced via SFTP)
  if (
    syncedServerConfig &&
    (Object.keys(syncedServerConfig.minecoloniesSettings).length > 0 ||
      Object.keys(syncedServerConfig.serverProperties).length > 0)
  ) {
    lines.push("## 9. Live Server Configuration (Synced via SFTP)");
    lines.push("");
    lines.push(`- **Synced At**: ${syncedServerConfig.syncedAt}`);
    const propEntries = Object.entries(syncedServerConfig.serverProperties);
    if (propEntries.length > 0) {
      lines.push("");
      lines.push("### server.properties (Gameplay Settings)");
      lines.push(
        propEntries.map(([k, v]) => `- \`${k}\`: \`${String(v)}\``).join("\n")
      );
    }

    const mcEntries = Object.entries(syncedServerConfig.minecoloniesSettings);
    if (mcEntries.length > 0) {
      const highlighted = pickHighlightedMinecoloniesSettings(
        syncedServerConfig.minecoloniesSettings
      );
      const highlightedKeys = new Set(highlighted.map((h) => h.key));
      lines.push("");
      lines.push("### minecolonies-server.toml");
      if (highlighted.length > 0) {
        lines.push("**Key Gameplay Rules:**");
        for (const h of highlighted) {
          lines.push(`- \`${h.key}\`: \`${formatTomlValue(h.value)}\``);
        }
      }
      const otherMc = mcEntries.filter(([k]) => !highlightedKeys.has(k));
      if (otherMc.length > 0) {
        lines.push("");
        lines.push("**Additional Server Rules:**");
        lines.push(
          otherMc
            .map(([k, v]) => `\`${k}=${formatTomlValue(v)}\``)
            .join(" · ")
        );
      }
    }
    lines.push("");
  }

  // Section 10: Complete Installed Mods List & Custom Notes
  lines.push(`## 10. Installed Server Mods (${mods.length} Total)`);
  lines.push("");
  const integratingMods = mods.filter((m) => m.integratesMinecolonies);
  const otherMods = mods.filter((m) => !m.integratesMinecolonies);

  if (integratingMods.length > 0) {
    lines.push(
      `### MineColonies-Integrating & Synergy Mods (${integratingMods.length})`
    );
    for (const m of integratingMods) {
      lines.push(
        `- **${m.name}** (\`${m.slug}\`${m.version ? ` v${m.version}` : ""}): ${
          m.integrationSummary || m.description || "MineColonies synergy mod."
        }`
      );
      if (m.customMarkdownNotes.trim()) {
        lines.push(`  - _Custom Server Notes_: ${m.customMarkdownNotes.trim()}`);
      }
    }
    lines.push("");
  }

  if (otherMods.length > 0) {
    lines.push(`### All Other Installed Mods (${otherMods.length})`);
    const withNotes = otherMods.filter((m) => m.customMarkdownNotes.trim());
    const withoutNotes = otherMods.filter((m) => !m.customMarkdownNotes.trim());

    for (const m of withNotes) {
      lines.push(
        `- **${m.name}** (\`${m.slug}\`${m.version ? ` v${m.version}` : ""})${m.description ? ` — ${m.description}` : ""}`
      );
      lines.push(`  - _Custom Server Notes_: ${m.customMarkdownNotes.trim()}`);
    }
    if (withoutNotes.length > 0) {
      lines.push(
        withoutNotes
          .map((m) => `${m.name} (\`${m.slug}\`${m.version ? ` ${m.version}` : ""})`)
          .join(" · ")
      );
    }
    lines.push("");
  }

  return lines.join("\n").trim() + "\n";
}

export async function buildExternalColonyContext(options?: {
  colonyId?: string | null;
}): Promise<BuiltExternalContextResult> {
  const store = getDataStore();
  const workspace = await store.getOrCreateWorkspace();
  const [colonies, mods, syncedServerConfig] = await Promise.all([
    store.listColonies(workspace.id),
    store.listMods(workspace.id),
    store.getSyncedServerConfig(workspace.id),
  ]);

  const targetColonyId = options?.colonyId || colonies[0]?.id || null;
  const [colony, colonyPantry] = targetColonyId
    ? await Promise.all([
        store.getColonyFullState(targetColonyId),
        store.getColonyFoodPantry(targetColonyId),
      ])
    : [null, null];

  const markdown = formatExternalColonyContextMarkdown({
    workspace,
    colony,
    colonyPantry,
    syncedServerConfig,
    mods,
  });

  const snap = colony?.latestSnapshot?.summary;
  const actionableReqs = (snap?.openRequests || []).filter(
    (r) => r.kind !== "pickup" && r.kind !== "delivery"
  );

  return {
    markdown,
    filename: makeExternalContextFilename(colony?.colony.name),
    generatedAt: new Date().toISOString(),
    colonyName: colony?.colony.name ?? null,
    stats: {
      buildingsCount: colony?.buildings.length ?? 0,
      citizensCount: snap?.citizenCount ?? 0,
      openRequestsCount: actionableReqs.length,
      modsCount: mods.length,
      minecoloniesIntegrationsCount: mods.filter((m) => m.integratesMinecolonies)
        .length,
      estimatedChars: markdown.length,
      estimatedTokens: Math.ceil(markdown.length / 4),
    },
  };
}
