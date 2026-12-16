import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";

const setResearchSchema = z.object({
  researchId: z.string().min(1).max(100),
  branch: z.string().min(1).max(40),
  status: z.enum(["locked", "in_progress", "unlocked"]),
});

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: colonyId } = await params;
  const body = await request.json();
  const parsed = setResearchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid research payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const store = getDataStore();
  const record = await store.setResearchStatus(
    colonyId,
    parsed.data.researchId,
    parsed.data.branch,
    parsed.data.status
  );

  return NextResponse.json({ research: record });
}
