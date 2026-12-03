"use client";

import { useEffect, useState, useTransition } from "react";
import { CheckCircle2, Clock, Lock, Printer, RefreshCw, Unlock, Wallet } from "lucide-react";
import { Modal, Spinner, useToast } from "@/components/ui";
import { cn, fmtDate, fmtTime, PAYMENT_LABEL, rupiah } from "@/lib/format";
import { SHIFT_LIST, type ShiftId } from "@/lib/shift";
import type { TodayShiftsOverview } from "@/lib/shift-server";
import {
  closeShiftAction,
  openShiftAction,
  refreshShiftOverviewAction,
} from "@/app/(app)/pos/shift-actions";

export function ShiftModal({
  open,
  onClose,
  overview,
  storeName,
  onUpdated,
}: {
  open: boolean;
  onClose: () => void;
  overview: TodayShiftsOverview;
  storeName: string;
  onUpdated: (next: TodayShiftsOverview) => void;
}) {
  const toast = useToast();
  const [selectedId, setSelectedId] = useState<ShiftId>(
    overview.activeShiftId ?? overview.recommendedShiftId
  );
  const [openingCash, setOpeningCash] = useState(String(overview.defaultOpeningCash));
  const [actualCash, setActualCash] = useState("");
  const [closingNote, setClosingNote] = useState("");
  const [pending, start] = useTransition();

  const current = overview.shifts[selectedId];
  const session = current.session;
  const m = current.metrics;

  useEffect(() => {
    if (!open) return;
    const initialShift = overview.activeShiftId ?? overview.recommendedShiftId;
    setSelectedId(initialShift);
  }, [open, overview.activeShiftId, overview.recommendedShiftId]);

  useEffect(() => {
    setOpeningCash(String(current.openingCash));
    if (session?.status === "CLOSED" && session.actualCash !== undefined) {
      setActualCash(String(session.actualCash));
      setClosingNote(session.closingNote ?? "");
    } else {
      setActualCash(String(m.expectedCash));
      setClosingNote("");
    }
  }, [selectedId, current.openingCash, session?.status, session?.actualCash, session?.closingNote, m.expectedCash]);

  const parsedActual = Math.max(0, Math.round(Number(actualCash) || 0));
  const liveVariance = parsedActual - m.expectedCash;

  const runShiftAction = (
    fn: () => Promise<{ ok: true; data: TodayShiftsOverview } | { ok: false; error: string }>,
    onSuccess?: (data: TodayShiftsOverview) => void
  ) => {
    start(async () => {
      try {
        const res = await fn();
        if (!res.ok) {
          toast("error", res.error);
          return;
        }
        onUpdated(res.data);
        onSuccess?.(res.data);
      } catch {
        toast("error", "Koneksi ke server gagal", "Pastikan server berjalan lalu muat ulang halaman.");
      }
    });
  };

  const refresh = () => runShiftAction(refreshShiftOverviewAction);

  const handleOpenShift = (e: React.FormEvent) => {
    e.preventDefault();
    runShiftAction(
      () => openShiftAction({ shiftId: selectedId, openingCash: Number(openingCash) || 0 }),
      () => toast("success", `${current.name} dibuka`, `Modal awal ${rupiah(Number(openingCash) || 0)}`)
    );
  };

  const handleCloseShift = (e: React.FormEvent) => {
    e.preventDefault();
    runShiftAction(
      () =>
        closeShiftAction({
          shiftId: selectedId,
          actualCash: parsedActual,
          closingNote,
          openingCashFallback: Number(openingCash) || current.openingCash,
        }),
      () => toast("success", `${current.name} ditutup`, "Rekap kasir & laci kas tersimpan.")
    );
  };

  const statusChip = (id: ShiftId) => {
    const s = overview.shifts[id].session;
    if (s?.status === "CLOSED") {
      return { label: "Ditutup", cls: "bg-stone-100 text-stone-700" };
    }
    if (s?.status === "OPEN") {
      return { label: "Aktif", cls: "bg-forest-50 text-forest-700" };
    }
    if (overview.activeShiftId === id) {
      return { label: "Jam Shift", cls: "bg-teal-50 text-teal-700" };
    }
    return { label: "Belum Buka", cls: "bg-cream-100 text-stone-600" };
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={
        <span className="flex items-center gap-2">
          <Clock className="size-5 text-teal-600" />
          Manajemen Shift Kasir
        </span>
      }
      subtitle={`Operasional harian ${fmtDate(new Date())} · Zona WIT`}
    >
      <div className="space-y-5">
        {/* Shift Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="grid grid-cols-2 gap-2 flex-1 min-w-[260px]">
            {SHIFT_LIST.map((s) => {
              const selected = selectedId === s.id;
              const badge = statusChip(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedId(s.id)}
                  className={cn(
                    "rounded-2xl border p-3 text-left transition cursor-pointer",
                    selected
                      ? "border-forest-700 bg-forest-50/60 shadow-sm"
                      : "border-cream-200 bg-white hover:bg-cream-50"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-forest-900">{s.name}</span>
                    <span className={cn("chip text-[11px]", badge.cls)}>{badge.label}</span>
                  </div>
                  <p className="text-xs text-stone-500 mt-0.5 font-medium">{s.shortTime} WIT</p>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={refresh}
            disabled={pending}
            className="btn-outline h-10 px-3 text-xs shrink-0"
            title="Segarkan angka shift"
          >
            <RefreshCw className={cn("size-3.5", pending && "animate-spin")} />
            Segarkan
          </button>
        </div>

        {/* Live Shift KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-cream-200 bg-cream-50/70 p-3.5">
            <p className="text-[11px] font-semibold text-stone-500">Penjualan Bersih</p>
            <p className="text-base sm:text-lg font-extrabold text-forest-900 mt-0.5">{rupiah(m.netSales)}</p>
            <p className="text-[11px] text-stone-500 mt-0.5">{m.orderCount} transaksi{m.voidCount ? ` · ${m.voidCount} void` : ""}</p>
          </div>
          <div className="rounded-2xl border border-cream-200 bg-cream-50/70 p-3.5">
            <p className="text-[11px] font-semibold text-stone-500">Modal Awal Laci</p>
            <p className="text-base sm:text-lg font-extrabold text-coffee-700 mt-0.5">{rupiah(current.openingCash)}</p>
            <p className="text-[11px] text-stone-500 mt-0.5">{session ? `Oleh ${session.openedByName}` : "Default toko"}</p>
          </div>
          <div className="rounded-2xl border border-cream-200 bg-cream-50/70 p-3.5">
            <p className="text-[11px] font-semibold text-stone-500">Tunai Masuk</p>
            <p className="text-base sm:text-lg font-extrabold text-forest-700 mt-0.5">{rupiah(m.cashSales)}</p>
            <p className="text-[11px] text-stone-500 mt-0.5">Non-tunai: {rupiah(m.nonCashSales)}</p>
          </div>
          <div className="rounded-2xl border border-teal-100 bg-teal-50/70 p-3.5">
            <p className="text-[11px] font-semibold text-teal-800">Kas Laci Seharusnya</p>
            <p className="text-base sm:text-lg font-extrabold text-teal-800 mt-0.5">{rupiah(m.expectedCash)}</p>
            <p className="text-[11px] text-teal-700 mt-0.5">Modal + Tunai − Keluar</p>
          </div>
        </div>

        {/* Payment & Sales Breakdown */}
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-cream-200 p-4 space-y-2 text-xs">
            <p className="font-bold text-forest-900 mb-1">Ringkasan Penjualan {current.name}</p>
            <div className="flex justify-between text-stone-600"><span>Penjualan Kotor</span><span className="font-semibold text-forest-900">{rupiah(m.grossSales)}</span></div>
            <div className="flex justify-between text-stone-600"><span>Total Diskon</span><span className="font-semibold text-red-600">-{rupiah(m.discounts)}</span></div>
            <div className="flex justify-between text-stone-600"><span>Pajak & Layanan</span><span className="font-semibold text-forest-900">{rupiah(m.taxAndService)}</span></div>
            <div className="flex justify-between text-stone-600"><span>Pengeluaran Jam Shift</span><span className="font-semibold text-coffee-700">-{rupiah(m.expensesTotal)}</span></div>
            <div className="border-t border-cream-200 pt-2 flex justify-between font-bold text-forest-900 text-sm">
              <span>Penjualan Bersih</span>
              <span>{rupiah(m.netSales)}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-cream-200 p-4 space-y-2 text-xs">
            <p className="font-bold text-forest-900 mb-1">Rincian Metode Pembayaran</p>
            {(["CASH", "QRIS", "DEBIT", "TRANSFER"] as const).map((pm) => {
              const row = m.byMethod.find((x) => x.method === pm);
              return (
                <div key={pm} className="flex justify-between text-stone-600">
                  <span>{PAYMENT_LABEL[pm]} ({row?.count ?? 0})</span>
                  <span className="font-semibold text-forest-900">{rupiah(row?.total ?? 0)}</span>
                </div>
              );
            })}
            <div className="border-t border-cream-200 pt-2 text-[11px] text-stone-500">
              Kasir bertugas: {m.cashiers.length ? m.cashiers.join(", ") : session?.openedByName ?? "-"}
            </div>
          </div>
        </div>

        {/* Open / Close Shift Controls */}
        {!session && (
          <form onSubmit={handleOpenShift} className="rounded-2xl border border-forest-200 bg-forest-50/40 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Unlock className="size-4 text-forest-700" />
              <p className="text-sm font-bold text-forest-900">Buka {current.name} ({current.shortTime} WIT)</p>
            </div>
            <div className="grid sm:grid-cols-[1fr_auto] gap-3 items-end">
              <div>
                <label className="label">Modal Awal Laci Kas (Rp)</label>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={openingCash}
                  onChange={(e) => setOpeningCash(e.target.value)}
                  className="input"
                  required
                />
              </div>
              <button type="submit" disabled={pending} className="btn-primary h-11">
                {pending ? <Spinner /> : <Wallet className="size-4" />}
                Buka {current.name}
              </button>
            </div>
          </form>
        )}

        {session?.status !== "CLOSED" && (
          <form onSubmit={handleCloseShift} className="rounded-2xl border border-cream-300 bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lock className="size-4 text-coffee-700" />
                <p className="text-sm font-bold text-forest-900">
                  Tutup {current.name} & Rekonsiliasi Kas
                </p>
              </div>
              {session?.status === "OPEN" && (
                <span className="text-[11px] text-stone-500">
                  Dibuka {fmtTime(session.openedAt)} WIT oleh {session.openedByName}
                </span>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="label mb-0">Uang Fisik Aktual di Laci (Rp)</label>
                  <button
                    type="button"
                    onClick={() => setActualCash(String(m.expectedCash))}
                    className="text-[11px] font-semibold text-teal-700 hover:underline cursor-pointer"
                  >
                    Samakan ({rupiah(m.expectedCash)})
                  </button>
                </div>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={actualCash}
                  onChange={(e) => setActualCash(e.target.value)}
                  className="input"
                  required
                />
              </div>
              <div>
                <label className="label">Selisih Kas Laci</label>
                <div
                  className={cn(
                    "h-11 md:h-10 rounded-xl border px-3 flex items-center justify-between text-sm font-bold",
                    liveVariance === 0
                      ? "bg-forest-50 border-forest-200 text-forest-700"
                      : liveVariance > 0
                        ? "bg-ocean-50 border-ocean-100 text-ocean-600"
                        : "bg-red-50 border-red-200 text-red-700"
                  )}
                >
                  <span>{liveVariance === 0 ? "Sesuai" : liveVariance > 0 ? "Lebih" : "Kurang"}</span>
                  <span>{liveVariance > 0 ? `+${rupiah(liveVariance)}` : rupiah(liveVariance)}</span>
                </div>
              </div>
            </div>

            <div>
              <label className="label">Catatan Serah Terima Shift (Opsional)</label>
              <input
                value={closingNote}
                onChange={(e) => setClosingNote(e.target.value)}
                placeholder="Mis. uang receh aman, setoran laci ke brankas"
                className="input"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button type="button" onClick={() => window.print()} className="btn-outline">
                <Printer className="size-4" />
                Cetak Rekap Sementara
              </button>
              <button type="submit" disabled={pending} className="btn-coffee">
                {pending ? <Spinner /> : <Lock className="size-4" />}
                Tutup {current.name}
              </button>
            </div>
          </form>
        )}

        {session?.status === "CLOSED" && (
          <div className="rounded-2xl border border-forest-200 bg-forest-50/50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-forest-800">
                <CheckCircle2 className="size-5 text-forest-600" />
                <div>
                  <p className="text-sm font-extrabold">{current.name} Sudah Ditutup</p>
                  <p className="text-xs text-stone-600">
                    Ditutup {session.closedAt ? `${fmtTime(session.closedAt)} WIT` : ""} oleh {session.closedByName ?? "-"}
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => window.print()} className="btn-primary h-10 text-xs">
                <Printer className="size-4" />
                Cetak Rekap Shift
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-forest-200/70">
              <div>
                <p className="text-stone-500">Kas Seharusnya</p>
                <p className="font-bold text-forest-900">{rupiah(session.expectedCash ?? m.expectedCash)}</p>
              </div>
              <div>
                <p className="text-stone-500">Kas Fisik Aktual</p>
                <p className="font-bold text-forest-900">{rupiah(session.actualCash ?? 0)}</p>
              </div>
              <div>
                <p className="text-stone-500">Selisih</p>
                <p className={cn("font-bold", (session.variance ?? 0) < 0 ? "text-red-600" : "text-forest-700")}>
                  {(session.variance ?? 0) > 0 ? `+${rupiah(session.variance ?? 0)}` : rupiah(session.variance ?? 0)}
                </p>
              </div>
            </div>
            {session.closingNote && (
              <p className="text-xs text-stone-600 italic">Catatan: “{session.closingNote}”</p>
            )}
          </div>
        )}

        {/* Hidden 80mm thermal receipt block for shift print */}
        <div id="receipt-print" className="hidden print:block print:fixed print:left-0 print:top-0 print:bg-white font-mono text-xs text-black space-y-1.5">
          <div className="text-center border-b border-dashed border-black pb-2">
            <p className="font-bold text-sm">{storeName.toUpperCase()}</p>
            <p>REKAP SHIFT KASIR</p>
            <p>{current.name} ({current.shortTime} WIT)</p>
            <p>{fmtDate(new Date())}</p>
          </div>
          <div className="border-b border-dashed border-black pb-2 space-y-0.5">
            <div className="flex justify-between"><span>Status</span><span>{session?.status ?? "BERJALAN"}</span></div>
            <div className="flex justify-between"><span>Transaksi</span><span>{m.orderCount} (Void: {m.voidCount})</span></div>
            <div className="flex justify-between"><span>Penjualan Kotor</span><span>{rupiah(m.grossSales)}</span></div>
            <div className="flex justify-between"><span>Diskon</span><span>-{rupiah(m.discounts)}</span></div>
            <div className="flex justify-between"><span>Pajak & Layanan</span><span>{rupiah(m.taxAndService)}</span></div>
            <div className="flex justify-between font-bold"><span>Penjualan Bersih</span><span>{rupiah(m.netSales)}</span></div>
          </div>
          <div className="border-b border-dashed border-black pb-2 space-y-0.5">
            <div className="flex justify-between"><span>Tunai</span><span>{rupiah(m.cashSales)}</span></div>
            <div className="flex justify-between"><span>QRIS</span><span>{rupiah(m.qrisSales)}</span></div>
            <div className="flex justify-between"><span>Kartu Debit</span><span>{rupiah(m.debitSales)}</span></div>
            <div className="flex justify-between"><span>Transfer Bank</span><span>{rupiah(m.transferSales)}</span></div>
          </div>
          <div className="space-y-0.5">
            <div className="flex justify-between"><span>Modal Awal</span><span>{rupiah(current.openingCash)}</span></div>
            <div className="flex justify-between"><span>Pengeluaran</span><span>-{rupiah(m.expensesTotal)}</span></div>
            <div className="flex justify-between font-bold"><span>Kas Seharusnya</span><span>{rupiah(m.expectedCash)}</span></div>
            <div className="flex justify-between"><span>Kas Aktual</span><span>{rupiah(session?.actualCash ?? parsedActual)}</span></div>
            <div className="flex justify-between font-bold">
              <span>Selisih</span>
              <span>{session?.variance !== undefined ? rupiah(session.variance) : rupiah(liveVariance)}</span>
            </div>
          </div>
          {closingNote && <p className="pt-1 border-t border-dashed border-black">Catatan: {closingNote}</p>}
        </div>
      </div>
    </Modal>
  );
}
