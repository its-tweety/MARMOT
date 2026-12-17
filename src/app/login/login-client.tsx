"use client";

import React, { useState } from "react";
import Link from "next/link";
import { MarmotMascot } from "@/components/pixel-ui/marmot-mascot";
import { PixelPanel } from "@/components/pixel-ui/pixel-panel";
import { PixelButton } from "@/components/pixel-ui/pixel-button";
import { PixelBadge } from "@/components/pixel-ui/pixel-badge";
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/core/auth/supabase-browser";

export function LoginClient({
  reason,
  supabaseUrl,
  supabasePublicKey,
}: {
  reason?: string;
  supabaseUrl?: string;
  supabasePublicKey?: string;
}) {
  const sbConfig = { url: supabaseUrl, publicKey: supabasePublicKey };
  const configured = isSupabaseConfigured(sbConfig);
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleGoogleLogin() {
    setLoading(true);
    setStatus(null);
    try {
      const supabase = createSupabaseBrowserClient(sbConfig);
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          queryParams: {
            prompt: "select_account",
          },
        },
      });
      if (error) setStatus(error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-10">
      <PixelPanel variant="deepslate" className="p-6">
        <div className="flex flex-col items-center text-center">
          <MarmotMascot size={72} />
          <h1 className="mt-4 font-pixel text-xl text-[#f7d665]">MARMOT GATE</h1>
          <p className="mt-1 text-xs text-[#98a3bc]">
            Whitelisted Google Sign-In for your shared Minecraft Server Workspace
          </p>
        </div>

        {reason === "not_whitelisted" && (
          <div className="mt-4 space-y-2.5 border-2 border-[#d94c4c] bg-[#3b1515] p-3 text-xs text-[#ffb0b0]">
            <p>
              Your Google account is authenticated, but your email is not in{" "}
              <code className="font-mono-code">MARMOT_ALLOWED_EMAILS</code>.
            </p>
            <form action="/auth/logout" method="POST">
              <PixelButton
                type="submit"
                variant="stone"
                size="sm"
                className="w-full"
              >
                Sign Out &amp; Switch Account
              </PixelButton>
            </form>
          </div>
        )}

        {!configured ? (
          <div className="mt-6 space-y-4 text-center">
            <PixelBadge tone="gold">LOCAL DEV MODE ACTIVE</PixelBadge>
            <p className="text-xs text-[#b7c2d9]">
              Supabase environment variables are not configured, so MARMOT is running in
              local development mode with automatic sign-in.
            </p>
            <Link href="/" className="inline-block">
              <PixelButton variant="emerald">Enter Command Hub</PixelButton>
            </Link>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            <PixelButton
              type="button"
              variant="emerald"
              className="w-full"
              disabled={loading}
              onClick={() => void handleGoogleLogin()}
            >
              {loading ? "Redirecting to Google..." : "Sign in with Google"}
            </PixelButton>

            {status && (
              <div className="border-2 border-[#d94c4c] bg-[#3b1515] p-2.5 text-xs text-[#ffb0b0]">
                {status}
              </div>
            )}

            <p className="text-center text-[11px] text-[#7f8ba6]">
              Access is restricted to server players listed in{" "}
              <code className="font-mono-code">MARMOT_ALLOWED_EMAILS</code>.
            </p>
          </div>
        )}
      </PixelPanel>
    </div>
  );
}
