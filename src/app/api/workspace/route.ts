import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";

const updateWorkspaceSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  mcVersion: z.string().min(2).max(24).optional(),
  modloader: z.enum(["neoforge", "forge", "fabric", "quilt"]).optional(),
  hostingNotes: z.string().max(1000).optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const store = getDataStore();
  const workspace = await store.getOrCreateWorkspace(user);
  return NextResponse.json({ workspace });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const parsed = updateWorkspaceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid workspace settings", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const store = getDataStore();
  const existing = await store.getOrCreateWorkspace(user);
  const workspace = await store.updateWorkspace(existing.id, parsed.data);
  return NextResponse.json({ workspace });
}
