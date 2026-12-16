import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import matter from "gray-matter";
import {
  cleanMarkdocContent,
  type BuildingLookupEntry,
  type WorkerLookupEntry,
} from "./cleaner";
import {
  SUPPLEMENTARY_STYLES,
  UNIVERSITY_RESEARCH_CATALOG,
  type StyleEntry,
} from "./research-catalog";

const ROOT = process.cwd();
const TMP_WIKI_DIR = path.join(ROOT, ".tmp-wiki");
const OUT_DIR = path.join(ROOT, "knowledge", "minecolonies");
const OUT_PAGES_DIR = path.join(OUT_DIR, "pages");
const OUT_INDEX_DIR = path.join(OUT_DIR, "index");
const CUSTOM_KNOWLEDGE_DIR = path.join(ROOT, "knowledge", "custom");

const CATEGORY_LABELS: Record<string, string> = {
  buildings: "Buildings",
  systems: "Systems",
  needs: "Citizen Needs",
  items: "Blocks & Items",
  dependencies: "Dependencies",
  tutorials: "Tutorials",
  setup: "Setup & Config",
  misc: "Miscellaneous",
  custom: "Curated Guides",
};

const BUILDING_GROUPS: Record<string, string> = {
  townhall: "Core",
  builder: "Core",
  tavern: "Residential",
  residence: "Residential",
  warehouse: "Logistics",
  deliveryman: "Logistics",
  university: "Education & Research",
  school: "Education & Research",
  library: "Education & Research",
  guardtower: "Defense",
  barracks: "Defense",
  barrackstower: "Defense",
  combatacademy: "Defense",
  archery: "Defense",
  gatehouse: "Defense",
  cook: "Food & Farming",
  kitchen: "Food & Farming",
  baker: "Food & Farming",
  farmer: "Food & Farming",
  fisherman: "Food & Farming",
  cowboy: "Food & Farming",
  shepherd: "Food & Farming",
  swineherder: "Food & Farming",
  chickenherder: "Food & Farming",
  rabbithutch: "Food & Farming",
  beekeeper: "Food & Farming",
  plantation: "Food & Farming",
  lumberjack: "Gathering",
  miner: "Gathering",
  quarry: "Gathering",
  netherworker: "Gathering",
  florist: "Gathering",
  composter: "Gathering",
  sawmill: "Crafting",
  stonemason: "Crafting",
  stonesmeltery: "Crafting",
  smeltery: "Crafting",
  blacksmith: "Crafting",
  mechanic: "Crafting",
  crusher: "Crafting",
  sifter: "Crafting",
  fletcher: "Crafting",
  glassblower: "Crafting",
  dyer: "Crafting",
  concretemixer: "Crafting",
  alchemist: "Magic & Special",
  enchanter: "Magic & Special",
  hospital: "Services",
  graveyard: "Services",
  mysticalsite: "Magic & Special",
  stable: "Food & Farming",
};

function ensureWikiRepo(): string {
  const useExisting =
    process.argv.includes("--use-existing") &&
    fs.existsSync(path.join(TMP_WIKI_DIR, "src", "content", "wiki"));

  if (!useExisting) {
    fs.rmSync(TMP_WIKI_DIR, { recursive: true, force: true });
    console.log("Cloning ldtteam/MinecoloniesWiki (sparse checkout)...");
    execSync(
      `git clone --depth 1 --filter=blob:none --sparse https://github.com/ldtteam/MinecoloniesWiki.git "${TMP_WIKI_DIR}"`,
      { stdio: "inherit" }
    );
    execSync(
      `git -C "${TMP_WIKI_DIR}" sparse-checkout set src/content/wiki src/data`,
      { stdio: "inherit" }
    );
  } else {
    console.log("Using existing .tmp-wiki checkout...");
  }

  try {
    return execSync(`git -C "${TMP_WIKI_DIR}" rev-parse --short HEAD`, {
      encoding: "utf-8",
    }).trim();
  } catch {
    return "unknown";
  }
}

function walkFiles(dir: string, ext: string[]): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, ext));
    } else if (ext.some((e) => entry.name.endsWith(e))) {
      results.push(full);
    }
  }
  return results.sort();
}

function parseYamlFile(filePath: string): Record<string, unknown> {
  const raw = fs.readFileSync(filePath, "utf-8");
  const wrapped = `---\n${raw}\n---\n`;
  return (matter(wrapped).data || {}) as Record<string, unknown>;
}

