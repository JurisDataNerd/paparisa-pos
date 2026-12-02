import { prisma } from "@/lib/prisma";
import { getSettings, requirePage } from "@/lib/auth";
import { witDayStart } from "@/lib/format";
import { PaymentsClient } from "./client";

export const dynamic = "force-dynamic";

export default async function PaymentsPage() {
  await requirePage(["ADMIN"]);
  const now = new Date();
  const today = witDayStart(now);
  const monthStart = witDayStart(now, -29);

  const [settings, monthOrders, todayCash, todayExpenses] = await Promise.all([
    getSettings(),
    prisma.order.groupBy({
      by: ["paymentMethod"],
      where: { status: "PAID", createdAt: { gte: monthStart } },
      _sum: { total: true },
      _count: true,
    }),
    prisma.order.aggregate({
      where: { status: "PAID", paymentMethod: "CASH", createdAt: { gte: today } },
      _sum: { total: true },
    }),
    prisma.expense.aggregate({
      where: { date: { gte: today } },
      _sum: { amount: true },
    }),
  ]);

  const byMethod = Object.fromEntries(
    monthOrders.map((m) => [m.paymentMethod, { total: m._sum.total ?? 0, count: m._count }])
  );

  return (
    <PaymentsClient
      settings={settings}
      summary={{
        byMethod,
        todayCashSales: todayCash._sum.total ?? 0,
        todayExpenses: todayExpenses._sum.amount ?? 0,
      }}
    />
  );
}
