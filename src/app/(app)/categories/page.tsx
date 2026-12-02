import { requirePage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { MGMT } from "@/lib/nav";
import { CategoriesClient } from "./client";

export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  await requirePage(MGMT);
  const rows = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: true } } },
  });
  const categories = rows.map((c) => ({
    id: c.id, name: c.name, slug: c.slug, icon: c.icon, sortOrder: c.sortOrder,
    productCount: c._count.products, createdAt: c.createdAt.toISOString(),
  }));
  return <CategoriesClient categories={categories} />;
}
