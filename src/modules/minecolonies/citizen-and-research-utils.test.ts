import { describe, expect, it } from "vitest";
import { isActiveGuardJob } from "./citizen-utils";
import {
  buildResearchBranchTrees,
  canonicalizeResearchId,
  getNodeStorageId,
} from "./research-utils";
import { getUniversityResearchCatalog } from "./source-knowledge";

describe("citizen-utils: isActiveGuardJob", () => {
  it("matches active guard jobs and never false-matches researcher or trainees", () => {
    expect(isActiveGuardJob("knight")).toBe(true);
    expect(isActiveGuardJob("Knight")).toBe(true);
    expect(isActiveGuardJob("ranger")).toBe(true);
    expect(isActiveGuardJob("archer")).toBe(true);
    expect(isActiveGuardJob("druid")).toBe(true);
    expect(isActiveGuardJob("huscarl")).toBe(true);
    expect(isActiveGuardJob("marksman")).toBe(true);

    // Crucial regression: "researcher" contains substring "archer"
    expect(isActiveGuardJob("researcher")).toBe(false);
    expect(isActiveGuardJob("Researcher")).toBe(false);
    expect(isActiveGuardJob("archertraining")).toBe(false);
    expect(isActiveGuardJob("combattraining")).toBe(false);
    expect(isActiveGuardJob("builder")).toBe(false);
    expect(isActiveGuardJob("Unemployed")).toBe(false);
    expect(isActiveGuardJob(null)).toBe(false);
  });
});

describe("research-utils: full 1.21 University tree & alias mapping", () => {
  it("maps legacy NBT underscore aliases to canonical 1.21 source IDs", () => {
    expect(canonicalizeResearchId("civilian/higher_learning")).toBe(
      canonicalizeResearchId("minecolonies:civilian/higherlearning")
    );
    expect(canonicalizeResearchId("technology/hot_boots")).toBe(
      canonicalizeResearchId("minecolonies:technology/hotboots")
    );
    expect(canonicalizeResearchId("technology/hot")).not.toBe(
      canonicalizeResearchId("minecolonies:technology/hotboots")
    );
    expect(canonicalizeResearchId("technology/hitting_iron")).toBe(
      canonicalizeResearchId("minecolonies:technology/hittingiron")
    );
    expect(canonicalizeResearchId("technology/stone_cake")).toBe(
      canonicalizeResearchId("minecolonies:technology/stonecake")
    );
    expect(canonicalizeResearchId("unlockables/enchanter")).toBe(
      canonicalizeResearchId("minecolonies:unlockable/enchanter")
    );
  });

  it("builds full multi-level trees (Lv 1 to Lv 6) for every branch without losing nodes", () => {
    const catalog = getUniversityResearchCatalog();

    const countTree = (
      nodes: ReturnType<typeof buildResearchBranchTrees>
    ): { count: number; maxLevel: number } => {
      let count = 0;
      let maxLevel = 0;
      for (const n of nodes) {
        count += 1;
        maxLevel = Math.max(maxLevel, n.entry.researchLevel);
        const sub = countTree(n.children);
        count += sub.count;
        maxLevel = Math.max(maxLevel, sub.maxLevel);
      }
      return { count, maxLevel };
    };

    const civ = countTree(buildResearchBranchTrees(catalog.researches, "civilian"));
    const com = countTree(buildResearchBranchTrees(catalog.researches, "combat"));
    const tech = countTree(buildResearchBranchTrees(catalog.researches, "technology"));
    const unl = countTree(buildResearchBranchTrees(catalog.researches, "unlockable"));

    expect(civ.maxLevel).toBe(6);
    expect(com.maxLevel).toBe(6);
    expect(tech.maxLevel).toBe(6);
    expect(civ.count + com.count + tech.count + unl.count).toBe(
      catalog.researches.length
    );

    const firstNode = catalog.researches[0];
    expect(getNodeStorageId(firstNode)).toMatch(/^[a-z]+\/[a-z0-9_]+$/);
  });
});
