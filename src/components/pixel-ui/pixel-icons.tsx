import React from "react";
import type { ModuleNavItem } from "@/core/modules/types";

interface PixelIconProps {
  name: ModuleNavItem["icon"] | "settings" | "upload" | "shield" | "users" | "home";
  size?: number;
  className?: string;
}

export function PixelIcon({ name, size = 18, className }: PixelIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      {name === "castle" && (
        <>
          <rect x="2" y="2" width="2" height="3" fill="#b8c2d6" />
          <rect x="7" y="2" width="2" height="3" fill="#b8c2d6" />
          <rect x="12" y="2" width="2" height="3" fill="#b8c2d6" />
          <rect x="2" y="5" width="12" height="9" fill="#8b95ab" />
          <rect x="3" y="6" width="10" height="7" fill="#6d778c" />
          <rect x="6" y="9" width="4" height="5" fill="#4f3119" />
          <rect x="7" y="10" width="2" height="4" fill="#8c5a32" />
          <rect x="4" y="7" width="2" height="2" fill="#e6b83c" />
          <rect x="10" y="7" width="2" height="2" fill="#e6b83c" />
        </>
      )}
      {name === "book" && (
        <>
          <rect x="2" y="2" width="12" height="12" fill="#5e3a1d" />
          <rect x="3" y="3" width="10" height="10" fill="#8c5a32" />
          <rect x="4" y="3" width="8" height="10" fill="#f0e4c8" />
          <rect x="7" y="3" width="2" height="10" fill="#cbb78e" />
          <rect x="5" y="5" width="2" height="1" fill="#33a396" />
          <rect x="5" y="7" width="2" height="1" fill="#635340" />
          <rect x="9" y="5" width="2" height="1" fill="#635340" />
          <rect x="9" y="7" width="2" height="1" fill="#635340" />
          <rect x="9" y="9" width="2" height="1" fill="#2ec26b" />
        </>
      )}
      {name === "map" && (
        <>
          <rect x="1" y="2" width="14" height="12" fill="#bfa169" />
          <rect x="2" y="3" width="12" height="10" fill="#e8d4a2" />
          <rect x="3" y="4" width="4" height="4" fill="#3ca85c" />
          <rect x="8" y="4" width="5" height="3" fill="#4d80e6" />
          <rect x="4" y="9" width="5" height="3" fill="#70b865" />
          <rect x="10" y="8" width="3" height="3" fill="#c78a44" />
          <rect x="6" y="6" width="2" height="2" fill="#d94c4c" />
        </>
      )}
      {name === "package" && (
        <>
          <rect x="2" y="3" width="12" height="10" fill="#4f3119" />
          <rect x="3" y="4" width="10" height="8" fill="#a8703e" />
          <rect x="3" y="7" width="10" height="2" fill="#3a2514" />
          <rect x="7" y="6" width="2" height="3" fill="#e6b83c" />
          <rect x="4" y="5" width="8" height="1" fill="#c98f59" />
        </>
      )}
      {name === "sparkles" && (
        <>
          <rect x="7" y="1" width="2" height="14" fill="#2ec26b" />
          <rect x="1" y="7" width="14" height="2" fill="#2ec26b" />
          <rect x="5" y="5" width="6" height="6" fill="#7ff2ab" />
          <rect x="7" y="7" width="2" height="2" fill="#ffffff" />
          <rect x="2" y="2" width="2" height="2" fill="#e6b83c" />
          <rect x="12" y="12" width="2" height="2" fill="#33a396" />
        </>
      )}
      {name === "compass" && (
        <>
          <rect x="4" y="2" width="8" height="12" fill="#6d778c" />
          <rect x="2" y="4" width="12" height="8" fill="#6d778c" />
          <rect x="4" y="4" width="8" height="8" fill="#1e2433" />
          <rect x="7" y="4" width="2" height="4" fill="#d94c4c" />
          <rect x="7" y="8" width="2" height="4" fill="#dce3f2" />
          <rect x="7" y="7" width="2" height="2" fill="#e6b83c" />
        </>
      )}
      {name === "scroll" && (
        <>
          <rect x="3" y="2" width="10" height="2" fill="#bfa169" />
          <rect x="4" y="4" width="8" height="8" fill="#f0e4c8" />
          <rect x="3" y="12" width="10" height="2" fill="#bfa169" />
          <rect x="5" y="6" width="6" height="1" fill="#4f3119" />
          <rect x="5" y="8" width="5" height="1" fill="#4f3119" />
          <rect x="5" y="10" width="4" height="1" fill="#2ec26b" />
        </>
      )}
      {name === "wrench" && (
        <>
          <rect x="9" y="2" width="4" height="4" fill="#9fb0cc" />
          <rect x="11" y="3" width="2" height="2" fill="#161922" />
          <rect x="7" y="6" width="3" height="3" fill="#7d8da8" />
          <rect x="5" y="8" width="3" height="3" fill="#7d8da8" />
          <rect x="3" y="10" width="3" height="3" fill="#e6b83c" />
        </>
      )}
      {name === "settings" && (
        <>
          <rect x="6" y="1" width="4" height="14" fill="#8b95ab" />
          <rect x="1" y="6" width="14" height="4" fill="#8b95ab" />
          <rect x="3" y="3" width="10" height="10" fill="#6d778c" />
          <rect x="6" y="6" width="4" height="4" fill="#161922" />
        </>
      )}
      {name === "upload" && (
        <>
          <rect x="7" y="2" width="2" height="8" fill="#2ec26b" />
          <rect x="5" y="4" width="6" height="2" fill="#2ec26b" />
          <rect x="6" y="3" width="4" height="1" fill="#7ff2ab" />
          <rect x="2" y="11" width="12" height="3" fill="#8b95ab" />
        </>
      )}
      {name === "shield" && (
        <>
          <rect x="3" y="2" width="10" height="7" fill="#9fb0cc" />
          <rect x="4" y="9" width="8" height="3" fill="#7d8da8" />
          <rect x="6" y="12" width="4" height="2" fill="#6d778c" />
          <rect x="7" y="4" width="2" height="6" fill="#4d80e6" />
          <rect x="5" y="6" width="6" height="2" fill="#4d80e6" />
        </>
      )}
      {name === "users" && (
        <>
          <rect x="5" y="2" width="6" height="5" fill="#e3c099" />
          <rect x="6" y="4" width="1" height="1" fill="#111318" />
          <rect x="9" y="4" width="1" height="1" fill="#111318" />
          <rect x="3" y="8" width="10" height="6" fill="#33a396" />
          <rect x="6" y="8" width="4" height="6" fill="#2ec26b" />
        </>
      )}
      {name === "home" && (
        <>
          <rect x="7" y="2" width="2" height="2" fill="#d94c4c" />
          <rect x="5" y="4" width="6" height="2" fill="#d94c4c" />
          <rect x="3" y="6" width="10" height="2" fill="#b83b3b" />
          <rect x="4" y="8" width="8" height="6" fill="#b87e4d" />
          <rect x="7" y="10" width="2" height="4" fill="#4f3119" />
        </>
      )}
      {name === "wheat" && (
        <>
          <rect x="11" y="2" width="2" height="2" fill="#f7d665" />
          <rect x="9" y="3" width="2" height="2" fill="#e6b83c" />
          <rect x="10" y="5" width="2" height="2" fill="#f7d665" />
          <rect x="7" y="5" width="2" height="2" fill="#e6b83c" />
          <rect x="8" y="7" width="2" height="2" fill="#f7d665" />
          <rect x="5" y="7" width="2" height="2" fill="#d99a2b" />
          <rect x="6" y="9" width="2" height="2" fill="#c78a44" />
          <rect x="4" y="10" width="2" height="2" fill="#8c5a32" />
          <rect x="2" y="12" width="3" height="2" fill="#6b4423" />
          <rect x="5" y="11" width="2" height="1" fill="#2ec26b" />
        </>
      )}
    </svg>
  );
}
