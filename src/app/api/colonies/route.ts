import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";

const createColonySchema = z.object({
  name: z.string().min(1).max(80),
  ownerName: z.string().min(1).max(60).optional(),
  styleId: z.string().min(1).max(60),
  customStyleName: z.string().max(80).nullable().optional(),
  dimension: z.string().max(80).optional(),
  summaryNotes: z.string().max(2000).optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const store = getDataStore();
  const workspace = await store.getOrCreateWorkspace(user);
  const colonies = await store.listColonies(workspace.id);
  return NextResponse.json({ colonies });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const parsed = createColonySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid colony payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const store = getDataStore();
  const workspace = await store.getOrCreateWorkspace(user);
  const colony = await store.createColony({
    workspaceId: workspace.id,
    ownerEmail: user.email,
    ownerName: parsed.data.ownerName || user.displayName,
    name: parsed.data.name,
    styleId: parsed.data.styleId,
    customStyleName: parsed.data.customStyleName ?? null,
    dimension: parsed.data.dimension || "minecraft:overworld",
    summaryNotes: parsed.data.summaryNotes || "",
  });

  return NextResponse.json({ colony }, { status: 201 });
}
