import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";
import { getSftpStatusSummary } from "@/core/sftp/readonly-client";
import { runAutoSyncForWorkspace } from "@/core/sftp/auto-sync-runner";

export const maxDuration = 60;

const updateSchema = z.object({
  colonyId: z.string().min(1),
  enabled: z.boolean(),
  remotePath: z.string().max(260),
  syncColonyData: z.boolean(),
  syncTerrainMap: z.boolean(),
  terrainMargin: z.number().int().min(32).max(256),
  cadenceDays: z.number().int().min(1).max(30),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const store = getDataStore();
  const workspace = await store.getOrCreateWorkspace(user);
  const colonies = await store.listColonies(workspace.id);

  const items = await Promise.all(
    colonies.map(async (c) => ({
      colonyId: c.id,
      colonyName: c.name,
      ownerName: c.ownerName,
      dimension: c.dimension,
      config: await store.getColonyAutoSyncConfig(c.id),
    }))
  );

  return NextResponse.json({
    sftpConfigured: getSftpStatusSummary().configured,
    cronSecretConfigured: Boolean(process.env.CRON_SECRET?.trim()),
    items,
  });
}

export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid auto-sync configuration", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const store = getDataStore();
  const existing = await store.getColonyAutoSyncConfig(parsed.data.colonyId);
  const saved = await store.saveColonyAutoSyncConfig(parsed.data.colonyId, {
    ...existing,
    enabled: parsed.data.enabled,
    remotePath: parsed.data.remotePath.trim(),
    syncColonyData: parsed.data.syncColonyData,
    syncTerrainMap: parsed.data.syncTerrainMap,
    terrainMargin: parsed.data.terrainMargin,
    cadenceDays: parsed.data.cadenceDays,
  });

  return NextResponse.json({ ok: true, config: saved });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const store = getDataStore();
  const workspace = await store.getOrCreateWorkspace(user);

  let colonyId: string | undefined;
  try {
    const body = (await request.json()) as { colonyId?: string };
    colonyId = body.colonyId?.trim() || undefined;
  } catch {
    // Optional body
  }

  const results = await runAutoSyncForWorkspace(workspace.id, {
    force: true,
    source: "manual",
    onlyColonyId: colonyId,
  });

  return NextResponse.json({ ok: true, results });
}
