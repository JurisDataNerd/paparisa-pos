"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui";
import {
  deductSnapshotStock,
  enqueueOutboxOrder,
  getOutboxOrders,
  loadMenuSnapshot,
  removeOutboxOrders,
  saveMenuSnapshot,
  updateOutboxError,
  type MenuSnapshot,
  type OutboxOrder,
} from "@/lib/offline-db";

type SyncContextValue = {
  isOnline: boolean;
  syncing: boolean;
  pendingOrders: OutboxOrder[];
  lastSyncedAt: string | null;
  enqueueOfflineOrder: (order: OutboxOrder) => Promise<void>;
  syncNow: (silent?: boolean) => Promise<{ synced: number; failed: number }>;
  refreshCatalog: () => Promise<MenuSnapshot | null>;
};

const SyncCtx = createContext<SyncContextValue>({
  isOnline: true,
  syncing: false,
  pendingOrders: [],
  lastSyncedAt: null,
  enqueueOfflineOrder: async () => {},
  syncNow: async () => ({ synced: 0, failed: 0 }),
  refreshCatalog: async () => null,
});

export const useSync = () => useContext(SyncCtx);

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const toast = useToast();
  const router = useRouter();
  const [isOnline, setIsOnline] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [pendingOrders, setPendingOrders] = useState<OutboxOrder[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const lockRef = useRef(false);

  const reloadPending = useCallback(async () => {
    const list = await getOutboxOrders();
    setPendingOrders(list);
    return list;
  }, []);

  const refreshCatalog = useCallback(async (): Promise<MenuSnapshot | null> => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      return loadMenuSnapshot();
    }
    try {
      const res = await fetch("/api/sync/menu", { cache: "no-store", credentials: "same-origin" });
      if (!res.ok) return loadMenuSnapshot();
      const data = (await res.json()) as Omit<MenuSnapshot, "key">;
      await saveMenuSnapshot(data);
      setLastSyncedAt(data.syncedAt);
      return { key: "current", ...data };
    } catch {
      return loadMenuSnapshot();
    }
  }, []);

  const syncNow = useCallback(async (silent = false) => {
    if (lockRef.current) return { synced: 0, failed: 0 };
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      if (!silent) toast("info", "Perangkat masih offline", "Antrean akan disinkronkan otomatis saat online.");
      return { synced: 0, failed: 0 };
    }

    const queue = await getOutboxOrders();
    if (!queue.length) {
      if (!silent) {
        await refreshCatalog();
        toast("success", "Semua data sudah sinkron");
      }
      return { synced: 0, failed: 0 };
    }

    lockRef.current = true;
    setSyncing(true);
    try {
      const res = await fetch("/api/sync/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ orders: queue.map((q) => q.payload) }),
      });

      if (!res.ok) {
        if (!silent) toast("error", "Sinkronisasi tertunda", `Server merespons status ${res.status}.`);
        return { synced: 0, failed: queue.length };
      }

      const data = (await res.json()) as {
        syncedCodes?: string[];
        skippedCodes?: string[];
        errors?: { code: string; error: string }[];
      };
      const done = [...(data.syncedCodes ?? []), ...(data.skippedCodes ?? [])];
      if (done.length) await removeOutboxOrders(done);
      for (const err of data.errors ?? []) {
        await updateOutboxError(err.code, err.error);
      }

      await reloadPending();
      await refreshCatalog();

      if (done.length) {
        toast("success", `${done.length} transaksi offline tersinkron`, "Stok dan laporan server telah diperbarui.");
        router.refresh();
      } else if (data.errors?.length && !silent) {
        toast("error", "Sebagian transaksi gagal sinkron", data.errors[0].error);
      }

      return { synced: done.length, failed: data.errors?.length ?? 0 };
    } catch {
      if (!silent) toast("error", "Koneksi gagal saat sinkronisasi");
      return { synced: 0, failed: queue.length };
    } finally {
      lockRef.current = false;
      setSyncing(false);
    }
  }, [refreshCatalog, reloadPending, router, toast]);

  const enqueueOfflineOrder = useCallback(async (order: OutboxOrder) => {
    await enqueueOutboxOrder(order);
    await deductSnapshotStock(order.payload.items);
    await reloadPending();
  }, [reloadPending]);

  useEffect(() => {
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    void reloadPending();
    void loadMenuSnapshot().then((s) => s && setLastSyncedAt(s.syncedAt));

    const handleOnline = () => {
      setIsOnline(true);
      void syncNow(true);
    };
    const handleOffline = () => setIsOnline(false);
    const handleVisible = () => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        void syncNow(true);
      }
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    document.addEventListener("visibilitychange", handleVisible);

    // Background sync check every 30s if online
    const timer = setInterval(() => {
      if (navigator.onLine) {
        void getOutboxOrders().then((list) => {
          if (list.length > 0) void syncNow(true);
        });
      }
    }, 30000);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      document.removeEventListener("visibilitychange", handleVisible);
      clearInterval(timer);
    };
  }, [reloadPending, syncNow]);

  return (
    <SyncCtx.Provider value={{ isOnline, syncing, pendingOrders, lastSyncedAt, enqueueOfflineOrder, syncNow, refreshCatalog }}>
      {children}
    </SyncCtx.Provider>
  );
}
