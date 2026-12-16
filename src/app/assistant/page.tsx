import React from "react";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";
import { getDefaultAiModel } from "@/core/ai/model-config";
import { getConfiguredAiProviders } from "@/core/ai/provider";
import { AssistantClient } from "./assistant-client";

export const dynamic = "force-dynamic";

export default async function AssistantPage({
  searchParams,
}: {
  searchParams: Promise<{ colonyId?: string; q?: string }>;
}) {
  const params = await searchParams;
  const user = await getCurrentUser();
  const store = getDataStore();
  const workspace = await store.getOrCreateWorkspace(user);
  const [colonies, sessions] = await Promise.all([
    store.listColonies(workspace.id),
    store.listChatSessions(workspace.id),
  ]);

  const configuredProviders = getConfiguredAiProviders();
  const defaultModel = getDefaultAiModel(configuredProviders);

  return (
    <AssistantClient
      colonies={colonies}
      initialSessions={sessions}
      initialColonyId={params.colonyId || colonies[0]?.id || ""}
      initialPrompt={params.q || ""}
      configuredProviders={configuredProviders}
      modelName={defaultModel}
    />
  );
}
