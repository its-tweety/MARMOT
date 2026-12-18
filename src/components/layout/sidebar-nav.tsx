"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { REGISTERED_MODULES } from "@/core/modules/registry";
import { PixelIcon } from "@/components/pixel-ui/pixel-icons";

export function SidebarNav() {
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === "/minecolonies") {
      return pathname === "/minecolonies" || pathname.startsWith("/minecolonies/colonies");
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <nav className="flex flex-col gap-5 px-3 py-4">
      <div>
        <div className="mb-2 px-2 font-pixel text-[10px] uppercase tracking-widest text-[#7f8ba6]">
          Core Hub
        </div>
        <div className="flex flex-col gap-1.5">
          <NavLink href="/" label="Command Hub" icon="home" active={isActive("/")} />
          <NavLink
            href="/assistant"
            label="MARMOT AI Chat"
            icon="sparkles"
            active={isActive("/assistant")}
            accent="emerald"
          />
          <NavLink
            href="/context"
            label="AI Context File"
            icon="scroll"
            active={isActive("/context")}
            accent="gold"
          />
          <NavLink
            href="/settings"
            label="Server Settings"
            icon="settings"
            active={isActive("/settings")}
          />
        </div>
      </div>

      {REGISTERED_MODULES.map((mod) => (
        <div key={mod.id}>
          <div className="mb-2 flex items-center justify-between px-2">
            <span className="font-pixel text-[10px] uppercase tracking-widest text-[#7f8ba6]">
              Module: {mod.name}
            </span>
            <span className="font-mono-code text-[10px] text-[#5c6782]">
              v{mod.version}
            </span>
          </div>
          <div className="flex flex-col gap-1.5">
            {mod.navItems.map((item) => (
              <NavLink
                key={item.href}
                href={item.href}
                label={item.label}
                icon={item.icon}
                active={isActive(item.href)}
                accent={
                  mod.accentColor === "copper"
                    ? "copper"
                    : mod.accentColor === "gold"
                      ? "gold"
                      : "emerald"
                }
              />
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}

function NavLink({
  href,
  label,
  icon,
  active,
  accent = "emerald",
}: {
  href: string;
  label: string;
  icon: Parameters<typeof PixelIcon>[0]["name"];
  active: boolean;
  accent?: "emerald" | "copper" | "gold";
}) {
  const activeBorder =
    accent === "copper"
      ? "border-[#33a396] bg-[#163434] text-[#98f2e8]"
      : accent === "gold"
        ? "border-[#e6b83c] bg-[#332912] text-[#fae087]"
        : "border-[#2ec26b] bg-[#143322] text-[#8ef5b8]";

  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-2.5 border-2 px-3 py-2 text-xs font-medium transition-colors",
        active
          ? activeBorder
          : "border-transparent bg-[#141720]/70 text-[#b7c2d9] hover:border-[#343c52] hover:bg-[#1e2330] hover:text-white"
      )}
    >
      <PixelIcon name={icon} size={18} />
      <span className="font-pixel text-[11px] tracking-wide">{label}</span>
    </Link>
  );
}
