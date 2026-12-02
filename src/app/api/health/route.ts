import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const hasDbUrl = Boolean(process.env.DATABASE_URL);
  const dbUrl = process.env.DATABASE_URL || "";
  const hostMatch = dbUrl.match(/@([^/:?#]+)/);
  const host = hostMatch ? hostMatch[1] : "unknown";
  const hasQuotes = dbUrl.startsWith('"') || dbUrl.startsWith("'");

  try {
    const users = await prisma.user.count();
    return NextResponse.json({ ok: true, db: "connected", host, users });
  } catch (err) {
    const code = typeof err === "object" && err && "code" in err ? String((err as { code?: unknown }).code) : "UNKNOWN";
    const msg = err instanceof Error ? err.message.replace(/postgresql:\/\/[^\s]+/gi, "postgresql://***") : "DB error";
    return NextResponse.json(
      { ok: false, hasDbUrl, hasQuotes, host, code, message: msg.slice(0, 240) },
      { status: 500 }
    );
  }
}
