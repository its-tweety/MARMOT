# Development & Git Workflow

MARMOT follows a **lightweight trunk-based workflow**: `main` is always deployable on Vercel, and every task happens on its own branch with small, atomic commits.

---

## 1. Branching Strategy

Create a branch from `main` before editing code:

| Prefix | When to use | Example |
| :--- | :--- | :--- |
| `feat/` | New user-facing feature or module | `feat/colony-citizen-skills` |
| `fix/` | Bug fix or runtime/deploy fix | `fix/vercel-wiki-file-tracing` |
| `chore/` | Tooling, docs, refactors, wiki sync | `chore/ai-agent-setup` |

```bash
git checkout main
git checkout -b feat/<short-kebab-name>
```

---

## 2. Atomic Conventional Commits

Keep each commit focused on **one logical concern** (e.g., parser + tests in one commit, UI wiring in the next, AI context integration in another).

Format:
```text
<type>(<scope>): <imperative lowercase summary>
```

- **Types**: `feat`, `fix`, `test`, `refactor`, `docs`, `chore`
- **Scopes**: `core`, `ui`, `db`, `wiki`, `minecolonies`, `modlist`, `ai`, `vercel`, `config`
- **Quote bracket paths in zsh**: Next.js dynamic routes contain `[id]` or `[...slug]`, so always quote paths when staging:
  ```bash
  git add "src/app/api/colonies/[id]/route.ts"
  ```
- **Never commit secrets**: `.env.local` is gitignored; never add real API keys to `.env.example` or commit modified `.env.example` with local keys.

---

## 3. Verification Checklist (Before Merge / Push)

Run locally before merging into `main`:

```bash
npm run typecheck
npm run lint
npm test
```

Also run `npm run build` whenever you:
- Add or change routes in `src/app/`
- Modify `next.config.ts`, `src/middleware.ts`, or `src/app/layout.tsx`
- Add server/client package imports or touch `knowledge/` tracing

### Unit Testing Standards
- Pure logic MUST have Vitest unit tests (`*.test.ts` colocated with the module):
  - NBT parsers (`src/modules/minecolonies/nbt-parser.test.ts`)
  - Anvil `.mca` parsers (`src/modules/minecolonies/mca-parser.test.ts`)
  - Modlist importers & integration matchers (`src/modules/modlist/importers.test.ts`)
  - Wiki Markdoc cleaners (`scripts/ingest-wiki/cleaner.test.ts`)
  - AI `CONTEXT.md` formatting (`src/core/ai/context-builder.test.ts`)

---

## 4. Merging & Deploying

- Merge feature branches into `main` with `--no-ff` so the branch structure remains visible in Git history:
  ```bash
  git checkout main
  git merge --no-ff feat/<name> -m "merge: feat/<name> into main"
  ```
- Pushing `main` triggers an automatic Production deploy on Vercel.
- Pushing a feature branch + opening a PR triggers GitHub CI (`.github/workflows/ci.yml`) and a Vercel Preview deploy.

---

## 5. Database Change Rules (Supabase + Local Parity)

1. **Both adapters required**: Any new persisted method in `src/core/storage/types.ts` MUST be implemented in both `local-store.ts` and `supabase-store.ts`.
2. **Prefer JSONB snapshot extensions when appropriate**: Additional read-only colony NBT data (work orders, citizen skills, happiness breakdown, raid history, visitors, etc.) should live inside `ColonySnapshotSummary` (`colony_snapshots.raw_summary_json`) so production deployments need zero manual SQL steps.
3. **When a new SQL table IS needed**:
   - Add a numbered migration `supabase/migrations/000N_<name>.sql`.
   - Enable RLS with `public.is_workspace_member(...)`.
   - Explicitly add `GRANT` statements for `service_role` and `authenticated` (required by modern Supabase PostgREST).
   - Remind the user to run the migration SQL in Supabase SQL Editor.

---

## 6. Refreshing MineColonies Knowledge Bases

- **Official Wiki (`ldtteam/MinecoloniesWiki`)**:
  ```bash
  npm run wiki:sync
  ```
- **MineColonies Source Code (`minecolonies-release-1.21` — gitignored)**:
  Whenever you update the local MineColonies source repo, regenerate all 3 source-derived catalogs (`food-catalog.json`, `worker-skills.json`, and `university-research.json`) deterministically with:
  ```bash
  npm run mc:extract
  # or specify a custom repo folder:
  npm run mc:extract -- --source /path/to/minecolonies
  ```
  Then run `npm test` to validate the updated JSON catalogs.
