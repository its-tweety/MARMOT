import fs from "node:fs";
import path from "node:path";
import {
  loadBuildingsIndex,
  loadLangMap,
  readJson,
  resolveItemDisplayName,
  titleCaseSlug,
  writeJson,
  type BuildingIndexEntry,
} from "./utils";

export interface ResearchBranchEntry {
  id: string;
  shortId: string;
  name: string;
  baseTime: number;
  sortOrder: number;
  branchType?: string;
  hidden?: boolean;
}

export interface ResearchCostEntry {
  itemId: string;
  name: string;
  count: number;
  isTag?: boolean;
}

export interface ResearchRequirementEntry {
  type: "building" | "single-building" | "alternate-building";
  building: string;
  alternateBuildings?: string[];
  level: number;
  label: string;
}

export interface ResearchEffectEntry {
  id: string;
  level: number;
  description: string;
  subtitle?: string;
}

export interface UniversityResearchEntry {
  id: string;
  shortId: string;
  branch: string;
  name: string;
  subtitle: string | null;
  researchLevel: number;
  sortOrder: number;
  parentResearch: string | null;
  exclusiveChildResearch?: boolean;
  noReset?: boolean;
  autostart?: boolean;
  hidden?: boolean;
  instant?: boolean;
  costs: ResearchCostEntry[];
  requirements: ResearchRequirementEntry[];
  effects: ResearchEffectEntry[];
}

export interface UniversityResearchDataset {
  meta: {
    source: string;
    generatedAt: string;
    branchCount: number;
    researchCount: number;
    effectCount: number;
  };
  branches: ResearchBranchEntry[];
  researches: UniversityResearchEntry[];
}

interface RawBranchJson {
  "base-time"?: number;
  "branch-name"?: string;
  "branch-type"?: string;
  hidden?: boolean;
  sortOrder?: number;
}

interface RawEffectJson {
  effect?: boolean;
  levels?: number[];
  name?: string;
  subtitle?: string;
}

interface RawResearchCostJson {
  item?: string;
  tag?: string;
  count?: number;
}

interface RawResearchRequirementJson {
  type: string;
  building?: string;
  "alternate-buildings"?: string[];
  level: number;
}

interface RawResearchEffectRefJson {
  id: string;
  level?: number;
}

interface RawResearchJson {
  branch: string;
  researchLevel?: number;
  sortOrder?: number;
  parentResearch?: string;
  subtitle?: string;
  exclusiveChildResearch?: boolean;
  "no-reset"?: boolean;
  autostart?: boolean;
  hidden?: boolean;
  instant?: boolean;
  costs?: RawResearchCostJson[];
  requirements?: RawResearchRequirementJson[];
  effects?: RawResearchEffectRefJson[];
}

interface ParsedEffectCategory {
  id: string;
  shortId: string;
  levelsAbsolute: number[];
  levelsRelative: number[];
  nameKey: string;
  subtitleKey: string | null;
}

function stripNamespace(resourceId: string): string {
  const idx = resourceId.indexOf(":");
  return idx >= 0 ? resourceId.slice(idx + 1) : resourceId;
}

