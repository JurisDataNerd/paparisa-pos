"use server";

import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

export async function globalSearch(q: string) {
  await requireUser();
  const term = q.trim();
  if (term.length < 2) return { products: [], customers: [], orders: [] };
  const [products, customers, orders] = await Promise.all([
    prisma.product.findMany({ where: { OR: [{ name: { contains: term } }, { sku: { contains: term } }] }, take: 5, select: { id: true, name: true, price: true, image: true } }),
    prisma.customer.findMany({ where: { OR: [{ name: { contains: term } }, { phone: { contains: term } }] }, take: 4, select: { id: true, name: true, phone: true } }),
    prisma.order.findMany({ where: { code: { contains: term.toUpperCase() } }, take: 4, orderBy: { createdAt: "desc" }, select: { id: true, code: true, total: true, createdAt: true } }),
  ]);
  return { products, customers, orders };
}
