import { NextResponse } from "next/server";
import { pingDatabase } from "@/lib/db";
import { getAppStatus } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  const status = getAppStatus();
  const db = await pingDatabase();
  return NextResponse.json({
    ok: db.ok || !status.databaseConfigured,
    ready: db.ok && status.heliusConfigured,
    db,
    ...status,
  });
}
