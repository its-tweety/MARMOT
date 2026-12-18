import React from "react";
import Link from "next/link";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";
import { REGISTERED_MODULES } from "@/core/modules/registry";
import { PixelPanel } from "@/components/pixel-ui/pixel-panel";
import { PixelBadge } from "@/components/pixel-ui/pixel-badge";
import { PixelButton } from "@/components/pixel-ui/pixel-button";
import { PixelIcon } from "@/components/pixel-ui/pixel-icons";
import { MarmotMascot } from "@/components/pixel-ui/marmot-mascot";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  const store = getDataStore();
  const workspace = await store.getOrCreateWorkspace(user);
  const [colonies, mods, sessions] = await Promise.all([
    store.listColonies(workspace.id),
    store.listMods(workspace.id),
    store.listChatSessions(workspace.id),
  ]);

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <PixelPanel variant="oak" className="p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <div className="shrink-0 border-2 border-[#090b0f] bg-[#161922] p-1">
              <MarmotMascot size={56} />
            </div>
            <div>
              <h1 className="font-pixel text-2xl tracking-wide text-[#f7d665]">
                {workspace.name}
              </h1>
              <p className="mt-1 text-xs text-[#e3d2be]">
                MARMOT — Minecraft Assistant Referred-as Modular Online Tool
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link href="/minecolonies">
              <PixelButton variant="emerald" size="sm">
                Colonies
              </PixelButton>
            </Link>
            <Link href="/minecolonies/food">
              <PixelButton variant="stone" size="sm">
                Food Planner
              </PixelButton>
            </Link>
            <Link href="/mods">
              <PixelButton variant="stone" size="sm">
                Mods
              </PixelButton>
            </Link>
            <Link href="/assistant">
              <PixelButton variant="gold" size="sm">
                Ask MARMOT AI
              </PixelButton>
            </Link>
          </div>
        </div>
      </PixelPanel>

      {/* Live Telemetry Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label="Active Colonies"
          value={String(colonies.length)}
          icon="castle"
          tone="emerald"
          href="/minecolonies"
        />
        <StatTile
          label="Installed Mods"
          value={String(mods.length)}
          icon="package"
          tone="copper"
          href="/mods"
        />
        <StatTile
          label="Wiki Codex"
          value="Official"
          icon="book"
          tone="gold"
          href="/minecolonies/wiki"
        />
        <StatTile
          label="AI Consultations"
          value={String(sessions.length)}
          icon="sparkles"
          tone="amethyst"
          href="/assistant"
        />
      </div>

      {/* Colonies Quick List + Modules */}
      <div className="grid gap-6 lg:grid-cols-2">
        <PixelPanel title="Server Colonies">
          <div className="p-4">
            {colonies.length === 0 ? (
              <div className="pixel-slot p-5 text-center">
                <p className="font-pixel text-xs text-[#f7d665]">
                  No Colonies Registered Yet
                </p>
                <Link href="/minecolonies" className="mt-3 inline-block">
                  <PixelButton variant="emerald" size="sm">
                    Create First Colony
                  </PixelButton>
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {colonies.map((c) => (
                  <Link
                    key={c.id}
                    href={`/minecolonies/colonies/${c.id}`}
                    className="pixel-slot flex items-center justify-between gap-3 p-3 transition-colors hover:border-[#2ec26b]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <PixelIcon name="castle" size={16} />
                        <span className="truncate font-pixel text-sm text-[#f4f7ff]">
                          {c.name}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#98a3bc]">
                        Mayor: {c.ownerName} · Style:{" "}
                        {c.customStyleName || c.styleId}
                      </p>
                    </div>
                    <PixelBadge tone="emerald">Open →</PixelBadge>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </PixelPanel>

        <PixelPanel title="Installed Modules">
          <div className="space-y-2.5 p-4">
            {REGISTERED_MODULES.map((mod) => (
              <Link
                key={mod.id}
                href={mod.basePath}
                className="pixel-slot block p-3.5 transition-colors hover:border-[#e6b83c]"
              >
                <div className="flex items-center gap-2">
                  <PixelIcon name={mod.icon} size={20} />
                  <span className="font-pixel text-sm text-[#f4f7ff]">
                    {mod.name}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-[#98a3bc]">
                  {mod.shortDescription}
                </p>
              </Link>
            ))}
          </div>
        </PixelPanel>
      </div>
    </div>
  );
}

function StatTile({
  label,
  value,
  icon,
  tone,
  href,
}: {
  label: string;
  value: string;
  icon: Parameters<typeof PixelIcon>[0]["name"];
  tone: "emerald" | "copper" | "gold" | "amethyst";
  href: string;
}) {
  const accentText =
    tone === "copper"
      ? "text-[#70e6d8]"
      : tone === "gold"
        ? "text-[#f7d665]"
        : tone === "amethyst"
          ? "text-[#d5b3ff]"
          : "text-[#6bf0a0]";

  return (
    <Link href={href} className="block">
      <PixelPanel
        variant="stone"
        className="h-full p-4 transition-transform hover:-translate-y-0.5"
      >
        <div className="flex items-center justify-between">
          <span className="font-pixel text-[11px] uppercase text-[#98a3bc]">
            {label}
          </span>
          <PixelIcon name={icon} size={20} />
        </div>
        <div className={`mt-2 font-pixel text-2xl ${accentText}`}>{value}</div>
      </PixelPanel>
    </Link>
  );
}
