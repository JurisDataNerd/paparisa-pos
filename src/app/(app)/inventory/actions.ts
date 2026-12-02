"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { MGMT } from "@/lib/nav";

export async function adjustStockAction(data: { productId: string; type: "IN" | "OUT" | "ADJUST"; quantity: number; note: string }) {
  try {
    const user = await requireUser(MGMT);
    const p = await prisma.product.findUnique({ where: { id: data.productId } });
    if (!p) return { error: "Produk tidak ditemukan." };
    const qty = Math.round(Number(data.quantity));
    if (isNaN(qty) || qty < 0) return { error: "Jumlah tidak valid." };

    let nextStock = p.stock;
    let delta = 0;
    if (data.type === "IN") { nextStock = p.stock + qty; delta = qty; }
    else if (data.type === "OUT") { nextStock = Math.max(0, p.stock - qty); delta = nextStock - p.stock; }
    else { nextStock = qty; delta = qty - p.stock; }

    await prisma.$transaction([
      prisma.product.update({ where: { id: p.id }, data: { stock: nextStock } }),
      prisma.stockMovement.create({ data: { productId: p.id, type: data.type, quantity: delta, note: data.note.trim() || null, userId: user.id } }),
    ]);
    revalidatePath("/", "layout");
    return { ok: true as const };
  } catch {
    return { error: "Gagal memperbarui stok." };
  }
}
