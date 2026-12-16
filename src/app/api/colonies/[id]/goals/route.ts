import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";

const createGoalSchema = z.object({
  title: z.string().min(1).max(160),
  description: z.string().max(1000).optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
});

const updateGoalSchema = z.object({
  goalId: z.string().min(1),
  title: z.string().min(1).max(160).optional(),
  description: z.string().max(1000).optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  completed: z.boolean().optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: colonyId } = await params;
  const body = await request.json();
  const parsed = createGoalSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid goal payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const store = getDataStore();
  const goal = await store.createGoal({ colonyId, ...parsed.data });
  return NextResponse.json({ goal }, { status: 201 });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const parsed = updateGoalSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid goal update", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { goalId, ...rest } = parsed.data;
  const store = getDataStore();
  const goal = await store.updateGoal(goalId, rest);
  return NextResponse.json({ goal });
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const goalId = searchParams.get("goalId");
  if (!goalId) {
    return NextResponse.json({ error: "Missing goalId" }, { status: 400 });
  }

  const store = getDataStore();
  await store.deleteGoal(goalId);
  return NextResponse.json({ ok: true });
}
