import { Boxes, CircleHelp, Keyboard, Mail, Phone, Printer, ReceiptText, ShoppingCart } from "lucide-react";
import { requirePage } from "@/lib/auth";
import { PageHeader } from "@/components/ui";

export default async function HelpPage() {
  await requirePage();
  const guides = [
    { icon: ShoppingCart, title: "Transaksi Kasir (POS)", desc: "Pilih kategori atau cari menu, klik tombol + untuk tambah cepat atau klik kartu produk untuk memilih suhu, ukuran, dan tingkat gula." },
    { icon: ReceiptText, title: "Pembayaran & Struk", desc: "Tekan Bayar Sekarang di kolom pesanan. Pilih Tunai, QRIS, Debit, atau Transfer. Untuk Tunai, masukkan nominal atau gunakan tombol nominal cepat." },
    { icon: Printer, title: "Cetak Struk", desc: "Setelah pembayaran berhasil, klik Cetak Struk untuk mencetak ke printer thermal 80mm. Anda juga bisa cetak ulang dari menu Pesanan." },
    { icon: Boxes, title: "Kelola Stok", desc: "Stok otomatis berkurang saat transaksi berhasil dan kembali jika pesanan dibatalkan. Lakukan penambahan atau penyesuaian di menu Inventaris." },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      <PageHeader title="Bantuan & Dukungan" subtitle="Panduan singkat operasional Paparisa Coffee POS." />

      <div className="grid sm:grid-cols-2 gap-4">
        {guides.map((g) => {
          const I = g.icon;
          return (
            <div key={g.title} className="card p-5 flex gap-4">
              <span className="grid place-items-center size-11 rounded-2xl bg-teal-50 text-teal-600 shrink-0"><I className="size-5" /></span>
              <div>
                <h3 className="font-bold text-forest-900">{g.title}</h3>
                <p className="text-sm text-stone-500 mt-1">{g.desc}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="card p-6 space-y-3">
          <h3 className="font-bold text-forest-900 flex items-center gap-2"><Keyboard className="size-5 text-ocean-500" />Pintasan Keyboard</h3>
          <div className="flex justify-between text-sm border-b border-cream-100 pb-2"><span className="text-stone-600">Pencarian global</span><kbd className="px-2 py-0.5 rounded bg-cream-100 font-mono text-xs">⌘K / Ctrl+K</kbd></div>
          <div className="flex justify-between text-sm"><span className="text-stone-600">Tutup modal</span><kbd className="px-2 py-0.5 rounded bg-cream-100 font-mono text-xs">Esc</kbd></div>
        </div>

        <div className="card p-6 space-y-3">
          <h3 className="font-bold text-forest-900 flex items-center gap-2"><CircleHelp className="size-5 text-forest-600" />Hubungi Dukungan</h3>
          <p className="text-sm text-stone-500">Butuh bantuan teknis atau pengaturan printer thermal? Hubungi tim IT Paparisa Coffee.</p>
          <div className="space-y-1.5 text-sm font-medium text-forest-800">
            <p className="flex items-center gap-2"><Phone className="size-4 text-teal-600" />0910-21234 (Banda Neira)</p>
            <p className="flex items-center gap-2"><Mail className="size-4 text-teal-600" />support@paparisa.id</p>
          </div>
        </div>
      </div>
    </div>
  );
}
