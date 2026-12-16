import { isSupabaseServerConfigured } from "@/core/auth/supabase-server";
import { LocalJsonDataStore } from "./local-store";
import { SupabaseDataStore } from "./supabase-store";
import type { DataStore } from "./types";

let localInstance: LocalJsonDataStore | null = null;

export function getDataStore(): DataStore {
  if (isSupabaseServerConfigured()) {
    return new SupabaseDataStore();
  }
  if (!localInstance) {
    localInstance = new LocalJsonDataStore();
  }
  return localInstance;
}
