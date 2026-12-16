import React from "react";
import { getSupabasePublicKey, getSupabaseUrl } from "@/core/auth/supabase-env";
import { LoginClient } from "./login-client";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const params = await searchParams;
  return (
    <LoginClient
      reason={params.reason}
      supabaseUrl={getSupabaseUrl()}
      supabasePublicKey={getSupabasePublicKey()}
    />
  );
}
