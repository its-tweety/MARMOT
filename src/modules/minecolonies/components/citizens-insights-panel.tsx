"use client";

import React, { useMemo, useState } from "react";
import { PixelPanel } from "@/components/pixel-ui/pixel-panel";
import { PixelBadge } from "@/components/pixel-ui/pixel-badge";
import { PixelIcon } from "@/components/pixel-ui/pixel-icons";
import type { ColonySnapshot } from "@/core/types";

const ALL_SKILLS = [
  "Athletics",
  "Dexterity",
  "Strength",
  "Agility",
  "Stamina",
  "Mana",
  "Adaptability",
  "Focus",
  "Creativity",
  "Knowledge",
  "Intelligence",
] as const;

const MODIFIER_LABELS: Record<string, string> = {
  security: "Security (Guards)",
  food: "Food & Diet",
  homelessness: "Housing",
  slepttonight: "Sleep",
  social: "Social / Family",
  health: "Health",
  school: "Education / School",
  mysticalsite: "Mystical Site",
  unemployment: "Employment",
  idleatjob: "Active at Job",
  damage: "Recent Injury",
  death: "Recent Death",
  raidwithoutdeath: "Safe Raid Victory",
  quest: "Quests",
  greatfood: "Great Meal",
};

function labelForModifier(id: string): string {
  return (
    MODIFIER_LABELS[id.toLowerCase()] ||
    id.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

export function CitizensInsightsPanel({
  snapshot,
}: {
  snapshot: ColonySnapshot | null;
}) {
  const [search, setSearch] = useState("");
  const [jobFilter, setJobFilter] = useState("All");
  const [sortBy, setSortBy] = useState<string>("name");
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const summary = snapshot?.summary ?? null;

  const jobs = useMemo(() => {
    const list = summary?.citizens || [];
    return ["All", ...Array.from(new Set(list.map((c) => c.job || "Unemployed"))).sort()];
  }, [summary]);

  const sortedBreakdown = useMemo(() => {
    const bd = summary?.happinessBreakdown;
    if (!bd) return [];
    return Object.entries(bd).sort((a, b) => a[1] - b[1]);
  }, [summary]);

  const filteredCitizens = useMemo(() => {
    const list = summary?.citizens || [];
    const q = search.trim().toLowerCase();
    const filtered = list.filter((c) => {
      if (jobFilter !== "All" && c.job !== jobFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.job.toLowerCase().includes(q) ||
        (c.diseaseName?.toLowerCase().includes(q) ?? false)
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "job") {
        return a.job.localeCompare(b.job) || a.name.localeCompare(b.name);
      }
      if (sortBy === "happiness-desc") {
        return (b.happiness ?? -1) - (a.happiness ?? -1) || a.name.localeCompare(b.name);
      }
      if (sortBy === "happiness-asc") {
        return (a.happiness ?? 99) - (b.happiness ?? 99) || a.name.localeCompare(b.name);
      }
      if (sortBy.startsWith("skill:")) {
        const skillName = sortBy.slice(6);
        const sa = a.skills?.[skillName] ?? -1;
        const sb = b.skills?.[skillName] ?? -1;
        return sb - sa || a.name.localeCompare(b.name);
      }
      return a.name.localeCompare(b.name);
    });
  }, [summary, search, jobFilter, sortBy]);

  if (!snapshot || !summary) {
    return (
      <PixelPanel
        title="Citizens, Skills & Happiness Breakdown"
        subtitle="Automatically populated when you upload your MineColonies colony1.dat file."
      >
        <div className="p-6">
          <div className="pixel-slot p-6 text-center">
            <PixelIcon name="users" size={32} className="mx-auto" />
            <p className="mt-2 font-pixel text-sm text-[#f7d665]">
              No NBT Citizen Snapshot Yet
            </p>
            <p className="mt-1 text-xs text-[#98a3bc]">
              Upload your colony&apos;s <code className="font-mono-code">.dat</code>{" "}
              file in the <strong>2D Map &amp; NBT Sync</strong> tab to inspect all 11
              citizen skills, the 12 happiness factors, and vital alerts.
            </p>
          </div>
        </div>
      </PixelPanel>
    );
  }

  const sickCount = summary.citizens.filter((c) => Boolean(c.diseaseName)).length;
  const childCount = summary.citizens.filter((c) => Boolean(c.isChild)).length;
  const hungryCount = summary.citizens.filter(
    (c) => c.saturation != null && c.saturation < 6
  ).length;
  const mourningCount = summary.citizens.filter((c) => Boolean(c.isMourning)).length;

  return (
    <div className="space-y-5">
      {/* Top Citizen Metrics */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="pixel-panel-stone p-3.5 text-center">
          <div className="font-pixel text-2xl text-[#6bf0a0]">
            {summary.citizenCount}
          </div>
          <div className="mt-0.5 text-xs text-[#98a3bc]">
            Citizens {childCount > 0 ? `(${childCount} children)` : ""}
          </div>
        </div>
        <div className="pixel-panel-stone p-3.5 text-center">
          <div className="font-pixel text-2xl text-[#f7d665]">
            {summary.averageHappiness != null
              ? `${summary.averageHappiness.toFixed(1)}/10`
              : "—"}
          </div>
          <div className="mt-0.5 text-xs text-[#98a3bc]">Avg Happiness</div>
        </div>
        <div className="pixel-panel-stone p-3.5 text-center">
          <div className="font-pixel text-2xl text-[#9ec0ff]">
            {summary.guardCount}
          </div>
          <div className="mt-0.5 text-xs text-[#98a3bc]">Active Guards</div>
        </div>
        <div className="pixel-panel-stone p-3.5 text-center">
          <div className="font-pixel text-2xl text-[#e3b080]">
            {summary.unemployedCount}
          </div>
          <div className="mt-0.5 text-xs text-[#98a3bc]">
            Unemployed
            {sickCount > 0 || hungryCount > 0 || mourningCount > 0
              ? ` · ${sickCount} sick / ${hungryCount} hungry`
              : ""}
          </div>
        </div>
      </div>

      {/* Colony-Wide Happiness Modifier Breakdown */}
      {sortedBreakdown.length > 0 && (
        <PixelPanel
          title="Colony Happiness Factors (Lowest First)"
          subtitle="Average across all citizens (1.00 = neutral/good, <0.70 = dragging colony happiness down, >1.00 = bonus)."
        >
          <div className="grid gap-2.5 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {sortedBreakdown.map(([modId, avg]) => {
              const pct = Math.max(0, Math.min(100, Math.round((avg / 1.5) * 100)));
              const barColor =
                avg < 0.65
                  ? "bg-[#d94c4c]"
                  : avg < 0.92
                    ? "bg-[#e6b83c]"
                    : "bg-[#2ec26b]";
              const textColor =
                avg < 0.65
                  ? "text-[#ff9393]"
                  : avg < 0.92
                    ? "text-[#f7d665]"
                    : "text-[#6bf0a0]";

              return (
                <div key={modId} className="pixel-slot p-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-pixel text-[11px] text-[#eef2fa]">
                      {labelForModifier(modId)}
                    </span>
                    <span className={`font-mono-code font-bold ${textColor}`}>
                      {avg.toFixed(2)}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full border border-[#090b0f] bg-[#1a2030]">
                    <div
                      className={`h-full ${barColor}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </PixelPanel>
      )}

      {/* Searchable Citizens Table with Expandable 11-Skill & Vitals Drawer */}
      <PixelPanel
        title="Citizen Roster, 11 Skills & Vital Status"
        subtitle="Click any citizen row to inspect all 11 skills, hunger/vitals, and individual happiness modifiers. Sort by any skill to find the best worker for a job!"
      >
        <div className="space-y-3 p-4">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search citizens by name, job, or illness..."
              className="pixel-input w-full px-3 py-2 text-xs sm:max-w-sm"
            />
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={jobFilter}
                onChange={(e) => setJobFilter(e.target.value)}
                className="pixel-input px-2.5 py-2 text-xs"
                aria-label="Filter citizens by job"
              >
                {jobs.map((job) => (
                  <option key={job} value={job}>
                    {job === "All" ? "All Jobs" : job}
                  </option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="pixel-input px-2.5 py-2 text-xs"
                aria-label="Sort citizens"
              >
                <option value="name">Sort: Name</option>
                <option value="job">Sort: Job</option>
                <option value="happiness-desc">Sort: Happiness ↓</option>
                <option value="happiness-asc">Sort: Happiness ↑</option>
                {ALL_SKILLS.map((sk) => (
                  <option key={sk} value={`skill:${sk}`}>
                    Sort: {sk} ↓
                  </option>
                ))}
              </select>

              <PixelBadge tone="stone">
                {filteredCitizens.length} / {summary.citizens.length}
              </PixelBadge>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse border-2 border-[#262d40] text-left text-xs">
              <thead>
                <tr className="bg-[#1c2230] font-pixel text-[#e6b83c]">
                  <th className="border border-[#262d40] px-3 py-2">Citizen</th>
                  <th className="border border-[#262d40] px-3 py-2">Job</th>
                  <th className="border border-[#262d40] px-3 py-2">Top Skills</th>
                  <th className="border border-[#262d40] px-3 py-2">Vitals</th>
                  <th className="border border-[#262d40] px-3 py-2">Happiness</th>
                </tr>
              </thead>
              <tbody>
                {filteredCitizens.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="border border-[#262d40] px-3 py-5 text-center text-[#98a3bc]"
                    >
                      No citizens match your search filter.
                    </td>
                  </tr>
                ) : (
                  filteredCitizens.map((cit) => {
                    const isOpen = expandedId === cit.id;
                    const topSkills = cit.skills
                      ? Object.entries(cit.skills)
                          .sort((a, b) => b[1] - a[1])
                          .slice(0, 3)
                      : [];
                    const activeSortSkill = sortBy.startsWith("skill:")
                      ? sortBy.slice(6)
                      : null;

                    return (
                      <React.Fragment key={cit.id}>
                        <tr
                          onClick={() =>
                            setExpandedId((prev) => (prev === cit.id ? null : cit.id))
                          }
                          className={`cursor-pointer transition-colors ${
                            isOpen ? "bg-[#1d2536]" : "hover:bg-[#1a1f2c]"
                          }`}
                        >
                          <td className="border border-[#262d40] px-3 py-2 text-[#eef2fa]">
                            <span className="mr-1.5 font-mono-code text-[10px] text-[#7f8ba6]">
                              {isOpen ? "▼" : "▶"}
                            </span>
                            {cit.name}
                          </td>
                          <td className="border border-[#262d40] px-3 py-2 text-[#70e6d8]">
                            {cit.job}
                          </td>
                          <td className="border border-[#262d40] px-3 py-2">
                            <div className="flex flex-wrap gap-1">
                              {activeSortSkill && cit.skills?.[activeSortSkill] != null && (
                                <PixelBadge tone="gold">
                                  {activeSortSkill} {cit.skills[activeSortSkill]}
                                </PixelBadge>
                              )}
                              {topSkills
                                .filter(([k]) => k !== activeSortSkill)
                                .slice(0, activeSortSkill ? 2 : 3)
                                .map(([k, v]) => (
                                  <PixelBadge key={k} tone="stone">
                                    {k.slice(0, 5)} {v}
                                  </PixelBadge>
                                ))}
                            </div>
                          </td>
                          <td className="border border-[#262d40] px-3 py-2">
                            <div className="flex flex-wrap gap-1">
                              {cit.isChild && <PixelBadge tone="lapis">Child</PixelBadge>}
                              {cit.diseaseName && (
                                <PixelBadge tone="redstone">
                                  Sick: {cit.diseaseName}
                                </PixelBadge>
                              )}
                              {cit.isMourning && (
                                <PixelBadge tone="amethyst">Mourning</PixelBadge>
                              )}
                              {cit.saturation != null && cit.saturation < 6 && (
                                <PixelBadge tone="redstone">Hungry</PixelBadge>
                              )}
                              {cit.isPaused && <PixelBadge tone="gold">Paused</PixelBadge>}
                              {!cit.isChild &&
                                !cit.diseaseName &&
                                !cit.isMourning &&
                                (cit.saturation == null || cit.saturation >= 6) && (
                                  <span className="font-mono-code text-[11px] text-[#6bf0a0]">
                                    Sat {cit.saturation?.toFixed(0) ?? "—"}
                                    {cit.foodDiversity != null
                                      ? ` · ${cit.foodDiversity} foods`
                                      : ""}
                                  </span>
                                )}
                            </div>
                          </td>
                          <td className="border border-[#262d40] px-3 py-2 font-mono-code">
                            {cit.happiness != null ? (
                              <span
                                className={
                                  cit.happiness < 6
                                    ? "text-[#ff9393]"
                                    : cit.happiness < 8
                                      ? "text-[#f7d665]"
                                      : "text-[#6bf0a0]"
                                }
                              >
                                {cit.happiness.toFixed(1)} / 10
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>
                        </tr>

                        {isOpen && (
                          <tr className="bg-[#111520]">
                            <td
                              colSpan={5}
                              className="border border-[#262d40] p-4"
                            >
                              <div className="grid gap-4 lg:grid-cols-2">
                                {/* All 11 Skills */}
                                <div>
                                  <div className="mb-2 font-pixel text-[10px] uppercase text-[#70e6d8]">
                                    All 11 Citizen Skills
                                  </div>
                                  {cit.skills ? (
                                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                                      {ALL_SKILLS.map((sk) => {
                                        const lv = cit.skills?.[sk] ?? 0;
                                        const pct = Math.min(100, Math.round((lv / 50) * 100));
                                        return (
                                          <div
                                            key={sk}
                                            className="pixel-slot px-2 py-1.5"
                                          >
                                            <div className="flex justify-between text-[11px]">
                                              <span className="text-[#c3cde0]">
                                                {sk}
                                              </span>
                                              <span
                                                className={`font-mono-code font-bold ${
                                                  lv >= 20
                                                    ? "text-[#6bf0a0]"
                                                    : lv >= 10
                                                      ? "text-[#f7d665]"
                                                      : "text-[#98a3bc]"
                                                }`}
                                              >
                                                {lv}
                                              </span>
                                            </div>
                                            <div className="mt-1 h-1.5 w-full bg-[#1a2030]">
                                              <div
                                                className={
                                                  lv >= 20
                                                    ? "h-full bg-[#2ec26b]"
                                                    : lv >= 10
                                                      ? "h-full bg-[#e6b83c]"
                                                      : "h-full bg-[#4d80e6]"
                                                }
                                                style={{ width: `${pct}%` }}
                                              />
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  ) : (
                                    <p className="text-xs text-[#98a3bc]">
                                      Re-import your colony .dat file to load skills.
                                    </p>
                                  )}
                                </div>

                                {/* Individual Happiness Modifiers & Vitals */}
                                <div>
                                  <div className="mb-2 font-pixel text-[10px] uppercase text-[#f7d665]">
                                    Happiness Modifiers &amp; Vitals
                                  </div>
                                  <div className="mb-2 flex flex-wrap gap-1.5 text-[11px]">
                                    <PixelBadge tone="stone">
                                      Saturation: {cit.saturation ?? "—"}
                                    </PixelBadge>
                                    {cit.foodDiversity != null && (
                                      <PixelBadge tone="emerald">
                                        Food Variety: {cit.foodDiversity} distinct
                                      </PixelBadge>
                                    )}
                                    {cit.isAsleep && (
                                      <PixelBadge tone="lapis">Sleeping</PixelBadge>
                                    )}
                                  </div>

                                  {cit.happinessModifiers &&
                                  cit.happinessModifiers.length > 0 ? (
                                    <div className="grid grid-cols-2 gap-1.5">
                                      {cit.happinessModifiers
                                        .filter((m) => m.active)
                                        .sort((a, b) => a.factor - b.factor)
                                        .map((m) => (
                                          <div
                                            key={m.id}
                                            className="pixel-slot flex items-center justify-between px-2 py-1 text-[11px]"
                                          >
                                            <span className="truncate text-[#c3cde0]">
                                              {labelForModifier(m.id)}
                                            </span>
                                            <span
                                              className={`font-mono-code font-bold ${
                                                m.factor < 0.65
                                                  ? "text-[#ff9393]"
                                                  : m.factor < 0.92
                                                    ? "text-[#f7d665]"
                                                    : "text-[#6bf0a0]"
                                              }`}
                                            >
                                              {m.factor.toFixed(2)}
                                            </span>
                                          </div>
                                        ))}
                                    </div>
                                  ) : (
                                    <p className="text-xs text-[#98a3bc]">
                                      No detailed modifier breakdown stored.
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </PixelPanel>
    </div>
  );
}
