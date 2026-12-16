import { unzipSync, strFromU8 } from "fflate";
import { slugify } from "@/lib/utils";
import {
  getMinecoloniesIntegrationsRegistry,
  type WikiIntegrationEntry,
} from "@/modules/minecolonies/knowledge";
import type { Modloader, ServerMod } from "@/core/types";

export interface ParsedModCandidate {
  slug: string;
  name: string;
  version: string;
  sourcePlatform: ServerMod["sourcePlatform"];
  externalUrl?: string;
  curseforgeProjectId?: number;
  modrinthSlugHint?: string;
}

export function detectMinecoloniesIntegration(
  slug: string,
  name: string
): WikiIntegrationEntry | null {
  const registry = getMinecoloniesIntegrationsRegistry();
  const sCompact = slug.toLowerCase().replace(/[^a-z0-9]/g, "");
  const nCompact = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  const sTokens = new Set(slug.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));
  const nTokens = new Set(name.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));

  for (const entry of registry) {
    for (const alias of entry.aliases) {
      const aCompact = alias.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (sCompact === aCompact || nCompact === aCompact) {
        return entry;
      }
      // For multi-word / long aliases (e.g. "minecoloniescompatibility", "farmersdelight"),
      // allow compact substring match; for short single-word aliases (e.g. "create", "jei", "emi", "rei"),
      // require an exact token match so words like "creature" or "recreate" never false-positive.
      if (aCompact.length >= 8) {
        if (sCompact.includes(aCompact) || nCompact.includes(aCompact)) {
          return entry;
        }
      } else {
        if (sTokens.has(aCompact) || nTokens.has(aCompact)) {
          return entry;
        }
      }
    }
  }
  return null;
}

/**
 * Parses a Minecraft mod .jar filename or plain mod line into clean name, slug, and version.
 * Examples:
 * - "minecolonies-1.21.1-1.1.825-beta.jar" -> name "Minecolonies", slug "minecolonies", version "1.21.1-1.1.825-beta"
 * - "FarmersDelight-1.21.1-1.2.6.jar" -> name "Farmers Delight", slug "farmers-delight", version "1.21.1-1.2.6"
 * - "domum_ornamentum-1.21.1-1.0.200-snapshot.jar" -> name "Domum Ornamentum", slug "domum-ornamentum"
 */
export function parseJarOrTextLine(rawLine: string): ParsedModCandidate | null {
  let line = rawLine.trim();
  if (!line || line.startsWith("#") || line.startsWith("//")) return null;

  // Strip directory path if pasted from `ls` or SFTP listing
  if (line.includes("/")) {
    line = line.split("/").pop() || line;
  }
  if (line.includes("\\")) {
    line = line.split("\\").pop() || line;
  }

  const isJar = /\.jar$/i.test(line);
  const cleaned = line.replace(/\.jar$/i, "").trim();
  if (!cleaned) return null;

  // Split mod name from version suffix (matches -1.20.1..., -mc1.21..., -neoforge-..., _1.21...)
  const versionMatch = cleaned.match(
    /^(.*?)[-_]((?:mc|neoforge|forge|fabric|quilt)?[-_]?v?\d+\.\d+.*)$/i
  );

  let rawName = versionMatch ? versionMatch[1] : cleaned;
  const version = versionMatch ? versionMatch[2] : "";

  // Strip trailing loader tags like -neoforge, -forge, -fabric
  rawName = rawName.replace(/[-_](neoforge|forge|fabric|quilt|universal|common)$/i, "");

  // Convert CamelCase and underscores/hyphens into readable title
  const spaced = rawName
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!spaced) return null;

  const name = spaced.replace(/\b\w/g, (c) => c.toUpperCase());
  const slug = slugify(spaced);

  return {
    slug,
    name,
    version,
    sourcePlatform: isJar ? "jar" : "manual",
  };
}

export function parseTextModList(text: string): ParsedModCandidate[] {
  const seen = new Set<string>();
  const results: ParsedModCandidate[] = [];
  for (const line of text.split(/\r?\n/)) {
    const parsed = parseJarOrTextLine(line);
    if (parsed && !seen.has(parsed.slug)) {
      seen.add(parsed.slug);
      results.push(parsed);
    }
  }
  return results;
}