function titleCase(str: string): string {
  return str
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function main() {
  const commitSha = ensureWikiRepo();

  fs.rmSync(OUT_PAGES_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_PAGES_DIR, { recursive: true });
  fs.mkdirSync(OUT_INDEX_DIR, { recursive: true });

  // 1. Parse Workers YAML
  const workerFiles = walkFiles(
    path.join(TMP_WIKI_DIR, "src", "data", "wiki", "workers"),
    [".yaml", ".yml"]
  );
  const workers: WorkerLookupEntry[] = [];
  const workersById = new Map<string, WorkerLookupEntry>();

  for (const file of workerFiles) {
    const id = path.basename(file, path.extname(file));
    const data = parseYamlFile(file);
    const traits = (data.traits as Record<string, { name?: string; effect?: string }>) || {};
    const entry: WorkerLookupEntry = {
      id,
      name: String(data.name || titleCase(id)),
      plural: String(data.plural || `${titleCase(id)}s`),
      type: String(data.type || "worker"),
      description: String(data.description || ""),
      primaryBuilding: data.primaryBuilding ? String(data.primaryBuilding) : undefined,
      primaryTrait: traits.primary?.name
        ? {
            name: String(traits.primary.name),
            effect: String(traits.primary.effect || ""),
          }
        : undefined,
      secondaryTrait: traits.secondary?.name
        ? {
            name: String(traits.secondary.name),
            effect: String(traits.secondary.effect || ""),
          }
        : undefined,
    };
    workers.push(entry);
    workersById.set(id, entry);
  }
  workers.sort((a, b) => a.name.localeCompare(b.name));

  // 2. First pass over Wiki pages to build Building Lookup Table (including version aliases!)
  const wikiRoot = path.join(TMP_WIKI_DIR, "src", "content", "wiki");
  const mdocFiles = walkFiles(wikiRoot, [".mdoc", ".md"]);

  const parsedRawPages: Array<{
    relPath: string;
    category: string;
    slug: string;
    data: Record<string, unknown>;
    content: string;
  }> = [];
  const buildingsById = new Map<string, BuildingLookupEntry>();

  for (const file of mdocFiles) {
    const relPath = path.relative(wikiRoot, file).replace(/\\/g, "/");
    const parts = relPath.split("/");
    const category = parts[0] || "misc";
    const slug = relPath.replace(/\.(mdoc|md)$/, "");
    const parsed = matter(fs.readFileSync(file, "utf-8"));
    const data = (parsed.data || {}) as Record<string, unknown>;

    parsedRawPages.push({
      relPath,
      category,
      slug,
      data,
      content: parsed.content,
    });

    if (data.type === "building" || category === "buildings") {
      const id = String(data.id || path.basename(slug));
      const name = String(data.name || titleCase(id));
      const plural = String(data.plural || `${name}s`);
      const aliases = new Set<string>();
      if (Array.isArray(data.overrides)) {
        for (const ov of data.overrides as Array<Record<string, unknown>>) {
          if (typeof ov?.name === "string" && ov.name !== name) {
            aliases.add(ov.name);
          }
        }
      }
      const bWorkers = Array.isArray(data.workers)
        ? (data.workers as unknown[]).map(String)
        : [];

      buildingsById.set(id, {
        id,
        name,
        plural,
        aliases: Array.from(aliases),
        description: String(data.description || ""),
        workers: bWorkers,
      });
    }
  }

  // 3. Second pass: clean Markdoc -> clean Markdown files & build pages/buildings index
  interface IndexedBuilding {
    id: string;
    name: string;
    plural: string;
    aliases: string[];
    group: string;
    description: string;
    workers: string[];
    maxLevel: number;
    wikiSlug: string;
    unlockedByResearchId?: string;
  }

  interface IndexedPage {
    slug: string;
    category: string;
    categoryLabel: string;
    title: string;
    aliases: string[];
    summary: string;
    markdownPath: string;
    source: "official" | "custom";
    buildingId?: string;
    workers?: string[];
  }

  const researchByBuilding = new Map<string, string>();
  for (const r of UNIVERSITY_RESEARCH_CATALOG) {
    if (r.unlocksBuilding) {
      researchByBuilding.set(r.unlocksBuilding, r.id);
    }
  }

  const indexedBuildings: IndexedBuilding[] = [];
  const indexedPages: IndexedPage[] = [];

  for (const raw of parsedRawPages) {
    const isBuilding = raw.data.type === "building" || raw.category === "buildings";
    const buildingId = isBuilding
      ? String(raw.data.id || path.basename(raw.slug))
      : undefined;
    const buildingMeta = buildingId ? buildingsById.get(buildingId) : undefined;

    const title =
      buildingMeta?.name ||
      String(raw.data.title || raw.data.name || titleCase(path.basename(raw.slug)));
    const aliases = buildingMeta?.aliases || [];

    const cleanedBody = cleanMarkdocContent(raw.content, {
      currentBuilding: buildingMeta,
      buildingsById,
      workersById,
    });

    const summary =
      buildingMeta?.description ||
      String(raw.data.description || "") ||
      cleanedBody
        .replace(/^#+\s.*$/gm, "")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/[*_`>#]/g, "")
        .trim()
        .slice(0, 180);

    const outMdRel = path.join("pages", `${raw.slug}.md`);
    const outMdAbs = path.join(OUT_DIR, outMdRel);
    fs.mkdirSync(path.dirname(outMdAbs), { recursive: true });

    const headerLines = [
      `# ${title}`,
      aliases.length > 0 ? `> Also known as: **${aliases.join(", ")}**` : "",
      summary ? `\n${summary}\n` : "",
      "---",
      "",
      cleanedBody,
    ]
      .filter((line) => line !== undefined)
      .join("\n")
      .replace(/\n{3,}/g, "\n\n");

    fs.writeFileSync(outMdAbs, `${headerLines.trim()}\n`, "utf-8");

    indexedPages.push({
      slug: raw.slug,
      category: raw.category,
      categoryLabel: CATEGORY_LABELS[raw.category] || titleCase(raw.category),
      title,
      aliases,
      summary,
      markdownPath: `knowledge/minecolonies/${outMdRel.replace(/\\/g, "/")}`,
      source: "official",
      buildingId,
      workers: buildingMeta?.workers,
    });

    if (buildingMeta && buildingId) {
      indexedBuildings.push({
        id: buildingId,
        name: buildingMeta.name,
        plural: buildingMeta.plural,
        aliases: buildingMeta.aliases,
        group: BUILDING_GROUPS[buildingId] || "Other",
        description: buildingMeta.description || summary,
        workers: buildingMeta.workers,
        maxLevel: 5,
        wikiSlug: raw.slug,
        unlockedByResearchId: researchByBuilding.get(buildingId),
      });
    }
  }

  // 4. Include curated custom Markdown guides from knowledge/custom/
  const customFiles = walkFiles(CUSTOM_KNOWLEDGE_DIR, [".md"]);
  for (const file of customFiles) {
    const base = path.basename(file, ".md");
    const parsed = matter(fs.readFileSync(file, "utf-8"));
    const title = String(parsed.data.title || titleCase(base));
    const summary = String(parsed.data.summary || parsed.content.trim().slice(0, 180));
    indexedPages.push({
      slug: `custom/${base}`,
      category: "custom",
      categoryLabel: CATEGORY_LABELS.custom,
      title,
      aliases: [],
      summary,
      markdownPath: `knowledge/custom/${path.basename(file)}`,
      source: "custom",
    });
  }

  // 5. Parse Schematics / Styles from src/data/schematics/*.yaml + merge supplementary
  const schematicFiles = walkFiles(
    path.join(TMP_WIKI_DIR, "src", "data", "schematics"),
    [".yaml", ".yml"]
  );
  const stylesMap = new Map<string, StyleEntry>();

  for (const file of schematicFiles) {
    const id = path.basename(file, path.extname(file));
    const data = parseYamlFile(file);
    const schematics = Array.isArray(data.schematics) ? data.schematics : [];
    const name = String(data.name || titleCase(id));
    stylesMap.set(id, {
      id,
      name,
      source: "official",
      description: String(
        data.description || `Official MineColonies ${name} architectural style pack.`
      ),
      buildingCount: schematics.length,
    });
  }

  for (const extra of SUPPLEMENTARY_STYLES) {
    if (!stylesMap.has(extra.id)) {
      stylesMap.set(extra.id, extra);
    }
  }

  const styles = Array.from(stylesMap.values()).sort((a, b) => {
    if (a.id === "custom") return 1;
    if (b.id === "custom") return -1;
    return a.name.localeCompare(b.name);
  });

  indexedBuildings.sort((a, b) => a.name.localeCompare(b.name));
  indexedPages.sort((a, b) => a.category.localeCompare(b.category) || a.title.localeCompare(b.title));

  // 6. Write JSON indexes
  fs.writeFileSync(
    path.join(OUT_INDEX_DIR, "buildings.json"),
    JSON.stringify(indexedBuildings, null, 2) + "\n"
  );
  fs.writeFileSync(
    path.join(OUT_INDEX_DIR, "workers.json"),
    JSON.stringify(workers, null, 2) + "\n"
  );
  fs.writeFileSync(
    path.join(OUT_INDEX_DIR, "pages.json"),
    JSON.stringify(indexedPages, null, 2) + "\n"
  );
  fs.writeFileSync(
    path.join(OUT_INDEX_DIR, "styles.json"),
    JSON.stringify(styles, null, 2) + "\n"
  );
  fs.writeFileSync(
    path.join(OUT_INDEX_DIR, "research.json"),
    JSON.stringify(UNIVERSITY_RESEARCH_CATALOG, null, 2) + "\n"
  );
  fs.writeFileSync(
    path.join(OUT_INDEX_DIR, "meta.json"),
    JSON.stringify(
      {
        sourceRepo: "https://github.com/ldtteam/MinecoloniesWiki",
        sourceCommit: commitSha,
        syncedAt: new Date().toISOString(),
        counts: {
          pages: indexedPages.length,
          buildings: indexedBuildings.length,
          workers: workers.length,
          styles: styles.length,
          research: UNIVERSITY_RESEARCH_CATALOG.length,
        },
      },
      null,
      2
    ) + "\n"
  );

  console.log(
    `MARMOT Wiki Sync complete (commit ${commitSha}): ${indexedPages.length} pages, ${indexedBuildings.length} buildings, ${workers.length} workers, ${styles.length} styles, ${UNIVERSITY_RESEARCH_CATALOG.length} research nodes.`
  );
}

main();
