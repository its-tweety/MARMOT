import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Silkscreen } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/layout/app-shell";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";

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

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getCurrentUser();
  const store = getDataStore();
  const workspace = await store.getOrCreateWorkspace(user);

  return (
    <html
      lang="en"
      className={`${bodyFont.variable} ${pixelFont.variable} ${monoFont.variable}`}
    >
      <body className="antialiased">
        <AppShell workspace={workspace} user={user}>
          {children}
        </AppShell>
      </body>
    </html>
  );
}
