import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/auth";
import { MenuClient } from "./client";

export const dynamic = "force-dynamic";

export default async function PublicMenuPage() {
  const [categories, products, settings] = await Promise.all([
    prisma.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true, slug: true, icon: true } }),
    prisma.product.findMany({
      where: { isAvailable: true },
      orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
      select: { id: true, name: true, description: true, price: true, largePrice: true, image: true, categoryId: true, stock: true, trackStock: true, isAvailable: true, hasOptions: true },
    }),
    getSettings(),
  ]);
  return <MenuClient categories={categories} products={products} settings={settings} />;
}
