import fs from "node:fs";
import path from "node:path";
import {
  loadBuildingsIndex,
  loadLangMap,
  titleCaseSlug,
  writeJson,
} from "./utils";

export interface WorkerSkillEntry {
  jobId: string;
  name: string;
  buildingType: string;
  buildingName: string;
  buildings: string[];
  primarySkill: string;
  secondarySkill: string;
  primaryEffect: string;
  secondaryEffect: string;
  skillsDescription: string;
}

export interface WorkerSkillsDataset {
  meta: {
    source: string;
    generatedAt: string;
    workerCount: number;
  };
  skills: string[];
  workers: WorkerSkillEntry[];
}

interface ParsedJobModule {
  moduleConst: string;
  jobField: string;
  primarySkill: string;
  secondarySkill: string;
  craftingSpeedSkill: string | null;
  recipeImprovementSkill: string | null;
}

interface SkillEffectPair {
  primaryEffect: string;
  secondaryEffect: string;
}

/**
 * Verified 1.21 per-skill effects derived from MineColonies EntityAI* and Job* Java classes.
 * Used to split the single-sentence `<job>.skills.desc` lang string into accurate
 * primaryEffect and secondaryEffect descriptions.
 */
const VERIFIED_SKILL_EFFECTS: Record<string, SkillEffectPair> = {
  alchemist: {
    primaryEffect: "Increases maximum brewing stands used simultaneously and crafting speed",
    secondaryEffect: "Faster brewing speed and higher recipe improvement chance",
  },
  archertraining: {
    primaryEffect: "Higher target hit accuracy while training Agility",
    secondaryEffect: "Trains Adaptability in preparation for Ranger/Marksman duty",
  },
  baker: {
    primaryEffect: "Higher chance to reduce recipe material costs",
    secondaryEffect: "Faster baking, crafting, and smelting speed",
  },
  beekeeper: {
    primaryEffect: "Reduces chance of being stung when harvesting hives",
    secondaryEffect: "Shorter wait time between checking beehives",
  },
  blacksmith: {
    primaryEffect: "Faster crafting speed",
    secondaryEffect: "Higher chance to reduce recipe material costs",
  },
  builder: {
    primaryEffect: "Faster block placement speed",
    secondaryEffect: "Faster block breaking speed",
  },
  cavalry: {
    primaryEffect: "Faster attack speed, movement speed, and combat resilience",
    secondaryEffect: "Increased maximum health",
  },
  chef: {
    primaryEffect: "Higher chance to reduce recipe material costs",
    secondaryEffect: "Faster cooking and crafting speed",
  },
  chickenherder: {
    primaryEffect: "Higher chance to collect chicken byproducts (eggs, feathers, meat)",
    secondaryEffect: "Higher chance to land a hit on chickens and faster chick growth",
  },
  combattraining: {
    primaryEffect: "Trains Adaptability in preparation for melee guard duty",
    secondaryEffect: "Trains Stamina in preparation for melee guard duty",
  },
  composter: {
    primaryEffect: "Faster composting speed in barrels",
    secondaryEffect: "Faster barrel filling and working speed",
  },
  concretemixer: {
    primaryEffect: "Faster concrete harvesting and crafting speed",
    secondaryEffect: "Higher chance to reduce recipe material costs",
  },
  cook: {
    primaryEffect: "Faster furnace cooking speed",
    secondaryEffect: "Faster serving and kitchen workflow",
  },
  cowboy: {
    primaryEffect: "More damage per attack when culling cows",
    secondaryEffect: "Faster calf growth and herding speed",
  },
  crusher: {
    primaryEffect: "Lower chance of getting sick from crushing dust",
    secondaryEffect: "Faster crushing and working speed",
  },
  deliveryman: {
    primaryEffect: "Faster walking and delivery run speed",
    secondaryEffect: "Higher concurrent request fulfillment capacity per trip",
  },
  druid: {
    primaryEffect: "Longer potion buff/debuff duration, higher health, and faster movement",
    secondaryEffect: "Higher potion throwing accuracy and potency",
  },
  dyer: {
    primaryEffect: "Higher chance to reduce recipe material costs",
    secondaryEffect: "Faster dyeing, crafting, and smelting speed",
  },
  enchanter: {
    primaryEffect: "Higher mana capacity and XP gathered per trip",
    secondaryEffect: "Higher enchantment level and more enchanting attempts",
  },
  farmer: {
    primaryEffect: "Shorter delay between farming cycles and crafting speed",
    secondaryEffect: "Faster tilling, planting, harvesting, and recipe improvement",
  },
  fisherman: {
    primaryEffect: "Faster fishing speed and higher loot luck",
    secondaryEffect: "Higher catch chance per cast",
  },
  fletcher: {
    primaryEffect: "Higher chance to reduce recipe material costs",
    secondaryEffect: "Faster crafting speed",
  },
  florist: {
    primaryEffect: "Higher chance to harvest flowers without consuming compost",
    secondaryEffect: "Faster flower harvesting and shorter growth wait time",
  },
  glassblower: {
    primaryEffect: "Higher chance to reduce recipe material costs",
    secondaryEffect: "Faster glass crafting and smelting speed",
  },
  healer: {
    primaryEffect: "Faster walking speed between hospital beds",
    secondaryEffect: "Higher miraculous healing chance",
  },
  huscarl: {
    primaryEffect: "Faster attack speed, movement speed, and combat damage scaling",
    secondaryEffect: "Increased maximum health",
  },
  knight: {
    primaryEffect: "Faster attack speed, movement speed, and shield blocking resilience",
    secondaryEffect: "Increased maximum health",
  },
  lumberjack: {
    primaryEffect: "Faster log breaking speed and higher recipe improvement chance",
    secondaryEffect: "Faster walking speed and crafting speed",
  },
  marksman: {
    primaryEffect: "Higher ranged damage and faster movement speed",
    secondaryEffect: "Greater attack range and higher shot accuracy",
  },
  mechanic: {
    primaryEffect: "Faster crafting speed",
    secondaryEffect: "Higher chance to reduce recipe material costs",
  },
  miner: {
    primaryEffect: "Faster block breaking speed",
    secondaryEffect: "Faster block placement speed",
  },
  netherworker: {
    primaryEffect: "Higher expedition survivability and crafting speed",
    secondaryEffect: "Reduced incoming expedition damage and better loot luck",
  },
  planter: {
    primaryEffect: "Faster working and crafting speed",
    secondaryEffect: "Higher chance to reduce recipe material costs",
  },
  pupil: {
    primaryEffect: "Learns general skills faster during school sessions",
    secondaryEffect: "Develops Mana alongside school lessons",
  },
  quarrier: {
    primaryEffect: "Faster block breaking speed",
    secondaryEffect: "Faster block placement speed",
  },
  rabbitherder: {
    primaryEffect: "Higher chance to land a hit on rabbits",
    secondaryEffect: "Faster baby rabbit growth and herding speed",
  },
  ranger: {
    primaryEffect: "Higher arrow damage and faster movement speed",
    secondaryEffect: "Greater attack range and higher shot accuracy",
  },
  researcher: {
    primaryEffect: "Faster offline research progress generation",
    secondaryEffect: "Higher maximum stored offline research time",
  },
  sawmill: {
    primaryEffect: "Faster crafting speed",
    secondaryEffect: "Higher chance to reduce recipe material costs",
  },
  shepherd: {
    primaryEffect: "More wool obtained per shear",
    secondaryEffect: "More damage per attack and faster lamb growth",
  },
  sifter: {
    primaryEffect: "Better loot luck and chance to obtain rare items",
    secondaryEffect: "Faster sifting speed",
  },
  smelter: {
    primaryEffect: "Faster smelting and ore-breaking speed",
    secondaryEffect: "Higher chance to double or triple smelted ores",
  },
  stablemaster: {
    primaryEffect: "Faster combat readiness recovery for cavalry horses",
    secondaryEffect: "Faster foal growth and stable handling",
  },
  stonemason: {
    primaryEffect: "Faster crafting speed",
    secondaryEffect: "Higher chance to reduce recipe material costs",
  },
  stonesmeltery: {
    primaryEffect: "More furnaces used simultaneously and higher recipe improvement chance",
    secondaryEffect: "Faster smelting and crafting speed",
  },
  student: {
    primaryEffect: "Increases Intelligence to accelerate learning all other skills",
    secondaryEffect: "No secondary skill bonus (pure Intelligence study)",
  },
  swineherder: {
    primaryEffect: "More damage per attack when culling pigs",
    secondaryEffect: "Faster piglet growth and herding speed",
  },
  teacher: {
    primaryEffect: "Increases XP gained by pupils per lesson",
    secondaryEffect: "Shorter delay between teaching pupils",
  },
  undertaker: {
    primaryEffect: "Faster grave digging and working speed",
    secondaryEffect: "Higher chance to resurrect deceased citizens",
  },
};

