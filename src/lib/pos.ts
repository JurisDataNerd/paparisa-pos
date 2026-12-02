// Shared POS definitions (client + server)

export const DRINK_OPTIONS = {
  temp: { label: "Suhu", choices: [{ v: "Hot", l: "Panas" }, { v: "Iced", l: "Dingin" }] },
  size: { label: "Ukuran", choices: [{ v: "Regular", l: "Reguler" }, { v: "Large", l: "Besar", add: 5000 }] },
  sugar: { label: "Gula", choices: [{ v: "Less", l: "Sedikit" }, { v: "Normal", l: "Normal" }, { v: "Extra", l: "Ekstra" }] },
} as const;

export type DrinkOpts = { temp: string; size: string; sugar: string };
export const DEFAULT_OPTS: DrinkOpts = { temp: "Iced", size: "Regular", sugar: "Normal" };

export const optionSurcharge = (o?: DrinkOpts | null, basePrice?: number, largePrice?: number | null) => {
  if (o?.size !== "Large") return 0;
  if (largePrice != null && basePrice != null && largePrice >= basePrice) return largePrice - basePrice;
  return 5000;
};
const TEMP_ID: Record<string, string> = { Hot: "Panas", Iced: "Dingin" };
const SIZE_ID: Record<string, string> = { Regular: "Reguler", Large: "Besar" };
const SUGAR_ID: Record<string, string> = { Less: "Gula Sedikit", Normal: "Gula Normal", Extra: "Gula Ekstra" };
export const optionLabel = (o?: DrinkOpts | null) =>
  o ? `${TEMP_ID[o.temp] ?? o.temp} · ${SIZE_ID[o.size] ?? o.size} · ${SUGAR_ID[o.sugar] ?? o.sugar}` : "";

export const PAYMENT_METHODS = ["CASH", "QRIS", "DEBIT", "TRANSFER"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export type CheckoutItem = { productId: string; quantity: number; options?: DrinkOpts | null; note?: string };
export type CheckoutInput = {
  items: CheckoutItem[];
  discountType: "PERCENT" | "AMOUNT";
  discountValue: number;
  paymentMethod: PaymentMethod;
  amountPaid: number;
  customerId?: string | null;
  guestName?: string;
  orderType: "DINE_IN" | "TAKE_AWAY";
  note?: string;
};

export function computeTotals(subtotal: number, discountType: "PERCENT" | "AMOUNT", discountValue: number, taxRate: number, serviceRate: number) {
  const raw = discountType === "PERCENT" ? Math.round((subtotal * Math.min(Math.max(discountValue, 0), 100)) / 100) : Math.round(Math.max(discountValue, 0));
  const discount = Math.min(raw, subtotal);
  const base = subtotal - discount;
  const service = Math.round((base * serviceRate) / 100);
  const tax = Math.round(((base + service) * taxRate) / 100);
  return { subtotal, discount, service, tax, total: base + service + tax };
}
