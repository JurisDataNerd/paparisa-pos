import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/auth";
import { CustomersClient } from "./client";

export const dynamic = "force-dynamic";

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requirePage();
  const { q } = await searchParams;
  const customers = await prisma.customer.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      orders: {
        where: { status: "PAID" },
        orderBy: { createdAt: "desc" },
        select: { id: true, code: true, total: true, createdAt: true },
      },
    },
  });

  return (
    <CustomersClient
      initialQuery={q ?? ""}
      canDelete={user.role === "ADMIN" || user.role === "MANAGER"}
      customers={customers.map((c) => ({
        id: c.id, name: c.name, phone: c.phone, email: c.email, points: c.points, notes: c.notes,
        createdAt: c.createdAt.toISOString(),
        orderCount: c.orders.length,
        totalSpent: c.orders.reduce((a, b) => a + b.total, 0),
        recentOrders: c.orders.slice(0, 10).map((o) => ({ id: o.id, code: o.code, total: o.total, createdAt: o.createdAt.toISOString() })),
      }))}
    />
  );
}
