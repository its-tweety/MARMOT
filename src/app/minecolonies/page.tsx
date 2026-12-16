import React from "react";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";
import { getWikiStyles } from "@/modules/minecolonies/knowledge";
import { ColoniesListClient } from "./colonies-list-client";

export const dynamic = "force-dynamic";

export default async function MinecoloniesPage() {
  const user = await getCurrentUser();
  const store = getDataStore();
  const workspace = await store.getOrCreateWorkspace(user);
  const colonies = await store.listColonies(workspace.id);

  const items = await Promise.all(
    colonies.map(async (colony) => {
      const state = await store.getColonyFullState(colony.id);
      const buildings = state?.buildings || [];
      return {
        colony,
        buildingCount: buildings.length,
        maxBuildingLevel: buildings.reduce((max, b) => Math.max(max, b.level), 0),
        researchUnlocked: (state?.research || []).filter(
          (r) => r.status === "unlocked"
        ).length,
        openGoals: (state?.goals || []).filter((g) => !g.completed).length,
        citizenCount: state?.latestSnapshot?.summary.citizenCount ?? null,
      };
    })
  );

  return (
    <ColoniesListClient
      items={items}
      styles={getWikiStyles()}
      defaultOwnerName={user?.displayName || "Mayor"}
    />
  );
}
