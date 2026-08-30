/**
 * Runtime capability flags. Missing keys degrade gracefully — jobs no-op instead of crashing.
 * Aiven DATABASE_URL and HELIUS_API_KEY are the two access items required for live deploy.
 */

export type AppStatus = {
  databaseConfigured: boolean;
  heliusConfigured: boolean;
  cronConfigured: boolean;
  missing: string[];
};

export function getAppStatus(): AppStatus {
  const missing: string[] = [];
  const databaseConfigured = Boolean(process.env.DATABASE_URL);
  const heliusConfigured = Boolean(process.env.HELIUS_API_KEY || process.env.HELIUS_RPC_URL);
  const cronConfigured = Boolean(process.env.CRON_SECRET);
  if (!databaseConfigured) missing.push("DATABASE_URL");
  if (!heliusConfigured) missing.push("HELIUS_API_KEY");
  if (!cronConfigured) missing.push("CRON_SECRET");
  return { databaseConfigured, heliusConfigured, cronConfigured, missing };
}

export function heliusRpcUrl(): string | null {
  if (process.env.HELIUS_RPC_URL) return process.env.HELIUS_RPC_URL;
  if (process.env.HELIUS_API_KEY) {
    return `https://mainnet.helius-rpc.com/?api-key=${process.env.HELIUS_API_KEY}`;
  }
  return null;
}

export function cronSecret(): string | null {
  return process.env.CRON_SECRET || null;
}
