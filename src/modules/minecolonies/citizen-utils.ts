/**
 * Exact active guard job IDs in MineColonies 1.21.
 * Excludes non-guard jobs whose names contain guard substrings (e.g. `researcher`
 * contains `archer`) as well as training-hut trainees (`archertraining`, `combattraining`).
 */
const ACTIVE_GUARD_JOBS = new Set([
  "knight",
  "ranger",
  "archer",
  "druid",
  "guard",
  "huscarl",
  "marksman",
  "cavalry",
]);

export function isActiveGuardJob(job?: string | null): boolean {
  if (!job) return false;
  const normalized = job.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  return ACTIVE_GUARD_JOBS.has(normalized);
}

/**
 * Recomputes active guard count from individual citizens when available,
 * ensuring historical snapshots imported before the `researcher` substring fix
 * immediately report accurate guard totals.
 */
export function resolveActiveGuardCount(summary: {
  citizens?: Array<{ job?: string | null }>;
  guardCount: number;
}): number {
  if (summary.citizens && summary.citizens.length > 0) {
    return summary.citizens.filter((c) => isActiveGuardJob(c.job)).length;
  }
  return summary.guardCount;
}
