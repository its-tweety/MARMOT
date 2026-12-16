# Creating a New MARMOT Module

MARMOT is structured around a lightweight **Core Shell + Module Registry** so you can extend your Minecraft server hub with new mod-specific or server-wide modules (such as *Create*, *Applied Energistics 2*, *Waypoints*, or *Server Journal*) without touching unrelated modules.

## 1. Module Folder Layout

Create a dedicated folder under `src/modules/<module-id>/`:

```text
src/modules/create-factories/
├── knowledge.ts          # Optional static wiki/recipe loader from knowledge/<module-id>/
├── components/           # Pixel-UI components for this module
└── tools.ts              # Optional read-only AI tools exposed to MARMOT AI
```

Add corresponding Next.js App Router pages under `src/app/<module-id>/` and API routes under `src/app/api/<module-id>/`.

## 2. Register the Module Manifest

Add a `MarmotModuleManifest` entry in `src/core/modules/registry.ts`:

```ts
export const CREATE_MODULE: MarmotModuleManifest = {
  id: "create-factories",
  name: "Create Factories",
  shortDescription: "Track SU budgets, contraptions, train lines, and automation blueprints.",
  version: "1.0.0",
  icon: "wrench",
  accentColor: "gold",
  basePath: "/create",
  navItems: [{ label: "Factory Network", href: "/create", icon: "wrench" }],
  capabilities: ["SU Calculator", "Train Line Tracker", "AI Context"],
};
```

Once added to `REGISTERED_MODULES`, the sidebar navigation (`src/components/layout/sidebar-nav.tsx`), Command Hub (`src/app/page.tsx`), and `CONTEXT.md` active module list pick it up automatically.

## 3. Persist Module Data

1. Add a new numbered migration in `supabase/migrations/0002_<module>.sql` linked to `workspaces(id)` with the existing `public.is_workspace_member(workspace_id)` RLS helper.
2. Extend `DataStore` in `src/core/storage/types.ts` and implement the methods in both `local-store.ts` (for local dev mode) and `supabase-store.ts` (for cloud production).

## 4. Connect to the AI Context Engine & Tools

1. Append a concise summary section in `src/core/ai/context-builder.ts` (`formatContextMarkdown`) so `CONTEXT.md` automatically informs MARMOT AI about your new module's live state and knowledge files.
2. Register read-only tools in `src/core/ai/agent-tools.ts` using Vercel AI SDK's `tool({ description, inputSchema, execute })` so the AI can read detailed records on demand.

## 5. Git Workflow Convention

Follow MARMOT's trunk-based feature workflow:
1. Create a feature branch: `git checkout -b feat/<module-id>`
2. Commit atomically using Conventional Commits (`feat(<module-id>): ...`, `test(<module-id>): ...`).
3. Verify with `npm run typecheck && npm run lint && npm test && npm run build`.
4. Open a PR into `main` to trigger CI and a Vercel Preview deployment.
