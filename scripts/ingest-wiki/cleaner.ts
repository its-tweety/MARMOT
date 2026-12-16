export interface BuildingLookupEntry {
  id: string;
  name: string;
  plural: string;
  aliases: string[];
  description: string;
  workers: string[];
}

export interface WorkerLookupEntry {
  id: string;
  name: string;
  plural: string;
  type: string;
  description: string;
  primaryBuilding?: string;
  primaryTrait?: { name: string; effect: string };
  secondaryTrait?: { name: string; effect: string };
}

const GUI_BLOCK_DESCRIPTIONS: Record<string, string> = {
  main: "**Main Tab** — Shows hut level, assigned worker(s), build/upgrade/repair options, recall citizen button, and building inventory.",
  crafting_recipes:
    "**Crafting Recipes Tab** — Teach, view, enable/disable, or remove crafting recipes handled by this worker (recipe capacity scales with hut level).",
  smelting_recipes:
    "**Smelting / Cooking Recipes Tab** — Manage furnace/smelting or cooking recipes processed by this worker.",
  tasks:
    "**Tasks Tab** — Displays active requests queued by the colony for this building and allows cancelling or prioritizing tasks.",
  fuel: "**Fuel Tab** — Select which fuel items (coal, charcoal, planks, etc.) this worker is allowed to burn.",
  stock:
    "**Minimum Stock Tab** — Configure items the worker or warehouse should keep stocked at this building automatically.",
  settings:
    "**Settings Tab** — Configure building-specific behavior toggles (hiring mode, recipe mode, tool rules, etc.).",
  pickup_priority:
    "**Pickup Priority Tab** — Adjust how urgently Couriers collect completed items from this hut (1 = lowest, 10 = highest).",
  itemlist:
    "**Item List Tab** — Whitelist or blacklist specific items handled by this worker.",
  workorders:
    "**Work Orders Tab** — Lists pending colony construction, upgrade, repair, and decoration orders.",
  permissions:
    "**Permissions Tab** — Manage officer/friend/neutral/hostile player ranks and colony access rules.",
  citizens:
    "**Citizens Tab** — Lists all colonists, their jobs, health, happiness, and skills.",
  happiness:
    "**Happiness Tab** — Breakdown of positive and negative colony happiness modifiers (food, housing, guards, sickness, burial, taxes).",
  allies: "**Allies & Feuds Tab** — Diplomatic relations with other colonies.",
  map: "**Colony Map Tab** — In-game overview of colony borders and nearby colonies.",
  stats: "**Stats Tab** — Historical colony activity and production statistics.",
  hire: "**Manage Workers Tab** — Manually hire or fire citizens assigned to this hut.",
  fields: "**Fields Tab** — Assign or unassign farm/plantation fields to this worker.",
  request: "**Requests Tab** — Shows items currently requested by this worker from the colony or player.",
  research: "**Research Tab** — Browse and start University research trees (Civilian, Combat, Technology, Unlockables).",
  guards: "**Guards Tab** — Configure guard patrol mode (patrol, follow, guard), task (defend/attack), and hiring.",
};

function parseAttrs(rawAttrs: string): Record<string, string | boolean> {
  const attrs: Record<string, string | boolean> = {};
  const regex = /(\w+)=(?:"([^"]*)"|'([^']*)'|(true|false|\d+))/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(rawAttrs)) !== null) {
    const key = match[1];
    const val = match[2] ?? match[3] ?? match[4];
    if (val === "true") attrs[key] = true;
    else if (val === "false") attrs[key] = false;
    else attrs[key] = val;
  }
  return attrs;
}

