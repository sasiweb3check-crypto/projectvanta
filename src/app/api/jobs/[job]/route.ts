import { NextResponse } from "next/server";
import { cronSecret } from "@/lib/env";
import { isDatabaseConfigured } from "@/lib/db";
import { JOBS, JOB_NAMES, type JobName } from "@/lib/jobs";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(req: Request): boolean {
  const secret = cronSecret();
  if (!secret) return process.env.NODE_ENV !== "production";
  const header = req.headers.get("authorization") ?? "";
  return header === `Bearer ${secret}`;
}

export async function POST(req: Request, ctx: { params: Promise<{ job: string }> }) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "DATABASE_URL missing" }, { status: 503 });
  }
  const { job } = await ctx.params;
  if (!(job in JOBS)) {
    return NextResponse.json({ error: "unknown job", jobs: JOB_NAMES }, { status: 404 });
  }
  const started = Date.now();
  const result = await JOBS[job as JobName]();
  return NextResponse.json({ job, ms: Date.now() - started, result });
}
