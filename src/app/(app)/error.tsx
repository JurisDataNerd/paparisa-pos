"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AlertTriangle, RefreshCw, ShoppingBag, WifiOff } from "lucide-react";
import { useSync } from "@/components/sync-provider";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { isOnline } = useSync();

  useEffect(() => {
    console.error("App route error:", error);
  }, [error]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-xl mx-auto min-h-[60dvh] grid place-items-center">
      <div className="card p-6 sm:p-8 text-center w-full space-y-4">
        <span className="mx-auto grid place-items-center size-14 rounded-2xl bg-amber-50 text-amber-600">
          {isOnline ? <AlertTriangle className="size-7" /> : <WifiOff className="size-7" />}
        </span>
        <div className="space-y-1.5">
          <h2 className="text-lg font-extrabold text-forest-900">
            {isOnline ? "Halaman gagal dimuat" : "Sedang offline"}
          </h2>
          <p className="text-sm text-stone-500 leading-relaxed">
            {isOnline
              ? "Terjadi gangguan sementara saat mengambil data dari server. Silakan coba muat ulang halaman ini."
              : "Halaman ini membutuhkan koneksi internet untuk memuat data terbaru. Anda tetap bisa mencatat transaksi di Kasir (POS)."}
          </p>
          {error.digest && (
            <p className="text-[11px] font-mono text-stone-400 pt-1">Kode: {error.digest}</p>
          )}
        </div>
        <div className="flex flex-col sm:flex-row gap-2 pt-2 justify-center">
          <button type="button" onClick={() => reset()} className="btn-primary">
            <RefreshCw className="size-4" />
            Coba Lagi
          </button>
          <Link href="/pos" className="btn-outline">
            <ShoppingBag className="size-4" />
            Buka Kasir (POS)
          </Link>
        </div>
      </div>
    </div>
  );
}