export function parseModrinthIndexJson(rawJson: string): ParsedModCandidate[] {
  const data = JSON.parse(rawJson) as {
    files?: Array<{ path?: string; downloads?: string[] }>;
  };
  const files = Array.isArray(data.files) ? data.files : [];
  const results: ParsedModCandidate[] = [];
  const seen = new Set<string>();

  for (const f of files) {
    const filePath = f.path || "";
    if (!filePath.startsWith("mods/") && !filePath.endsWith(".jar")) continue;
    const candidate = parseJarOrTextLine(filePath);
    if (!candidate || seen.has(candidate.slug)) continue;
    seen.add(candidate.slug);
    results.push({
      ...candidate,
      sourcePlatform: "modrinth",
      externalUrl: f.downloads?.[0]?.includes("cdn.modrinth.com")
        ? `https://modrinth.com/mod/${candidate.slug}`
        : undefined,
    });
  }

  return results;
}

export function parseMrpackBuffer(buffer: Uint8Array): ParsedModCandidate[] {
  const entries = unzipSync(buffer);
  const indexBytes = entries["modrinth.index.json"];
  if (!indexBytes) {
    throw new Error("Invalid .mrpack archive: missing modrinth.index.json");
  }
  return parseModrinthIndexJson(strFromU8(indexBytes));
}

export function parseCurseforgeManifestJson(rawJson: string): ParsedModCandidate[] {
  const data = JSON.parse(rawJson) as {
    files?: Array<{ projectID: number; fileID: number; required?: boolean }>;
  };
  const files = Array.isArray(data.files) ? data.files : [];
  return files.map((f) => ({
    slug: `cf-${f.projectID}`,
    name: `CurseForge Mod #${f.projectID}`,
    version: `file-${f.fileID}`,
    sourcePlatform: "curseforge",
    curseforgeProjectId: f.projectID,
    externalUrl: `https://www.curseforge.com/projects/${f.projectID}`,
  }));
}

export interface ModEnrichmentResult {
  name?: string;
  slug?: string;
  description?: string;
  categories?: string[];
  externalUrl?: string;
  wikiUrl?: string;
  iconUrl?: string;
}

export async function enrichFromModrinth(
  query: string,
  mcVersion?: string,
  modloader?: Modloader
): Promise<ModEnrichmentResult | null> {
  try {
    const facets: string[][] = [['project_type:mod']];
    if (mcVersion) facets.push([`versions:${mcVersion}`]);
    if (modloader) facets.push([`categories:${modloader}`]);

    const params = new URLSearchParams({
      query,
      limit: "3",
      facets: JSON.stringify(facets),
    });

    const res = await fetch(`https://api.modrinth.com/v2/search?${params.toString()}`, {
      headers: { "User-Agent": "MARMOT-Minecraft-Tool/0.1 (personal-server)" },
      signal: AbortSignal.timeout(4500),
    });

    if (!res.ok) return null;
    const json = (await res.json()) as {
      hits?: Array<{
        slug: string;
        title: string;
        description: string;
        categories: string[];
        icon_url?: string;
      }>;
    };

    let hit = json.hits?.[0];
    // Retry without strict version/loader facets if nothing matched
    if (!hit && (mcVersion || modloader)) {
      const fallbackParams = new URLSearchParams({
        query,
        limit: "1",
        facets: JSON.stringify([["project_type:mod"]]),
      });
      const fbRes = await fetch(
        `https://api.modrinth.com/v2/search?${fallbackParams.toString()}`,
        {
          headers: { "User-Agent": "MARMOT-Minecraft-Tool/0.1 (personal-server)" },
          signal: AbortSignal.timeout(4500),
        }
      );
      if (fbRes.ok) {
        const fbJson = (await fbRes.json()) as { hits?: typeof json.hits };
        hit = fbJson.hits?.[0];
      }
    }

    if (!hit) return null;

    // Fetch full project for wiki_url if available
    let wikiUrl = "";
    try {
      const projRes = await fetch(`https://api.modrinth.com/v2/project/${hit.slug}`, {
        headers: { "User-Agent": "MARMOT-Minecraft-Tool/0.1 (personal-server)" },
        signal: AbortSignal.timeout(3500),
      });
      if (projRes.ok) {
        const proj = (await projRes.json()) as {
          wiki_url?: string | null;
          source_url?: string | null;
        };
        wikiUrl = proj.wiki_url || proj.source_url || "";
      }
    } catch {
      // ignore wiki fetch failure
    }

    return {
      name: hit.title,
      slug: hit.slug,
      description: hit.description,
      categories: hit.categories || [],
      externalUrl: `https://modrinth.com/mod/${hit.slug}`,
      wikiUrl,
      iconUrl: hit.icon_url || "",
    };
  } catch {
    return null;
  }
}
