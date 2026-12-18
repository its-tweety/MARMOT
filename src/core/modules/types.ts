export interface ModuleNavItem {
  label: string;
  href: string;
  icon: "castle" | "book" | "map" | "package" | "sparkles" | "compass" | "wrench" | "scroll" | "wheat";
  badge?: string;
}

export interface ModuleContextContribution {
  moduleId: string;
  title: string;
  markdown: string;
}

export interface MarmotModuleManifest {
  id: string;
  name: string;
  shortDescription: string;
  version: string;
  icon: ModuleNavItem["icon"];
  accentColor: "emerald" | "copper" | "gold" | "amethyst" | "lapis";
  basePath: string;
  navItems: ModuleNavItem[];
  capabilities: string[];
}

export interface MarmotModuleRuntime extends MarmotModuleManifest {
  buildContextSection?: (params: {
    workspaceId: string;
    colonyId?: string | null;
  }) => Promise<ModuleContextContribution | null>;
}
