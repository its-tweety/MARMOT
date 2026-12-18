export type TomlScalar = string | number | boolean | string[];

/**
 * Strictly allowlisted gameplay keys from Minecraft's `server.properties`.
 * Sensitive fields (`rcon.password`, `server-ip`, `level-seed`, `query.port`, etc.)
 * are NEVER stored or forwarded to MARMOT AI.
 */
const ALLOWED_SERVER_PROPERTIES = new Set([
  "difficulty",
  "gamemode",
  "hardcore",
  "pvp",
  "view-distance",
  "simulation-distance",
  "max-players",
  "motd",
  "allow-nether",
  "allow-flight",
  "spawn-monsters",
  "spawn-animals",
  "spawn-npcs",
  "enable-command-block",
  "level-type",
  "white-list",
  "enforce-whitelist",
  "force-gamemode",
  "spawn-protection",
]);

function parseTomlValue(raw: string): TomlScalar {
  const val = raw.trim();
  if (val === "true") return true;
  if (val === "false") return false;
  if (/^-?\d+(\.\d+)?$/.test(val)) return Number(val);
  if (
    (val.startsWith('"') && val.endsWith('"')) ||
    (val.startsWith("'") && val.endsWith("'"))
  ) {
    return val.slice(1, -1);
  }
  if (val.startsWith("[") && val.endsWith("]")) {
    const inner = val.slice(1, -1).trim();
    if (!inner) return [];
    return inner
      .split(",")
      .map((s) => s.trim().replace(/^["']|["']$/g, ""))
      .filter(Boolean);
  }
  return val;
}

/**
 * Lightweight parser for NeoForge/Forge `minecolonies-server.toml`.
 * Extracts `[section]` keys into a flat `section.key` (or `key`) map while skipping comments.
 */
export function parseMinecoloniesServerToml(
  text: string
): Record<string, TomlScalar> {
  const result: Record<string, TomlScalar> = {};
  let section = "";
  const lines = text.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.startsWith("#")) continue;

    const secMatch = line.match(/^\[([^\]]+)\]$/);
    if (secMatch) {
      section = secMatch[1].trim();
      continue;
    }

    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;

    const key = line.slice(0, eqIdx).trim().replace(/^["']|["']$/g, "");
    let rawVal = line.slice(eqIdx + 1).trim();

    // Handle simple multi-line TOML arrays
    if (rawVal.startsWith("[") && !rawVal.includes("]")) {
      while (i + 1 < lines.length && !rawVal.includes("]")) {
        i++;
        const nextLine = lines[i].replace(/#.*$/, "").trim();
        rawVal += " " + nextLine;
      }
    }

    // Strip inline comment outside quotes
    if (!rawVal.startsWith('"') && !rawVal.startsWith("'")) {
      const hashIdx = rawVal.indexOf("#");
      if (hashIdx !== -1) rawVal = rawVal.slice(0, hashIdx).trim();
    }

    if (!key) continue;
    const fullKey = section ? `${section}.${key}` : key;
    result[fullKey] = parseTomlValue(rawVal);
  }

  return result;
}

/**
 * Parses Minecraft's `server.properties` keeping ONLY safe gameplay properties.
 */
export function parseServerPropertiesSafe(
  text: string
): Record<string, string | number | boolean> {
  const result: Record<string, string | number | boolean> = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || line.startsWith("!")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim().toLowerCase();
    if (!ALLOWED_SERVER_PROPERTIES.has(key)) continue;

    const val = line.slice(eqIdx + 1).trim();
    if (val === "true") result[key] = true;
    else if (val === "false") result[key] = false;
    else if (/^-?\d+$/.test(val)) result[key] = Number(val);
    else result[key] = val;
  }
  return result;
}

/**
 * Highlights the most gameplay-relevant MineColonies server settings for compact UI & CONTEXT.md.
 */
const IMPORTANT_MC_CONFIG_KEYS = [
  "maxcitizenpercolony",
  "initialcitizenamount",
  "workingrangetownhall",
  "maxcolonysize",
  "mincolonydistance",
  "allowinfinitecolonies",
  "allowotherdimcolonies",
  "raiddifficulty",
  "averagenumberofnightsbetweenraids",
  "minimumnumberofnightsbetweenraids",
  "mobattackprobability",
  "foodmodifier",
  "diseasemodifier",
  "enableindevelopmentfeatures",
  "allowglobalnamechanges",
  "researchresetcost",
  "maxbuildingdistance",
  "guardhealthmult",
  "guarddamagemult",
];

export function pickHighlightedMinecoloniesSettings(
  settings: Record<string, TomlScalar>
): Array<{ key: string; value: TomlScalar }> {
  const out: Array<{ key: string; value: TomlScalar }> = [];
  for (const [fullKey, value] of Object.entries(settings)) {
    const bare = fullKey.split(".").pop()?.toLowerCase() || fullKey.toLowerCase();
    if (IMPORTANT_MC_CONFIG_KEYS.includes(bare)) {
      out.push({ key: fullKey, value });
    }
  }
  return out;
}
