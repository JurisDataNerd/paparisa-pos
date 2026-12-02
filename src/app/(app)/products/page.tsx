import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/auth";
import { MGMT } from "@/lib/nav";
import { ProductsClient } from "./client";

export const dynamic = "force-dynamic";

export default async function ProductsPage() {
  await requirePage(MGMT);
  const [products, categories] = await Promise.all([
    prisma.product.findMany({
      orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
      include: { category: { select: { id: true, name: true } } },
    }),
    prisma.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
  ]);
  return (
    <ProductsClient
      categories={categories}
      products={products.map((p) => ({
        id: p.id, name: p.name, sku: p.sku, description: p.description, price: p.price, largePrice: p.largePrice, cost: p.cost,
        image: p.image, categoryId: p.categoryId, categoryName: p.category.name,
        stock: p.stock, lowStockThreshold: p.lowStockThreshold, trackStock: p.trackStock,
        isAvailable: p.isAvailable, hasOptions: p.hasOptions,
      }))}
    />
  );
}
