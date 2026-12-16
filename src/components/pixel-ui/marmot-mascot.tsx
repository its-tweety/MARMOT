import React from "react";

interface MascotProps {
  size?: number;
  className?: string;
}

/**
 * 16x16 pixel-art MARMOT mascot wearing a golden MineColonies builder hard-hat
 * with an emerald badge. Rendered with crisp SVG pixel squares.
 */
export function MarmotMascot({ size = 44, className }: MascotProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={className}
      aria-label="MARMOT pixel mascot"
    >
      {/* Background plate */}
      <rect x="0" y="0" width="16" height="16" fill="#161922" />
      <rect x="0" y="0" width="16" height="1" fill="#3d465e" />
      <rect x="0" y="15" width="16" height="1" fill="#090b0f" />
      <rect x="0" y="0" width="1" height="16" fill="#3d465e" />
      <rect x="15" y="0" width="1" height="16" fill="#090b0f" />

      {/* Builder Gold Helmet */}
      <rect x="4" y="1" width="8" height="1" fill="#f7d665" />
      <rect x="3" y="2" width="10" height="2" fill="#e6b83c" />
      <rect x="2" y="4" width="12" height="1" fill="#b8891f" />
      {/* Emerald badge on helmet */}
      <rect x="7" y="2" width="2" height="2" fill="#2ec26b" />
      <rect x="7" y="2" width="1" height="1" fill="#7ff2ab" />

      {/* Marmot Ears */}
      <rect x="2" y="5" width="2" height="2" fill="#6b4423" />
      <rect x="12" y="5" width="2" height="2" fill="#6b4423" />

      {/* Marmot Head (Warm Oak/Brown Fur) */}
      <rect x="3" y="5" width="10" height="6" fill="#9c6639" />
      <rect x="4" y="6" width="8" height="4" fill="#b87e4d" />

      {/* Eyes */}
      <rect x="4" y="7" width="2" height="2" fill="#111318" />
      <rect x="4" y="7" width="1" height="1" fill="#ffffff" />
      <rect x="10" y="7" width="2" height="2" fill="#111318" />
      <rect x="10" y="7" width="1" height="1" fill="#ffffff" />

      {/* Cheeks & Snout */}
      <rect x="5" y="9" width="6" height="3" fill="#e3c099" />
      <rect x="7" y="9" width="2" height="1" fill="#3b2314" />
      {/* Cute buck teeth */}
      <rect x="7" y="10" width="1" height="2" fill="#ffffff" />
      <rect x="8" y="10" width="1" height="2" fill="#e6ecf5" />

      {/* Builder Tunic + Blueprint Scroll */}
      <rect x="3" y="12" width="10" height="3" fill="#266e66" />
      <rect x="4" y="12" width="8" height="2" fill="#33a396" />
      <rect x="6" y="12" width="4" height="3" fill="#4d80e6" />
      <rect x="7" y="13" width="2" height="1" fill="#d8e8ff" />
    </svg>
  );
}
