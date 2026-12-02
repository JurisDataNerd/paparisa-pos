import { Shell } from "@/components/shell";
import { SyncProvider } from "@/components/sync-provider";
import { requirePage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { witDayStart } from "@/lib/format";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePage();
  const [tracked, recent] = await Promise.all([
    prisma.product.findMany({ where: { trackStock: true, isAvailable: true }, select: { id: true, name: true, stock: true, lowStockThreshold: true }, orderBy: { stock: "asc" } }),
    prisma.order.findMany({ where: { createdAt: { gte: witDayStart() }, status: "PAID" }, orderBy: { createdAt: "desc" }, take: 4, select: { id: true, code: true, total: true, createdAt: true } }),
  ]);
  const lowStock = tracked.filter((p) => p.stock <= p.lowStockThreshold).map(({ id, name, stock }) => ({ id, name, stock }));
  return (
    <SyncProvider>
      <Shell user={user} notif={{ lowStock, recent: recent.map((o) => ({ ...o, createdAt: o.createdAt.toISOString() })) }}>
        {children}
      </Shell>
    </SyncProvider>
  );
}
