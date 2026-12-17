import { NextResponse } from "next/server";
import { getCurrentUser } from "@/core/auth/session";
import { getSftpStatusSummary } from "@/core/sftp/readonly-client";
import { testCampfireSftpConnection } from "@/core/sftp/campfire-sync";

export const maxDuration = 30;

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(getSftpStatusSummary());
}

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const status = getSftpStatusSummary();
  if (!status.configured) {
    return NextResponse.json(
      {
        error:
          "Campfire SFTP is not configured. Set SFTP_HOST, SFTP_USERNAME, and SFTP_PASSWORD in .env.local or Vercel Environment Variables.",
      },
      { status: 503 }
    );
  }

  try {
    const result = await testCampfireSftpConnection();
    return NextResponse.json({
      ...status,
      ...result,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `SFTP connection test failed: ${err.message}`
            : "SFTP connection test failed.",
      },
      { status: 502 }
    );
  }
}
