import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/auth";
import { getApiUser } from "@/lib/mobile-auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await getApiUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [categories, products, customers, settings] = await Promise.all([
    prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, slug: true, icon: true, sortOrder: true },
    }),
    prisma.product.findMany({
      orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
      select: {
        id: true, name: true, sku: true, description: true, price: true, largePrice: true, image: true,
        categoryId: true, stock: true, lowStockThreshold: true, trackStock: true,
        isAvailable: true, hasOptions: true,
      },
    }),
    prisma.customer.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, phone: true, points: true },
    }),
    getSettings(),
  ]);

  return NextResponse.json({
    syncedAt: new Date().toISOString(),
    categories,
    products,
    customers,
    settings,
  });
}
