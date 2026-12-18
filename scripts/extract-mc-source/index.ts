import fs from "node:fs";
import path from "node:path";
import { extractFoodCatalog } from "./extract-food";
import { extractUniversityResearch } from "./extract-university-research";
import { extractWorkerSkills } from "./extract-worker-skills";

function parseSourceArg(argv: string[], repoRoot: string): string {
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--source" && argv[i + 1]) {
      return path.resolve(repoRoot, argv[i + 1]);
    }
    if (arg.startsWith("--source=")) {
      return path.resolve(repoRoot, arg.slice("--source=".length));
    }
  }
  return path.resolve(repoRoot, "minecolonies-release-1.21");
}

function main(): void {
  const repoRoot = process.cwd();
  const sourceDir = parseSourceArg(process.argv.slice(2), repoRoot);

  if (!fs.existsSync(sourceDir) || !fs.statSync(sourceDir).isDirectory()) {
    console.error(
      `[mc:extract] Error: MineColonies source directory not found: ${sourceDir}`
    );
    console.error(
      `Provide a valid MineColonies source checkout via --source <path> or place it at ./minecolonies-release-1.21.`
    );
    process.exit(1);
  }

  console.log(`[mc:extract] Reading MineColonies source (read-only): ${sourceDir}`);

  const workerSkills = extractWorkerSkills(sourceDir, repoRoot);
  console.log(
    `[mc:extract] Worker skills   -> knowledge/minecolonies/source-data/worker-skills.json ` +
      `(${workerSkills.meta.workerCount} workers, ${workerSkills.skills.length} skills)`
  );

  const research = extractUniversityResearch(sourceDir, repoRoot);
  console.log(
    `[mc:extract] Research tree   -> knowledge/minecolonies/source-data/university-research.json ` +
      `(${research.meta.branchCount} branches, ${research.meta.researchCount} researches, ${research.meta.effectCount} effects)`
  );

  const food = extractFoodCatalog(sourceDir, repoRoot);
  console.log(
    `[mc:extract] Food catalog    -> knowledge/minecolonies-food/food-catalog.json ` +
      `(${food.meta.counts.totalItems} items, ${food.meta.counts.totalRecipes} recipes, ${food.meta.counts.biomeTags} biome tags)`
  );

  console.log("[mc:extract] Done.");
}

main();
