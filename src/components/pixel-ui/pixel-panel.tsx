import React from "react";
import { cn } from "@/lib/utils";

interface PixelPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "deepslate" | "stone" | "oak" | "slot";
  title?: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
}

export function PixelPanel({
  variant = "deepslate",
  title,
  subtitle,
  headerRight,
  className,
  children,
  ...props
}: PixelPanelProps) {
  const variantClass =
    variant === "stone"
      ? "pixel-panel-stone"
      : variant === "oak"
        ? "pixel-panel-oak"
        : variant === "slot"
          ? "pixel-slot"
          : "pixel-panel";

  return (
    <div className={cn(variantClass, className)} {...props}>
      {(title || headerRight) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#090b0f] bg-black/25 px-4 py-3">
          <div>
            {title && (
              <h2 className="font-pixel text-sm tracking-wide text-[#f2f6ff]">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="mt-0.5 text-xs text-[#98a3bc]">{subtitle}</p>
            )}
          </div>
          {headerRight && <div className="flex items-center gap-2">{headerRight}</div>}
        </div>
      )}
      {children}
    </div>
  );
}
