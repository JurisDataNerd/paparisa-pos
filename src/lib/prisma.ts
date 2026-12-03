import { PrismaClient } from "@prisma/client";

function buildDatabaseUrl(): string | undefined {
  const raw = process.env.DATABASE_URL;
  if (!raw) return undefined;
  if (!raw.startsWith("postgres")) return raw;
  try {
    const u = new URL(raw);
    if (u.searchParams.get("pgbouncer") === "true") {
      const limit = Number(u.searchParams.get("connection_limit") || "0");
      if (!limit || limit < 5) u.searchParams.set("connection_limit", "5");
      if (!u.searchParams.has("pool_timeout")) u.searchParams.set("pool_timeout", "20");
    }
    return u.toString();
  } catch {
    return raw;
  }
}

const g = globalThis as unknown as { prisma?: PrismaClient };
const dbUrl = buildDatabaseUrl();
export const prisma =
  g.prisma ?? new PrismaClient(dbUrl ? { datasources: { db: { url: dbUrl } } } : undefined);
g.prisma = prisma;
