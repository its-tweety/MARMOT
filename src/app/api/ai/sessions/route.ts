import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/core/auth/session";
import { getDataStore } from "@/core/storage";

const createSessionSchema = z.object({
  colonyId: z.string().nullable().optional(),
  title: z.string().max(120).optional(),
});

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const store = getDataStore();
  const workspace = await store.getOrCreateWorkspace(user);
  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get("sessionId");

  if (sessionId) {
    const messages = await store.getChatMessages(sessionId);
    return NextResponse.json({ messages });
  }

  const sessions = await store.listChatSessions(workspace.id);
  return NextResponse.json({ sessions });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const parsed = createSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid session payload" }, { status: 400 });
  }

  const store = getDataStore();
  const workspace = await store.getOrCreateWorkspace(user);
  const session = await store.createChatSession({
    workspaceId: workspace.id,
    colonyId: parsed.data.colonyId ?? null,
    title: parsed.data.title || "New Consultation",
    createdByEmail: user.email,
  });

  return NextResponse.json({ session }, { status: 201 });
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get("sessionId");
  if (!sessionId) {
    return NextResponse.json({ error: "Missing sessionId" }, { status: 400 });
  }

  const store = getDataStore();
  await store.deleteChatSession(sessionId);
  return NextResponse.json({ ok: true });
}