function formatNumber(val: number): string {
  const rounded = Math.round(val * 10000) / 10000;
  if (Object.is(rounded, -0) || rounded === 0) return "0";
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

/**
 * Formats a MineColonies research effect translation string identically to
 * GlobalResearchEffect.java:
 *   args = [displayEffect, effect, Math.round(displayEffect * 100), Math.round(effect * 100)]
 */
function formatEffectDescription(
  template: string,
  displayEffect: number,
  effect: number
): string {
  const args = [
    formatNumber(displayEffect),
    formatNumber(effect),
    String(Math.round(displayEffect * 100)),
    String(Math.round(effect * 100)),
  ];

  let positionalIndex = 0;
  return template.replace(/%%|%(\d+)\$s|%s/g, (match, explicitIdx: string | undefined) => {
    if (match === "%%") return "%";
    if (explicitIdx) {
      const idx = Number.parseInt(explicitIdx, 10) - 1;
      return args[idx] ?? match;
    }
    const val = args[positionalIndex] ?? args[0];
    positionalIndex++;
    return val;
  });
}

function resolveBuildingName(
  buildingId: string,
  buildingsIndex: Map<string, BuildingIndexEntry>,
  lang: Record<string, string>
): string {
  const clean = stripNamespace(buildingId);
  return (
    buildingsIndex.get(clean)?.name ??
    lang[`com.minecolonies.building.${clean}`] ??
    titleCaseSlug(clean)
  );
}

function loadEffectCategories(
  researchesDir: string
): Map<string, ParsedEffectCategory> {
  const effectsDir = path.join(researchesDir, "effects");
  const map = new Map<string, ParsedEffectCategory>();
  if (!fs.existsSync(effectsDir)) return map;

  for (const file of fs.readdirSync(effectsDir).sort()) {
    if (!file.endsWith(".json")) continue;
    const shortId = file.replace(/\.json$/, "");
    const fullId = `minecolonies:effects/${shortId}`;
    const raw = readJson<RawEffectJson>(path.join(effectsDir, file));
    const levels = raw.levels && raw.levels.length > 0 ? raw.levels : [1];

    const levelsAbsolute: number[] = [0];
    const levelsRelative: number[] = [0];
    for (const lvl of levels) {
      const prev = levelsAbsolute[levelsAbsolute.length - 1];
      levelsRelative.push(lvl - prev);
      levelsAbsolute.push(lvl);
    }

    map.set(fullId, {
      id: fullId,
      shortId,
      levelsAbsolute,
      levelsRelative,
      nameKey:
        raw.name ?? `com.minecolonies.research.effects.${shortId}.description`,
      subtitleKey:
        raw.subtitle ??
        `com.minecolonies.research.effects.${shortId}.subtitle`,
    });
  }

  return map;
}

export function extractUniversityResearch(
  sourceDir: string,
  repoRoot: string
): UniversityResearchDataset {
  const researchesDir = path.join(
    sourceDir,
    "src/datagen/generated/minecolonies/data/minecolonies/researches"
  );
  const lang = loadLangMap(sourceDir);
  const buildingsIndex = loadBuildingsIndex(repoRoot);
  const effectCategories = loadEffectCategories(researchesDir);

  // 1. Parse branch files at top level of researches/
  const branches: ResearchBranchEntry[] = [];
  const topEntries = fs.readdirSync(researchesDir, { withFileTypes: true });
  for (const entry of topEntries) {
    if (!entry.isFile() || !entry.name.endsWith(".json")) continue;
    const shortId = entry.name.replace(/\.json$/, "");
    const raw = readJson<RawBranchJson>(path.join(researchesDir, entry.name));
    const nameKey =
      raw["branch-name"] ?? `com.minecolonies.research.${shortId}.name`;
    const branch: ResearchBranchEntry = {
      id: `minecolonies:${shortId}`,
      shortId,
      name: lang[nameKey] ?? titleCaseSlug(shortId),
      baseTime: raw["base-time"] ?? 1.0,
      sortOrder: raw.sortOrder ?? 100,
    };
    if (raw["branch-type"]) branch.branchType = raw["branch-type"];
    if (raw.hidden) branch.hidden = true;
    branches.push(branch);
  }
  branches.sort((a, b) => a.sortOrder - b.sortOrder || a.shortId.localeCompare(b.shortId));

  // 2. Parse research JSONs in each branch subdirectory
  const researches: UniversityResearchEntry[] = [];
  const branchDirs = topEntries
    .filter((e) => e.isDirectory() && e.name !== "effects")
    .map((e) => e.name)
    .sort();

  for (const branchDir of branchDirs) {
    const dirPath = path.join(researchesDir, branchDir);
    const files = fs
      .readdirSync(dirPath)
      .filter((f) => f.endsWith(".json"))
      .sort();

    for (const file of files) {
      const shortId = file.replace(/\.json$/, "");
      const raw = readJson<RawResearchJson>(path.join(dirPath, file));
      const branchShort = stripNamespace(raw.branch || branchDir);
      const id = `minecolonies:${branchDir}/${shortId}`;

      const nameKey = `com.minecolonies.research.${branchDir}.${shortId}.name`;
      const subtitleKey =
        raw.subtitle ??
        `com.minecolonies.research.${branchDir}.${shortId}.subtitle`;

      const name =
        lang[nameKey] ??
        lang[`com.minecolonies.research.${branchShort}.${shortId}.name`] ??
        titleCaseSlug(shortId);
      const subtitle =
        lang[subtitleKey] ??
        lang[`com.minecolonies.research.${branchShort}.${shortId}.subtitle`] ??
        null;

      // Costs
      const costs: ResearchCostEntry[] = (raw.costs ?? []).map((c) => {
        if (c.tag) {
          const tagId = c.tag.startsWith("#") ? c.tag : `#${c.tag}`;
          return {
            itemId: tagId,
            name: resolveItemDisplayName(tagId, lang),
            count: c.count ?? 1,
            isTag: true,
          };
        }
        const itemId = c.item ?? "minecraft:air";
        return {
          itemId,
          name: resolveItemDisplayName(itemId, lang),
          count: c.count ?? 1,
        };
      });

      // Requirements
      const requirements: ResearchRequirementEntry[] = (
        raw.requirements ?? []
      ).map((r) => {
        const reqType = stripNamespace(r.type);
        if (reqType === "alternate-building") {
          const alts = (r["alternate-buildings"] ?? []).map(stripNamespace);
          const names = alts.map((b) =>
            resolveBuildingName(b, buildingsIndex, lang)
          );
          return {
            type: "alternate-building",
            building: alts[0] ?? "unknown",
            alternateBuildings: alts,
            level: r.level,
            label: `${names.join(" or ")} Lv ${r.level}`,
          };
        }

        const building = stripNamespace(r.building ?? "unknown");
        const bName = resolveBuildingName(building, buildingsIndex, lang);
        if (reqType === "single-building") {
          return {
            type: "single-building",
            building,
            level: r.level,
            label: `${bName} Lv ${r.level} (single)`,
          };
        }

        return {
          type: "building",
          building,
          level: r.level,
          label: `${bName} Lv ${r.level}`,
        };
      });

      // Effects
      const effects: ResearchEffectEntry[] = (raw.effects ?? []).map((e) => {
        const level = e.level ?? 1;
        const cat = effectCategories.get(e.id);
        let description: string;
        let effectSubtitle: string | undefined;

        if (cat) {
          const clampedLevel = Math.min(level, cat.levelsAbsolute.length - 1);
          const absVal = cat.levelsAbsolute[clampedLevel] ?? 1;
          const relVal = cat.levelsRelative[clampedLevel] ?? absVal;
          const template =
            lang[cat.nameKey] ?? titleCaseSlug(cat.shortId);
          description = formatEffectDescription(template, relVal, absVal);
          if (cat.subtitleKey && lang[cat.subtitleKey]) {
            effectSubtitle = lang[cat.subtitleKey];
          }
        } else {
          const shortEffect = stripNamespace(e.id).replace(/^effects\//, "");
          const fallbackKey = `com.minecolonies.research.effects.${shortEffect}.description`;
          description = lang[fallbackKey] ?? titleCaseSlug(shortEffect);
        }

        const entry: ResearchEffectEntry = {
          id: e.id,
          level,
          description,
        };
        if (effectSubtitle) entry.subtitle = effectSubtitle;
        return entry;
      });

      const research: UniversityResearchEntry = {
        id,
        shortId,
        branch: branchShort,
        name,
        subtitle,
        researchLevel: raw.researchLevel ?? 1,
        sortOrder: raw.sortOrder ?? 1,
        parentResearch: raw.parentResearch ?? null,
        costs,
        requirements,
        effects,
      };
      if (raw.exclusiveChildResearch) research.exclusiveChildResearch = true;
      if (raw["no-reset"]) research.noReset = true;
      if (raw.autostart) research.autostart = true;
      if (raw.hidden) research.hidden = true;
      if (raw.instant) research.instant = true;

      researches.push(research);
    }
  }

  // Deterministic ordering by branch sortOrder -> researchLevel -> sortOrder -> shortId
  const branchOrder = new Map(branches.map((b, i) => [b.shortId, i]));
  researches.sort((a, b) => {
    const ba = branchOrder.get(a.branch) ?? 999;
    const bb = branchOrder.get(b.branch) ?? 999;
    if (ba !== bb) return ba - bb;
    if (a.researchLevel !== b.researchLevel) return a.researchLevel - b.researchLevel;
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.shortId.localeCompare(b.shortId);
  });

  const dataset: UniversityResearchDataset = {
    meta: {
      source: path.basename(path.resolve(sourceDir)),
      generatedAt: new Date().toISOString(),
      branchCount: branches.length,
      researchCount: researches.length,
      effectCount: effectCategories.size,
    },
    branches,
    researches,
  };

  const outPath = path.join(
    repoRoot,
    "knowledge/minecolonies/source-data/university-research.json"
  );
  writeJson(outPath, dataset);

  return dataset;
}
