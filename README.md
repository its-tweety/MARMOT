# MARMOT — Minecraft Assistant Referred-as Modular Online Tool

A modular, Minecraft pixel-art companion webapp built with **Next.js (App Router, TypeScript)**, **Supabase (Postgres + Auth)**, and **Vercel AI SDK (Gemini)** for managing your personal modded Minecraft server (e.g. hosted on Campfire Hosting).

## Features

### 1. Static Layer — Official MineColonies Wiki Codex (`/minecolonies/wiki`)
- Automatically ingested from [`ldtteam/MinecoloniesWiki`](https://github.com/ldtteam/MinecoloniesWiki) (`npm run wiki:sync` + weekly GitHub Action `.github/workflows/sync-wiki.yml`).
- Cleans Astro/Markdoc tags into pure, readable Markdown + structured JSON indexes (`buildings`, `workers`, `research`, `styles`, `pages`) plus curated guides in `knowledge/custom/`.
- Full alias awareness (e.g., searching **Chef's Kitchen** finds **Cookery**).
- Displays building categories, worker primary/secondary traits, and University prerequisites.

### 2. Dynamic Layer — Multi-Colony Manager, NBT Importer & 2D Map (`/minecolonies`)
- Create and manage multiple colonies in a shared server workspace (colony name, mayor, architectural style pack including Stylecolonies/custom styles, dimension, notes).
- Track constructed buildings (`Lv 0–5`), coordinates, University Research progress (Civilian, Technology, Combat, Unlockables), and Colony Goals.
- **Hybrid Campfire Hosting Sync**: manage manually or upload `colony1.dat` / `minecolonies.dat` downloaded from Campfire Hosting to preview a live diff and automatically import buildings, levels, real `X/Z` coordinates, and a read-only Citizens snapshot (population, jobs, guards, average happiness).
- **Interactive 2D Pixel Colony Map**: chunk-aligned zoomable/pannable map with category color coding and click-to-place manual positioning.

### 3. Server Modlist Module (`/mods`)
- Global mod catalog outside individual colonies, aware of your configured Minecraft version & modloader (`/settings`).
- Multi-format bulk import: Modrinth `.mrpack`, `modrinth.index.json`, CurseForge `manifest.json`, pasted `mods/` `.jar` listings, or manual entry.
- Automatic Modrinth API enrichment (description, categories, mod page & wiki links).
- Built-in **MineColonies Integration Registry** (`knowledge/minecolonies-integrations.json`) flagging dependencies and synergies (*Structurize*, *Domum Ornamentum*, *BlockUI*, *TownTalk*, *Stylecolonies*, *MineColonies Compatibility*, *Create*, *Farmer's Delight*, *JEI*, *Waystones*, *FTB Chunks*, etc.), plus custom Markdown AI notes per mod.

### 4. Intelligent Layer — Live `CONTEXT.md` & MARMOT AI Chat (`/context`, `/assistant`)
- Dynamically compiles a live **`CONTEXT.md`** manifest combining server settings, active colony state, installed mods/integrations, and the complete Markdown knowledge file index — inspectable and downloadable for external agents.
- Integrated streaming chat powered by **Vercel AI SDK + Gemini** (multilingual: replies in Italian when asked in Italian while keeping official English Minecraft/MineColonies terms).
- Read-only tool calling (`search_wiki`, `read_wiki_page`, `get_colony_state`, `get_installed_mods`, `read_mod_notes`) grounded in real wiki pages and your live data.

---

## Quick Start (Local Development)

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

- **Local Dev Mode**: If `NEXT_PUBLIC_SUPABASE_URL` is left blank, MARMOT automatically stores workspace data locally in `.marmot-data/store.json` with automatic sign-in so you can explore every module immediately.
- **Enable Live AI Chat**: Set `GOOGLE_GENERATIVE_AI_API_KEY` in `.env.local` (default model: `gemini-2.5-flash`, override via `MARMOT_AI_MODEL`).

---

## Cloud Deployment (Vercel + Supabase)

1. Create a free **Supabase** project and run `supabase/migrations/0001_initial_schema.sql` in the Supabase SQL Editor.
2. Enable **Google** / **GitHub** OAuth (or Email/Password) in Supabase Auth and set the redirect URL to `https://<your-vercel-domain>/auth/callback`.
3. Import this GitHub repository into **Vercel** and configure environment variables from `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `MARMOT_ALLOWED_EMAILS=player1@example.com,player2@example.com`
   - `GOOGLE_GENERATIVE_AI_API_KEY`
4. Push to `main` for automatic production deploys, and open feature branches (`feat/...`) for Vercel Preview deployments.

---

## Useful Commands

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Next.js development server (Turbopack) |
| `npm run build` | Build production bundle |
| `npm run typecheck` | Run TypeScript strict type checking |
| `npm run lint` | Run ESLint |
| `npm test` | Run Vitest unit & knowledge integrity tests |
| `npm run wiki:sync` | Pull and re-ingest latest `ldtteam/MinecoloniesWiki` |

---

## Modular Architecture & AI-Agent Development

- [`AGENTS.md`](AGENTS.md) / [`CLAUDE.md`](CLAUDE.md) — Root context & invariants for coding agents
- [`docs/dev-workflow.md`](docs/dev-workflow.md) — Branching, atomic Conventional Commits, testing, and Supabase rules
- [`docs/ui-design-system.md`](docs/ui-design-system.md) — Minecraft pixel-art palette, typography, and reusable components
- [`docs/architecture.md`](docs/architecture.md) — Subsystem architecture and verified MineColonies NBT / `.mca` schemas
- [`docs/creating-a-module.md`](docs/creating-a-module.md) — Step-by-step guide to adding new Minecraft modules
- [`docs/backlog.md`](docs/backlog.md) — Prioritized next features and module ideas
