import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";

const pantrySchema = z.object({
  colonyId: z.string().min(1),
  manualIngredients: z.array(z.string().max(120)).max(200),
  assumeContainersAndWater: z.boolean(),
});

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const colonyId = searchParams.get("colonyId")?.trim();
  if (!colonyId) {
    return NextResponse.json({ error: "colonyId is required" }, { status: 400 });
  }

  const store = getDataStore();
  const pantry = await store.getColonyFoodPantry(colonyId);
  return NextResponse.json({ pantry });
}

export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const parsed = pantrySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid pantry payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const store = getDataStore();
  const pantry = await store.saveColonyFoodPantry(parsed.data.colonyId, {
    manualIngredients: parsed.data.manualIngredients,
    assumeContainersAndWater: parsed.data.assumeContainersAndWater,
  });

  return NextResponse.json({ ok: true, pantry });
}