function titleCase(slug: string): string {
  return slug
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export interface CleanMarkdocContext {
  currentBuilding?: BuildingLookupEntry;
  buildingsById: Map<string, BuildingLookupEntry>;
  workersById: Map<string, WorkerLookupEntry>;
}

/**
 * Converts Astro/Markdoc tags from ldtteam/MinecoloniesWiki into clean,
 * readable Markdown suitable for both the static Wiki UI and AI agent tools.
 */
export function cleanMarkdocContent(
  rawBody: string,
  ctx: CleanMarkdocContext
): string {
  let out = rawBody.replace(/\r\n/g, "\n");

  // Remove HTML comments
  out = out.replace(/<!--[\s\S]*?-->/g, "");

  // Unwrap {% version ... %}...{% /version %} keeping inner content
  out = out.replace(/\{%\s*version\b[^%]*%\}/g, "");
  out = out.replace(/\{%\s*\/version\s*%\}/g, "");

  // Unwrap {% content_block ... %}...{% /content_block %}
  out = out.replace(/\{%\s*content_block\b[^%]*%\}/g, "");
  out = out.replace(/\{%\s*\/content_block\s*%\}/g, "");

  // Replace {% building ... /%}
  out = out.replace(/\{%\s*building\b([^%]*)\/%\}/g, (_full, rawAttrs: string) => {
    const attrs = parseAttrs(rawAttrs);
    const id =
      typeof attrs.name === "string"
        ? attrs.name
        : ctx.currentBuilding?.id || "";
    const entry = ctx.buildingsById.get(id) || ctx.currentBuilding;
    const plural = attrs.plural === true;
    const label = entry
      ? plural
        ? entry.plural || `${entry.name}s`
        : entry.name
      : titleCase(id || "Building");
    if (entry && attrs.link !== false) {
      return `[${label}](/minecolonies/wiki/buildings/${entry.id})`;
    }
    return `**${label}**`;
  });

  // Replace {% worker ... /%}
  out = out.replace(/\{%\s*worker\b([^%]*)\/%\}/g, (_full, rawAttrs: string) => {
    const attrs = parseAttrs(rawAttrs);
    const id =
      typeof attrs.name === "string"
        ? attrs.name
        : ctx.currentBuilding?.workers?.[0] || "";
    const entry = ctx.workersById.get(id);
    const plural = attrs.plural === true;
    const label = entry
      ? plural
        ? entry.plural || `${entry.name}s`
        : entry.name
      : titleCase(id || "Worker");
    return `**${label}**`;
  });

  // Replace {% item ... /%} and {% item_page ... /%}
  out = out.replace(
    /\{%\s*item(?:_page)?\b([^%]*)\/%\}/g,
    (_full, rawAttrs: string) => {
      const attrs = parseAttrs(rawAttrs);
      const rawName = String(attrs.name || attrs.id || "Item");
      const cleanName = rawName.includes(":")
        ? rawName.split(":")[1]
        : rawName;
      return `**${titleCase(cleanName)}**`;
    }
  );

  // Replace {% research_link ... /%}
  out = out.replace(
    /\{%\s*research_link\b([^%]*)\/%\}/g,
    (_full, rawAttrs: string) => {
      const attrs = parseAttrs(rawAttrs);
      const name = String(attrs.name || attrs.id || "University Research");
      return `**${titleCase(name.replace(/^.*\//, ""))}** (University Research)`;
    }
  );

  // Replace {% building_gui_content_block_<kind> ... /%}
  out = out.replace(
    /\{%\s*building_gui_content_block_([a-z0-9_]+)\b[^%]*\/%\}/gi,
    (_full, kind: string) => {
      const key = kind.toLowerCase();
      const desc =
        GUI_BLOCK_DESCRIPTIONS[key] ||
        `**${titleCase(key)} Tab** — Interface section for managing ${titleCase(key).toLowerCase()}.`;
      return `- ${desc}`;
    }
  );

  // Replace known aggregate tables with concise readable markers
  out = out.replace(
    /\{%\s*building_requirements_table\b[^%]*\/%\}/g,
    "> *Refer to the University Research & Building Level requirements in MARMOT's Research Tracker.*"
  );
  out = out.replace(
    /\{%\s*(?:workers_table|worker_jobs_table)\b[^%]*\/%\}/g,
    "> *See the Workers tab in the MARMOT Wiki Codex for the complete searchable worker & skill table.*"
  );
  out = out.replace(
    /\{%\s*(?:research_trees|research_list)\b[^%]*\/%\}/g,
    "> *See the Research tab in the MARMOT Wiki Codex or your Colony Research Tracker for the interactive University tech tree.*"
  );
  out = out.replace(
    /\{%\s*(?:food_list|configuration_list|official_citizen_name_pack_list|citizen_name_pack_list|item_infobox|image_row|meta|schema|youtube|social_link)\b[^%]*\/%\}/g,
    ""
  );

  // Strip any remaining self-closing or block Markdoc tags cleanly
  out = out.replace(/\{%[^%]*%\}/g, "");

  // Normalize internal relative wiki links to MARMOT wiki routes
  out = out.replace(
    /\]\(\/wiki\/([a-z0-9/_-]+)\)/gi,
    "](/minecolonies/wiki/$1)"
  );

  // Clean up excessive blank lines
  out = out.replace(/\n{3,}/g, "\n\n").trim();

  return out;
}
