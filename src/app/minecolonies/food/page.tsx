import React from "react";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";
import { getFoodCatalog } from "@/modules/minecolonies-food/knowledge";
import {
  FoodPlannerClient,
  type ColonyFoodBundle,
} from "@/modules/minecolonies-food/components/food-planner-client";

export const dynamic = "force-dynamic";

export default async function MinecoloniesFoodPage({
  searchParams,
}: {
  searchParams: Promise<{ colonyId?: string }>;
}) {
  const params = await searchParams;
  const user = await getCurrentUser();
  const store = getDataStore();
  const workspace = await store.getOrCreateWorkspace(user);
  const colonies = await store.listColonies(workspace.id);

  const bundles: ColonyFoodBundle[] = [];
  for (const col of colonies) {
    const [fullState, pantry] = await Promise.all([
      store.getColonyFullState(col.id),
      store.getColonyFoodPantry(col.id),
    ]);
    if (fullState) {
      bundles.push({ state: fullState, pantry });
    }
  }

  const catalog = getFoodCatalog();

  return (
    <FoodPlannerClient
      catalog={catalog}
      colonies={bundles}
      initialColonyId={params.colonyId || bundles[0]?.state.colony.id || ""}
    />
  );
}
