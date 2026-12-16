import { NextResponse } from "next/server";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";
import {
  computeBuildingDiff,
  parseMinecoloniesNbtBuffer,
} from "@/modules/minecolonies/nbt-parser";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: colonyId } = await params;
  const store = getDataStore();
  const state = await store.getColonyFullState(colonyId);
  if (!state) return NextResponse.json({ error: "Colony not found" }, { status: 404 });

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const mode = String(formData.get("mode") || "preview");
    const targetColonyIdRaw = formData.get("targetColonyId");
    const targetColonyId =
      targetColonyIdRaw && String(targetColonyIdRaw).trim() !== ""
        ? Number(targetColonyIdRaw)
        : undefined;

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach a MineColonies .dat NBT file." },
        { status: 400 }
      );
    }

    const arrayBuf = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    const parsed = await parseMinecoloniesNbtBuffer(buffer, targetColonyId);
    const diff = computeBuildingDiff(state.buildings, parsed.buildings);

    if (mode === "apply") {
      await store.replaceNbtBuildings(
        colonyId,
        parsed.buildings.map((b) => ({
          buildingType: b.buildingType,
          displayName: b.displayName ?? null,
          level: b.level,
          styleOverride: b.styleOverride ?? null,
          x: b.x,
          y: b.y,
          z: b.z,
          notes: "",
          source: "nbt",
        }))
      );
      for (const r of parsed.research) {
        await store.setResearchStatus(
          colonyId,
          r.researchId,
          r.branch,
          r.status
        );
      }
      await store.saveSnapshot(colonyId, file.name, parsed.citizensSummary);
      const updatedState = await store.getColonyFullState(colonyId);
      return NextResponse.json({
        applied: true,
        parsed,
        diff,
        state: updatedState,
      });
    }

    return NextResponse.json({
      applied: false,
      filename: file.name,
      parsed,
      diff,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Could not parse NBT file: ${err.message}`
            : "Could not parse NBT file.",
      },
      { status: 400 }
    );
  }
}
