import type { WorkspaceUser } from "@/core/types";
import {
  createSupabaseServerClient,
  isSupabaseServerConfigured,
} from "./supabase-server";

export function getAllowedEmails(): string[] {
  const raw = process.env.MARMOT_ALLOWED_EMAILS || "";
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isEmailWhitelisted(email: string): boolean {
  const allowed = getAllowedEmails();
  if (allowed.length === 0) return true;
  return allowed.includes(email.trim().toLowerCase());
}

export async function getCurrentUser(): Promise<WorkspaceUser | null> {
  if (!isSupabaseServerConfigured()) {
    return {
      id: "local-dev-user",
      email: "builder@marmot.local",
      displayName: "Local Builder",
      role: "owner",
      isLocalDev: true,
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return null;
  }

  if (!isEmailWhitelisted(user.email)) {
    return null;
  }

  const displayName =
    (user.user_metadata?.full_name as string | undefined) ||
    (user.user_metadata?.name as string | undefined) ||
    user.email.split("@")[0];

  return {
    id: user.id,
    email: user.email.toLowerCase(),
    displayName,
    role: "member",
    isLocalDev: false,
  };
}

export async function requireUser(): Promise<WorkspaceUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  return user;
}
