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

export const REGISTERED_MODULES: MarmotModuleManifest[] = [
  MINECOLONIES_MODULE,
  MODLIST_MODULE,
];

export function getModuleById(id: string): MarmotModuleManifest | undefined {
  return REGISTERED_MODULES.find((m) => m.id === id);
}
