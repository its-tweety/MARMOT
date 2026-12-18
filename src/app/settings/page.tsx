import React from "react";
import { getCurrentUser, getAllowedEmails } from "@/core/auth/session";
import { isSupabaseServerConfigured } from "@/core/auth/supabase-server";
import { getDataStore } from "@/core/storage";
import { getDefaultAiModel } from "@/core/ai/model-config";
import { getConfiguredAiProviders } from "@/core/ai/provider";
import { getSftpStatusSummary } from "@/core/sftp/readonly-client";
import { PixelPanel } from "@/components/pixel-ui/pixel-panel";
import { PixelBadge } from "@/components/pixel-ui/pixel-badge";
import { SettingsForm } from "./settings-form";
import { SftpStatusCard } from "./sftp-status-card";
import { AutoSyncPanel } from "./auto-sync-panel";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await getCurrentUser();
  const store = getDataStore();
  const workspace = await store.getOrCreateWorkspace(user);
  const supabaseReady = isSupabaseServerConfigured();
  const aiProviders = getConfiguredAiProviders();
  const aiReady = aiProviders.google || aiProviders.openrouter;
  const defaultModel = getDefaultAiModel(aiProviders);
  const sftpStatus = getSftpStatusSummary();
  const cronSecretConfigured = Boolean(process.env.CRON_SECRET?.trim());
  const allowedEmails = getAllowedEmails();
  const [colonies, syncedServerConfig] = await Promise.all([
    store.listColonies(workspace.id),
    store.getSyncedServerConfig(workspace.id),
  ]);
  const autoSyncItems = await Promise.all(
    colonies.map(async (c) => ({
      colonyId: c.id,
      colonyName: c.name,
      ownerName: c.ownerName,
      dimension: c.dimension,
      config: await store.getColonyAutoSyncConfig(c.id),
    }))
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-pixel text-2xl text-[#f7d665]">Server Settings</h1>
      </div>

      <SettingsForm workspace={workspace} />

      <AutoSyncPanel
        initialItems={autoSyncItems}
        sftpConfigured={sftpStatus.configured}
        cronSecretConfigured={cronSecretConfigured}
      />

      <PixelPanel title="Environment & Cloud Status">
        <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="pixel-slot p-3.5">
            <div className="flex items-center justify-between">
              <span className="font-pixel text-xs text-[#dce3f2]">Database &amp; Auth</span>
              <PixelBadge tone={supabaseReady ? "emerald" : "gold"}>
                {supabaseReady ? "Supabase" : "Local JSON"}
              </PixelBadge>
            </div>
            <p className="mt-2 text-xs text-[#98a3bc]">
              {supabaseReady
                ? "PostgreSQL + Google Auth."
                : "Local .marmot-data/store.json."}
            </p>
          </div>

          <div className="pixel-slot p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="font-pixel text-xs text-[#dce3f2]">AI Engine</span>
              <div className="flex flex-wrap gap-1">
                {aiProviders.openrouter && (
                  <PixelBadge tone="amethyst">OpenRouter</PixelBadge>
                )}
                {aiProviders.google && (
                  <PixelBadge tone="emerald">Google</PixelBadge>
                )}
                {!aiReady && (
                  <PixelBadge tone="redstone">Missing</PixelBadge>
                )}
              </div>
            </div>
            <p className="mt-2 text-xs text-[#98a3bc]">
              {aiReady
                ? `Default: ${defaultModel}`
                : "Set OPENROUTER_API_KEY or GOOGLE_GENERATIVE_AI_API_KEY."}
            </p>
          </div>

          <div className="pixel-slot p-3.5">
            <div className="flex items-center justify-between">
              <span className="font-pixel text-xs text-[#dce3f2]">Whitelist</span>
              <PixelBadge tone="copper">
                {allowedEmails.length > 0 ? `${allowedEmails.length} Players` : "Open"}
              </PixelBadge>
            </div>
            <p className="mt-2 text-xs text-[#98a3bc]">
              {allowedEmails.length > 0
                ? allowedEmails.join(", ")
                : "Set MARMOT_ALLOWED_EMAILS."}
            </p>
          </div>

          <SftpStatusCard
            status={sftpStatus}
            initialServerConfig={syncedServerConfig}
          />
        </div>
      </PixelPanel>
    </div>
  );
}
