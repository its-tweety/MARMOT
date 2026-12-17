import React from "react";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";
import { getSftpStatusSummary } from "@/core/sftp/readonly-client";
import { ModsClient } from "./mods-client";

export const dynamic = "force-dynamic";

export default async function ModsPage() {
  const user = await getCurrentUser();
  const store = getDataStore();
  const workspace = await store.getOrCreateWorkspace(user);
  const mods = await store.listMods(workspace.id);

  return (
    <ModsClient
      initialMods={mods}
      workspace={workspace}
      sftpConfigured={getSftpStatusSummary().configured}
    />
  );
}
