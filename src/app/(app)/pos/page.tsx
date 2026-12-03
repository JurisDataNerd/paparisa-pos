import { prisma } from "@/lib/prisma";
import { getSettings, requirePage } from "@/lib/auth";
import { getDayShiftOverview } from "@/lib/shift-server";
import { PosClient } from "./client";

export const dynamic = "force-dynamic";

export default async function PosPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requirePage();
  const { q } = await searchParams;
  const [categories, products, customers, settings] = await Promise.all([
    prisma.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true, slug: true, icon: true } }),
    prisma.product.findMany({
      orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
      select: { id: true, name: true, description: true, price: true, largePrice: true, image: true, categoryId: true, stock: true, trackStock: true, isAvailable: true, hasOptions: true, lowStockThreshold: true },
    }),
    prisma.customer.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, phone: true, points: true } }),
    getSettings(),
  ]);
  const shiftOverview = await getDayShiftOverview(undefined, settings.openingCashFloat);
  return <PosClient categories={categories} products={products} customers={customers} settings={settings} cashier={user} initialQuery={q ?? ""} initialShiftOverview={shiftOverview} />;
}
