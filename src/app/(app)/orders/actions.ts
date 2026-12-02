"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSettings, requireUser } from "@/lib/auth";
import { MGMT } from "@/lib/nav";
import { computeTotals } from "@/lib/pos";

export async function voidOrderAction(id: string, reason: string) {
  try {
    const user = await requireUser(MGMT);
    const cleanReason = reason.trim();
    if (!cleanReason) return { error: "Alasan pembatalan wajib diisi." };

    const order = await prisma.order.findUnique({
      where: { id },
      include: { items: { include: { product: true } } },
    });
    if (!order) return { error: "Order tidak ditemukan." };
    if (order.status === "VOID") return { error: "Order sudah dibatalkan." };

    const auditLine = `[VOID: ${cleanReason} · oleh ${user.name}]`;
    const nextNote = order.note ? `${order.note} | ${auditLine}` : auditLine;

    await prisma.$transaction(async (tx) => {
      await tx.order.update({ where: { id }, data: { status: "VOID", note: nextNote } });
      for (const it of order.items) {
        if (it.product.trackStock) {
          await tx.product.update({ where: { id: it.productId }, data: { stock: { increment: it.quantity } } });
          await tx.stockMovement.create({
            data: { productId: it.productId, type: "VOID", quantity: it.quantity, note: `Void ${order.code}: ${cleanReason}`, userId: user.id },
          });
        }
      }
      if (order.customerId) {
        const pts = Math.floor(order.total / 10000);
        if (pts > 0) {
          const c = await tx.customer.findUnique({ where: { id: order.customerId } });
          if (c) {
            await tx.customer.update({ where: { id: c.id }, data: { points: Math.max(0, c.points - pts) } });
          }
        }
      }
    });

    revalidatePath("/", "layout");
    return { ok: true as const };
  } catch {
    return { error: "Gagal membatalkan order." };
  }
}

export async function editOrderAction(input: {
  orderId: string;
  reason: string;
  orderType: "DINE_IN" | "TAKE_AWAY";
  paymentMethod: string;
  items: { productId: string; quantity: number; size?: "Regular" | "Large"; note?: string }[];
}) {
  try {
    const user = await requireUser();
    const cleanReason = input.reason.trim();
    if (!cleanReason) return { error: "Alasan perubahan pesanan wajib diisi." };
    if (!input.items?.length) return { error: "Pesanan minimal harus memiliki 1 item. Gunakan Cancel/Void jika ingin membatalkan seluruh pesanan." };

    const [order, settings] = await Promise.all([
      prisma.order.findUnique({ where: { id: input.orderId }, include: { items: { include: { product: true } } } }),
      getSettings(),
    ]);
    if (!order) return { error: "Order tidak ditemukan." };
    if (order.status === "VOID") return { error: "Order yang sudah dibatalkan tidak dapat diubah." };

    const newIds = [...new Set(input.items.map((i) => i.productId))];
    const products = await prisma.product.findMany({ where: { id: { in: newIds } } });

    // Compute net stock delta per product: (oldQty - newQty). Negative means we need more stock.
    const oldQtyMap = new Map<string, number>();
    for (const it of order.items) {
      oldQtyMap.set(it.productId, (oldQtyMap.get(it.productId) ?? 0) + it.quantity);
    }
    const newQtyMap = new Map<string, number>();
    for (const it of input.items) {
      if (!Number.isInteger(it.quantity) || it.quantity < 1) return { error: "Jumlah item tidak valid." };
      newQtyMap.set(it.productId, (newQtyMap.get(it.productId) ?? 0) + it.quantity);
    }

    // Validate stock availability for any net increases
    for (const [pid, newQty] of newQtyMap) {
      const p = products.find((x) => x.id === pid);
      if (!p) return { error: "Produk tidak ditemukan." };
      const needMore = newQty - (oldQtyMap.get(pid) ?? 0);
      if (needMore > 0 && p.trackStock && p.stock < needMore) {
        return { error: `Stok ${p.name} tidak mencukupi (tersisa ${p.stock}).` };
      }
    }

    const nextLines = input.items.map((it) => {
      const p = products.find((x) => x.id === it.productId)!;
      const isLarge = p.hasOptions && it.size === "Large";
      const unitPrice = isLarge ? (p.largePrice ?? p.price + 5000) : p.price;
      return {
        productId: p.id,
        name: p.name,
        price: unitPrice,
        quantity: it.quantity,
        options: p.hasOptions ? (isLarge ? "Large" : "Regular") : null,
        note: it.note?.trim().slice(0, 140) || null,
        subtotal: unitPrice * it.quantity,
      };
    });

    const subtotal = nextLines.reduce((a, b) => a + b.subtotal, 0);
    const t = computeTotals(subtotal, "AMOUNT", Math.min(order.discount, subtotal), settings.taxRate, settings.serviceRate);
    const diff = t.total - order.total;
    const auditLine = `[EDIT: ${cleanReason} (${diff >= 0 ? "+" : ""}Rp${diff}) · oleh ${user.name}]`;
    const nextNote = order.note ? `${order.note} | ${auditLine}` : auditLine;

    await prisma.$transaction(async (tx) => {
      // Adjust stocks for all affected products
      const allPids = new Set([...oldQtyMap.keys(), ...newQtyMap.keys()]);
      for (const pid of allPids) {
        const delta = (oldQtyMap.get(pid) ?? 0) - (newQtyMap.get(pid) ?? 0); // + restore, - deduct
        if (delta === 0) continue;
        const prod = await tx.product.findUnique({ where: { id: pid } });
        if (!prod?.trackStock) continue;
        await tx.product.update({ where: { id: pid }, data: { stock: Math.max(0, prod.stock + delta) } });
        await tx.stockMovement.create({
          data: { productId: pid, type: "ADJUST", quantity: delta, note: `Ganti menu ${order.code}: ${cleanReason}`, userId: user.id },
        });
      }

      await tx.orderItem.deleteMany({ where: { orderId: order.id } });
      await tx.order.update({
        where: { id: order.id },
        data: {
          orderType: input.orderType === "TAKE_AWAY" ? "TAKE_AWAY" : "DINE_IN",
          paymentMethod: input.paymentMethod || order.paymentMethod,
          subtotal: t.subtotal,
          discount: t.discount,
          service: t.service,
          tax: t.tax,
          total: t.total,
          amountPaid: t.total,
          change: 0,
          note: nextNote,
          items: { create: nextLines },
        },
      });
    });

    revalidatePath("/", "layout");
    return { ok: true as const, diff, newTotal: t.total };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Gagal mengubah pesanan." };
  }
}
