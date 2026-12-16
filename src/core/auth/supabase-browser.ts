import { createBrowserClient } from "@supabase/ssr";

export function getBrowserSupabaseConfig(override?: {
  url?: string;
  publicKey?: string;
}) {
  const url = override?.url || process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const publicKey =
    override?.publicKey ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "";
  return { url, publicKey };
}

export function isSupabaseConfigured(override?: {
  url?: string;
  publicKey?: string;
}): boolean {
  const { url, publicKey } = getBrowserSupabaseConfig(override);
  return Boolean(url && publicKey);
}

export function createSupabaseBrowserClient(override?: {
  url?: string;
  publicKey?: string;
}) {
  const { url, publicKey } = getBrowserSupabaseConfig(override);
  if (!url || !publicKey) {
    throw new Error("Supabase environment variables are not configured.");
  }
  return createBrowserClient(url, publicKey);
}
