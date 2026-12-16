export interface ResearchNode {
  id: string;
  name: string;
  branch: "civilian" | "combat" | "technology" | "unlockables";
  tier: number;
  summary: string;
  unlocksBuilding?: string;
  parentId?: string;
  requirements: string[];
}

export interface StyleEntry {
  id: string;
  name: string;
  source: "official" | "stylecolonies" | "custom";
  description: string;
  buildingCount?: number;
}

export const UNIVERSITY_RESEARCH_CATALOG: ResearchNode[] = [
  // ================= CIVILIAN =================
  {
    id: "civilian/stamina",
    name: "Stamina",
    branch: "civilian",
    tier: 1,
    summary: "Unlocks the Hospital so Healers can cure sick citizens.",
    unlocksBuilding: "hospital",
    requirements: ["University Level 1"],
  },
  {
    id: "civilian/band_aid",
    name: "Band Aid",
    branch: "civilian",
    tier: 2,
    parentId: "civilian/stamina",
    summary: "Increases citizen regeneration rate and survivability.",
    requirements: ["University Level 2", "Hospital Level 1"],
  },
  {
    id: "civilian/keen",
    name: "Keen",
    branch: "civilian",
    tier: 1,
    summary: "Unlocks the School to educate children and boost starting skills.",
    unlocksBuilding: "school",
    requirements: ["University Level 1", "Residence Level 3"],
  },
  {
    id: "civilian/higher_learning",
    name: "Higher Learning",
    branch: "civilian",
    tier: 2,
    parentId: "civilian/keen",
    summary: "Unlocks the Library so adult citizens can passively level Intelligence and other skills.",
    unlocksBuilding: "library",
    requirements: ["University Level 2", "School Level 1"],
  },
  {
    id: "civilian/first_aid",
    name: "First Aid",
    branch: "civilian",
    tier: 1,
    summary: "Boosts maximum health of all citizens (+2 hearts).",
    requirements: ["University Level 1", "Town Hall Level 1"],
  },
  {
    id: "civilian/remembrance",
    name: "Remembrance",
    branch: "civilian",
    tier: 1,
    summary: "Unlocks the Graveyard & Undertaker to recover dead citizens' graves and gear.",
    unlocksBuilding: "graveyard",
    requirements: ["University Level 1"],
  },
  {
    id: "civilian/resurrection",
    name: "Resurrection",
    branch: "civilian",
    tier: 3,
    parentId: "civilian/remembrance",
    summary: "Gives the Undertaker a chance to resurrect fallen citizens back to life.",
    requirements: ["University Level 3", "Graveyard Level 3"],
  },
  {
    id: "civilian/gourmand",
    name: "Gourmand",
    branch: "civilian",
    tier: 2,
    summary: "Unlocks the Cookery (Chef's Kitchen) for crafting advanced MineColonies meals.",
    unlocksBuilding: "kitchen",
    requirements: ["University Level 2", "Restaurant Level 2"],
  },
  {
    id: "civilian/monument",
    name: "Monument",
    branch: "civilian",
    tier: 3,
    summary: "Unlocks the Mystical Site to boost colony-wide citizen happiness.",
    unlocksBuilding: "mysticalsite",
    requirements: ["University Level 3"],
  },
  {
    id: "civilian/outpost",
    name: "Outpost / Hamlet / City",
    branch: "civilian",
    tier: 2,
    summary: "Increases maximum citizen population cap beyond 25 up to 50/100/250+.",
    requirements: ["University Level 2–5", "Residence Levels"],
  },

  // ================= TECHNOLOGY =================
  {
    id: "technology/woodwork",
    name: "Woodwork",
    branch: "technology",
    tier: 1,
    summary: "Unlocks the Sawmill to automate wooden blocks, planks, and Domum Ornamentum timber frames.",
    unlocksBuilding: "sawmill",
    requirements: ["University Level 1", "Forester Level 2"],
  },
  {
    id: "technology/stone_cake",
    name: "Stone Cake",
    branch: "technology",
    tier: 1,
    summary: "Unlocks the Stonemason to craft stone bricks, stairs, slabs, and Domum Ornamentum stone blocks.",
    unlocksBuilding: "stonemason",
    requirements: ["University Level 1", "Mine Level 2"],
  },
  {
    id: "technology/hot_boots",
    name: "Hot",
    branch: "technology",
    tier: 1,
    summary: "Unlocks the Smeltery for ore smelting and the Stone Smeltery for smooth stone, glass, and terracotta.",
    unlocksBuilding: "smeltery",
    requirements: ["University Level 1", "Mine Level 2"],
  },
  {
    id: "technology/blacksmithing",
    name: "Blacksmithing",
    branch: "technology",
    tier: 2,
    parentId: "technology/hot_boots",
    summary: "Unlocks the Blacksmith to craft tools, weapons, and armor for colonists and guards.",
    unlocksBuilding: "blacksmith",
    requirements: ["University Level 2", "Mine Level 3"],
  },
  {
    id: "technology/stone_smelting",
    name: "Stone Smelting",
    branch: "technology",
    tier: 2,
    parentId: "technology/hot_boots",
    summary: "Unlocks the Stone Smeltery for bulk smelting stone, charcoal, bricks, and terracotta.",
    unlocksBuilding: "stonesmeltery",
    requirements: ["University Level 2", "Smeltery Level 1"],
  },
  {
    id: "technology/hitting_iron",
    name: "Hitting Iron / Mechanical",
    branch: "technology",
    tier: 2,
    parentId: "technology/blacksmithing",
    summary: "Unlocks the Mechanic's Hut to craft redstone components, rails, hoppers, and complex mechanisms.",
    unlocksBuilding: "mechanic",
    requirements: ["University Level 2", "Blacksmith Level 2"],
  },
  {
    id: "technology/rocking_roll",
    name: "Rocking Roll",
    branch: "technology",
    tier: 2,
    parentId: "technology/stone_cake",
    summary: "Unlocks the Crusher (cobble -> gravel -> sand -> clay) and Sifter (extracting ores/loot from gravel/sand).",
    unlocksBuilding: "crusher",
    requirements: ["University Level 2", "Stonemason Level 1"],
  },
  {
    id: "technology/sifting",
    name: "Sifting",
    branch: "technology",
    tier: 2,
    parentId: "technology/rocking_roll",
    summary: "Unlocks the Sifter's Hut for filtering dirt, sand, gravel, and soul sand into valuable resources.",
    unlocksBuilding: "sifter",
    requirements: ["University Level 2", "Crusher Level 1"],
  },
  {
    id: "technology/glassblowing",
    name: "Glassblowing",
    branch: "technology",
    tier: 2,
    summary: "Unlocks the Glassblower to smelt sand into glass, panes, and bottles.",
    unlocksBuilding: "glassblower",
    requirements: ["University Level 2"],
  },
  {
    id: "technology/concrete_mixing",
    name: "Concrete Mixing",
    branch: "technology",
    tier: 2,
    summary: "Unlocks the Concrete Mixer to automatically craft and harden concrete blocks.",
    unlocksBuilding: "concretemixer",
    requirements: ["University Level 2", "Crusher Level 1"],
  },
  {
    id: "technology/stringwork",
    name: "Stringwork",
    branch: "technology",
    tier: 1,
    summary: "Unlocks the Fletcher to craft arrows, bows, string, and wool items.",
    unlocksBuilding: "fletcher",
    requirements: ["University Level 1"],
  },
  {
    id: "technology/rainbow_heaven",
    name: "Rainbow Heaven",
    branch: "technology",
    tier: 2,
    summary: "Unlocks the Dyer's Hut for crafting dyes, colored wool, stained glass, and banners.",
    unlocksBuilding: "dyer",
    requirements: ["University Level 2", "Flower Shop Level 1"],
  },
  {
    id: "technology/magic_potion",
    name: "Magic Potion",
    branch: "technology",
    tier: 3,
    summary: "Unlocks the Alchemist Tower for brewing potions, mistletoe, and nether wart cultivation.",
    unlocksBuilding: "alchemist",
    requirements: ["University Level 3"],
  },
  {
    id: "technology/biodegradable",
    name: "Biodegradable",
    branch: "technology",
    tier: 1,
    summary: "Unlocks the Composter's Hut to turn organic waste into compost and dirt.",
    unlocksBuilding: "composter",
    requirements: ["University Level 1", "Farmer Level 2"],
  },
  {
    id: "technology/flower_power",
    name: "Flower Power",
    branch: "technology",
    tier: 2,
    parentId: "technology/biodegradable",
    summary: "Unlocks the Flower Shop (Florist) to grow flowers for dyes and Hospital cures.",
    unlocksBuilding: "florist",
    requirements: ["University Level 2", "Composter Level 1"],
  },
  {
    id: "technology/warehouse_master",
    name: "Warehouse Master",
    branch: "technology",
    tier: 3,
    summary: "Allows upgrading Warehouse storage capacity using emerald blocks for massive late-game inventory.",
    requirements: ["University Level 3", "Warehouse Level 4"],
  },
  {
    id: "technology/deep_pockets",
    name: "Deep Pockets / Logistics",
    branch: "technology",
    tier: 2,
    summary: "Increases Courier carry stack count and movement speed across the colony.",
    requirements: ["University Level 2", "Warehouse Level 2"],
  },
  {
    id: "technology/nether_expedition",
    name: "Nether Expedition",
    branch: "technology",
    tier: 3,
    summary: "Unlocks the Nether Mine so the Nether Miner can run expeditions for quartz, glowstone, and ancient debris.",
    unlocksBuilding: "netherworker",
    requirements: ["University Level 3", "Mine Level 3"],
  },

  // ================= COMBAT =================
  {
    id: "combat/tactic_training",
    name: "Tactic Training",
    branch: "combat",
    tier: 1,
    summary: "Unlocks the Barracks so you can house and train squads of guards efficiently.",
    unlocksBuilding: "barracks",
    requirements: ["University Level 1", "Guard Tower Level 3"],
  },
  {
    id: "combat/avoidance",
    name: "Avoidance",
    branch: "combat",
    tier: 2,
    parentId: "combat/tactic_training",
    summary: "Gives guards shield usage and dodge chance to reduce incoming raid damage.",
    requirements: ["University Level 2", "Barracks Level 1"],
  },
  {
    id: "combat/improved_swords",
    name: "Improved Swords & Bows",
    branch: "combat",
    tier: 2,
    parentId: "combat/tactic_training",
    summary: "Unlocks Combat Academy and Archery training buildings to rapidly level guard melee/archery skills.",
    unlocksBuilding: "combatacademy",
    requirements: ["University Level 2", "Barracks Level 2"],
  },
  {
    id: "combat/druids",
    name: "Druids",
    branch: "combat",
    tier: 3,
    parentId: "combat/tactic_training",
    summary: "Unlocks Druid guards in Barracks Towers who throw buff/debuff potions in combat.",
    requirements: ["University Level 3", "Barracks Level 3"],
  },
  {
    id: "combat/plate_armor",
    name: "Plate Armor",
    branch: "combat",
    tier: 3,
    summary: "Allows the Blacksmith to craft MineColonies Plate Armor for high-tier Knight guards.",
    requirements: ["University Level 3", "Blacksmith Level 4"],
  },
  {
    id: "combat/archery",
    name: "Archery Training",
    branch: "combat",
    tier: 2,
    parentId: "combat/tactic_training",
    summary: "Unlocks the Archery building to train citizen archers.",
    unlocksBuilding: "archery",
    requirements: ["University Level 2", "Barracks Level 2"],
  },

  // ================= UNLOCKABLES =================
  {
    id: "unlockables/enchanter",
    name: "Enchanter's Tower",
    branch: "unlockables",
    tier: 3,
    summary: "Unlocks the Enchanter's Tower to produce enchanted books using Ancient Tomes and citizen XP.",
    unlocksBuilding: "enchanter",
    requirements: ["University Level 3", "Library Level 1"],
  },
  {
    id: "unlockables/quarry",
    name: "Quarry",
    branch: "unlockables",
    tier: 2,
    summary: "Unlocks the Quarry shaft structure for massive open-pit stone and ore excavation.",
    unlocksBuilding: "quarry",
    requirements: ["University Level 2", "Mine Level 3"],
  },
  {
    id: "unlockables/plantation",
    name: "Plantation Expansion",
    branch: "unlockables",
    tier: 2,
    summary: "Allows the Planter to manage multiple specialty crop fields (sugar cane, bamboo, cactus, cocoa, glow berries).",
    unlocksBuilding: "plantation",
    requirements: ["University Level 2"],
  },
  {
    id: "unlockables/beekeeper",
    name: "Beekeeping",
    branch: "unlockables",
    tier: 2,
    summary: "Unlocks advanced honeycomb & honey bottle harvesting at the Apiary.",
    unlocksBuilding: "beekeeper",
    requirements: ["University Level 1"],
  },
];

