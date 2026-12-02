import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/auth";
import { MGMT } from "@/lib/nav";
import { InventoryClient } from "./client";

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
  await requirePage(MGMT);
  const [products, movements] = await Promise.all([
    prisma.product.findMany({
      where: { trackStock: true },
      orderBy: [{ stock: "asc" }, { name: "asc" }],
      include: { category: { select: { name: true } } },
    }),
    prisma.stockMovement.findMany({
      orderBy: { createdAt: "desc" },
      take: 40,
      include: { product: { select: { name: true } }, user: { select: { name: true } } },
    }),
  ]);
  return (
    <InventoryClient
      products={products.map((p) => ({ id: p.id, name: p.name, sku: p.sku, category: p.category.name, stock: p.stock, lowStockThreshold: p.lowStockThreshold }))}
      movements={movements.map((m) => ({
        id: m.id, productName: m.product.name, type: m.type, quantity: m.quantity,
        note: m.note, userName: m.user?.name ?? "-", createdAt: m.createdAt.toISOString(),
      }))}
    />
  );
}
