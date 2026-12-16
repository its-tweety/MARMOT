import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";

const terrainMapSchema = z.object({
  minX: z.number().int(),
  minZ: z.number().int(),
  width: z.number().int().min(16).max(2048),
  height: z.number().int().min(16).max(2048),
  imageDataUrl: z
    .string()
    .startsWith("data:image/png;base64,")
    .max(2_500_000),
  sourceFiles: z.array(z.string().max(120)).max(25),
  chunksParsed: z.number().int().min(0),
  renderedAt: z.string(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: colonyId } = await params;
  const body = await request.json();
  const parsed = terrainMapSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid terrain map payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const store = getDataStore();
  const terrainMap = await store.saveTerrainMap(colonyId, parsed.data);
  return NextResponse.json({ terrainMap }, { status: 201 });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: colonyId } = await params;
  const store = getDataStore();
  await store.deleteTerrainMap(colonyId);
  return NextResponse.json({ ok: true });
}
