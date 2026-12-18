import React from "react";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";
import { buildLiveContext } from "@/core/ai/context-builder";
import { buildExternalColonyContext } from "@/core/ai/external-context-builder";
import { ContextInspectorClient } from "./context-inspector-client";

export const dynamic = "force-dynamic";

export default async function ContextPage({
  searchParams,
}: {
  searchParams: Promise<{ colonyId?: string; mode?: string }>;
}) {
  const params = await searchParams;
  const user = await getCurrentUser();
  const store = getDataStore();
  const workspace = await store.getOrCreateWorkspace(user);
  const colonies = await store.listColonies(workspace.id);

  const selectedColonyId = params.colonyId || colonies[0]?.id || "";
  const initialMode = params.mode === "external" ? "external" : "internal";

  const [initialContext, initialExternalContext] = await Promise.all([
    buildLiveContext({ colonyId: selectedColonyId || null }),
    buildExternalColonyContext({ colonyId: selectedColonyId || null }),
  ]);

  return (
    <ContextInspectorClient
      initialContext={initialContext}
      initialExternalContext={initialExternalContext}
      colonies={colonies}
      initialColonyId={selectedColonyId}
      initialMode={initialMode}
    />
  );
}
