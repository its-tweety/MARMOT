# MARMOT Feature Backlog

Prioritized next features identified from real server usage (`Titti & Travis's Colony`, Campfire Hosting). All NBT-backed items below have verified keys documented in [`docs/architecture.md`](architecture.md).

---

## Completed Milestones

- [x] **Rich Colony NBT Extraction (`feat/nbt-rich-colony-data`)** — Real building footprints (`corner1`/`corner2`), claimed chunks (`colonyclaimdata`), 11 citizen skills (`newSkills.levelMap`), 12-factor happiness breakdown (`newhappinesshandler`) & vitals (`saturation`, `disease`, `mourning`, `child`, `asleep`, `paused`, `lastfoods`), colony age/difficulty/raids (`colonyday`, `difficulty`, `nightsRaid`, `raidhistory`), event chronicle (`event_desc_manager`), daily production stats (`stat_manager`), farm fields (`building_extensions`), and AI context integration (`CONTEXT.md` + `get_colony_state`).
- [x] **Enriched 2D Colony Map (`feat/map-footprints-claims-raids`)** — Toggleable layers on top of `.mca` terrain blocks: exact building footprints & farm field plots, outer claimed chunk border, and past raid spawn markers.
- [x] **Citizens Insights & Colony Chronicle Dashboard (`feat/colony-insights-and-chronicle-ui`)** — Expandable citizen rows with all 11 skill bars, vitals, and individual happiness modifiers; colony-wide lowest-happiness diagnostics; overview strip, farm fields, daily production charts, raid history, and searchable event chronicle.

---

## Priority 1 — Remaining Colony NBT Upgrades

1. **Tavern Visitors & Graves (`feat/colony-tavern-graves`)**
   - Parse `visitManager.visitors` (Tavern recruits with skills + recruitment item cost) and `graveManager.graves` (unclaimed graves with coordinates & citizen names).

2. **Open Colony Requests / Clipboard (`feat/colony-clipboard-requests`)**
   - Parse pending worker & Builder item requests from `requestManager` so players can inspect material bottlenecks outside Minecraft and ask MARMOT AI how to solve them.

---

## Priority 2 — Future MARMOT Modules

Follow [`docs/creating-a-module.md`](creating-a-module.md) when adding new modules:
- **Server Waypoints / Coordinates Book**: shared server points of interest (biomes, strongholds, portals, farms, both players' colonies).
- **Mod-Specific Companion Modules**: e.g., *Create* (SU budgets / train lines), *Applied Energistics 2*, or *Server Journal / Shared To-Do*.
- **AI Prompt Polish**: optional per-workspace custom system instructions or saved quick-prompts.
