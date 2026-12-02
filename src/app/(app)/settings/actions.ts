"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

export async function saveSettingsAction(data: {
  storeName: string; address: string; phone: string; taxRate: string; serviceRate: string;
  defaultDiscountRate: string; maxDiscountRate: string; receiptFooter: string;
}) {
  try {
    await requireUser(["ADMIN"]);
    const entries: [string, string][] = [
      ["storeName", data.storeName.trim() || "Paparisa Coffee"],
      ["address", data.address.trim()],
      ["phone", data.phone.trim()],
      ["taxRate", String(Math.max(0, Math.min(100, Number(data.taxRate) || 0)))],
      ["serviceRate", String(Math.max(0, Math.min(100, Number(data.serviceRate) || 0)))],
      ["defaultDiscountRate", String(Math.max(0, Math.min(100, Number(data.defaultDiscountRate) || 0)))],
      ["maxDiscountRate", String(Math.max(0, Math.min(100, Number(data.maxDiscountRate) || 0)))],
      ["receiptFooter", data.receiptFooter.trim()],
    ];
    await prisma.$transaction(entries.map(([key, value]) => prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } })));
    revalidatePath("/", "layout");
    return { ok: true as const };
  } catch {
    return { error: "Gagal menyimpan pengaturan." };
  }
}
