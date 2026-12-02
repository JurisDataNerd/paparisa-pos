import crypto from "crypto";
import { prisma } from "./prisma";
import { getSessionUser } from "./auth";

const SECRET = process.env.SESSION_SECRET || "dev-secret";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days for POS tablet token

const sign = (v: string) => crypto.createHmac("sha256", SECRET).update(v).digest("base64url");

export function createMobileToken(userId: string) {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  const payload = `mob.${userId}.${exp}`;
  return `${payload}.${sign(payload)}`;
}

export async function verifyMobileToken(req: Request) {
  const auth = req.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 4 || parts[0] !== "mob") return null;
  const [, id, exp, sig] = parts;
  const expected = sign(`mob.${id}.${exp}`);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  if (Number(exp) * 1000 < Date.now()) return null;
  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, name: true, email: true, role: true, active: true },
  });
  return user && user.active ? user : null;
}

/** Accept either mobile Bearer token or web session cookie (for PWA hybrid sync). */
export async function getApiUser(req: Request) {
  const mobile = await verifyMobileToken(req);
  if (mobile) return mobile;
  return getSessionUser();
}
