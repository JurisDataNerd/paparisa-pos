import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getApiUser } from "@/lib/mobile-auth";

type OfflineOrderItem = {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  options?: string | null;
  note?: string | null;
  subtotal: number;
};

type OfflineOrderPayload = {
  code: string;
  customerId?: string | null;
  guestName?: string | null;
  orderType?: string;
  subtotal: number;
  discount?: number;
  tax?: number;
  service?: number;
  total: number;
  paymentMethod: string;
  amountPaid: number;
  change?: number;
  note?: string | null;
  createdAt?: string;
  items: OfflineOrderItem[];
};

export async function POST(req: Request) {
  const user = await getApiUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const orders: OfflineOrderPayload[] = Array.isArray(body.orders) ? body.orders : [];
    if (!orders.length) return NextResponse.json({ syncedCodes: [], skippedCodes: [], errors: [] });

    const syncedCodes: string[] = [];
    const skippedCodes: string[] = [];
    const errors: { code: string; error: string }[] = [];

    for (const o of orders) {
      if (!o.code || !Array.isArray(o.items) || o.items.length === 0) {
        errors.push({ code: o.code || "UNKNOWN", error: "Data order tidak lengkap." });
        continue;
      }

      // Idempotency check: skip if this offline order code was already synced
      const existing = await prisma.order.findUnique({ where: { code: o.code }, select: { id: true } });
      if (existing) {
        skippedCodes.push(o.code);
        continue;
      }

      try {
        await prisma.$transaction(async (tx) => {
          const validItems: OfflineOrderItem[] = [];
          for (const it of o.items) {
            const p = await tx.product.findUnique({ where: { id: it.productId } });
            if (!p) continue;
            validItems.push(it);
            if (p.trackStock) {
              const nextStock = Math.max(0, p.stock - it.quantity);
              await tx.product.update({ where: { id: p.id }, data: { stock: nextStock } });
              await tx.stockMovement.create({
                data: { productId: p.id, type: "SALE", quantity: -it.quantity, note: `Sync Offline ${o.code}`, userId: user.id },
              });
            }
          }

          if (!validItems.length) throw new Error("Tidak ada produk valid pada order.");

          const validCustomer = o.customerId
            ? await tx.customer.findUnique({ where: { id: o.customerId }, select: { id: true, name: true } })
            : null;
          const guestName = o.guestName?.trim().slice(0, 80) || "";
          const combinedNote = [
            guestName && (!validCustomer || guestName !== validCustomer.name) ? `Atas nama: ${guestName}` : null,
            o.note?.trim() || null,
          ].filter(Boolean).join(" · ") || null;

          const totalRounded = Math.round(o.total);
          await tx.order.create({
            data: {
              code: o.code,
              cashierId: user.id,
              customerId: validCustomer?.id ?? null,
              orderType: o.orderType === "TAKE_AWAY" ? "TAKE_AWAY" : "DINE_IN",
              subtotal: Math.round(o.subtotal),
              discount: Math.round(o.discount || 0),
              tax: Math.round(o.tax || 0),
              service: Math.round(o.service || 0),
              total: totalRounded,
              paymentMethod: o.paymentMethod || "CASH",
              amountPaid: Math.round(o.amountPaid || totalRounded),
              change: Math.round(o.change || 0),
              note: combinedNote,
              createdAt: o.createdAt ? new Date(o.createdAt) : new Date(),
              items: {
                create: validItems.map((it) => ({
                  productId: it.productId,
                  name: it.name,
                  price: Math.round(it.price),
                  quantity: it.quantity,
                  options: it.options || null,
                  note: it.note || null,
                  subtotal: Math.round(it.subtotal),
                })),
              },
            },
          });
          if (validCustomer) {
            await tx.customer.update({
              where: { id: validCustomer.id },
              data: { points: { increment: Math.floor(totalRounded / 10000) } },
            });
          }
        });

        syncedCodes.push(o.code);
      } catch (e) {
        errors.push({ code: o.code, error: e instanceof Error ? e.message : "Gagal menyimpan order." });
      }
    }

    if (syncedCodes.length > 0) revalidatePath("/", "layout");
    return NextResponse.json({ syncedCodes, skippedCodes, errors });
  } catch {
    return NextResponse.json({ error: "Payload sinkronisasi tidak valid." }, { status: 400 });
  }
}
