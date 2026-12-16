import React from "react";
import { cn } from "@/lib/utils";

interface PixelButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "emerald" | "copper" | "gold" | "stone" | "danger" | "oak";
  size?: "sm" | "md" | "lg";
}

const VARIANT_CLASSES: Record<NonNullable<PixelButtonProps["variant"]>, string> = {
  emerald: "bg-[#2ec26b] text-[#081b10]",
  copper: "bg-[#33a396] text-[#071c1a]",
  gold: "bg-[#e6b83c] text-[#1c1404]",
  oak: "bg-[#9c6639] text-[#fff6eb]",
  stone: "bg-[#2e3547] text-[#eef2fa]",
  danger: "bg-[#d94c4c] text-[#fff2f2]",
};

const SIZE_CLASSES: Record<NonNullable<PixelButtonProps["size"]>, string> = {
  sm: "px-2.5 py-1.5 text-[11px]",
  md: "px-4 py-2 text-xs",
  lg: "px-5 py-2.5 text-sm",
};

export function PixelButton({
  variant = "stone",
  size = "md",
  className,
  ...props
}: PixelButtonProps) {
  return (
    <button
      className={cn("pixel-btn", VARIANT_CLASSES[variant], SIZE_CLASSES[size], className)}
      {...props}
    />
  );
}
