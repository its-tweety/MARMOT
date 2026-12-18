"use client";

import React, { useMemo, useState } from "react";
import { PixelPanel } from "@/components/pixel-ui/pixel-panel";
import { PixelBadge } from "@/components/pixel-ui/pixel-badge";
import { PixelIcon } from "@/components/pixel-ui/pixel-icons";
import type { ColonySnapshot } from "@/core/types";

export function ColonyActivityPanel({
  snapshot,
}: {
  snapshot: ColonySnapshot | null;
}) {
  const summary = snapshot?.summary ?? null;
  const stats = useMemo(() => summary?.dailyStats || [], [summary]);
  const events = useMemo(() => summary?.recentEvents || [], [summary]);
  const raids = useMemo(() => summary?.raidHistory || [], [summary]);
  const fields = useMemo(() => summary?.fields || [], [summary]);
  const openRequests = useMemo(() => summary?.openRequests || [], [summary]);
  const tavernVisitors = useMemo(() => summary?.tavernVisitors || [], [summary]);
  const graves = useMemo(() => summary?.graves || [], [summary]);

  const [selectedStatId, setSelectedStatId] = useState<string>(
    stats[0]?.id || ""
  );
  const [showCourierRequests, setShowCourierRequests] = useState(false);
  const [eventFilter, setEventFilter] = useState<string>("all");
  const [eventSearch, setEventSearch] = useState<string>("");

  const visibleRequests = useMemo(() => {
    if (showCourierRequests) return openRequests;
    return openRequests.filter(
      (r) => r.kind !== "pickup" && r.kind !== "delivery"
    );
  }, [openRequests, showCourierRequests]);

  const activeStat =
    stats.find((s) => s.id === selectedStatId) || stats[0] || null;

  const eventTypes = useMemo(() => {
    const set = new Set(events.map((e) => e.eventType));
    return ["all", ...Array.from(set).sort()];
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = eventSearch.trim().toLowerCase();
    return events.filter((e) => {
      if (eventFilter !== "all" && e.eventType !== eventFilter) return false;
      if (!q) return true;
      return (
        e.label.toLowerCase().includes(q) ||
        (e.detail?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [events, eventFilter, eventSearch]);

  if (!snapshot || !summary) {
    return (
      <PixelPanel
        title="Colony Chronicle, Raids, Fields & Daily Stats"
        subtitle="Upload your colony1.dat file in the 2D Map & NBT Sync tab to unlock colony analytics."
      >
        <div className="p-6">
          <div className="pixel-slot p-6 text-center">
            <PixelIcon name="scroll" size={32} className="mx-auto" />
            <p className="mt-2 font-pixel text-sm text-[#f7d665]">
              No Colony Snapshot Imported Yet
            </p>
            <p className="mt-1 text-xs text-[#98a3bc]">
              Import a <code className="font-mono-code">colony1.dat</code> file to
              view Colony Day, Raid History, Farm Fields, Daily Production Charts,
              and Event Chronicle.
            </p>
          </div>
        </div>
      </PixelPanel>
    );
  }

  const totalCasualties = raids.reduce((sum, r) => sum + r.lostCitizens, 0);

  return (
    <div className="space-y-6">
      {/* Colony Overview & Raid Status Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <MetricBox
          label="Colony Age"
          value={summary.colonyDay != null ? `Day ${summary.colonyDay}` : "—"}
          tone="gold"
        />
        <MetricBox
          label="Raid Difficulty"
          value={summary.difficulty != null ? String(summary.difficulty) : "—"}
          tone="redstone"
        />
        <MetricBox
          label="Nights Since Raid"
          value={
            summary.nightsSinceLastRaid != null
              ? String(summary.nightsSinceLastRaid)
              : "—"
          }
          tone="copper"
        />
        <MetricBox
          label="Claimed Chunks"
          value={String(summary.claimedChunks?.length ?? 0)}
          tone="emerald"
        />
        <MetricBox
          label="Past Raids"
          value={`${raids.length} (${totalCasualties} lost)`}
          tone="stone"
        />
      </div>

      {/* Unclaimed Graves Alert (only shown when graves exist) */}
      {graves.length > 0 && (
        <PixelPanel
          variant="stone"
          title={`Unclaimed Graves (${graves.length})`}
          className="border-[#d94c4c]"
        >
          <div className="grid gap-2.5 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {graves.map((g, idx) => (
              <div key={idx} className="pixel-slot flex items-center justify-between gap-2 p-3">
                <span className="font-mono-code text-xs text-[#ffb0b0]">
                  X {g.x} / Y {g.y} / Z {g.z}
                </span>
                <PixelBadge tone={g.reserved ? "gold" : "redstone"}>
                  {g.reserved ? "Undertaker En Route" : "Unclaimed"}
                </PixelBadge>
              </div>
            ))}
          </div>
        </PixelPanel>
      )}

      {/* Open Requests (Clipboard) */}
      {openRequests.length > 0 && (
        <PixelPanel
          title={`Open Requests (${visibleRequests.length})`}
          headerRight={
            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-[#98a3bc]">
              <input
                type="checkbox"
                checked={showCourierRequests}
                onChange={(e) => setShowCourierRequests(e.target.checked)}
                className="accent-[#e6b83c]"
              />
              <span>Include Couriers ({openRequests.length})</span>
            </label>
          }
        >
          <div className="max-h-80 space-y-1.5 overflow-y-auto p-4">
            {visibleRequests.length === 0 ? (
              <p className="text-xs text-[#98a3bc]">
                No pending material or tool requests.
              </p>
            ) : (
              visibleRequests.map((req, idx) => (
                <div
                  key={idx}
                  className="pixel-slot flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <span className="font-mono-code font-bold text-[#f7d665]">
                      {req.count}×
                    </span>{" "}
                    <span className="text-[#eef2fa]">{req.itemLabel}</span>
                    <span className="ml-2 text-[11px] text-[#98a3bc]">
                      · {req.requesterLabel}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {req.isBuildingResource && (
                      <PixelBadge tone="gold">Builder</PixelBadge>
                    )}
                    {req.kind !== "item" && (
                      <PixelBadge tone="stone">{req.kind}</PixelBadge>
                    )}
                    {req.state === "failed" && (
                      <PixelBadge tone="redstone">Stuck</PixelBadge>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </PixelPanel>
      )}

      {/* Tavern Visitors */}
      {tavernVisitors.length > 0 && (
        <PixelPanel title={`Tavern Visitors (${tavernVisitors.length})`}>
          <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {tavernVisitors.map((v) => (
              <div key={v.id} className="pixel-slot p-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-pixel text-xs text-[#f4f7ff]">
                    {v.name}
                  </span>
                  <PixelBadge tone="gold">
                    {v.recruitCostQty}× {v.recruitItemLabel}
                  </PixelBadge>
                </div>
                {v.topSkills.length > 0 && (
                  <p className="mt-2 font-mono-code text-[11px] text-[#70e6d8]">
                    {v.topSkills
                      .map((s) => `${s.skill} ${s.level}`)
                      .join(" · ")}
                  </p>
                )}
              </div>
            ))}
          </div>
        </PixelPanel>
      )}

      {/* Farm Fields */}
      <PixelPanel title={`Farm Fields (${fields.length})`}>
        <div className="p-4">
          {fields.length === 0 ? (
            <p className="text-xs text-[#98a3bc]">
              No farm fields found in the latest NBT snapshot.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {fields.map((f, idx) => {
                const sizeW = f.radius[3] + f.radius[1] + 1;
                const sizeH = f.radius[0] + f.radius[2] + 1;
                return (
                  <div key={idx} className="pixel-slot p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-pixel text-sm text-[#6bf0a0]">
                        {f.crop}
                      </span>
                      <PixelBadge
                        tone={
                          f.stage.toLowerCase().includes("plant")
                            ? "emerald"
                            : "gold"
                        }
                      >
                        {f.stage}
                      </PixelBadge>
                    </div>
                    <p className="mt-1.5 font-mono-code text-[11px] text-[#70e6d8]">
                      Field: X {f.x} / Y {f.y} / Z {f.z} · {sizeW}×{sizeH} blocks
                    </p>
                    {f.ownerPos && (
                      <p className="mt-0.5 font-mono-code text-[10px] text-[#98a3bc]">
                        Assigned Farm Hut: X {f.ownerPos.x} / Z {f.ownerPos.z}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </PixelPanel>

      {/* Daily Production Statistics Chart */}
      <PixelPanel
        title={`Daily Stats (${stats.length})`}
        headerRight={
          stats.length > 0 ? (
            <select
              value={activeStat?.id || ""}
              onChange={(e) => setSelectedStatId(e.target.value)}
              className="pixel-input px-3 py-1.5 text-xs"
              aria-label="Select statistic metric"
            >
              {stats.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label} (Total: {s.total.toLocaleString()})
                </option>
              ))}
            </select>
          ) : undefined
        }
      >
        <div className="p-4">
          {!activeStat || activeStat.recentDays.length === 0 ? (
            <p className="text-xs text-[#98a3bc]">
              No daily production statistics found in snapshot.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-pixel text-sm text-[#f7d665]">
                    {activeStat.label}
                  </span>
                  <span className="ml-2 font-mono-code text-[#6bf0a0]">
                    Total: {activeStat.total.toLocaleString()}
                  </span>
                </div>
                <span className="font-mono-code text-[11px] text-[#98a3bc]">
                  Showing last {activeStat.recentDays.length} recorded days (Day{" "}
                  {activeStat.recentDays[0].day} → Day{" "}
                  {activeStat.recentDays[activeStat.recentDays.length - 1].day})
                </span>
              </div>

              {/* Crisp Pixel Bar Chart */}
              <div className="pixel-slot p-4">
                <div className="flex h-40 items-end gap-1">
                  {(() => {
                    const maxVal = Math.max(
                      1,
                      ...activeStat.recentDays.map((d) => d.value)
                    );
                    return activeStat.recentDays.map((pt) => {
                      const pct = Math.max(
                        4,
                        Math.round((pt.value / maxVal) * 100)
                      );
                      return (
                        <div
                          key={pt.day}
                          className="group relative flex h-full flex-1 flex-col justify-end"
                          title={`Day ${pt.day}: ${pt.value}`}
                        >
                          <div
                            className="w-full border border-[#090b0f] bg-[#2ec26b] transition-colors group-hover:bg-[#f7d665]"
                            style={{ height: `${pct}%` }}
                          />
                        </div>
                      );
                    });
                  })()}
                </div>
                <div className="mt-2 flex justify-between font-mono-code text-[10px] text-[#7f8ba6]">
                  <span>Day {activeStat.recentDays[0].day}</span>
                  <span>
                    Peak:{" "}
                    {Math.max(
                      ...activeStat.recentDays.map((d) => d.value)
                    ).toLocaleString()}
                    /day
                  </span>
                  <span>
                    Day{" "}
                    {activeStat.recentDays[activeStat.recentDays.length - 1].day}
                  </span>
                </div>
              </div>

              {/* Quick Totals Grid */}
              <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
                {stats.slice(0, 12).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedStatId(s.id)}
                    className={`pixel-slot p-2.5 text-left transition-colors ${
                      s.id === activeStat.id
                        ? "border-[#2ec26b] bg-[#142b1e]"
                        : "hover:border-[#495473]"
                    }`}
                  >
                    <div className="truncate text-[10px] text-[#98a3bc]">
                      {s.label}
                    </div>
                    <div className="mt-0.5 font-pixel text-xs text-[#f4f7ff]">
                      {s.total.toLocaleString()}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </PixelPanel>

      {/* Raid History & Event Chronicle side-by-side */}
      <div className="grid gap-6 lg:grid-cols-2">
        <PixelPanel title={`Raid History (${raids.length})`}>
          <div className="max-h-96 space-y-2 overflow-y-auto p-4">
            {raids.length === 0 ? (
              <p className="text-xs text-[#98a3bc]">No raids recorded yet.</p>
            ) : (
              [...raids].reverse().map((r, idx) => (
                <div key={idx} className="pixel-slot p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-pixel text-xs text-[#ff9393]">
                      {r.raidType}
                    </span>
                    <div className="flex gap-1.5">
                      <PixelBadge tone="redstone">
                        {r.raiderAmount} Raiders
                      </PixelBadge>
                      <PixelBadge
                        tone={r.lostCitizens > 0 ? "redstone" : "emerald"}
                      >
                        {r.lostCitizens > 0
                          ? `${r.lostCitizens} Lost`
                          : "0 Losses"}
                      </PixelBadge>
                    </div>
                  </div>
                  <p className="mt-1 font-mono-code text-[10px] text-[#98a3bc]">
                    Difficulty: {r.difficulty}
                    {r.spawns.length > 0
                      ? ` · Spawn: ${r.spawns
                          .map((s) => `(${s.x}, ${s.z})`)
                          .join(", ")}`
                      : ""}
                  </p>
                </div>
              ))
            )}
          </div>
        </PixelPanel>

        <PixelPanel title={`Colony Chronicle (${events.length})`}>
          <div className="space-y-3 p-4">
            <div className="flex gap-2">
              <input
                type="search"
                value={eventSearch}
                onChange={(e) => setEventSearch(e.target.value)}
                placeholder="Search chronicle..."
                className="pixel-input flex-1 px-2.5 py-1.5 text-xs"
              />
              <select
                value={eventFilter}
                onChange={(e) => setEventFilter(e.target.value)}
                className="pixel-input px-2.5 py-1.5 text-xs"
              >
                {eventTypes.map((et) => (
                  <option key={et} value={et}>
                    {et === "all" ? "All Types" : et.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
            </div>

            <div className="max-h-80 space-y-1.5 overflow-y-auto">
              {filteredEvents.length === 0 ? (
                <p className="text-xs text-[#98a3bc]">No events matched.</p>
              ) : (
                filteredEvents.map((ev, idx) => {
                  const tone = ev.eventType.includes("died")
                    ? "redstone"
                    : ev.eventType.includes("upgraded")
                      ? "gold"
                      : ev.eventType.includes("built")
                        ? "emerald"
                        : ev.eventType.includes("born")
                          ? "copper"
                          : "lapis";
                  return (
                    <div
                      key={idx}
                      className="pixel-slot flex items-center justify-between gap-2 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <PixelBadge tone={tone}>{ev.label}</PixelBadge>
                        {ev.detail && (
                          <span className="ml-2 text-[#eef2fa]">
                            {ev.detail}
                          </span>
                        )}
                      </div>
                      {ev.x != null && ev.z != null && (
                        <span className="shrink-0 font-mono-code text-[10px] text-[#7f8ba6]">
                          ({ev.x}, {ev.z})
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </PixelPanel>
      </div>
    </div>
  );
}

function MetricBox({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "gold" | "redstone" | "copper" | "emerald" | "stone";
}) {
  const color =
    tone === "gold"
      ? "text-[#f7d665]"
      : tone === "redstone"
        ? "text-[#ff9393]"
        : tone === "copper"
          ? "text-[#70e6d8]"
          : tone === "emerald"
            ? "text-[#6bf0a0]"
            : "text-[#eef2fa]";
  return (
    <div className="pixel-panel-stone p-3.5 text-center">
      <div className={`font-pixel text-lg ${color}`}>{value}</div>
      <div className="mt-0.5 text-[11px] text-[#98a3bc]">{label}</div>
    </div>
  );
}
