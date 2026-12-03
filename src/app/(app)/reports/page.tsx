import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/auth";
import { MGMT } from "@/lib/nav";
import { parseWitDay, witDayKey } from "@/lib/format";
import {
  classifyShiftByDate,
  getWitHour,
  operationalDayBounds,
  SHIFT_LIST,
  shiftSessionKey,
} from "@/lib/shift";
import { buildDayShiftOverview } from "@/lib/shift-server";
import { ReportsClient } from "./client";

export const dynamic = "force-dynamic";

const MONTHS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; period?: string; date?: string; shift?: string }>;
}) {
  await requirePage(MGMT);
  const sp = await searchParams;
  const nowKey = witDayKey(new Date()); // YYYY-MM-DD in WIT
  const mode: "shift" | "month" | "year" =
    sp.mode === "year" ? "year" : sp.mode === "month" ? "month" : "shift";

  const selectedDate = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date! : nowKey;
  const selectedShift: "all" | "1" | "2" =
    sp.shift === "1" ? "1" : sp.shift === "2" ? "2" : "all";

  if (mode === "shift") {
    const { start, end } = operationalDayBounds(selectedDate);
    const shiftKeys = SHIFT_LIST.map((s) => shiftSessionKey(selectedDate, s.id));

    const [settingRows, allOrders, allExpenses] = await Promise.all([
      prisma.setting.findMany({ where: { key: { in: ["openingCashFloat", ...shiftKeys] } } }),
      prisma.order.findMany({
        where: { createdAt: { gte: start, lt: end } },
        include: {
          cashier: { select: { name: true } },
          items: { include: { product: { include: { category: { select: { name: true } } } } } },
        },
      }),
      prisma.expense.findMany({ where: { date: { gte: start, lt: end } } }),
    ]);

    const floatRow = settingRows.find((r) => r.key === "openingCashFloat");
    const shiftOverview = buildDayShiftOverview({
      dayKey: selectedDate,
      defaultOpeningCash: Number(floatRow?.value ?? 500000),
      sessionRows: settingRows,
      orders: allOrders,
      expenses: allExpenses,
    });

    const matchesShift = (d: Date) => {
      if (selectedShift === "all") return true;
      return String(classifyShiftByDate(d)) === selectedShift;
    };

    const startHour = selectedShift === "2" ? 16 : 8;
    const endHour = selectedShift === "1" ? 16 : 24;
    const buckets = new Map<string, { label: string; sales: number; orders: number; expenses: number }>();
    for (let h = startHour; h < endHour; h++) {
      const k = String(h).padStart(2, "0");
      buckets.set(k, { label: `${k}:00`, sales: 0, orders: 0, expenses: 0 });
    }

    const byMethod: Record<string, { count: number; total: number }> = {};
    const byCategory: Record<string, { qty: number; total: number }> = {};
    const byProduct: Record<string, { name: string; qty: number; total: number }> = {};

    for (const o of allOrders) {
      if (o.status !== "PAID" || !matchesShift(o.createdAt)) continue;
      const h = String(getWitHour(o.createdAt)).padStart(2, "0");
      const b = buckets.get(h);
      if (b) {
        b.sales += o.total;
        b.orders += 1;
      }
      byMethod[o.paymentMethod] = {
        count: (byMethod[o.paymentMethod]?.count ?? 0) + 1,
        total: (byMethod[o.paymentMethod]?.total ?? 0) + o.total,
      };
      for (const it of o.items) {
        const cat = it.product.category.name;
        byCategory[cat] = {
          qty: (byCategory[cat]?.qty ?? 0) + it.quantity,
          total: (byCategory[cat]?.total ?? 0) + it.subtotal,
        };
        byProduct[it.productId] = {
          name: it.name,
          qty: (byProduct[it.productId]?.qty ?? 0) + it.quantity,
          total: (byProduct[it.productId]?.total ?? 0) + it.subtotal,
        };
      }
    }

    for (const e of allExpenses) {
      if (!matchesShift(e.date)) continue;
      const h = String(getWitHour(e.date)).padStart(2, "0");
      const b = buckets.get(h);
      if (b) b.expenses += e.amount;
    }

    const currentYear = Number(nowKey.slice(0, 4));
    return (
      <ReportsClient
        mode="shift"
        period={nowKey.slice(0, 7)}
        years={[currentYear, currentYear - 1, currentYear - 2]}
        series={[...buckets.entries()].map(([key, v]) => ({ key, ...v }))}
        byMethod={Object.entries(byMethod)
          .map(([method, v]) => ({ method, ...v }))
          .sort((a, b) => b.total - a.total)}
        byCategory={Object.entries(byCategory)
          .map(([category, v]) => ({ category, ...v }))
          .sort((a, b) => b.total - a.total)}
        selectedDate={selectedDate}
        selectedShift={selectedShift}
        shiftOverview={shiftOverview}
        topProducts={Object.values(byProduct)
          .sort((a, b) => b.qty - a.qty)
          .slice(0, 8)}
      />
    );
  }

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
  const shiftComparison = {
    shift1: { sales: 0, orders: 0 },
    shift2: { sales: 0, orders: 0 },
    other: { sales: 0, orders: 0 },
  };

  for (const o of orders) {
    const dayKey = witDayKey(o.createdAt);
    const k = mode === "year" ? dayKey.slice(0, 7) : dayKey;
    const b = buckets.get(k);
    if (b) { b.sales += o.total; b.orders += 1; }
    const sId = classifyShiftByDate(o.createdAt);
    if (sId === 1) {
      shiftComparison.shift1.sales += o.total;
      shiftComparison.shift1.orders += 1;
    } else if (sId === 2) {
      shiftComparison.shift2.sales += o.total;
      shiftComparison.shift2.orders += 1;
    } else {
      shiftComparison.other.sales += o.total;
      shiftComparison.other.orders += 1;
    }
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
      selectedDate={selectedDate}
      selectedShift={selectedShift}
      shiftComparison={shiftComparison}
    />
  );
}
