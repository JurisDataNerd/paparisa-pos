"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { PageHeader, Spinner, useToast } from "@/components/ui";
import { Logo } from "@/components/logo";
import type { StoreSettings } from "@/lib/auth";
import { saveSettingsAction } from "./actions";

export function SettingsClient({ settings }: { settings: StoreSettings }) {
  const toast = useToast();
  const router = useRouter();
  const [storeName, setStoreName] = useState(settings.storeName);
  const [address, setAddress] = useState(settings.address);
  const [phone, setPhone] = useState(settings.phone);
  const [taxRate, setTaxRate] = useState(String(settings.taxRate));
  const [serviceRate, setServiceRate] = useState(String(settings.serviceRate));
  const [defaultDiscountRate, setDefaultDiscountRate] = useState(String(settings.defaultDiscountRate));
  const [maxDiscountRate, setMaxDiscountRate] = useState(String(settings.maxDiscountRate));
  const [receiptFooter, setReceiptFooter] = useState(settings.receiptFooter);
  const [pending, start] = useTransition();

  const onSave = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await saveSettingsAction({ storeName, address, phone, taxRate, serviceRate, defaultDiscountRate, maxDiscountRate, receiptFooter });
      if ("error" in res && res.error) toast("error", res.error);
      else { toast("success", "Pengaturan toko disimpan"); router.refresh(); }
    });
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1400px] mx-auto">
      <PageHeader title="Settings" subtitle="Konfigurasi identitas toko, diskon, pajak, service charge, dan struk." />

      <div className="grid lg:grid-cols-5 gap-6">
        <form onSubmit={onSave} className="card p-6 lg:col-span-3 space-y-4">
          <div><label className="label">Nama Toko</label><input value={storeName} onChange={(e) => setStoreName(e.target.value)} className="input" required /></div>
          <div><label className="label">Alamat</label><input value={address} onChange={(e) => setAddress(e.target.value)} className="input" /></div>
          <div><label className="label">Telepon</label><input value={phone} onChange={(e) => setPhone(e.target.value)} className="input" /></div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div><label className="label">Pajak (%)</label><input type="number" min={0} max={100} step="0.5" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className="input" /></div>
            <div><label className="label">Service Charge (%)</label><input type="number" min={0} max={100} step="0.5" value={serviceRate} onChange={(e) => setServiceRate(e.target.value)} className="input" /></div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-cream-200">
            <div>
              <label className="label">Diskon Default / Promo (%)</label>
              <input type="number" min={0} max={100} step="1" value={defaultDiscountRate} onChange={(e) => setDefaultDiscountRate(e.target.value)} className="input" />
              <p className="text-[11px] text-stone-400 mt-1">Otomatis diterapkan pada transaksi baru di POS.</p>
            </div>
            <div>
              <label className="label">Batas Maksimal Diskon Kasir (%)</label>
              <input type="number" min={0} max={100} step="1" value={maxDiscountRate} onChange={(e) => setMaxDiscountRate(e.target.value)} className="input" />
              <p className="text-[11px] text-stone-400 mt-1">Batas maksimum diskon manual yang boleh diberikan kasir.</p>
            </div>
          </div>
          <div><label className="label">Footer Struk</label><textarea value={receiptFooter} onChange={(e) => setReceiptFooter(e.target.value)} className="input h-20 py-2 resize-none" /></div>
          <div className="pt-2"><button className="btn-primary" disabled={pending}>{pending ? <Spinner /> : <Save className="size-4" />}Simpan Pengaturan</button></div>
        </form>

        <div className="lg:col-span-2">
          <div className="card p-6">
            <p className="text-xs font-bold uppercase text-stone-400 mb-4">Pratinjau Header Struk</p>
            <div className="mx-auto max-w-[300px] rounded-2xl border border-dashed border-cream-300 p-5 font-mono text-xs text-stone-700 text-center">
              <div className="flex justify-center mb-2"><Logo className="size-10" /></div>
              <p className="font-sans font-extrabold text-base text-black">{(storeName || "PAPARISA COFFEE").toUpperCase()}</p>
              <p>{address || "Banda Neira, Maluku"}</p>
              {phone && <p>Telp. {phone}</p>}
              <div className="my-3 border-t border-dashed border-stone-300" />
              <div className="flex justify-between"><span>Diskon Default</span><span>{defaultDiscountRate || 0}%</span></div>
              <div className="flex justify-between"><span>Maks. Diskon</span><span>{maxDiscountRate || 0}%</span></div>
              <div className="flex justify-between"><span>Pajak</span><span>{taxRate || 0}%</span></div>
              <div className="flex justify-between"><span>Service</span><span>{serviceRate || 0}%</span></div>
              <div className="my-3 border-t border-dashed border-stone-300" />
              <p className="text-[11px]">{receiptFooter || "Terima kasih!"}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
