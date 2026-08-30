/**
 * Background job skeletons (Render cron → POST /api/jobs/:name).
 * Keep this list aligned with the north-star job set. Do not add extra workers.
 */

import { runSourcePoller } from "@/lib/jobs/source-poller";
import { runTokenValidate } from "@/lib/jobs/token-validate";
import { runTopHolders } from "@/lib/jobs/top-holders";
import { runEnrichQueue } from "@/lib/jobs/enrich-queue";
import { runScoreEngine } from "@/lib/jobs/score-engine";
import { runConfluenceDetector } from "@/lib/jobs/confluence";
import { runSnapshotRefresh } from "@/lib/jobs/snapshot-refresh";
import { runQualityRecalc } from "@/lib/jobs/quality-recalc";

export const JOBS = {
  "source-poller": runSourcePoller,
  "token-validate": runTokenValidate,
  "top-holders": runTopHolders,
  "enrich-queue": runEnrichQueue,
  "score-engine": runScoreEngine,
  confluence: runConfluenceDetector,
  "snapshot-refresh": runSnapshotRefresh,
  "quality-recalc": runQualityRecalc,
} as const;

export type JobName = keyof typeof JOBS;
export const JOB_NAMES = Object.keys(JOBS) as JobName[];
