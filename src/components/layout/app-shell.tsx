import React from "react";
import Link from "next/link";
import { MarmotMascot } from "@/components/pixel-ui/marmot-mascot";
import { PixelBadge } from "@/components/pixel-ui/pixel-badge";
import { PixelButton } from "@/components/pixel-ui/pixel-button";
import { SidebarNav } from "./sidebar-nav";
import type { Workspace, WorkspaceUser } from "@/core/types";

interface AppShellProps {
  workspace: Workspace;
  user: WorkspaceUser | null;
  systemError?: string | null;
  children: React.ReactNode;
}

export function AppShell({ workspace, user, systemError, children }: AppShellProps) {
  return (
    <div className="mc-world-bg flex min-h-screen flex-col lg:flex-row">
      {/* Left Pixel Sidebar */}
      <aside className="flex w-full shrink-0 flex-col border-b-2 border-[#090b0f] bg-[#12151e] lg:w-64 lg:border-r-2 lg:border-b-0">
        <div className="flex items-center gap-3 border-b-2 border-[#090b0f] bg-[#191d29] px-4 py-4">
          <Link href="/" className="shrink-0">
            <MarmotMascot size={46} />
          </Link>
          <div className="min-w-0">
            <Link
              href="/"
              className="block font-pixel text-base tracking-wider text-[#f7d665] hover:text-white"
            >
              MARMOT
            </Link>
            <p className="truncate text-[11px] text-[#98a3bc]">
              Modular MC Online Tool
            </p>
          </div>
        </div>

        {/* Active Server Strip */}
        <div className="border-b-2 border-[#090b0f] bg-[#0e1118] px-4 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-pixel text-[11px] text-[#dce3f2]">
              {workspace.name}
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <PixelBadge tone="emerald">MC {workspace.mcVersion}</PixelBadge>
            <PixelBadge tone="copper">{workspace.modloader}</PixelBadge>
          </div>
        </div>

        <SidebarNav />

        {/* Footer / User status */}
        <div className="mt-auto border-t-2 border-[#090b0f] bg-[#0d1017] p-3 text-xs">
          {user ? (
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-pixel text-[11px] text-[#eef2fa]">
                  {user.displayName}
                </span>
                {user.isLocalDev ? (
                  <PixelBadge tone="gold">LOCAL DEV</PixelBadge>
                ) : (
                  <PixelBadge tone="emerald">CLOUD</PixelBadge>
                )}
              </div>
              <span className="truncate font-mono-code text-[10px] text-[#7f8ba6]">
                {user.email}
              </span>
              {!user.isLocalDev && (
                <form action="/auth/logout" method="POST" className="mt-2">
                  <PixelButton
                    type="submit"
                    variant="stone"
                    size="sm"
                    className="w-full"
                  >
                    Sign Out
                  </PixelButton>
                </form>
              )}
            </div>
          ) : (
            <Link
              href="/login"
              className="font-pixel text-xs text-[#5ce0a0] underline"
            >
              Sign in to Workspace
            </Link>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          {systemError && (
            <div className="mb-5 border-2 border-[#d94c4c] bg-[#3f1616] p-4 text-xs text-[#ffb0b0]">
              <p className="font-pixel text-xs text-[#ff9393]">
                Database / Configuration Notice
              </p>
              <p className="mt-1 font-mono-code break-all">{systemError}</p>
              <p className="mt-1.5 text-[#ffd4d4]">
                Make sure you ran{" "}
                <code className="font-mono-code">
                  supabase/migrations/0001_initial_schema.sql
                </code>{" "}
                in your Supabase SQL Editor and configured your Vercel Environment
                Variables.
              </p>
            </div>
          )}
          {children}
        </div>
      </main>
    </div>
  );
}
