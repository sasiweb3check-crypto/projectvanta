/**
 * Top-holder fetch + prioritization.
 * getTokenLargestAccounts first. Deep enrichment ONLY for Priority 2/3.
 * Expand holder coverage later only for tokens that cross activity / score thresholds.
 */

import { getPrisma } from "@/lib/db";
import { getTokenAccountOwners, getTokenLargestAccounts } from "@/lib/clients/helius";
import { observeWallet } from "@/lib/pipeline/wallets";
import { latestSnapshot } from "@/lib/pipeline/tokens";

export async function fetchTopHolders(tokenId: string) {
  const db = getPrisma();
  const token = await db.token.findUnique({ where: { id: tokenId } });
  if (!token) throw new Error("token not found");

  const accounts = await getTokenLargestAccounts(token.mint);
  const owners = await getTokenAccountOwners(accounts.map((a) => a.address));
  const snapshotAt = new Date();
  const snap = await latestSnapshot(tokenId);
  const tokenAgeMinutes = token.createdAt
    ? (Date.now() - token.createdAt.getTime()) / 60_000
    : null;

  const totalUi = accounts.reduce((s, a) => s + (a.uiAmount ?? 0), 0);
  let observed = 0;

  for (let i = 0; i < accounts.length; i++) {
    const acct = accounts[i];
    // Canonical identity is the owner wallet, not the token account.
    const address = owners.get(acct.address) ?? acct.address;
    const sizeUsd =
      snap?.price && acct.uiAmount != null ? acct.uiAmount * snap.price : null;

    const wallet = await observeWallet({
      address,
      tokenId,
      tokenAgeMinutes,
      marketCapUsd: snap?.marketCap ?? null,
      sizeUsd,
      seenAt: snapshotAt,
    });

    await db.holderSnapshot.create({
      data: {
        tokenId,
        walletId: wallet.id,
        balance: acct.amount,
        pct: totalUi > 0 && acct.uiAmount != null ? (acct.uiAmount / totalUi) * 100 : null,
        rank: i + 1,
        snapshotAt,
      },
    });
    observed += 1;
  }

  return { tokenId, observed, snapshotAt };
}
