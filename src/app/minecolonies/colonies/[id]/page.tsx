import React from "react";
import { notFound } from "next/navigation";
import { getDataStore } from "@/core/storage";
import { getSftpStatusSummary } from "@/core/sftp/readonly-client";
import {
  getWikiBuildings,
  getWikiStyles,
} from "@/modules/minecolonies/knowledge";
import { getUniversityResearchCatalog } from "@/modules/minecolonies/source-knowledge";
import { ColonyDetailClient } from "./colony-detail-client";

export const dynamic = "force-dynamic";

export default async function ColonyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const store = getDataStore();
  const state = await store.getColonyFullState(id);
  if (!state) {
    notFound();
  }

  return (
    <ColonyDetailClient
      initialState={state}
      wikiBuildings={getWikiBuildings()}
      universityResearchCatalog={getUniversityResearchCatalog()}
      wikiStyles={getWikiStyles()}
      sftpConfigured={getSftpStatusSummary().configured}
    />
  );
}
