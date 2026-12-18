import type { MarmotModuleManifest } from "./types";

export const MINECOLONIES_MODULE: MarmotModuleManifest = {
  id: "minecolonies",
  name: "MineColonies",
  shortDescription:
    "Static wiki codex, multi-colony state manager, NBT save importer, 2D coordinate map, and University research tracker.",
  version: "1.0.0",
  icon: "castle",
  accentColor: "emerald",
  basePath: "/minecolonies",
  navItems: [
    { label: "Colonies & Map", href: "/minecolonies", icon: "castle" },
    { label: "Wiki Codex", href: "/minecolonies/wiki", icon: "book" },
  ],
  capabilities: [
    "Static Wiki Explorer",
    "Multi-Colony Tracker",
    "NBT Save Importer",
    "2D Coordinate Map",
    "University Research",
    "AI Context + Tools",
  ],
};

export const MODLIST_MODULE: MarmotModuleManifest = {
  id: "modlist",
  name: "Server Modlist",
  shortDescription:
    "Server-wide mod catalog with Modrinth/CurseForge import, auto-enrichment, MineColonies integration awareness, and custom AI notes.",
  version: "1.0.0",
  icon: "package",
  accentColor: "copper",
  basePath: "/mods",
  navItems: [{ label: "Installed Mods", href: "/mods", icon: "package" }],
  capabilities: [
    "Multi-format Importer",
    "Modrinth Auto-Enrichment",
    "MineColonies Integration Registry",
    "Custom Mod Markdown Notes",
    "AI Context + Tools",
  ],
};

export const MINECOLONIES_FOOD_MODULE: MarmotModuleManifest = {
  id: "minecolonies-food",
  name: "MineColonies Food",
  shortDescription:
    "Algorithmic colony menu planner, multi-step derivative recipe solver (Tier 1-3), personal storage pantry, and crop biome guide.",
  version: "1.0.0",
  icon: "wheat",
  accentColor: "gold",
  basePath: "/minecolonies/food",
  navItems: [
    { label: "Food Planner", href: "/minecolonies/food", icon: "wheat" },
  ],
  capabilities: [
    "Tier 1-3 Recipe Solver",
    "Multi-Step Derivatives",
    "Manual Storage Pantry",
    "Crop Biome Matrix",
    "Menu Diversity Optimizer",
    "100% Algorithmic (Zero AI)",
  ],
};

export const REGISTERED_MODULES: MarmotModuleManifest[] = [
  MINECOLONIES_MODULE,
  MINECOLONIES_FOOD_MODULE,
  MODLIST_MODULE,
];

export function getModuleById(id: string): MarmotModuleManifest | undefined {
  return REGISTERED_MODULES.find((m) => m.id === id);
}
