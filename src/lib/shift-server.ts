import { prisma } from "@/lib/prisma";
import {
  classifyShiftByDate,
  currentShiftDayKey,
  detectActiveShiftId,
  operationalDayBounds,
  parseShiftSession,
  recommendedShiftId,
  SHIFT_LIST,
  shiftSessionKey,
  summarizeShift,
  type ShiftId,
  type ShiftMetrics,
  type ShiftOrderInput,
  type ShiftSessionRecord,
} from "@/lib/shift";

export type ShiftSnapshotView = {
  shiftId: ShiftId;
  name: string;
  title: string;
  shortTime: string;
  dayKey: string;
  isCurrentTime: boolean;
  session: ShiftSessionRecord | null;
  openingCash: number;
  metrics: ShiftMetrics;
};

export type TodayShiftsOverview = {
  dayKey: string;
  activeShiftId: ShiftId | null;
  recommendedShiftId: ShiftId;
  defaultOpeningCash: number;
  shifts: Record<ShiftId, ShiftSnapshotView>;
};

export type DayShiftOrder = ShiftOrderInput & {
  createdAt: Date;
};

export type DayShiftExpense = {
  amount: number;
  date: Date;
};

export function buildDayShiftOverview({
  dayKey,
  defaultOpeningCash,
  sessionRows,
  orders,
  expenses,
}: {
  dayKey: string;
  defaultOpeningCash: number;
  sessionRows: { key: string; value: string }[];
  orders: DayShiftOrder[];
  expenses: DayShiftExpense[];
}): TodayShiftsOverview {
  const sessionMap = new Map(sessionRows.map((r) => [r.key, parseShiftSession(r.value)]));
  const now = new Date();
  const activeId = dayKey === currentShiftDayKey(now) ? detectActiveShiftId(now) : null;

  const ordersByShift: Record<ShiftId, DayShiftOrder[]> = { 1: [], 2: [] };
  for (const o of orders) {
    const sid = classifyShiftByDate(o.createdAt);
    if (sid) ordersByShift[sid].push(o);
  }

  const expensesByShift: Record<ShiftId, number> = { 1: 0, 2: 0 };
  for (const e of expenses) {
    const sid = classifyShiftByDate(e.date);
    if (sid) expensesByShift[sid] += e.amount;
  }

  const shifts = {} as Record<ShiftId, ShiftSnapshotView>;
  for (const spec of SHIFT_LIST) {
    const session = sessionMap.get(shiftSessionKey(dayKey, spec.id)) ?? null;
    const openingCash = session?.openingCash ?? defaultOpeningCash;
    const metrics = summarizeShift(ordersByShift[spec.id], expensesByShift[spec.id], openingCash);

    shifts[spec.id] = {
      shiftId: spec.id,
      name: spec.name,
      title: spec.title,
      shortTime: spec.shortTime,
      dayKey,
      isCurrentTime: activeId === spec.id,
      session,
      openingCash,
      metrics,
    };
  }

  return {
    dayKey,
    activeShiftId: activeId,
    recommendedShiftId: recommendedShiftId(now),
    defaultOpeningCash,
    shifts,
  };
}

export async function getDayShiftOverview(
  dayKey = currentShiftDayKey(),
  knownOpeningCash?: number
): Promise<TodayShiftsOverview> {
  const shiftKeys = SHIFT_LIST.map((s) => shiftSessionKey(dayKey, s.id));
  const settingKeys = knownOpeningCash === undefined ? ["openingCashFloat", ...shiftKeys] : shiftKeys;
  const { start, end } = operationalDayBounds(dayKey);

  // Run with at most 3 queries total instead of 7 to avoid connection pool contention
  const [settingRows, orders, expenses] = await Promise.all([
    prisma.setting.findMany({ where: { key: { in: settingKeys } } }),
    prisma.order.findMany({
      where: { createdAt: { gte: start, lt: end } },
      select: {
        createdAt: true,
        total: true,
        subtotal: true,
        discount: true,
        tax: true,
        service: true,
        paymentMethod: true,
        status: true,
        cashier: { select: { name: true } },
      },
    }),
    prisma.expense.findMany({
      where: { date: { gte: start, lt: end } },
      select: { amount: true, date: true },
    }),
  ]);

  const floatRow = settingRows.find((r) => r.key === "openingCashFloat");
  const defaultOpeningCash =
    knownOpeningCash !== undefined ? knownOpeningCash : Number(floatRow?.value ?? 500000);

  return buildDayShiftOverview({
    dayKey,
    defaultOpeningCash,
    sessionRows: settingRows,
    orders,
    expenses,
  });
}
