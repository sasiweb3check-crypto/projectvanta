"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isDatabaseConfigured } from "@/lib/db";
import { isSolanaAddress } from "@/lib/solana";
import { addSourceWallet, setSourceActive, updateSourceWallet } from "@/lib/pipeline/wallets";
import { closePaperTrade, openPaperTrade } from "@/lib/pipeline/paper-exec";
import { getPrisma } from "@/lib/db";

const sourceSchema = z.object({
  address: z.string().refine(isSolanaAddress, "Invalid Solana address"),
  label: z.string().min(1).max(80),
  notes: z.string().max(500).optional(),
  tags: z.string().optional(),
});

export async function createSourceAction(formData: FormData) {
  if (!isDatabaseConfigured()) return { error: "DATABASE_URL is not set (Aiven)." };
  const parsed = sourceSchema.safeParse({
    address: String(formData.get("address") ?? ""),
    label: String(formData.get("label") ?? ""),
    notes: String(formData.get("notes") ?? "") || undefined,
    tags: String(formData.get("tags") ?? "") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  try {
    await addSourceWallet({
      address: parsed.data.address,
      label: parsed.data.label,
      notes: parsed.data.notes,
      tags: parsed.data.tags
        ? parsed.data.tags.split(",").map((t) => t.trim()).filter(Boolean)
        : [],
    });
    revalidatePath("/sources");
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to add source" };
  }
}

export async function toggleSourceAction(id: string, isActive: boolean) {
  if (!isDatabaseConfigured()) return { error: "DATABASE_URL is not set (Aiven)." };
  await setSourceActive(id, isActive);
  revalidatePath("/sources");
  return { ok: true };
}

export async function updateSourceAction(formData: FormData) {
  if (!isDatabaseConfigured()) return { error: "DATABASE_URL is not set (Aiven)." };
  const id = String(formData.get("id") ?? "");
  const label = String(formData.get("label") ?? "");
  const notes = String(formData.get("notes") ?? "");
  if (!id || !label) return { error: "Missing fields" };
  await updateSourceWallet(id, { label, notes: notes || null });
  revalidatePath("/sources");
  return { ok: true };
}

export async function openPaperAction(formData: FormData) {
  if (!isDatabaseConfigured()) return { error: "DATABASE_URL is not set (Aiven)." };
  const tokenId = String(formData.get("tokenId") ?? "");
  const sizeUsd = Number(formData.get("sizeUsd") ?? 0);
  const mode = String(formData.get("mode") ?? "PAPER") === "DEGEN" ? "DEGEN" : "PAPER";
  const callId = String(formData.get("callId") ?? "") || undefined;
  if (!tokenId || !Number.isFinite(sizeUsd) || sizeUsd <= 0) {
    return { error: "Invalid paper size" };
  }
  try {
    await openPaperTrade({ tokenId, sizeUsd, mode, callId });
    revalidatePath("/paper");
    revalidatePath("/performance");
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Paper open failed" };
  }
}

export async function closePaperAction(tradeId: string) {
  if (!isDatabaseConfigured()) return { error: "DATABASE_URL is not set (Aiven)." };
  try {
    await closePaperTrade(tradeId);
    revalidatePath("/paper");
    revalidatePath("/performance");
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Paper close failed" };
  }
}

export async function markNotificationReadAction(id: string) {
  if (!isDatabaseConfigured()) return { error: "DATABASE_URL is not set (Aiven)." };
  await getPrisma().notification.update({
    where: { id },
    data: { readAt: new Date() },
  });
  revalidatePath("/");
  return { ok: true };
}
