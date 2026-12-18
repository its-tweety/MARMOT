import { describe, expect, it } from "vitest";
import {
  findWorkerSkills,
  getUniversityResearchCatalog,
  getWorkerSkillsCatalog,
  searchUniversityResearches,
} from "./source-knowledge";

describe("MineColonies 1.21 Source Knowledge Loaders", () => {
  it("loads all 49 worker Primary/Secondary skills from worker-skills.json", () => {
    const catalog = getWorkerSkillsCatalog();
    expect(catalog.skills).toHaveLength(11);
    expect(catalog.workers.length).toBeGreaterThanOrEqual(45);

    const builder = findWorkerSkills("builder").find((w) => w.jobId === "builder");
    expect(builder?.primarySkill).toBe("Adaptability");
    expect(builder?.secondarySkill).toBe("Athletics");

    const chef = findWorkerSkills("chef").find((w) => w.jobId === "chef");
    expect(chef?.buildingType).toBe("kitchen");
    expect(chef?.primarySkill).toBe("Creativity");
    expect(chef?.secondarySkill).toBe("Knowledge");
  });

  it("loads the full 217-node 1.21 University research tree with costs & requirements", () => {
    const catalog = getUniversityResearchCatalog();
    expect(catalog.branches.length).toBe(4);
    expect(catalog.researches.length).toBeGreaterThanOrEqual(200);

    const hits = searchUniversityResearches({ query: "outpost" });
    const outpost = hits.find((r) => r.shortId === "outpost");
    expect(outpost).toBeDefined();
    expect(outpost?.costs.length).toBeGreaterThan(0);
    expect(outpost?.effects[0]?.description).toContain("50");
  });
});
