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
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleOAuth(provider: "google" | "github") {
    setLoading(true);
    setStatus(null);
    try {
      const supabase = createSupabaseBrowserClient(sbConfig);
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) setStatus(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleEmailLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setStatus(null);
    try {
      const supabase = createSupabaseBrowserClient(sbConfig);
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) {
        setStatus(error.message);
      } else {
        window.location.href = "/";
      }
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
            Whitelisted Player Sign-In for your shared Minecraft Server Workspace
          </p>
        </div>

        {reason === "not_whitelisted" && (
          <div className="mt-4 border-2 border-[#d94c4c] bg-[#3b1515] p-3 text-xs text-[#ffb0b0]">
            Your account is authenticated, but your email is not in{" "}
            <code className="font-mono-code">MARMOT_ALLOWED_EMAILS</code>.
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
          <div className="mt-6 space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <PixelButton
                type="button"
                variant="stone"
                disabled={loading}
                onClick={() => handleOAuth("google")}
              >
                Google
              </PixelButton>
              <PixelButton
                type="button"
                variant="stone"
                disabled={loading}
                onClick={() => handleOAuth("github")}
              >
                GitHub
              </PixelButton>
            </div>

            <div className="flex items-center gap-3 text-[11px] text-[#7f8ba6]">
              <div className="h-[2px] flex-1 bg-[#242a3a]" />
              <span className="font-pixel">OR EMAIL</span>
              <div className="h-[2px] flex-1 bg-[#242a3a]" />
            </div>

            <form onSubmit={handleEmailLogin} className="space-y-3">
              <div>
                <label className="mb-1 block font-pixel text-[11px] text-[#b7c2d9]">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pixel-input w-full px-3 py-2 text-sm"
                  placeholder="player@example.com"
                />
              </div>
              <div>
                <label className="mb-1 block font-pixel text-[11px] text-[#b7c2d9]">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pixel-input w-full px-3 py-2 text-sm"
                />
              </div>
              {status && (
                <div className="border-2 border-[#d94c4c] bg-[#3b1515] p-2.5 text-xs text-[#ffb0b0]">
                  {status}
                </div>
              )}
              <PixelButton
                type="submit"
                variant="emerald"
                className="w-full"
                disabled={loading}
              >
                {loading ? "Signing In..." : "Sign In"}
              </PixelButton>
            </form>
          </div>
        )}
      </PixelPanel>
    </div>
  );
}
