import { NextResponse } from "next/server";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";
import {
  detectMinecoloniesIntegration,
  enrichFromModrinth,
  parseCurseforgeManifestJson,
  parseModrinthIndexJson,
  parseMrpackBuffer,
  parseTextModList,
  type ParsedModCandidate,
} from "@/modules/modlist/importers";
import type { UpsertModInput } from "@/core/storage/types";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const store = getDataStore();
  const workspace = await store.getOrCreateWorkspace(user);

  try {
    const contentType = request.headers.get("content-type") || "";
    let candidates: ParsedModCandidate[] = [];
    let shouldEnrich = true;

    if (contentType.includes("multipart/form-data")) {
      const fd = await request.formData();
      const file = fd.get("file");
      const rawText = fd.get("text");
      shouldEnrich = fd.get("enrich") !== "false";

      if (file instanceof File) {
        const lower = file.name.toLowerCase();
        if (lower.endsWith(".mrpack") || lower.endsWith(".zip")) {
          const buf = new Uint8Array(await file.arrayBuffer());
          candidates = parseMrpackBuffer(buf);
        } else if (lower.endsWith(".json")) {
          const txt = await file.text();
          const parsedObj = JSON.parse(txt) as Record<string, unknown>;
          if ("manifestType" in parsedObj || "minecraft" in parsedObj) {
            candidates = parseCurseforgeManifestJson(txt);
          } else {
            candidates = parseModrinthIndexJson(txt);
          }
        } else {
          candidates = parseTextModList(await file.text());
        }
      } else if (typeof rawText === "string" && rawText.trim()) {
        candidates = parseTextModList(rawText);
      }
    } else {
      const json = (await request.json()) as {
        text?: string;
        enrich?: boolean;
      };
      shouldEnrich = json.enrich !== false;
      if (json.text) {
        candidates = parseTextModList(json.text);
      }
    }

    if (candidates.length === 0) {
      return NextResponse.json(
        { error: "No valid mods found in the uploaded file or text." },
        { status: 400 }
      );
    }

    // Cap live Modrinth enrichment to first 25 entries per batch to keep imports snappy
    const ENRICH_LIMIT = 25;
    const toUpsert: UpsertModInput[] = [];

    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      const shouldLookup =
        shouldEnrich && i < ENRICH_LIMIT && c.sourcePlatform !== "curseforge";
      const enriched = shouldLookup
        ? await enrichFromModrinth(c.name, workspace.mcVersion, workspace.modloader)
        : null;

      const finalName = enriched?.name || c.name;
      const finalSlug = enriched?.slug || c.slug;
      const integration = detectMinecoloniesIntegration(finalSlug, finalName);

      toUpsert.push({
        workspaceId: workspace.id,
        slug: finalSlug,
        name: finalName,
        version: c.version,
        sourcePlatform: enriched ? "modrinth" : c.sourcePlatform,
        externalUrl: c.externalUrl || enriched?.externalUrl || "",
        wikiUrl: enriched?.wikiUrl || "",
        iconUrl: enriched?.iconUrl || "",
        description: enriched?.description || "",
        categories: enriched?.categories || [],
        integratesMinecolonies: Boolean(integration),
        integrationSummary: integration
          ? `${integration.role}: ${integration.summary}`
          : "",
      });
    }

    const saved = await store.upsertMods(toUpsert);
    const integrationCount = saved.filter((m) => m.integratesMinecolonies).length;

    return NextResponse.json({
      importedCount: saved.length,
      integrationCount,
      mods: saved,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Failed to import mods: ${err.message}`
            : "Failed to import mods",
      },
      { status: 400 }
    );
  }
}
