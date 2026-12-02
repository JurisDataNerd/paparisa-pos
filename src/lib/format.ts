export const TZ = "Asia/Jayapura"; // WIT, UTC+9
const WIT_OFFSET = 9 * 3600 * 1000;

export const rupiah = (n: number) => {
  const rounded = Math.round(n);
  const abs = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(Math.abs(rounded));
  return (rounded < 0 ? "-Rp" : "Rp") + abs;
};

export const compactRupiah = (n: number) => {
  if (Math.abs(n) >= 1_000_000) return "Rp" + (n / 1_000_000).toFixed(n >= 10_000_000 ? 1 : 2).replace(".", ",") + " jt";
  if (Math.abs(n) >= 1_000) return "Rp" + Math.round(n / 1000) + "rb";
  return rupiah(n);
};

export const fmtDate = (d: Date | string, opts: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short", year: "numeric" }) =>
  new Intl.DateTimeFormat("id-ID", { timeZone: TZ, ...opts }).format(new Date(d));

export const fmtDateTime = (d: Date | string) =>
  new Intl.DateTimeFormat("id-ID", { timeZone: TZ, day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(d)) + " WIT";

export const fmtTime = (d: Date | string) =>
  new Intl.DateTimeFormat("id-ID", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(d));

/** Start of the WIT calendar day containing `d`, offset by `addDays`, as a UTC Date. */
export function witDayStart(d = new Date(), addDays = 0) {
  const w = new Date(d.getTime() + WIT_OFFSET);
  return new Date(Date.UTC(w.getUTCFullYear(), w.getUTCMonth(), w.getUTCDate() + addDays) - WIT_OFFSET);
}

/** YYYY-MM-DD key of the WIT day for a date */
export const witDayKey = (d: Date) => new Date(d.getTime() + WIT_OFFSET).toISOString().slice(0, 10);

/** Parse a YYYY-MM-DD (WIT) into the UTC instant of that WIT midnight */
export const parseWitDay = (s: string) => new Date(Date.parse(s + "T00:00:00Z") - WIT_OFFSET);

export const pctChange = (cur: number, prev: number) => (prev === 0 ? (cur > 0 ? 100 : 0) : ((cur - prev) / prev) * 100);

export const ROLE_LABEL: Record<string, string> = { ADMIN: "Administrator", MANAGER: "Manajer", CASHIER: "Kasir", BARISTA: "Barista" };
export const PAYMENT_LABEL: Record<string, string> = { CASH: "Tunai", QRIS: "QRIS", DEBIT: "Kartu Debit", TRANSFER: "Transfer Bank" };

export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
