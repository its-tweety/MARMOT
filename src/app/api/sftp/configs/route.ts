import { NextResponse } from "next/server";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";
import { fetchRemoteServerConfigs } from "@/core/sftp/campfire-sync";
import { getSftpStatusSummary } from "@/core/sftp/readonly-client";

export const maxDuration = 30;

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const store = getDataStore();
  const workspace = await store.getOrCreateWorkspace(user);
  const config = await store.getSyncedServerConfig(workspace.id);
  return NextResponse.json({ config });
}

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!getSftpStatusSummary().configured) {
    return NextResponse.json(
      { error: "Campfire SFTP is not configured." },
      { status: 503 }
    );
  }

  try {
    const store = getDataStore();
    const workspace = await store.getOrCreateWorkspace(user);
    const config = await fetchRemoteServerConfigs();
    await store.saveSyncedServerConfig(workspace.id, config);

    return NextResponse.json({
      ok: true,
      config,
      minecoloniesKeysCount: Object.keys(config.minecoloniesSettings).length,
      serverPropertiesCount: Object.keys(config.serverProperties).length,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Failed to sync server configs: ${err.message}`
            : "Failed to sync server configs.",
      },
      { status: 502 }
    );
  }
}
