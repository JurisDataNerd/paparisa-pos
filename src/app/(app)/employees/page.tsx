import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/auth";
import { EmployeesClient } from "./client";

export const dynamic = "force-dynamic";

export default async function EmployeesPage() {
  const me = await requirePage(["ADMIN"]);
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { orders: true } } },
  });
  return (
    <EmployeesClient
      currentUserId={me.id}
      employees={users.map((u) => ({
        id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role,
        active: u.active, orderCount: u._count.orders, createdAt: u.createdAt.toISOString(),
      }))}
    />
  );
}