function parseSkillsEnum(sourceDir: string): string[] {
  const skillPath = path.join(
    sourceDir,
    "src/main/java/com/minecolonies/api/entity/citizen/Skill.java"
  );
  const content = fs.readFileSync(skillPath, "utf-8");
  const skills: string[] = [];
  const enumBodyMatch = content.match(/public\s+enum\s+Skill\s*\{([\s\S]*)/);
  if (!enumBodyMatch) {
    throw new Error(`Could not parse Skill enum in ${skillPath}`);
  }
  const regex = /^\s{4}([A-Z][A-Za-z]+)\s*$/gm;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(enumBodyMatch[1])) !== null) {
    skills.push(match[1]);
  }
  if (skills.length === 0) {
    throw new Error(`No skills extracted from ${skillPath}`);
  }
  return skills;
}

/**
 * Parses ModJobs.java and ModJobsInitializer.java to map ModJobs field names
 * (e.g. `stoneMason`, `archer`, `delivery`) to their registry jobId (`stonemason`, `ranger`, `deliveryman`).
 */
function parseModJobs(sourceDir: string): {
  fieldToJobId: Map<string, string>;
  deprecatedFields: Set<string>;
} {
  const modJobsPath = path.join(
    sourceDir,
    "src/main/java/com/minecolonies/api/colony/jobs/ModJobs.java"
  );
  const modJobsInitPath = path.join(
    sourceDir,
    "src/main/java/com/minecolonies/apiimp/initializer/ModJobsInitializer.java"
  );
  const modJobsText = fs.readFileSync(modJobsPath, "utf-8");
  const modJobsInitText = fs.readFileSync(modJobsInitPath, "utf-8");

  // Map CONSTANT_ID -> "job_path"
  const constToPath = new Map<string, string>();
  const constRegex =
    /public\s+static\s+final\s+ResourceLocation\s+([A-Z0-9_]+)\s*=\s*new\s+ResourceLocation\([^,]+,\s*"([^"]+)"\)/g;
  let match: RegExpExecArray | null;
  while ((match = constRegex.exec(modJobsText)) !== null) {
    constToPath.set(match[1], match[2]);
  }

  // Detect @Deprecated fields in ModJobs.java
  const deprecatedFields = new Set<string>();
  const depRegex =
    /@Deprecated\s+public\s+static\s+DeferredHolder<JobEntry,\s*JobEntry>\s+([A-Za-z0-9_]+)\s*;/g;
  while ((match = depRegex.exec(modJobsText)) !== null) {
    deprecatedFields.add(match[1]);
  }

  // Map ModJobs.<field> -> jobId via ModJobsInitializer.java
  const fieldToJobId = new Map<string, string>();
  const regRegex =
    /ModJobs\.([A-Za-z0-9_]+)\s*=\s*register\(\s*DEFERRED_REGISTER\s*,\s*ModJobs\.([A-Z0-9_]+)\.getPath\(\)/g;
  while ((match = regRegex.exec(modJobsInitText)) !== null) {
    const fieldName = match[1];
    const constName = match[2];
    const jobId = constToPath.get(constName);
    if (jobId) {
      fieldToJobId.set(fieldName, jobId);
    }
  }

  return { fieldToJobId, deprecatedFields };
}

