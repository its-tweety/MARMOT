import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";

const updateColonySchema = z.object({
  name: z.string().min(1).max(80).optional(),
  ownerName: z.string().min(1).max(60).optional(),
  styleId: z.string().min(1).max(60).optional(),
  customStyleName: z.string().max(80).nullable().optional(),
  dimension: z.string().max(80).optional(),
  summaryNotes: z.string().max(4000).optional(),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const store = getDataStore();
  const state = await store.getColonyFullState(id);
  if (!state) return NextResponse.json({ error: "Colony not found" }, { status: 404 });
  return NextResponse.json(state);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await request.json();
  const parsed = updateColonySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid update payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const store = getDataStore();
  const colony = await store.updateColony(id, parsed.data);
  return NextResponse.json({ colony });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const store = getDataStore();
  await store.deleteColony(id);
  return NextResponse.json({ ok: true });
}
