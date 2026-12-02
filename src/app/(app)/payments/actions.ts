"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { saveUploadedImage } from "@/lib/storage";

export async function savePaymentSettingsAction(fd: FormData) {
  try {
    await requireUser(["ADMIN"]);
    const payCash = fd.get("payCash") === "true";
    const payQris = fd.get("payQris") === "true";
    const payDebit = fd.get("payDebit") === "true";
    const payTransfer = fd.get("payTransfer") === "true";
    if (!payCash && !payQris && !payDebit && !payTransfer) {
      return { error: "Minimal satu metode pembayaran harus aktif." };
    }

    const entries: [string, string][] = [
      ["payCash", String(payCash)],
      ["payQris", String(payQris)],
      ["payDebit", String(payDebit)],
      ["payTransfer", String(payTransfer)],
      ["qrisMerchantName", String(fd.get("qrisMerchantName") || "").trim() || "Paparisa Coffee"],
      ["bankName", String(fd.get("bankName") || "").trim()],
      ["bankAccountNumber", String(fd.get("bankAccountNumber") || "").trim()],
      ["bankAccountHolder", String(fd.get("bankAccountHolder") || "").trim()],
      ["ewalletProvider", String(fd.get("ewalletProvider") || "").trim()],
      ["ewalletNumber", String(fd.get("ewalletNumber") || "").trim()],
      ["openingCashFloat", String(Math.max(0, Math.round(Number(fd.get("openingCashFloat") || 0))))],
    ];

    const file = fd.get("qrisFile");
    if (file instanceof File && file.size > 0) {
      entries.push(["qrisImage", await saveUploadedImage(file, "qris")]);
    } else if (fd.get("removeQrisImage") === "true") {
      entries.push(["qrisImage", ""]);
    }

    await prisma.$transaction(
      entries.map(([key, value]) => prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } }))
    );
    revalidatePath("/", "layout");
    return { ok: true as const };
  } catch {
    return { error: "Gagal menyimpan pengaturan pembayaran." };
  }
}