export const SUPPLEMENTARY_STYLES: StyleEntry[] = [
  {
    id: "fortress",
    name: "Fortress",
    source: "official",
    description:
      "Interlocking stone-brick citadel blocks designed to snap together into a seamless walled medieval castle.",
  },
  {
    id: "cavern",
    name: "Cavern",
    source: "official",
    description:
      "Underground subterranean halls carved for mountain or deep-cave colonies.",
  },
  {
    id: "byzantine",
    name: "Byzantine",
    source: "official",
    description:
      "Ornate Mediterranean sandstone, terracotta domes, and grand courtyards.",
  },
  {
    id: "urbanbirch",
    name: "Urban Birch",
    source: "official",
    description:
      "Clean city-block birch and stone townhomes built for dense urban layouts.",
  },
  {
    id: "urbansavanna",
    name: "Urban Savanna",
    source: "official",
    description:
      "Warm acacia and sandstone terraced architecture for savanna and arid biomes.",
  },
  {
    id: "desertoasis",
    name: "Desert Oasis",
    source: "official",
    description:
      "Lush palm-framed sandstone villas tailored for desert biomes.",
  },
  {
    id: "jungletreetop",
    name: "Jungle Treetop",
    source: "official",
    description:
      "Elevated canopy walkways and jungle-wood platforms suspended above the jungle floor.",
  },
  {
    id: "asian",
    name: "Asian",
    source: "official",
    description:
      "Traditional East Asian curved roofs, red accents, and tranquil garden courtyards.",
  },
  {
    id: "incan",
    name: "Incan",
    source: "official",
    description:
      "Stepped stone terraces and highland temple architecture inspired by the Andes.",
  },
  {
    id: "lostcity",
    name: "Lost City",
    source: "official",
    description:
      "Overgrown ancient ruins and mossy stone structures reclaimed by settlers.",
  },
  {
    id: "spacewars",
    name: "Space Wars",
    source: "stylecolonies",
    description:
      "Sci-fi outpost modules and metallic starbase structures from Stylecolonies.",
  },
  {
    id: "custom",
    name: "Custom / Modpack Style",
    source: "custom",
    description:
      "Any custom schematic pack or Stylecolonies pack installed on your server (specify custom style name).",
  },
];
