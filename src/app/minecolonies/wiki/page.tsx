import React from "react";
import {
  getWikiBuildings,
  getWikiMeta,
  getWikiPages,
  getWikiResearch,
  getWikiStyles,
  getWikiWorkers,
} from "@/modules/minecolonies/knowledge";
import { WikiExplorerClient } from "./wiki-explorer-client";

export const dynamic = "force-dynamic";

export default function MinecoloniesWikiPage() {
  return (
    <WikiExplorerClient
      buildings={getWikiBuildings()}
      workers={getWikiWorkers()}
      research={getWikiResearch()}
      styles={getWikiStyles()}
      pages={getWikiPages()}
      meta={getWikiMeta()}
    />
  );
}
