import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import crypto from "crypto";
import { prisma } from "./prisma";

const COOKIE = "ppr_session";
const SECRET = process.env.SESSION_SECRET || "dev-secret";
const MAX_AGE = 60 * 60 * 12; // 12h shift

const sign = (v: string) => crypto.createHmac("sha256", SECRET).update(v).digest("base64url");

export async function createSession(userId: string) {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  const payload = `${userId}.${exp}`;
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: MAX_AGE, secure: process.env.NODE_ENV === "production",
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export async function getSessionUser() {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const [id, exp, sig] = raw.split(".");
  if (!id || !exp || !sig) return null;
  const expected = sign(`${id}.${exp}`);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  if (Number(exp) * 1000 < Date.now()) return null;
  const user = await prisma.user.findUnique({ where: { id }, select: { id: true, name: true, email: true, role: true, active: true } });
  if (!user || !user.active) return null;
  return user;
}

export type SessionUser = NonNullable<Awaited<ReturnType<typeof getSessionUser>>>;

export async function requireUser(roles?: string[]) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (roles && !roles.includes(user.role)) throw new Error("Anda tidak memiliki akses untuk tindakan ini.");
  return user;
}

/** For pages: redirect to POS instead of throwing when role lacks access */
export async function requirePage(roles?: string[]) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (roles && !roles.includes(user.role)) redirect("/pos");
  return user;
}

export async function getSettings() {
  const rows = await prisma.setting.findMany();
  const s = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    storeName: s.storeName ?? "Paparisa Coffee",
    address: s.address ?? "Banda Neira, Maluku",
    phone: s.phone ?? "",
    taxRate: Number(s.taxRate ?? 10),
    serviceRate: Number(s.serviceRate ?? 0),
    defaultDiscountRate: Number(s.defaultDiscountRate ?? 0),
    maxDiscountRate: Number(s.maxDiscountRate ?? 50),
    receiptFooter: s.receiptFooter ?? "Terima kasih!",
    payCash: s.payCash !== "false",
    payQris: s.payQris !== "false",
    payDebit: s.payDebit !== "false",
    payTransfer: s.payTransfer !== "false",
    qrisMerchantName: s.qrisMerchantName ?? "Paparisa Coffee Banda Neira",
    qrisImage: s.qrisImage ?? "",
    bankName: s.bankName ?? "Bank BRI",
    bankAccountNumber: s.bankAccountNumber ?? "",
    bankAccountHolder: s.bankAccountHolder ?? "Paparisa Coffee",
    ewalletProvider: s.ewalletProvider ?? "",
    ewalletNumber: s.ewalletNumber ?? "",
    openingCashFloat: Number(s.openingCashFloat ?? 500000),
  };
}
export type StoreSettings = Awaited<ReturnType<typeof getSettings>>;
