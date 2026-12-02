import {
  LayoutDashboard, ShoppingCart, Coffee, Tags, Users, ReceiptText, Boxes, BarChart3, Wallet, UserCog, CreditCard, Settings,
} from "lucide-react";

export const ALL = ["ADMIN", "MANAGER", "CASHIER", "BARISTA"];
export const MGMT = ["ADMIN", "MANAGER"];

export const NAV = [
  { href: "/dashboard", label: "Dasbor", icon: LayoutDashboard, roles: ALL },
  { href: "/pos", label: "Kasir (POS)", icon: ShoppingCart, roles: ALL },
  { href: "/products", label: "Produk", icon: Coffee, roles: MGMT },
  { href: "/categories", label: "Kategori", icon: Tags, roles: MGMT },
  { href: "/customers", label: "Pelanggan", icon: Users, roles: ALL },
  { href: "/orders", label: "Pesanan", icon: ReceiptText, roles: ALL },
  { href: "/inventory", label: "Inventaris", icon: Boxes, roles: MGMT },
  { href: "/reports", label: "Laporan", icon: BarChart3, roles: MGMT },
  { href: "/expenses", label: "Pengeluaran", icon: Wallet, roles: MGMT },
  { href: "/employees", label: "Karyawan", icon: UserCog, roles: ["ADMIN"] },
  { href: "/payments", label: "Pembayaran", icon: CreditCard, roles: ["ADMIN"] },
  { href: "/settings", label: "Pengaturan", icon: Settings, roles: ["ADMIN"] },
];

export function canAccess(path: string, role: string) {
  const item = NAV.find((n) => path === n.href || path.startsWith(n.href + "/"));
  return !item || item.roles.includes(role);
}
