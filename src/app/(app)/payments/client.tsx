"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Banknote, Building2, CreditCard, Landmark, QrCode, Save, Trash2, Upload, Wallet } from "lucide-react";
import { PageHeader, Spinner, Toggle, useToast } from "@/components/ui";
import { rupiah } from "@/lib/format";
import type { StoreSettings } from "@/lib/auth";
import { savePaymentSettingsAction } from "./actions";

type Summary = {
  byMethod: Record<string, { total: number; count: number }>;
  todayCashSales: number;
  todayExpenses: number;
};

export function PaymentsClient({ settings, summary }: { settings: StoreSettings; summary: Summary }) {
  const toast = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();

  const [payCash, setPayCash] = useState(settings.payCash);
  const [payQris, setPayQris] = useState(settings.payQris);
  const [payDebit, setPayDebit] = useState(settings.payDebit);
  const [payTransfer, setPayTransfer] = useState(settings.payTransfer);

  const [qrisMerchantName, setQrisMerchantName] = useState(settings.qrisMerchantName);
  const [qrisFile, setQrisFile] = useState<File | null>(null);
  const [removeQris, setRemoveQris] = useState(false);

  const [bankName, setBankName] = useState(settings.bankName);
  const [bankAccountNumber, setBankAccountNumber] = useState(settings.bankAccountNumber);
  const [bankAccountHolder, setBankAccountHolder] = useState(settings.bankAccountHolder);
  const [ewalletProvider, setEwalletProvider] = useState(settings.ewalletProvider);
  const [ewalletNumber, setEwalletNumber] = useState(settings.ewalletNumber);
  const [openingCashFloat, setOpeningCashFloat] = useState(String(settings.openingCashFloat));

  const cashTotal = summary.byMethod.CASH?.total ?? 0;
  const nonCashTotal = (summary.byMethod.QRIS?.total ?? 0) + (summary.byMethod.DEBIT?.total ?? 0) + (summary.byMethod.TRANSFER?.total ?? 0);
  const estimatedDrawer = (Number(openingCashFloat) || 0) + summary.todayCashSales - summary.todayExpenses;

  const onSave = (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    fd.set("payCash", String(payCash));
    fd.set("payQris", String(payQris));
    fd.set("payDebit", String(payDebit));
    fd.set("payTransfer", String(payTransfer));
    fd.set("qrisMerchantName", qrisMerchantName);
    fd.set("bankName", bankName);
    fd.set("bankAccountNumber", bankAccountNumber);
    fd.set("bankAccountHolder", bankAccountHolder);
    fd.set("ewalletProvider", ewalletProvider);
    fd.set("ewalletNumber", ewalletNumber);
    fd.set("openingCashFloat", openingCashFloat);
    if (qrisFile) fd.set("qrisFile", qrisFile);
    if (removeQris) fd.set("removeQrisImage", "true");

    start(async () => {
      const res = await savePaymentSettingsAction(fd);
      if ("error" in res && res.error) toast("error", res.error);
      else { toast("success", "Pengaturan pembayaran & pendanaan disimpan"); setQrisFile(null); setRemoveQris(false); router.refresh(); }
    });
  };

  const methods = [
    { key: "CASH", label: "Tunai (Cash)", desc: "Pembayaran uang tunai di meja kasir", icon: Banknote, checked: payCash, set: setPayCash },
    { key: "QRIS", label: "QRIS", desc: "Scan QRIS statis/dinamis di kasir & menu QR", icon: QrCode, checked: payQris, set: setPayQris },
    { key: "DEBIT", label: "Kartu Debit / EDC", desc: "Gesek atau tap kartu di mesin EDC", icon: CreditCard, checked: payDebit, set: setPayDebit },
    { key: "TRANSFER", label: "Transfer Bank", desc: "Transfer ke rekening settlement toko", icon: Landmark, checked: payTransfer, set: setPayTransfer },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1400px] mx-auto space-y-6">
      <PageHeader title="Payment & Pendanaan" subtitle="Atur metode pembayaran aktif, QRIS toko, rekening settlement, dan modal kas operasional." />

      {/* Ringkasan Pendanaan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="card p-5">
          <p className="text-xs font-semibold text-stone-500">Estimasi Laci Kas Hari Ini</p>
          <p className="text-2xl font-extrabold text-forest-900 mt-1">{rupiah(estimatedDrawer)}</p>
          <p className="text-[11px] text-stone-400 mt-1">Modal awal + tunai hari ini − pengeluaran</p>
        </div>
        <div className="card p-5">
          <p className="text-xs font-semibold text-stone-500">Masuk Tunai (30 Hari)</p>
          <p className="text-2xl font-extrabold text-forest-700 mt-1">{rupiah(cashTotal)}</p>
          <p className="text-[11px] text-stone-400 mt-1">{summary.byMethod.CASH?.count ?? 0} transaksi</p>
        </div>
        <div className="card p-5">
          <p className="text-xs font-semibold text-stone-500">Masuk Non-Tunai (30 Hari)</p>
          <p className="text-2xl font-extrabold text-teal-700 mt-1">{rupiah(nonCashTotal)}</p>
          <p className="text-[11px] text-stone-400 mt-1">QRIS, Debit & Transfer Bank</p>
        </div>
        <div className="card p-5">
          <p className="text-xs font-semibold text-stone-500">Modal Kas Awal Shift</p>
          <p className="text-2xl font-extrabold text-coffee-700 mt-1">{rupiah(Number(openingCashFloat) || 0)}</p>
          <p className="text-[11px] text-stone-400 mt-1">Dana kembalian harian kasir</p>
        </div>
      </div>

      <form onSubmit={onSave} className="grid lg:grid-cols-2 gap-6">
        {/* Kolom Kiri: Metode Pembayaran & QRIS */}
        <div className="space-y-6">
          <div className="card p-6 space-y-4">
            <h3 className="font-bold text-forest-900 flex items-center gap-2"><CreditCard className="size-5 text-teal-600" />Metode Pembayaran Aktif</h3>
            <p className="text-xs text-stone-500">Metode yang diaktifkan akan langsung muncul pada halaman POS kasir dan Self-Order QR.</p>
            <div className="space-y-3">
              {methods.map((m) => {
                const I = m.icon;
                return (
                  <div key={m.key} className="flex items-center justify-between gap-4 rounded-xl border border-cream-200 p-3.5">
                    <div className="flex items-center gap-3">
                      <span className="grid place-items-center size-10 rounded-xl bg-cream-100 text-forest-700 shrink-0"><I className="size-5" /></span>
                      <div>
                        <p className="text-sm font-bold text-forest-900">{m.label}</p>
                        <p className="text-xs text-stone-500">{m.desc}</p>
                      </div>
                    </div>
                    <Toggle checked={m.checked} onChange={m.set} label={`Aktifkan ${m.label}`} />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card p-6 space-y-4">
            <h3 className="font-bold text-forest-900 flex items-center gap-2"><QrCode className="size-5 text-ocean-500" />Pengaturan QRIS Toko</h3>
            <div>
              <label className="label">Nama Merchant QRIS</label>
              <input value={qrisMerchantName} onChange={(e) => setQrisMerchantName(e.target.value)} className="input" placeholder="Paparisa Coffee Banda Neira" />
            </div>
            <div>
              <label className="label">Gambar QRIS (tampil saat checkout QRIS)</label>
              <label className="flex items-center gap-3 rounded-xl border border-dashed border-cream-300 px-4 py-3 cursor-pointer hover:border-teal-500 transition">
                <Upload className="size-4 text-teal-600" />
                <span className="text-sm text-stone-600 truncate">{qrisFile ? qrisFile.name : settings.qrisImage && !removeQris ? "Ganti gambar QRIS saat ini" : "Unggah gambar QRIS (PNG/JPG)…"}</span>
                <input type="file" accept="image/*" className="hidden" onChange={(e) => { setQrisFile(e.target.files?.[0] ?? null); setRemoveQris(false); }} />
              </label>
              {settings.qrisImage && !removeQris && !qrisFile && (
                <div className="mt-3 flex items-center gap-4">
                  <div className="relative size-24 rounded-xl overflow-hidden border border-cream-200 bg-white">
                    <Image src={settings.qrisImage} alt="QRIS Toko" fill sizes="96px" className="object-contain p-1" />
                  </div>
                  <button type="button" onClick={() => setRemoveQris(true)} className="btn-ghost text-xs text-red-600 hover:bg-red-50"><Trash2 className="size-3.5" />Hapus gambar</button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Rekening Pendanaan / Settlement & Kas */}
        <div className="space-y-6">
          <div className="card p-6 space-y-4">
            <h3 className="font-bold text-forest-900 flex items-center gap-2"><Building2 className="size-5 text-forest-700" />Rekening Pendanaan & Settlement Bank</h3>
            <p className="text-xs text-stone-500">Digunakan untuk pencairan dana non-tunai serta ditampilkan saat pelanggan memilih Transfer Bank.</p>
            <div>
              <label className="label">Nama Bank</label>
              <input value={bankName} onChange={(e) => setBankName(e.target.value)} className="input" placeholder="mis. Bank BRI / Mandiri / BCA" />
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Nomor Rekening</label>
                <input value={bankAccountNumber} onChange={(e) => setBankAccountNumber(e.target.value)} className="input" placeholder="0123-4567-8901" />
              </div>
              <div>
                <label className="label">Atas Nama</label>
                <input value={bankAccountHolder} onChange={(e) => setBankAccountHolder(e.target.value)} className="input" placeholder="Paparisa Coffee" />
              </div>
            </div>
          </div>

          <div className="card p-6 space-y-4">
            <h3 className="font-bold text-forest-900 flex items-center gap-2"><Wallet className="size-5 text-coffee-600" />E-Wallet & Modal Kas Operasional</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Penyedia E-Wallet (opsional)</label>
                <input value={ewalletProvider} onChange={(e) => setEwalletProvider(e.target.value)} className="input" placeholder="mis. GoPay / DANA / OVO" />
              </div>
              <div>
                <label className="label">Nomor E-Wallet</label>
                <input value={ewalletNumber} onChange={(e) => setEwalletNumber(e.target.value)} className="input" placeholder="0812-xxxx-xxxx" />
              </div>
            </div>
            <div>
              <label className="label">Modal Kas Awal Shift / Cash Float (Rp)</label>
              <input type="number" min={0} step="10000" value={openingCashFloat} onChange={(e) => setOpeningCashFloat(e.target.value)} className="input" />
              <p className="text-[11px] text-stone-400 mt-1">Saldo uang tunai awal di laci kasir untuk kembalian harian.</p>
            </div>
            <div className="pt-3 border-t border-cream-200 flex justify-end">
              <button className="btn-primary h-11 px-6" disabled={pending}>{pending ? <Spinner /> : <Save className="size-4" />}Simpan Pengaturan Payment</button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