/**
 * Parses ModGuardTypesInitializer.java to extract each GuardType's jobField, primarySkill, and secondarySkill.
 */
function parseGuardTypes(sourceDir: string): Map<
  string,
  { jobField: string; primarySkill: string; secondarySkill: string }
> {
  const filePath = path.join(
    sourceDir,
    "src/main/java/com/minecolonies/apiimp/initializer/ModGuardTypesInitializer.java"
  );
  const text = fs.readFileSync(filePath, "utf-8");
  const result = new Map<
    string,
    { jobField: string; primarySkill: string; secondarySkill: string }
  >();

  const blockRegex =
    /ModGuardTypes\.([A-Za-z0-9_]+)\s*=\s*DEFERRED_REGISTER\.register\([\s\S]*?\.createGuardType\(\)\);/g;
  let match: RegExpExecArray | null;
  while ((match = blockRegex.exec(text)) !== null) {
    const guardField = match[1];
    const body = match[0];
    const primaryMatch = body.match(/\.setPrimarySkill\(\s*Skill\.([A-Za-z]+)\s*\)/);
    const secondaryMatch = body.match(
      /\.setSecondarySkill\(\s*Skill\.([A-Za-z]+)\s*\)/
    );
    const jobMatch = body.match(/\.setJobEntry\(\s*\(\)\s*->\s*ModJobs\.([A-Za-z0-9_]+)\.get\(\)\s*\)/);
    if (primaryMatch && secondaryMatch && jobMatch) {
      result.set(guardField, {
        jobField: jobMatch[1],
        primarySkill: primaryMatch[1],
        secondarySkill: secondaryMatch[1],
      });
    }
  }
  return result;
}

