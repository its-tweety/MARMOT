"use client";

import React from "react";
import { PixelPanel } from "@/components/pixel-ui/pixel-panel";
import { PixelButton } from "@/components/pixel-ui/pixel-button";
import { MarmotMascot } from "@/components/pixel-ui/marmot-mascot";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-lg py-12">
      <PixelPanel variant="deepslate" className="p-6 text-center">
        <MarmotMascot size={60} className="mx-auto" />
        <h1 className="mt-4 font-pixel text-lg text-[#ff9393]">
          Server Error Encountered
        </h1>
        <p className="mt-2 text-xs text-[#b7c2d9]">
          MARMOT hit an unexpected server error while loading this page. Check your
          Vercel Runtime Logs and verify Supabase migrations &amp; environment
          variables.
        </p>
        {error?.digest && (
          <p className="mt-2 font-mono-code text-[11px] text-[#7f8ba6]">
            Digest: {error.digest}
          </p>
        )}
        <div className="mt-5 flex justify-center gap-3">
          <PixelButton variant="emerald" size="sm" onClick={() => reset()}>
            Retry
          </PixelButton>
          <PixelButton
            variant="stone"
            size="sm"
            onClick={() => {
              window.location.href = "/login";
            }}
          >
            Go to Login
          </PixelButton>
        </div>
      </PixelPanel>
    </div>
  );
}
