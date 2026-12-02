import { NativeModules, PermissionsAndroid, Platform } from "react-native";
import type { LocalOrder, LocalSettings } from "./db";

export type BluetoothDevice = {
  name: string;
  address: string;
};

export const rupiah = (n: number) =>
  "Rp" + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");

const PAYMENT_LABEL: Record<string, string> = {
  CASH: "Tunai",
  QRIS: "QRIS",
  DEBIT: "Kartu Debit",
  TRANSFER: "Transfer Bank",
};

const padLine = (left: string, right: string, width = 32) => {
  const space = Math.max(1, width - left.length - right.length);
  return left + " ".repeat(space) + right;
};

/** Format 58mm (32-char) thermal receipt text */
export function formatReceiptText(order: LocalOrder, settings: LocalSettings): string {
  const sep = "--------------------------------";
  const dt = new Date(order.createdAt);
  const dateStr = `${String(dt.getDate()).padStart(2, "0")}/${String(dt.getMonth() + 1).padStart(2, "0")}/${dt.getFullYear()} ${String(dt.getHours()).padStart(2, "0")}:${String(dt.getMinutes()).padStart(2, "0")}`;

  const lines: string[] = [
    settings.storeName.toUpperCase(),
    settings.address,
    settings.phone ? `Telp: ${settings.phone}` : "",
    sep,
    padLine("No", order.code),
    padLine("Waktu", dateStr),
    padLine("Kasir", order.cashierName),
    order.guestName ? padLine("Pelanggan", order.guestName) : "",
    padLine("Tipe", order.orderType === "TAKE_AWAY" ? "Take Away" : "Dine In"),
    sep,
  ].filter(Boolean);

  for (const it of order.items) {
    lines.push(it.name);
    if (it.options) lines.push(`  ${it.options}`);
    if (it.note) lines.push(`  * ${it.note}`);
    lines.push(padLine(`  ${it.quantity}x ${rupiah(it.price)}`, rupiah(it.subtotal)));
  }

  lines.push(sep);
  lines.push(padLine("Subtotal", rupiah(order.subtotal)));
  if (order.discount > 0) lines.push(padLine("Diskon", "-" + rupiah(order.discount)));
  if (order.service > 0) lines.push(padLine("Service", rupiah(order.service)));
  if (order.tax > 0) lines.push(padLine("Pajak", rupiah(order.tax)));
  lines.push(sep);
  lines.push(padLine("TOTAL", rupiah(order.total)));
  lines.push(padLine(PAYMENT_LABEL[order.paymentMethod] || order.paymentMethod, rupiah(order.amountPaid)));
  if (order.change > 0) lines.push(padLine("Kembali", rupiah(order.change)));
  lines.push(sep);
  lines.push(settings.receiptFooter || "Terima kasih!");
  lines.push("");
  return lines.join("\n");
}

// Optional native Bluetooth ESC/POS bridge (uses NativeModules so Metro never fails bundling)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getNativePrinter(): { BluetoothManager: any; BluetoothEscposPrinter: any } | null {
  const { BluetoothManager, BluetoothEscposPrinter } = NativeModules;
  if (BluetoothManager && BluetoothEscposPrinter) {
    return { BluetoothManager, BluetoothEscposPrinter };
  }
  return null;
}

export async function requestBluetoothPermissions(): Promise<boolean> {
  if (Platform.OS !== "android") return true;
  if (Platform.Version >= 31) {
    const res = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    ]);
    return Object.values(res).every((v) => v === PermissionsAndroid.RESULTS.GRANTED);
  }
  const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
  return granted === PermissionsAndroid.RESULTS.GRANTED;
}

export async function scanBluetoothPrinters(): Promise<{ devices: BluetoothDevice[]; nativeAvailable: boolean }> {
  const mod = getNativePrinter();
  if (!mod) return { devices: [], nativeAvailable: false };
  const ok = await requestBluetoothPermissions();
  if (!ok) throw new Error("Izin Bluetooth ditolak.");
  const raw = await mod.BluetoothManager.scanDevices();
  const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
  const list: BluetoothDevice[] = [...(parsed.paired || []), ...(parsed.found || [])].filter((d) => d?.address);
  // Deduplicate by MAC address
  const map = new Map<string, BluetoothDevice>();
  for (const d of list) map.set(d.address, { name: d.name || "Thermal Printer", address: d.address });
  return { devices: [...map.values()], nativeAvailable: true };
}

export async function connectBluetoothPrinter(address: string) {
  const mod = getNativePrinter();
  if (!mod) throw new Error("Modul Bluetooth hanya aktif di APK hasil EAS Build.");
  await mod.BluetoothManager.connect(address);
}

export async function printThermalReceipt(order: LocalOrder, settings: LocalSettings): Promise<{ printed: boolean; text: string }> {
  const text = formatReceiptText(order, settings);
  const mod = getNativePrinter();
  if (!mod) return { printed: false, text };
  await mod.BluetoothEscposPrinter.printerInit();
  await mod.BluetoothEscposPrinter.printText(text + "\n\n\n", {});
  return { printed: true, text };
}
