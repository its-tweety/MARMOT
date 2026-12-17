import { NextResponse } from "next/server";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";
import { listRemoteServerModJars } from "@/core/sftp/campfire-sync";
import { getSftpStatusSummary } from "@/core/sftp/readonly-client";
import {
  detectMinecoloniesIntegration,
  enrichFromModrinth,
  parseTextModList,
} from "@/modules/modlist/importers";
import type { UpsertModInput } from "@/core/storage/types";

export const maxDuration = 60;

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!getSftpStatusSummary().configured) {
    return NextResponse.json(
      {
        error:
          "Campfire SFTP is not configured. Set SFTP_HOST, SFTP_USERNAME, and SFTP_PASSWORD in .env.local or Vercel Environment Variables.",
      },
      { status: 503 }
    );
  }

  const store = getDataStore();
  const workspace = await store.getOrCreateWorkspace(user);

  try {
    let shouldEnrich = true;
    try {
      const body = (await request.json()) as { enrich?: boolean };
      shouldEnrich = body.enrich !== false;
    } catch {
      // Optional JSON body
    }

    const jarNames = await listRemoteServerModJars();
    if (jarNames.length === 0) {
      return NextResponse.json(
        { error: "No .jar files were found inside the remote mods/ directory." },
        { status: 404 }
      );
    }

    const candidates = parseTextModList(jarNames.join("\n"));
    const existingMods = await store.listMods(workspace.id);
    const existingBySlug = new Map(existingMods.map((m) => [m.slug, m]));

    // Only call Modrinth for new mods (up to 25 per sync) so repeat SFTP syncs stay super fast
    const ENRICH_LIMIT = 25;
    let enrichedCount = 0;
    const toUpsert: UpsertModInput[] = [];

    for (const c of candidates) {
      const existing = existingBySlug.get(c.slug);
      const needsEnrich =
        shouldEnrich &&
        enrichedCount < ENRICH_LIMIT &&
        (!existing || !existing.description);

      const enriched = needsEnrich
        ? await enrichFromModrinth(c.name, workspace.mcVersion, workspace.modloader)
        : null;
      if (needsEnrich) enrichedCount++;

      const finalName = enriched?.name || existing?.name || c.name;
      const finalSlug = enriched?.slug || existing?.slug || c.slug;
      const integration = detectMinecoloniesIntegration(finalSlug, finalName);

      toUpsert.push({
        workspaceId: workspace.id,
        slug: finalSlug,
        name: finalName,
        version: c.version || existing?.version || "",
        sourcePlatform: enriched
          ? "modrinth"
          : existing?.sourcePlatform || c.sourcePlatform,
        externalUrl: enriched?.externalUrl || existing?.externalUrl || c.externalUrl || "",
        wikiUrl: enriched?.wikiUrl || existing?.wikiUrl || "",
        iconUrl: enriched?.iconUrl || existing?.iconUrl || "",
        description: enriched?.description || existing?.description || "",
        categories:
          enriched?.categories?.length
            ? enriched.categories
            : existing?.categories || [],
        integratesMinecolonies:
          Boolean(integration) || Boolean(existing?.integratesMinecolonies),
        integrationSummary: integration
          ? `${integration.role}: ${integration.summary}`
          : existing?.integrationSummary || "",
      });
    }

    const saved = await store.upsertMods(toUpsert);
    const integrationCount = saved.filter((m) => m.integratesMinecolonies).length;

    return NextResponse.json({
      jarCount: jarNames.length,
      importedCount: saved.length,
      integrationCount,
      mods: saved,
      readOnly: true,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Failed to sync mods via SFTP: ${err.message}`
            : "Failed to sync mods via SFTP.",
      },
      { status: 502 }
    );
  }
}
