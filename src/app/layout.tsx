import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Silkscreen } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/layout/app-shell";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";
import type { Workspace, WorkspaceUser } from "@/core/types";

const bodyFont = Inter({
  subsets: ["latin"],
  variable: "--font-body",
});

const pixelFont = Silkscreen({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-pixel",
});

const monoFont = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "MARMOT — Minecraft Assistant Referred-as Modular Online Tool",
  description:
    "Modular Minecraft companion hub for MineColonies wiki navigation, multi-colony state tracking, 2D maps, server modlists, and context-aware AI advice.",
};

export const dynamic = "force-dynamic";

const FALLBACK_WORKSPACE: Workspace = {
  id: "fallback",
  slug: "default",
  name: "MARMOT Server",
  mcVersion: "1.21.1",
  modloader: "neoforge",
  hostingNotes: "Campfire Hosting",
  createdAt: "",
  updatedAt: "",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let user: WorkspaceUser | null = null;
  let workspace: Workspace = FALLBACK_WORKSPACE;
  let systemError: string | null = null;

  try {
    user = await getCurrentUser();
    if (user) {
      const store = getDataStore();
      workspace = await store.getOrCreateWorkspace(user);
    }
  } catch (err) {
    console.error("[MARMOT] RootLayout initialization error:", err);
    systemError = err instanceof Error ? err.message : "Failed to connect to database.";
  }

  return (
    <html
      lang="en"
      className={`${bodyFont.variable} ${pixelFont.variable} ${monoFont.variable}`}
    >
      <body className="antialiased">
        <AppShell workspace={workspace} user={user} systemError={systemError}>
          {children}
        </AppShell>
      </body>
    </html>
  );
}
