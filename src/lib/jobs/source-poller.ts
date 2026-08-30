/**
 * Source wallet activity poller — highest priority background job.
 * Source activity discovers tokens, then the rest of the pipeline can run.
 */

import { getPrisma } from "@/lib/db";
import { isHeliusConfigured, extractTokenDeltas, getSignaturesForAddress, getTransaction } from "@/lib/clients/helius";
import { upsertWallet } from "@/lib/pipeline/wallets";
import { discoverToken } from "@/lib/pipeline/tokens";
import { recordAlphaEvent } from "@/lib/pipeline/alpha-events";

export async function runSourcePoller() {
  if (!isHeliusConfigured()) {
    return { skipped: true, reason: "HELIUS_API_KEY missing" };
  }
  const db = getPrisma();
  const sources = await db.sourceWallet.findMany({
    where: { isActive: true },
    include: { wallet: true },
  });

  let events = 0;
  let tokens = 0;
  let errors = 0;

  for (const source of sources) {
    try {
      const sigs = await getSignaturesForAddress(source.wallet.address, 12);
      for (const sig of sigs) {
        if (sig.err) continue;
        const tx = await getTransaction(sig.signature);
        if (!tx) continue;
        const deltas = extractTokenDeltas(tx, source.wallet.address);
        const ts = new Date((sig.blockTime ?? Math.floor(Date.now() / 1000)) * 1000);

        for (const d of deltas) {
          const token = await discoverToken({
            mint: d.mint,
            discoveredByWalletId: source.walletId,
          });
          tokens += 1;
          const eventType = d.delta > 0 ? "SOURCE_BUY" : "SOURCE_SELL";
          const recorded = await recordAlphaEvent({
            tokenId: token.id,
            walletId: source.walletId,
            eventType,
            timestamp: ts,
            isSource: true,
            size: Math.abs(d.delta),
            metadata: { signature: sig.signature, slot: sig.slot },
            externalId: `${sig.signature}:${d.mint}:${eventType}`,
          });
          if (!recorded.created) continue;
          events += 1;
          await upsertWallet(source.wallet.address, ts);

          if (eventType === "SOURCE_BUY") {
            await db.notification.create({
              data: {
                type: "SOURCE_ALERT",
                tokenId: token.id,
                payload: {
                  sourceWalletId: source.id,
                  walletId: source.walletId,
                  label: source.label,
                  signature: sig.signature,
                  mint: d.mint,
                },
              },
            });
          }
        }
      }
    } catch (err) {
      errors += 1;
      console.error("source-poller wallet failed", source.wallet.address, err);
    }
  }

  return { skipped: false, sources: sources.length, events, tokensTouched: tokens, errors };
}
