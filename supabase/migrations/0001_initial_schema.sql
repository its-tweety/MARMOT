-- MARMOT Initial Database Schema (Supabase PostgreSQL)
-- Shared server workspace for whitelisted players with multi-colony, modlist, and AI chat support.

create extension if not exists "pgcrypto";

-- =============================================================================
-- 1. Workspaces & Members
-- =============================================================================
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null default 'default',
  name text not null default 'Our Minecraft Server',
  mc_version text not null default '1.21.1',
  modloader text not null default 'neoforge',
  hosting_notes text not null default 'Campfire Hosting',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  email text not null,
  display_name text not null,
  role text not null default 'member' check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  unique (workspace_id, email)
);

-- =============================================================================
-- 2. MineColonies Module Tables
-- =============================================================================
create table if not exists public.colonies (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  owner_email text not null,
  owner_name text not null,
  name text not null,
  style_id text not null default 'medievaloak',
  custom_style_name text,
  dimension text not null default 'minecraft:overworld',
  summary_notes text not null default '',
  last_nbt_import_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.colony_buildings (
  id uuid primary key default gen_random_uuid(),
  colony_id uuid not null references public.colonies(id) on delete cascade,
  building_type text not null,
  display_name text,
  level integer not null default 1 check (level >= 0 and level <= 5),
  style_override text,
  x integer,
  y integer,
  z integer,
  notes text not null default '',
  source text not null default 'manual' check (source in ('manual', 'nbt')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_colony_buildings_colony on public.colony_buildings(colony_id);

create table if not exists public.colony_research (
  id uuid primary key default gen_random_uuid(),
  colony_id uuid not null references public.colonies(id) on delete cascade,
  research_id text not null,
  branch text not null default 'general',
  status text not null default 'unlocked' check (status in ('in_progress', 'unlocked')),
  updated_at timestamptz not null default now(),
  unique (colony_id, research_id)
);

create table if not exists public.colony_goals (
  id uuid primary key default gen_random_uuid(),
  colony_id uuid not null references public.colonies(id) on delete cascade,
  title text not null,
  description text not null default '',
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.colony_snapshots (
  id uuid primary key default gen_random_uuid(),
  colony_id uuid not null references public.colonies(id) on delete cascade,
  source_filename text not null default 'minecolonies.dat',
  imported_at timestamptz not null default now(),
  raw_summary_json jsonb not null default '{}'::jsonb
);

create index if not exists idx_colony_snapshots_colony on public.colony_snapshots(colony_id, imported_at desc);

-- =============================================================================
-- 3. Server Modlist Module Tables
-- =============================================================================
create table if not exists public.server_mods (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  slug text not null,
  name text not null,
  version text not null default '',
  source_platform text not null default 'manual' check (source_platform in ('modrinth', 'curseforge', 'jar', 'manual')),
  external_url text not null default '',
  wiki_url text not null default '',
  icon_url text not null default '',
  description text not null default '',
  categories text[] not null default '{}',
  integrates_minecolonies boolean not null default false,
  integration_summary text not null default '',
  custom_markdown_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, slug)
);

create index if not exists idx_server_mods_workspace on public.server_mods(workspace_id);

-- =============================================================================
-- 4. AI Chat Persistence Tables
-- =============================================================================
create table if not exists public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  colony_id uuid references public.colonies(id) on delete set null,
  title text not null default 'New Conversation',
  created_by_email text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.chat_sessions(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  tool_calls_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_chat_messages_session on public.chat_messages(session_id, created_at asc);

-- =============================================================================
-- 5. Row Level Security (RLS)
-- =============================================================================
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.colonies enable row level security;
alter table public.colony_buildings enable row level security;
alter table public.colony_research enable row level security;
alter table public.colony_goals enable row level security;
alter table public.colony_snapshots enable row level security;
alter table public.server_mods enable row level security;
alter table public.chat_sessions enable row level security;
alter table public.chat_messages enable row level security;

create or replace function public.is_workspace_member(ws_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = ws_id
      and (
        wm.user_id = auth.uid()
        or lower(wm.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      )
  );
$$;

create policy "Workspace members can access workspace"
  on public.workspaces for all
  using (public.is_workspace_member(id))
  with check (public.is_workspace_member(id));

create policy "Workspace members can access member list"
  on public.workspace_members for all
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "Workspace members can access colonies"
  on public.colonies for all
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "Workspace members can access colony buildings"
  on public.colony_buildings for all
  using (
    exists (
      select 1 from public.colonies c
      where c.id = colony_id and public.is_workspace_member(c.workspace_id)
    )
  )
  with check (
    exists (
      select 1 from public.colonies c
      where c.id = colony_id and public.is_workspace_member(c.workspace_id)
    )
  );

create policy "Workspace members can access colony research"
  on public.colony_research for all
  using (
    exists (
      select 1 from public.colonies c
      where c.id = colony_id and public.is_workspace_member(c.workspace_id)
    )
  )
  with check (
    exists (
      select 1 from public.colonies c
      where c.id = colony_id and public.is_workspace_member(c.workspace_id)
    )
  );

create policy "Workspace members can access colony goals"
  on public.colony_goals for all
  using (
    exists (
      select 1 from public.colonies c
      where c.id = colony_id and public.is_workspace_member(c.workspace_id)
    )
  )
  with check (
    exists (
      select 1 from public.colonies c
      where c.id = colony_id and public.is_workspace_member(c.workspace_id)
    )
  );

create policy "Workspace members can access colony snapshots"
  on public.colony_snapshots for all
  using (
    exists (
      select 1 from public.colonies c
      where c.id = colony_id and public.is_workspace_member(c.workspace_id)
    )
  )
  with check (
    exists (
      select 1 from public.colonies c
      where c.id = colony_id and public.is_workspace_member(c.workspace_id)
    )
  );

create policy "Workspace members can access server mods"
  on public.server_mods for all
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "Workspace members can access chat sessions"
  on public.chat_sessions for all
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "Workspace members can access chat messages"
  on public.chat_messages for all
  using (
    exists (
      select 1 from public.chat_sessions s
      where s.id = session_id and public.is_workspace_member(s.workspace_id)
    )
  )
  with check (
    exists (
      select 1 from public.chat_sessions s
      where s.id = session_id and public.is_workspace_member(s.workspace_id)
    )
  );
