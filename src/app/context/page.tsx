import React from "react";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";
import { buildLiveContext } from "@/core/ai/context-builder";
import { ContextInspectorClient } from "./context-inspector-client";

export const dynamic = "force-dynamic";

export default async function ContextPage({
  searchParams,
}: {
  searchParams: Promise<{ colonyId?: string }>;
}) {
  const params = await searchParams;
  const user = await getCurrentUser();
  const store = getDataStore();
  const workspace = await store.getOrCreateWorkspace(user);
  const colonies = await store.listColonies(workspace.id);

  const selectedColonyId = params.colonyId || colonies[0]?.id || "";
  const initialContext = await buildLiveContext({
    colonyId: selectedColonyId || null,
  });

  return (
    <ContextInspectorClient
      initialContext={initialContext}
      colonies={colonies}
      initialColonyId={selectedColonyId}
    />
  );
}
