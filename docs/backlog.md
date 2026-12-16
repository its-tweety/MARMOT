# MARMOT Feature Backlog

Prioritized next features identified from real server usage (`Titti & Travis's Colony`, Campfire Hosting). All NBT-backed items below have verified keys documented in [`docs/architecture.md`](architecture.md).

---

## Priority 1 — High-Impact Colony NBT & Map Upgrades

1. **Citizen Skills & Happiness Diagnostics (`feat/colony-citizen-insights`)**
   - Parse all 11 skills (`newSkills.levelMap`) and all 12 individual happiness modifiers (`newhappinesshandler`) + `saturation`, `disease`, `mourning`, `child` from `colony*.dat`.
   - Show expandable citizen detail rows + colony-wide "Lowest Happiness Factors" alert card (e.g., `security: 0.4`).
   - Feed citizen skills & happiness breakdown into `CONTEXT.md` / `get_colony_state` so MARMOT AI can recommend the best citizen for any job based on wiki primary/secondary traits.

2. **Enriched 2D Colony Map (`feat/map-footprints-claims-raids`)**
   - Parse building exact footprints (`corner1` / `corner2` + `isBuilt`), claimed chunks (`colonyclaimdata`), and past raid spawn coordinates (`raidhistory[].spawnInfo`).
   - Add toggleable map layers: **Building Footprints**, **Claim Border**, and **Raid Spawn Markers** right on top of the `.mca` terrain blocks.

3. **Tavern Visitors, Colony Chronicle & Raid Dashboard (`feat/colony-activity-dashboard`)**
   - Parse `colonyday`, `difficulty`, `nightsRaid`, `raidhistory`, `visitManager.visitors`, `graveManager.graves`, `event_desc_manager`, `stat_manager`, and `quest_manager`.
   - Add an overview panel / tab showing Tavern visitors (skills + recruitment cost), raid history, recent chronicle events, and daily production mini-charts.

4. **Open Colony Requests / Clipboard (`feat/colony-clipboard-requests`)**
   - Parse pending worker & Builder item requests from `requestManager` so players can inspect material bottlenecks outside Minecraft and ask MARMOT AI how to solve them.

---

## Priority 2 — Future MARMOT Modules

Follow [`docs/creating-a-module.md`](creating-a-module.md) when adding new modules:
- **Server Waypoints / Coordinates Book**: shared server points of interest (biomes, strongholds, portals, farms, both players' colonies).
- **Mod-Specific Companion Modules**: e.g., *Create* (SU budgets / train lines), *Applied Energistics 2*, or *Server Journal / Shared To-Do*.
- **AI Prompt Polish**: optional per-workspace custom system instructions or saved quick-prompts.
