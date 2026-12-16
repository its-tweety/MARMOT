# MARMOT Technical Architecture Reference

This document summarizes the key runtime subsystems, data flows, and verified file schemas so any agent can extend MARMOT safely without reverse-engineering the codebase.

---

## 1. Core Shell, Auth & Storage

- **Framework**: Next.js 15 (App Router, React 19, TypeScript strict, Tailwind CSS v4).
- **Module Registry** (`src/core/modules/registry.ts`): declares `REGISTERED_MODULES` (`minecolonies`, `modlist`). Adding a new module automatically updates sidebar navigation, Command Hub cards, and `CONTEXT.md`.
- **Auth & Whitelist** (`src/core/auth/` + `src/middleware.ts`):
  - `supabase-env.ts` unifies both legacy env vars (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) and Vercel's native Supabase Marketplace integration vars (`SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_ANON_KEY`).
  - `MARMOT_ALLOWED_EMAILS` restricts production sign-in to the 2 whitelisted player emails.
  - When Supabase env vars are absent, MARMOT automatically runs in **Local Dev Mode** with a local user (`builder@marmot.local`).
  - `src/app/layout.tsx` intentionally skips DB queries when `user === null` so `/login` never crashes on DB state, and surfaces any DB error as a diagnostic banner.
- **Dual Storage Adapter** (`src/core/storage/`):
  - `getDataStore()` returns `SupabaseDataStore` when Supabase is configured, otherwise `LocalJsonDataStore` (`.marmot-data/store.json` locally, `/tmp/marmot-data/store.json` on Vercel).
  - `colony_snapshots` stores both NBT citizen/work-order snapshots AND terrain map PNG records (`source_filename = "__marmot_terrain_map__"`) cleanly separated on read.

---

## 2. Knowledge Base & Wiki Ingestion

- **Source**: `https://github.com/ldtteam/MinecoloniesWiki` (Astro + Markdoc repo: `src/content/wiki/**/*.mdoc`, `src/data/wiki/workers/*.yaml`, `src/data/schematics/*.yaml`).
- **Pipeline**: `scripts/ingest-wiki/` (`npm run wiki:sync` + weekly `.github/workflows/sync-wiki.yml`):
  - Uses sparse git checkout (`src/content/wiki` and `src/data`) to avoid downloading hundreds of MB of PNGs.
  - Cleans Markdoc tags (`{% building /%}`, `{% worker /%}`, `{% building_gui_content_block_* /%}`, etc.) into clean Markdown in `knowledge/minecolonies/pages/`.
  - Generates structured JSON indexes in `knowledge/minecolonies/index/` (`buildings.json`, `workers.json`, `research.json`, `styles.json`, `pages.json`, `meta.json`) and merges hand-curated guides from `knowledge/custom/`.
  - `src/modules/minecolonies/knowledge.ts` caches JSON indexes in memory, appends `postbox` and `stash` as distinct Logistics entries, and provides `searchWiki()` and `readWikiPageBySlug()`.
  - `next.config.ts` includes `outputFileTracingIncludes: { "/**": ["./knowledge/**/*"] }` so Vercel serverless lambdas always bundle all Markdown pages.

---

## 3. MineColonies NBT & Anvil `.mca` Parsers

### Colony `.dat` Parser (`src/modules/minecolonies/nbt-parser.ts`)
Uses `prismarine-nbt` server-side (`/api/colonies/[id]/nbt-import`) with preview diff before applying. Verified keys against real MineColonies 1.20/1.21 `colony1.dat` saves:

- **Colony root**: `id`, `name`, `pack` (style), `dimension`, `colonyday`, `difficulty`, `nightsRaid`, `center`
- **Buildings**: `buildingManager.buildings[]` -> `type`, `level`, `location`, `customName`, `pack`, `corner1`, `corner2`, `isBuilt`, `building_modules` (Note: keep `postbox` and `stash` distinct from `warehouse`!)
- **University Research**: `research.researchTree[]` -> `Data.{ id, branch, state (1=IN_PROGRESS, 2=FINISHED), progress, depth }`
- **Active Work Orders**: `work.workOrders[]` -> `id`, `type`, `workOrderType (0=BUILD, 1=UPGRADE, 2=REPAIR, 3=REMOVE)`, `location`, `claimedByBuilding`, `currentLevel`, `targetLevel`, `priority`, `structurePack`, `structurePath`, `cleared`, `requested`, `stage`, `bb`
- **Citizens**: `citizenManager.citizens[]` -> `id`, `name`, `job.type`, `newhappinesshandler[]` (weighted average over `weight`, `supplier.Value`, and `day`/`list` time multipliers scaled `0..10`), `newSkills.levelMap[]` (11 skills), `saturation`, `disease`, `mourning`, `child`, `lastfoods`
- **Additional Verified NBT Managers (available for backlog features)**:
  - `colonyclaimdata[]` (`chunkpos`, `chunkclaimdata.id`) — claimed colony chunks
  - `raidhistory[]` (`raidTime`, `lostCitizens`, `raiderAmount`, `difficulty`, `spawnInfo[].{x,y,z,raidtype}`)
  - `visitManager.visitors[]` — Tavern visitors + skills + recruitment cost
  - `graveManager.graves[]` — uncollected graves
  - `event_desc_manager.event_descs_list[]` — colony event chronicle
  - `stat_manager[]` — daily production statistics
  - `quest_manager` — `questreputation`, `availquests`, `inprogquests`, `finishedquests`
  - `requestManager` — pending item requests (Clipboard)

### Anvil `.mca` Terrain Parser (`src/modules/minecolonies/mca-parser.ts`)
- Runs **client-side in the browser** (`fflate` zlib/gzip decompression + custom binary NBT reader) to bypass Vercel's 4.5 MB request body limit.
- Parses 1.18–1.21+ palette-packed `sections[].block_states.{palette, data}` (64-bit `BigInt` entries without cross-long spanning) and renders 1px-per-block elevation-shaded PNGs saved via `/api/colonies/[id]/terrain`.

---

## 4. Modlist Module (`src/modules/modlist/`)

- Supports Modrinth `.mrpack` (zip via `fflate`), `modrinth.index.json`, CurseForge `manifest.json`, `.jar` filename lists, and manual entries.
- Auto-enriches metadata via Modrinth v2 API filtered by `workspace.mcVersion` & `workspace.modloader`.
- Matches MineColonies integrations against `knowledge/minecolonies-integrations.json` using exact/token-boundary matching for short aliases (e.g., `create`, `jei`, `rei`) to avoid false positives.

---

## 5. AI Context Engine & Chat (`src/core/ai/`)

- `context-builder.ts` dynamically generates `CONTEXT.md` (workspace profile, active colony buildings/research/goals/citizens/work orders, installed mods & integrations, and complete Markdown wiki slug index), inspectable and downloadable at `/context`.
- `agent-tools.ts` exposes 5 strictly **read-only** Vercel AI SDK v7 tools (`search_wiki`, `read_wiki_page`, `get_colony_state`, `get_installed_mods`, `read_mod_notes`).
- `model-config.ts` defaults to `gemini-3.8-flash` with the `concise` preset (`temperature: 0.2`, `thinkingLevel: "low"`, `maxOutputTokens: 1200`).
- `/api/ai/chat/route.ts` uses `stopWhen: stepCountIs(5)` + `prepareStep` (`toolChoice: "none"` at `stepNumber >= 3`) so the model always synthesizes a final text answer, with explicit `onError` streaming error reporting.
