import fs from "node:fs";
import path from "node:path";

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

export interface WorkerSkillsCatalog {
  meta: {
    source: string;
    generatedAt: string;
    workerCount: number;
  };
  skills: string[];
  workers: WorkerSkillEntry[];
}

export interface UniversityResearchBranch {
  id: string;
  name: string;
  baseTime?: number;
}

export interface UniversityResearchEntry {
  id: string;
  shortId: string;
  branch: string;
  name: string;
  subtitle: string | null;
  researchLevel: number;
  sortOrder?: number;
  parentResearch: string | null;
  costs: Array<{ itemId: string; name: string; count: number }>;
  requirements: Array<{
    type: string;
    building?: string;
    level?: number;
    label: string;
  }>;
  effects: Array<{
    id: string;
    level: number;
    description: string;
  }>;
  exclusiveChildResearch?: boolean;
}

export interface UniversityResearchCatalog {
  meta: {
    source: string;
    generatedAt: string;
    branchCount: number;
    researchCount: number;
  };
  branches: UniversityResearchBranch[];
  researches: UniversityResearchEntry[];
}

let cachedWorkerSkills: WorkerSkillsCatalog | null = null;
let cachedUniversityResearch: UniversityResearchCatalog | null = null;

const SOURCE_DATA_DIR = path.join(
  process.cwd(),
  "knowledge",
  "minecolonies",
  "source-data"
);

export function getWorkerSkillsCatalog(): WorkerSkillsCatalog {
  if (cachedWorkerSkills) return cachedWorkerSkills;
  const raw = fs.readFileSync(
    path.join(SOURCE_DATA_DIR, "worker-skills.json"),
    "utf-8"
  );
  cachedWorkerSkills = JSON.parse(raw) as WorkerSkillsCatalog;
  return cachedWorkerSkills;
}

export function getUniversityResearchCatalog(): UniversityResearchCatalog {
  if (cachedUniversityResearch) return cachedUniversityResearch;
  const raw = fs.readFileSync(
    path.join(SOURCE_DATA_DIR, "university-research.json"),
    "utf-8"
  );
  cachedUniversityResearch = JSON.parse(raw) as UniversityResearchCatalog;
  return cachedUniversityResearch;
}

export function findWorkerSkills(query?: string): WorkerSkillEntry[] {
  const catalog = getWorkerSkillsCatalog();
  const q = query?.trim().toLowerCase();
  if (!q) return catalog.workers;
  return catalog.workers.filter(
    (w) =>
      w.jobId.toLowerCase().includes(q) ||
      w.name.toLowerCase().includes(q) ||
      w.buildingType.toLowerCase().includes(q) ||
      w.buildingName.toLowerCase().includes(q) ||
      w.primarySkill.toLowerCase().includes(q) ||
      w.secondarySkill.toLowerCase().includes(q)
  );
}

export function searchUniversityResearches(params: {
  query?: string;
  branch?: string;
  limit?: number;
}): UniversityResearchEntry[] {
  const catalog = getUniversityResearchCatalog();
  const q = params.query?.trim().toLowerCase();
  const branch = params.branch?.trim().toLowerCase();
  const limit = Math.max(1, Math.min(50, params.limit ?? 15));

  return catalog.researches
    .filter((r) => {
      if (branch && r.branch.toLowerCase() !== branch) return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.shortId.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        (r.subtitle?.toLowerCase().includes(q) ?? false) ||
        r.effects.some((e) => e.description.toLowerCase().includes(q)) ||
        r.requirements.some((req) => req.label.toLowerCase().includes(q))
      );
    })
    .slice(0, limit);
}
