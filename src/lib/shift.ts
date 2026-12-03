import { parseWitDay, witDayKey } from "@/lib/format";

export type ShiftId = 1 | 2;

export type ShiftSpec = {
  id: ShiftId;
  code: "SHIFT_1" | "SHIFT_2";
  name: string;
  title: string;
  shortTime: string;
  startHour: number;
  endHour: number;
};

export const SHIFTS: Record<ShiftId, ShiftSpec> = {
  1: {
    id: 1,
    code: "SHIFT_1",
    name: "Shift 1",
    title: "Shift 1 (Pagi / Siang)",
    shortTime: "08:00 - 16:00",
    startHour: 8,
    endHour: 16,
  },
  2: {
    id: 2,
    code: "SHIFT_2",
    name: "Shift 2",
    title: "Shift 2 (Sore / Malam)",
    shortTime: "16:00 - 00:00",
    startHour: 16,
    endHour: 24,
  },
};

export const SHIFT_LIST: ShiftSpec[] = [SHIFTS[1], SHIFTS[2]];

const WIT_OFFSET_MS = 9 * 3600 * 1000;
const HOUR_MS = 3600 * 1000;

export function getWitHour(d = new Date()): number {
  const wit = new Date(d.getTime() + WIT_OFFSET_MS);
  return wit.getUTCHours();
}

/**
 * Returns active shift ID for current WIT hour:
 * - 08:00 - 15:59 -> 1
 * - 16:00 - 23:59 -> 2
 * - 00:00 - 07:59 -> null (outside operational shift hours)
 */
export function detectActiveShiftId(d = new Date()): ShiftId | null {
  const h = getWitHour(d);
  if (h >= 8 && h < 16) return 1;
  if (h >= 16) return 2;
  return null;
}

/** Recommended shift when opening POS (defaults to Shift 1 before 16:00, Shift 2 from 16:00 onward). */
export function recommendedShiftId(d = new Date()): ShiftId {
  return getWitHour(d) >= 16 ? 2 : 1;
}

/** UTC Date bounds [start, end) for a shift on a given WIT calendar day (YYYY-MM-DD). */
export function shiftBounds(dayKey: string, shiftId: ShiftId): { start: Date; end: Date } {
  const dayStart = parseWitDay(dayKey);
  const spec = SHIFTS[shiftId];
  return {
    start: new Date(dayStart.getTime() + spec.startHour * HOUR_MS),
    end: new Date(dayStart.getTime() + spec.endHour * HOUR_MS),
  };
}

/** Operational day bounds [08:00 WIT on dayKey, 00:00 WIT next day) covering Shift 1 + Shift 2. */
export function operationalDayBounds(dayKey: string): { start: Date; end: Date } {
  const dayStart = parseWitDay(dayKey);
  return {
    start: new Date(dayStart.getTime() + 8 * HOUR_MS),
    end: new Date(dayStart.getTime() + 24 * HOUR_MS),
  };
}

export function classifyShiftByDate(d: Date): ShiftId | null {
  return detectActiveShiftId(d);
}

export function shiftSessionKey(dayKey: string, shiftId: ShiftId): string {
  return `shift:${dayKey}:${shiftId}`;
}

export type ShiftSummarySnapshot = {
  grossSales: number;
  discounts: number;
  taxAndService: number;
  netSales: number;
  orderCount: number;
  voidCount: number;
  cashSales: number;
  nonCashSales: number;
  expenses: number;
};

export type ShiftSessionRecord = {
  dayKey: string;
  shiftId: ShiftId;
  status: "OPEN" | "CLOSED";
  openedAt: string;
  openedById: string;
  openedByName: string;
  openingCash: number;
  closedAt?: string;
  closedById?: string;
  closedByName?: string;
  expectedCash?: number;
  actualCash?: number;
  variance?: number;
  closingNote?: string;
  summarySnapshot?: ShiftSummarySnapshot;
};

export function parseShiftSession(raw: string | undefined): ShiftSessionRecord | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as ShiftSessionRecord;
    if (!parsed || (parsed.shiftId !== 1 && parsed.shiftId !== 2)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export type ShiftOrderInput = {
  total: number;
  subtotal: number;
  discount: number;
  tax: number;
  service: number;
  paymentMethod: string;
  status: string;
  cashier?: { name: string } | null;
};

export type ShiftMetrics = {
  grossSales: number;
  discounts: number;
  taxAndService: number;
  netSales: number;
  orderCount: number;
  voidCount: number;
  cashSales: number;
  qrisSales: number;
  debitSales: number;
  transferSales: number;
  nonCashSales: number;
  expensesTotal: number;
  expectedCash: number;
  byMethod: { method: string; count: number; total: number }[];
  cashiers: string[];
};

export function summarizeShift(
  orders: ShiftOrderInput[],
  expensesAmount: number,
  openingCash: number
): ShiftMetrics {
  let grossSales = 0;
  let discounts = 0;
  let taxAndService = 0;
  let netSales = 0;
  let orderCount = 0;
  let voidCount = 0;
  let cashSales = 0;
  let qrisSales = 0;
  let debitSales = 0;
  let transferSales = 0;

  const methodMap: Record<string, { count: number; total: number }> = {};
  const cashierSet = new Set<string>();

  for (const o of orders) {
    if (o.cashier?.name) cashierSet.add(o.cashier.name);
    if (o.status === "VOID") {
      voidCount += 1;
      continue;
    }
    if (o.status !== "PAID") continue;

    orderCount += 1;
    grossSales += o.subtotal;
    discounts += o.discount;
    taxAndService += o.tax + o.service;
    netSales += o.total;

    if (o.paymentMethod === "CASH") cashSales += o.total;
    else if (o.paymentMethod === "QRIS") qrisSales += o.total;
    else if (o.paymentMethod === "DEBIT") debitSales += o.total;
    else if (o.paymentMethod === "TRANSFER") transferSales += o.total;

    methodMap[o.paymentMethod] = {
      count: (methodMap[o.paymentMethod]?.count ?? 0) + 1,
      total: (methodMap[o.paymentMethod]?.total ?? 0) + o.total,
    };
  }

  const nonCashSales = qrisSales + debitSales + transferSales;
  const expectedCash = openingCash + cashSales - expensesAmount;

  return {
    grossSales,
    discounts,
    taxAndService,
    netSales,
    orderCount,
    voidCount,
    cashSales,
    qrisSales,
    debitSales,
    transferSales,
    nonCashSales,
    expensesTotal: expensesAmount,
    expectedCash,
    byMethod: Object.entries(methodMap)
      .map(([method, v]) => ({ method, ...v }))
      .sort((a, b) => b.total - a.total),
    cashiers: [...cashierSet],
  };
}

export function currentShiftDayKey(d = new Date()): string {
  return witDayKey(d);
}
