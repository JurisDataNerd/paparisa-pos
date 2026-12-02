"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/auth";
import { computeTotals, optionLabel, optionSurcharge, type DrinkOpts } from "@/lib/pos";
import { witDayKey, witDayStart } from "@/lib/format";
import type { Receipt } from "@/components/receipt";

export async function placeCustomerOrderAction(input: {
  customerName: string;
  tableNumber: string;
  orderType: "DINE_IN" | "TAKE_AWAY";
  paymentMethod: "QRIS" | "CASH" | "TRANSFER";
  note?: string;
  items: { productId: string; quantity: number; options?: DrinkOpts | null; note?: string }[];
}): Promise<{ ok: true; receipt: Receipt } | { ok: false; error: string }> {
  try {
    if (!input.items?.length) return { ok: false, error: "Keranjang masih kosong." };
    const customerName = input.customerName.trim();
    if (!customerName) return { ok: false, error: "Nama pemesan wajib diisi." };

    const settings = await getSettings();
    const cashier = await prisma.user.findFirst({ where: { active: true }, orderBy: { createdAt: "asc" } });
    if (!cashier) return { ok: false, error: "Kasir tidak tersedia saat ini." };

    const ids = [...new Set(input.items.map((i) => i.productId))];
    const products = await prisma.product.findMany({ where: { id: { in: ids } } });

    const qtyByProduct = new Map<string, number>();
    for (const it of input.items) {
      if (!Number.isInteger(it.quantity) || it.quantity < 1) return { ok: false, error: "Jumlah item tidak valid." };
      qtyByProduct.set(it.productId, (qtyByProduct.get(it.productId) ?? 0) + it.quantity);
    }
    for (const [pid, qty] of qtyByProduct) {
      const p = products.find((x) => x.id === pid);
      if (!p || !p.isAvailable) return { ok: false, error: `${p?.name ?? "Produk"} sedang tidak tersedia.` };
      if (p.trackStock && p.stock < qty) return { ok: false, error: `Stok ${p.name} tersisa ${p.stock}.` };
    }

    const lines = input.items.map((it) => {
      const p = products.find((x) => x.id === it.productId)!;
      const price = p.price + (p.hasOptions ? optionSurcharge(it.options, p.price, p.largePrice) : 0);
      return {
        productId: p.id, name: p.name, price, quantity: it.quantity, subtotal: price * it.quantity,
        options: p.hasOptions && it.options ? optionLabel(it.options) : null,
        note: it.note?.trim().slice(0, 140) || null,
      };
    });

    const subtotal = lines.reduce((a, b) => a + b.subtotal, 0);
    const t = computeTotals(subtotal, "PERCENT", settings.defaultDiscountRate, settings.taxRate, settings.serviceRate);
    const noteParts = [
      `Self-Order: ${customerName}`,
      input.orderType === "DINE_IN" && input.tableNumber.trim() ? `Meja ${input.tableNumber.trim()}` : null,
      input.note?.trim() || null,
    ].filter(Boolean);

    const order = await prisma.$transaction(async (tx) => {
      for (const [pid, qty] of qtyByProduct) {
        const p = products.find((x) => x.id === pid)!;
        if (!p.trackStock) continue;
        const res = await tx.product.updateMany({ where: { id: pid, stock: { gte: qty } }, data: { stock: { decrement: qty } } });
        if (res.count === 0) throw new Error(`Stok ${p.name} tidak cukup.`);
        await tx.stockMovement.create({ data: { productId: pid, type: "SALE", quantity: -qty, note: "Self-Order QR", userId: cashier.id } });
      }

      const todayCount = await tx.order.count({ where: { createdAt: { gte: witDayStart() } } });
      const ymd = witDayKey(new Date()).slice(2).replace(/-/g, "");
      let code = `PPR-${ymd}-${String(todayCount + 1).padStart(4, "0")}`;
      if (await tx.order.findUnique({ where: { code } })) code = `${code}-${Date.now().toString(36).slice(-3).toUpperCase()}`;

      return tx.order.create({
        data: {
          code, cashierId: cashier.id, orderType: input.orderType === "TAKE_AWAY" ? "TAKE_AWAY" : "DINE_IN",
          subtotal: t.subtotal, discount: t.discount, tax: t.tax, service: t.service, total: t.total,
          paymentMethod: input.paymentMethod, amountPaid: t.total, change: 0,
          note: noteParts.join(" · "),
          items: { create: lines },
        },
      });
    });

    revalidatePath("/", "layout");
    return {
      ok: true,
      receipt: {
        code: order.code, createdAt: order.createdAt.toISOString(), cashier: "Self-Order QR",
        customer: customerName + (input.tableNumber.trim() ? ` (Meja ${input.tableNumber.trim()})` : ""),
        orderType: order.orderType,
        items: lines.map(({ name, quantity, price, subtotal, options, note }) => ({ name, quantity, price, subtotal, options, note })),
        subtotal: order.subtotal, discount: order.discount, tax: order.tax, service: order.service, total: order.total,
        paymentMethod: order.paymentMethod, amountPaid: order.amountPaid, change: 0, note: order.note,
      },
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal memproses pesanan." };
  }
}
