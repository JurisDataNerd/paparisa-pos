import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/auth";
import { MGMT } from "@/lib/nav";
import { parseWitDay, witDayKey } from "@/lib/format";
import { ReportsClient } from "./client";

export const dynamic = "force-dynamic";

const MONTHS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ mode?: string; period?: string }> }) {
  await requirePage(MGMT);
  const sp = await searchParams;
  const nowKey = witDayKey(new Date()); // YYYY-MM-DD in WIT
  const mode: "month" | "year" = sp.mode === "year" ? "year" : "month";
  const period = sp.period || (mode === "year" ? nowKey.slice(0, 4) : nowKey.slice(0, 7));

  let start: Date;
  let end: Date;
  const buckets = new Map<string, { label: string; sales: number; orders: number; expenses: number }>();

  if (mode === "year") {
    const year = /^\d{4}$/.test(period) ? Number(period) : Number(nowKey.slice(0, 4));
    start = parseWitDay(`${year}-01-01`);
    end = parseWitDay(`${year + 1}-01-01`);
    for (let m = 1; m <= 12; m++) {
      const k = `${year}-${String(m).padStart(2, "0")}`;
      buckets.set(k, { label: MONTHS_ID[m - 1], sales: 0, orders: 0, expenses: 0 });
    }
  } else {
    const valid = /^\d{4}-\d{2}$/.test(period) ? period : nowKey.slice(0, 7);
    const [y, m] = valid.split("-").map(Number);
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    start = parseWitDay(`${y}-${String(m).padStart(2, "0")}-01`);
    const nextY = m === 12 ? y + 1 : y;
    const nextM = m === 12 ? 1 : m + 1;
    end = parseWitDay(`${nextY}-${String(nextM).padStart(2, "0")}-01`);
    for (let d = 1; d <= daysInMonth; d++) {
      const k = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      buckets.set(k, { label: `${d} ${MONTHS_ID[m - 1]}`, sales: 0, orders: 0, expenses: 0 });
    }
  }

  const [orders, expenses] = await Promise.all([
    prisma.order.findMany({
      where: { status: "PAID", createdAt: { gte: start, lt: end } },
      include: { items: { include: { product: { include: { category: { select: { name: true } } } } } } },
    }),
    prisma.expense.findMany({ where: { date: { gte: start, lt: end } } }),
  ]);

  const byMethod: Record<string, { count: number; total: number }> = {};
  const byCategory: Record<string, { qty: number; total: number }> = {};

  for (const o of orders) {
    const dayKey = witDayKey(o.createdAt);
    const k = mode === "year" ? dayKey.slice(0, 7) : dayKey;
    const b = buckets.get(k);
    if (b) { b.sales += o.total; b.orders += 1; }
    byMethod[o.paymentMethod] = {
      count: (byMethod[o.paymentMethod]?.count ?? 0) + 1,
      total: (byMethod[o.paymentMethod]?.total ?? 0) + o.total,
    };
    for (const it of o.items) {
      const cat = it.product.category.name;
      byCategory[cat] = { qty: (byCategory[cat]?.qty ?? 0) + it.quantity, total: (byCategory[cat]?.total ?? 0) + it.subtotal };
    }
  }

  for (const e of expenses) {
    const dayKey = witDayKey(e.date);
    const k = mode === "year" ? dayKey.slice(0, 7) : dayKey;
    const b = buckets.get(k);
    if (b) b.expenses += e.amount;
  }

  const series = [...buckets.entries()].map(([key, v]) => ({ key, ...v }));
  const currentYear = Number(nowKey.slice(0, 4));
  const years = [currentYear, currentYear - 1, currentYear - 2];

  return (
    <ReportsClient
      mode={mode}
      period={mode === "year" ? period.slice(0, 4) : period.slice(0, 7)}
      years={years}
      series={series}
      byMethod={Object.entries(byMethod).map(([method, v]) => ({ method, ...v })).sort((a, b) => b.total - a.total)}
      byCategory={Object.entries(byCategory).map(([category, v]) => ({ category, ...v })).sort((a, b) => b.total - a.total)}
    />
  );
}
