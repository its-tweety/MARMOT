import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";

const upsertBuildingSchema = z.object({
  id: z.string().optional(),
  buildingType: z.string().min(1).max(60),
  displayName: z.string().max(80).nullable().optional(),
  level: z.number().int().min(0).max(5),
  styleOverride: z.string().max(80).nullable().optional(),
  x: z.number().int().nullable().optional(),
  y: z.number().int().nullable().optional(),
  z: z.number().int().nullable().optional(),
  notes: z.string().max(1000).optional(),
  source: z.enum(["manual", "nbt"]).optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: colonyId } = await params;
  const body = await request.json();
  const parsed = upsertBuildingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid building payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const store = getDataStore();
  const building = await store.upsertBuilding({
    colonyId,
    ...parsed.data,
  });

  return NextResponse.json({ building }, { status: 201 });
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const buildingId = searchParams.get("buildingId");
  if (!buildingId) {
    return NextResponse.json({ error: "Missing buildingId" }, { status: 400 });
  }

  const store = getDataStore();
  await store.deleteBuilding(buildingId);
  return NextResponse.json({ ok: true });
}