/**
 * Parses BuildingModules.java to map each worker module constant name (e.g. BUILDER_WORK, KNIGHT_TOWER_WORK)
 * to its job field and primary/secondary skills.
 */
function parseBuildingModules(
  sourceDir: string,
  guardTypes: Map<
    string,
    { jobField: string; primarySkill: string; secondarySkill: string }
  >
): Map<string, ParsedJobModule> {
  const filePath = path.join(
    sourceDir,
    "src/main/java/com/minecolonies/core/colony/buildings/modules/BuildingModules.java"
  );
  const text = fs.readFileSync(filePath, "utf-8");
  const modules = new Map<string, ParsedJobModule>();

  // Split by `public static final BuildingEntry.ModuleProducer` declarations
  const declRegex =
    /public\s+static\s+final\s+BuildingEntry\.ModuleProducer<[^>]+>\s+([A-Z0-9_]+)\s*=([\s\S]*?);/g;
  let match: RegExpExecArray | null;
  while ((match = declRegex.exec(text)) !== null) {
    const moduleConst = match[1];
    const body = match[2];

    // Pattern 1: Standard/Crafting/Custom Worker module passing ModJobs.<field>.get(), Skill.X, Skill.Y, ...
    const directMatch = body.match(
      /new\s+[A-Za-z0-9_.]+\(\s*ModJobs\.([A-Za-z0-9_]+)\.get\(\)\s*,\s*Skill\.([A-Za-z]+)\s*,\s*Skill\.([A-Za-z]+)([\s\S]*?)\)/
    );
    if (directMatch) {
      const jobField = directMatch[1];
      const primarySkill = directMatch[2];
      const secondarySkill = directMatch[3];
      const tail = directMatch[4] ?? "";
      const extraSkills = [...tail.matchAll(/Skill\.([A-Za-z]+)/g)].map(
        (m) => m[1]
      );
      const isCrafting =
        body.includes("CraftingWorkerBuildingModule") ||
        body.includes("LumberjackAssignmentModule");

      modules.set(moduleConst, {
        moduleConst,
        jobField,
        primarySkill,
        secondarySkill,
        craftingSpeedSkill: isCrafting
          ? (extraSkills[0] ?? primarySkill)
          : null,
        recipeImprovementSkill: isCrafting
          ? (extraSkills[1] ?? secondarySkill)
          : null,
      });
      continue;
    }

    // Pattern 2: GuardBuildingModule / StableCavalryBuildingModule passing ModGuardTypes.<field>.get()
    const guardMatch = body.match(
      /new\s+(?:GuardBuildingModule|StableCavalryBuildingModule)\(\s*ModGuardTypes\.([A-Za-z0-9_]+)\.get\(\)/
    );
    if (guardMatch) {
      const guardInfo = guardTypes.get(guardMatch[1]);
      if (guardInfo) {
        modules.set(moduleConst, {
          moduleConst,
          jobField: guardInfo.jobField,
          primarySkill: guardInfo.primarySkill,
          secondarySkill: guardInfo.secondarySkill,
          craftingSpeedSkill: null,
          recipeImprovementSkill: null,
        });
      }
    }
  }

  return modules;
}

/**
 * Parses ModBuildings.java and ModBuildingsInitializer.java to map module constants
 * to the building IDs that register them.
 */
function parseModuleToBuildings(sourceDir: string): Map<string, string[]> {
  const modBuildingsPath = path.join(
    sourceDir,
    "src/main/java/com/minecolonies/api/colony/buildings/ModBuildings.java"
  );
  const modBuildingsInitPath = path.join(
    sourceDir,
    "src/main/java/com/minecolonies/apiimp/initializer/ModBuildingsInitializer.java"
  );
  const modBuildingsText = fs.readFileSync(modBuildingsPath, "utf-8");
  const initText = fs.readFileSync(modBuildingsInitPath, "utf-8");

  const constToId = new Map<string, string>();
  const constRegex =
    /public\s+static\s+final\s+String\s+([A-Z0-9_]+)\s*=\s*"([^"]+)"/g;
  let match: RegExpExecArray | null;
  while ((match = constRegex.exec(modBuildingsText)) !== null) {
    constToId.set(match[1], match[2]);
  }

  const moduleToBuildings = new Map<string, string[]>();
  const bldgRegex =
    /DEFERRED_REGISTER\.register\(\s*ModBuildings\.([A-Z0-9_]+)\s*,([\s\S]*?)\.createBuildingEntry\(\)\);/g;
  while ((match = bldgRegex.exec(initText)) !== null) {
    const bldgId = constToId.get(match[1]);
    if (!bldgId) continue;
    const body = match[2];
    const prodRegex = /\.addBuildingModuleProducer\(\s*([A-Z0-9_]+)\s*\)/g;
    let pm: RegExpExecArray | null;
    while ((pm = prodRegex.exec(body)) !== null) {
      const modConst = pm[1];
      const list = moduleToBuildings.get(modConst) ?? [];
      if (!list.includes(bldgId)) list.push(bldgId);
      moduleToBuildings.set(modConst, list);
    }
  }

  return moduleToBuildings;
}

