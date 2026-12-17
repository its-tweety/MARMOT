import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getDataStore } from "@/core/storage";
import { runAutoSyncForWorkspace } from "@/core/sftp/auto-sync-runner";

export const maxDuration = 60;

function isValidCronAuth(authHeader: string | null): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || !authHeader) return false;
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(authHeader);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Scheduled Read-Only SFTP Auto-Sync endpoint invoked by Vercel Cron (`vercel.json`)
 * or an optional external scheduler using `Authorization: Bearer <CRON_SECRET>`.
 */
export async function GET(request: Request) {
  if (!isValidCronAuth(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const store = getDataStore();
    const workspace = await store.getOrCreateWorkspace(null);
    const results = await runAutoSyncForWorkspace(workspace.id, {
      force: false,
      source: "cron",
    });

    const hasErrors = results.some((r) => r.status === "error");
    return NextResponse.json(
      {
        ok: !hasErrors,
        ranAt: new Date().toISOString(),
        results: results.map((r) => ({
          colonyId: r.colonyId,
          colonyName: r.colonyName,
          status: r.status,
          message: r.message,
        })),
      },
      { status: hasErrors ? 207 : 200 }
    );
  } catch (err) {
    console.error("[MARMOT Cron] Auto-sync failed:", err);
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Cron auto-sync failed",
      },
      { status: 500 }
    );
  }
}
