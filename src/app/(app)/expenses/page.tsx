import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/auth";
import { MGMT } from "@/lib/nav";
import { witDayKey } from "@/lib/format";
import { ExpensesClient } from "./client";

export const dynamic = "force-dynamic";

export default async function ExpensesPage() {
  await requirePage(MGMT);
  const expenses = await prisma.expense.findMany({
    orderBy: { date: "desc" },
    include: { user: { select: { name: true } } },
  });
  return (
    <ExpensesClient
      todayKey={witDayKey(new Date())}
      expenses={expenses.map((e) => ({
        id: e.id, title: e.title, category: e.category, amount: e.amount,
        date: e.date.toISOString(), dateKey: witDayKey(e.date),
        note: e.note, userName: e.user?.name ?? "-",
      }))}
    />
  );
}
