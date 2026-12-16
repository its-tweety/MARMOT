import React from "react";
import { cn } from "@/lib/utils";

interface PixelBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: "emerald" | "copper" | "gold" | "stone" | "redstone" | "amethyst" | "lapis" | "oak";
}

const TONE_CLASSES: Record<NonNullable<PixelBadgeProps["tone"]>, string> = {
  emerald: "bg-[#153d26] text-[#6bf0a0] border-[#2ec26b]",
  copper: "bg-[#143834] text-[#70e6d8] border-[#33a396]",
  gold: "bg-[#3d3011] text-[#f7d665] border-[#e6b83c]",
  stone: "bg-[#202533] text-[#c3cde0] border-[#48526e]",
  redstone: "bg-[#3f1616] text-[#ff9393] border-[#d94c4c]",
  amethyst: "bg-[#2c1b42] text-[#d5b3ff] border-[#9f6be0]",
  lapis: "bg-[#16274a] text-[#9ec0ff] border-[#4d80e6]",
  oak: "bg-[#362213] text-[#e3b080] border-[#9c6639]",
};

export function PixelBadge({
  tone = "stone",
  className,
  children,
  ...props
}: PixelBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 border-2 px-2 py-0.5 font-pixel text-[10px] uppercase tracking-wider",
        TONE_CLASSES[tone],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
