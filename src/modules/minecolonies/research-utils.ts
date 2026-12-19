import type { ColonyResearch } from "@/core/types";
import type { UniversityResearchEntry } from "@/modules/minecolonies/source-knowledge";

export function canonicalBranchId(rawBranch?: string | null): string {
  const clean = (rawBranch || "")
    .trim()
    .toLowerCase()
    .replace(/^minecolonies:/, "");
  if (clean === "unlockables" || clean === "unlockable") return "unlockable";
  if (clean === "tech" || clean === "technology") return "technology";
  if (clean === "civilian" || clean === "combat") return clean;
  return clean || "general";
}

/**
 * Normalizes any MineColonies research identifier (from `university-research.json`,
 * `colony*.dat` NBT, or legacy wiki aliases with underscores) to a stable canonical
 * lookup key `<branch>/<compact_leaf>`, e.g. `civilian/higherlearning` or `technology/hot`.
 */
export function canonicalizeResearchId(rawId: string): string {
  const clean = rawId
    .trim()
    .toLowerCase()
    .replace(/^minecolonies:/, "");

  if (clean.includes("/")) {
    const [rawBranch, ...rest] = clean.split("/");
    const branch = canonicalBranchId(rawBranch);
    const leaf = rest.join("/").replace(/[^a-z0-9]/g, "");
    return `${branch}/${leaf}`;
  }

  return clean.replace(/[^a-z0-9]/g, "");
}

/**
 * Returns the clean storage ID (`<branch>/<shortId>`) for a 1.21 research node,
 * e.g. `civilian/higherlearning` or `technology/hot`.
 */
export function getNodeStorageId(node: UniversityResearchEntry): string {
  const branch = canonicalBranchId(node.branch);
  const shortLeaf = node.shortId
    .trim()
    .toLowerCase()
    .replace(/^minecolonies:/, "")
    .split("/")
    .pop();
  return `${branch}/${shortLeaf || node.shortId}`;
}

/**
 * Builds a lookup map keyed by canonical research ID so both legacy saved records
 * (e.g. `civilian/higher_learning`, `technology/hot_boots`) and 1.21 source IDs
 * (`civilian/higherlearning`, `minecolonies:technology/hot`) resolve seamlessly.
 */
export function buildColonyResearchLookup(
  research: ColonyResearch[]
): Map<string, ColonyResearch> {
  const map = new Map<string, ColonyResearch>();
  for (const r of research) {
    const key = canonicalizeResearchId(r.researchId);
    const existing = map.get(key);
    if (!existing || (existing.status === "in_progress" && r.status === "unlocked")) {
      map.set(key, r);
    }
  }
  return map;
}

export interface ResearchTreeNode {
  entry: UniversityResearchEntry;
  canonicalId: string;
  children: ResearchTreeNode[];
}

/**
 * Constructs hierarchical parent -> child trees for a single University branch
 * across all depth levels (Lv 1 through Lv 6).
 */
export function buildResearchBranchTrees(
  allResearches: UniversityResearchEntry[],
  branch: string
): ResearchTreeNode[] {
  const targetBranch = canonicalBranchId(branch);
  const branchNodes = allResearches.filter(
    (r) => canonicalBranchId(r.branch) === targetBranch
  );

  const byCanonical = new Map<string, ResearchTreeNode>();
  for (const entry of branchNodes) {
    const canonicalId = canonicalizeResearchId(entry.id);
    byCanonical.set(canonicalId, {
      entry,
      canonicalId,
      children: [],
    });
  }

  const roots: ResearchTreeNode[] = [];
  for (const node of byCanonical.values()) {
    const parentKey = node.entry.parentResearch
      ? canonicalizeResearchId(node.entry.parentResearch)
      : null;
    const parentNode = parentKey ? byCanonical.get(parentKey) : undefined;
    if (parentNode) {
      parentNode.children.push(node);
    } else {
      roots.push(node);
    }
  }

  const sortTree = (nodes: ResearchTreeNode[]) => {
    nodes.sort(
      (a, b) =>
        a.entry.researchLevel - b.entry.researchLevel ||
        (a.entry.sortOrder ?? 999) - (b.entry.sortOrder ?? 999) ||
        a.entry.name.localeCompare(b.entry.name)
    );
    for (const n of nodes) {
      sortTree(n.children);
    }
  };
  sortTree(roots);
  return roots;
}
