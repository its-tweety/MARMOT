import { NextResponse } from "next/server";
import { getCurrentUser } from "@/core/auth/session";
import { buildLiveContext } from "@/core/ai/context-builder";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const colonyId = searchParams.get("colonyId");
  const download = searchParams.get("download") === "1";

  const built = await buildLiveContext({ colonyId });

  if (download) {
    return new NextResponse(built.markdown, {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": 'attachment; filename="MARMOT_CONTEXT.md"',
      },
    });
  }

  return NextResponse.json(built);
}
