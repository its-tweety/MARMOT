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
  const colonies = await store.listColonies(workspace.id);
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
        <p className="mt-1 text-sm text-[#98a3bc]">
          Configure your Minecraft server version, modloader, and inspect cloud integration status.
        </p>
      </div>

      <SettingsForm workspace={workspace} />

      <AutoSyncPanel
        initialItems={autoSyncItems}
        sftpConfigured={sftpStatus.configured}
        cronSecretConfigured={cronSecretConfigured}
      />

      <PixelPanel
        title="Environment & Cloud Status"
        subtitle="Managed via .env.local or Vercel Project Environment Variables."
      >
        <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="pixel-slot p-3.5">
            <div className="flex items-center justify-between">
              <span className="font-pixel text-xs text-[#dce3f2]">Database & Auth</span>
              <PixelBadge tone={supabaseReady ? "emerald" : "gold"}>
                {supabaseReady ? "Supabase Cloud" : "Local Dev JSON"}
              </PixelBadge>
            </div>
            <p className="mt-2 text-xs text-[#98a3bc]">
              {supabaseReady
                ? "Connected to Supabase PostgreSQL + Auth."
                : "Running on local .marmot-data/store.json. Set NEXT_PUBLIC_SUPABASE_URL & keys for cloud sync."}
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
                  <PixelBadge tone="emerald">Google Direct</PixelBadge>
                )}
                {!aiReady && (
                  <PixelBadge tone="redstone">API Key Missing</PixelBadge>
                )}
              </div>
            </div>
            <p className="mt-2 text-xs text-[#98a3bc]">
              {aiReady
                ? `Default model: ${defaultModel}. Switch providers, models, and reasoning depth anytime in the AI Advisor.`
                : "Set OPENROUTER_API_KEY and/or GOOGLE_GENERATIVE_AI_API_KEY to activate live streaming AI answers."}
            </p>
          </div>

          <div className="pixel-slot p-3.5">
            <div className="flex items-center justify-between">
              <span className="font-pixel text-xs text-[#dce3f2]">Whitelist</span>
              <PixelBadge tone="copper">
                {allowedEmails.length > 0 ? `${allowedEmails.length} Players` : "Open / Local"}
              </PixelBadge>
            </div>
            <p className="mt-2 text-xs text-[#98a3bc]">
              {allowedEmails.length > 0
                ? allowedEmails.join(", ")
                : "Set MARMOT_ALLOWED_EMAILS to restrict production sign-in to your 2 accounts."}
            </p>
          </div>

          <SftpStatusCard status={sftpStatus} />
        </div>
      </PixelPanel>
    </div>
  );
}
