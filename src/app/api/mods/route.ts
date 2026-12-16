import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";
import { slugify } from "@/lib/utils";
import {
  detectMinecoloniesIntegration,
  enrichFromModrinth,
} from "@/modules/modlist/importers";

const addModSchema = z.object({
  name: z.string().min(1).max(100),
  version: z.string().max(60).optional(),
  externalUrl: z.string().max(300).optional(),
  wikiUrl: z.string().max(300).optional(),
  description: z.string().max(2000).optional(),
  integratesMinecolonies: z.boolean().optional(),
  integrationSummary: z.string().max(1000).optional(),
  customMarkdownNotes: z.string().max(12000).optional(),
  autoEnrich: z.boolean().optional(),
});

const updateModSchema = z.object({
  modId: z.string().min(1),
  name: z.string().min(1).max(100).optional(),
  version: z.string().max(60).optional(),
  externalUrl: z.string().max(300).optional(),
  wikiUrl: z.string().max(300).optional(),
  description: z.string().max(2000).optional(),
  integratesMinecolonies: z.boolean().optional(),
  integrationSummary: z.string().max(1000).optional(),
  customMarkdownNotes: z.string().max(12000).optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const store = getDataStore();
  const workspace = await store.getOrCreateWorkspace(user);
  const mods = await store.listMods(workspace.id);
  return NextResponse.json({ mods });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const parsed = addModSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid mod payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const store = getDataStore();
  const workspace = await store.getOrCreateWorkspace(user);
  const d = parsed.data;

  const enriched = d.autoEnrich
    ? await enrichFromModrinth(d.name, workspace.mcVersion, workspace.modloader)
    : null;

  const finalName = enriched?.name || d.name;
  const finalSlug = enriched?.slug || slugify(finalName);
  const integration = detectMinecoloniesIntegration(finalSlug, finalName);

  const [saved] = await store.upsertMods([
    {
      workspaceId: workspace.id,
      slug: finalSlug,
      name: finalName,
      version: d.version || "",
      sourcePlatform: enriched ? "modrinth" : "manual",
      externalUrl: d.externalUrl || enriched?.externalUrl || "",
      wikiUrl: d.wikiUrl || enriched?.wikiUrl || "",
      iconUrl: enriched?.iconUrl || "",
      description: d.description || enriched?.description || "",
      categories: enriched?.categories || [],
      integratesMinecolonies:
        d.integratesMinecolonies ?? Boolean(integration),
      integrationSummary:
        d.integrationSummary ||
        (integration ? `${integration.role}: ${integration.summary}` : ""),
      customMarkdownNotes: d.customMarkdownNotes || "",
    },
  ]);

  return NextResponse.json({ mod: saved }, { status: 201 });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const parsed = updateModSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid mod update", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { modId, ...rest } = parsed.data;
  const store = getDataStore();
  const mod = await store.updateMod(modId, rest);
  return NextResponse.json({ mod });
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const modId = searchParams.get("modId");
  if (!modId) return NextResponse.json({ error: "Missing modId" }, { status: 400 });

  const store = getDataStore();
  await store.deleteMod(modId);
  return NextResponse.json({ ok: true });
}