function choosePrimaryBuilding(buildings: string[]): string {
  if (buildings.includes("guardtower")) return "guardtower";
  if (buildings.includes("barrackstower")) return "barrackstower";
  return buildings[0] ?? "unknown";
}

export function extractWorkerSkills(
  sourceDir: string,
  repoRoot: string
): WorkerSkillsDataset {
  const lang = loadLangMap(sourceDir);
  const buildingsIndex = loadBuildingsIndex(repoRoot);
  const skills = parseSkillsEnum(sourceDir);
  const { fieldToJobId, deprecatedFields } = parseModJobs(sourceDir);
  const guardTypes = parseGuardTypes(sourceDir);
  const buildingModules = parseBuildingModules(sourceDir, guardTypes);
  const moduleToBuildings = parseModuleToBuildings(sourceDir);

  // Aggregate modules per jobId
  const byJobId = new Map<
    string,
    {
      primarySkill: string;
      secondarySkill: string;
      craftingSpeedSkill: string | null;
      recipeImprovementSkill: string | null;
      buildings: string[];
    }
  >();

  for (const [moduleConst, mod] of buildingModules.entries()) {
    if (deprecatedFields.has(mod.jobField)) continue;
    const jobId = fieldToJobId.get(mod.jobField);
    if (!jobId || jobId === "placeholder") continue;

    const registeredBuildings = moduleToBuildings.get(moduleConst) ?? [];
    const existing = byJobId.get(jobId);
    if (!existing) {
      byJobId.set(jobId, {
        primarySkill: mod.primarySkill,
        secondarySkill: mod.secondarySkill,
        craftingSpeedSkill: mod.craftingSpeedSkill,
        recipeImprovementSkill: mod.recipeImprovementSkill,
        buildings: [...registeredBuildings],
      });
    } else {
      for (const b of registeredBuildings) {
        if (!existing.buildings.includes(b)) {
          existing.buildings.push(b);
        }
      }
    }
  }

  const workers: WorkerSkillEntry[] = [];
  for (const [jobId, info] of [...byJobId.entries()].sort((a, b) =>
    a[0].localeCompare(b[0])
  )) {
    const primaryBuilding = choosePrimaryBuilding(info.buildings);
    const bldgEntry = buildingsIndex.get(primaryBuilding);
    const buildingName =
      bldgEntry?.name ??
      lang[`com.minecolonies.building.${primaryBuilding}`] ??
      titleCaseSlug(primaryBuilding);

    const name =
      lang[`com.minecolonies.job.${jobId}`] ??
      lang[`com.minecolonies.coremod.job.${jobId}`] ??
      titleCaseSlug(jobId);

    const skillsDescription =
      lang[`minecolonies:${jobId}.skills.desc`] ?? "";

    const verified = VERIFIED_SKILL_EFFECTS[jobId];
    let primaryEffect: string;
    let secondaryEffect: string;

    if (verified) {
      primaryEffect = verified.primaryEffect;
      secondaryEffect = verified.secondaryEffect;
    } else if (info.craftingSpeedSkill && info.recipeImprovementSkill) {
      primaryEffect =
        info.craftingSpeedSkill === info.primarySkill
          ? "Faster crafting speed"
          : "Higher chance to reduce recipe material costs";
      secondaryEffect =
        info.recipeImprovementSkill === info.secondarySkill
          ? "Higher chance to reduce recipe material costs"
          : "Faster crafting speed";
    } else {
      primaryEffect = skillsDescription || "Improves primary job performance";
      secondaryEffect = skillsDescription || "Improves secondary job performance";
    }

    workers.push({
      jobId,
      name,
      buildingType: primaryBuilding,
      buildingName,
      buildings: info.buildings.sort(),
      primarySkill: info.primarySkill,
      secondarySkill: info.secondarySkill,
      primaryEffect,
      secondaryEffect,
      skillsDescription,
    });
  }

  const dataset: WorkerSkillsDataset = {
    meta: {
      source: path.basename(path.resolve(sourceDir)),
      generatedAt: new Date().toISOString(),
      workerCount: workers.length,
    },
    skills,
    workers,
  };

  const outPath = path.join(
    repoRoot,
    "knowledge/minecolonies/source-data/worker-skills.json"
  );
  writeJson(outPath, dataset);

  return dataset;
}
