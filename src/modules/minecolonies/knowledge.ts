import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

export interface WikiBuilding {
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

export interface WikiWorker {
  id: string;
  name: string;
  plural: string;
  type: string;
  description: string;
  primaryBuilding?: string;
  primaryTrait?: { name: string; effect: string };
  secondaryTrait?: { name: string; effect: string };
}

export interface WikiResearchNode {
  id: string;
  name: string;
  branch: "civilian" | "combat" | "technology" | "unlockables";
  tier: number;
  summary: string;
  unlocksBuilding?: string;
  parentId?: string;
  requirements: string[];
}

export interface WikiStyle {
  id: string;
  name: string;
  source: "official" | "stylecolonies" | "custom";
  description: string;
  buildingCount?: number;
}

export interface WikiPageEntry {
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

export interface WikiMeta {
  sourceRepo: string;
  sourceCommit: string;
  syncedAt: string;
  counts: {
    pages: number;
    buildings: number;
    workers: number;
    styles: number;
    research: number;
  };
}

export interface WikiIntegrationEntry {
  slug: string;
  aliases: string[];
  name: string;
  role: string;
  summary: string;
}

const INDEX_DIR = path.join(process.cwd(), "knowledge", "minecolonies", "index");

const cache: {
  buildings?: WikiBuilding[];
  workers?: WikiWorker[];
  research?: WikiResearchNode[];
  styles?: WikiStyle[];
  pages?: WikiPageEntry[];
  meta?: WikiMeta;
  integrations?: WikiIntegrationEntry[];
} = {};

function readJson<T>(filePath: string, fallback: T): T {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
}

const EXTRA_LOGISTICS_STRUCTURES: WikiBuilding[] = [
  {
    id: "postbox",
    name: "Postbox",
    plural: "Postboxes",
    aliases: ["Post Box"],
    group: "Logistics",
    description:
      "Logistics request station allowing players to request items from the colony Warehouse via Couriers without walking to the Warehouse.",
    workers: [],
    maxLevel: 0,
    wikiSlug: "items/postbox",
  },
  {
    id: "stash",
    name: "Stash",
    plural: "Stashes",
    aliases: [],
    group: "Logistics",
    description:
      "Drop-off chest where players deposit items for Couriers to pick up and deliver directly to the colony Warehouse.",
    workers: [],
    maxLevel: 0,
    wikiSlug: "items/stash",
  },
];

export function getWikiBuildings(): WikiBuilding[] {
  if (!cache.buildings) {
    const loaded = readJson<WikiBuilding[]>(
      path.join(INDEX_DIR, "buildings.json"),
      []
    );
    const existingIds = new Set(loaded.map((b) => b.id));
    for (const extra of EXTRA_LOGISTICS_STRUCTURES) {
      if (!existingIds.has(extra.id)) {
        loaded.push(extra);
      }
    }
    loaded.sort((a, b) => a.name.localeCompare(b.name));
    cache.buildings = loaded;
  }
  return cache.buildings;
}

export function getWikiWorkers(): WikiWorker[] {
  if (!cache.workers) {
    cache.workers = readJson<WikiWorker[]>(
      path.join(INDEX_DIR, "workers.json"),
      []
    );
  }
  return cache.workers;
}

export function getWikiResearch(): WikiResearchNode[] {
  if (!cache.research) {
    cache.research = readJson<WikiResearchNode[]>(
      path.join(INDEX_DIR, "research.json"),
      []
    );
  }
  return cache.research;
}

export function getWikiStyles(): WikiStyle[] {
  if (!cache.styles) {
    cache.styles = readJson<WikiStyle[]>(
      path.join(INDEX_DIR, "styles.json"),
      []
    );
  }
  return cache.styles;
}

export function getWikiPages(): WikiPageEntry[] {
  if (!cache.pages) {
    cache.pages = readJson<WikiPageEntry[]>(
      path.join(INDEX_DIR, "pages.json"),
      []
    );
  }
  return cache.pages;
}

export function getWikiMeta(): WikiMeta {
  if (!cache.meta) {
    cache.meta = readJson<WikiMeta>(path.join(INDEX_DIR, "meta.json"), {
      sourceRepo: "https://github.com/ldtteam/MinecoloniesWiki",
      sourceCommit: "unknown",
      syncedAt: "",
      counts: { pages: 0, buildings: 0, workers: 0, styles: 0, research: 0 },
    });
  }
  return cache.meta;
}

export function getMinecoloniesIntegrationsRegistry(): WikiIntegrationEntry[] {
  if (!cache.integrations) {
    cache.integrations = readJson<WikiIntegrationEntry[]>(
      path.join(process.cwd(), "knowledge", "minecolonies-integrations.json"),
      []
    );
  }
  return cache.integrations;
}

export function readWikiPageBySlug(slug: string): {
  page: WikiPageEntry;
  content: string;
  building?: WikiBuilding;
  workers: WikiWorker[];
  research?: WikiResearchNode;
} | null {
  const normalized = slug.replace(/^\/+|\/+$/g, "");
  const pages = getWikiPages();
  const page =
    pages.find((p) => p.slug === normalized) ||
    pages.find((p) => p.buildingId === normalized) ||
    pages.find(
      (p) =>
        p.title.toLowerCase() === normalized.toLowerCase() ||
        p.aliases.some((a) => a.toLowerCase() === normalized.toLowerCase())
    );

  if (!page) return null;

  const absPath = path.join(process.cwd(), page.markdownPath);
  if (!fs.existsSync(absPath)) return null;

  const raw = fs.readFileSync(absPath, "utf-8");
  const content =
    page.source === "custom" ? matter(raw).content.trim() : raw.trim();

  const building = page.buildingId
    ? getWikiBuildings().find((b) => b.id === page.buildingId)
    : undefined;

  const allWorkers = getWikiWorkers();
  const workers = (building?.workers || page.workers || [])
    .map((wId) => allWorkers.find((w) => w.id === wId))
    .filter((w): w is WikiWorker => Boolean(w));

  const research = building?.unlockedByResearchId
    ? getWikiResearch().find((r) => r.id === building.unlockedByResearchId)
    : undefined;

  return { page, content, building, workers, research };
}

export function searchWiki(
  query: string,
  category?: string,
  limit = 12
): Array<WikiPageEntry & { score: number }> {
  const q = query.trim().toLowerCase();
  const pages = getWikiPages().filter(
    (p) => !category || category === "all" || p.category === category
  );

  if (!q) {
    return pages.slice(0, limit).map((p) => ({ ...p, score: 1 }));
  }

  const tokens = q.split(/\s+/).filter(Boolean);
  const scored: Array<WikiPageEntry & { score: number }> = [];

  for (const page of pages) {
    let score = 0;
    const titleLower = page.title.toLowerCase();
    const slugLower = page.slug.toLowerCase();
    const aliasText = page.aliases.join(" ").toLowerCase();
    const summaryLower = page.summary.toLowerCase();

    if (titleLower === q || aliasText === q) score += 100;
    if (titleLower.includes(q)) score += 50;
    if (aliasText.includes(q)) score += 45;
    if (slugLower.includes(q)) score += 30;
    if (summaryLower.includes(q)) score += 18;

    for (const token of tokens) {
      if (titleLower.includes(token)) score += 15;
      if (aliasText.includes(token)) score += 15;
      if (slugLower.includes(token)) score += 10;
      if (summaryLower.includes(token)) score += 5;
      if (page.workers?.some((w) => w.toLowerCase().includes(token))) {
        score += 10;
      }
    }

    if (score === 0) {
      const absPath = path.join(process.cwd(), page.markdownPath);
      if (fs.existsSync(absPath)) {
        const body = fs.readFileSync(absPath, "utf-8").toLowerCase();
        if (body.includes(q)) score += 12;
        else if (tokens.every((t) => body.includes(t))) score += 6;
      }
    }

    if (score > 0) {
      scored.push({ ...page, score });
    }
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}
