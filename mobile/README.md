# Paparisa Coffee POS — Android Offline-First & Thermal Bluetooth App

Aplikasi kasir Android (Tablet & HP) berbasis **Expo React Native + SQLite lokal** yang tetap bisa melayani transaksi dan mencetak struk **saat internet putus atau mati listrik**, lalu otomatis sinkron ke server Supabase saat sinyal kembali.

## Fitur Utama
- **Offline-First (`expo-sqlite`):** Menu, harga, stok, dan pengaturan tersimpan lokal di tablet/HP.
- **Antrean Sync Otomatis:** Transaksi offline disimpan dengan status `PENDING`, otomatis terkirim ke `/api/sync/orders` begitu internet menyala (anti-duplikat / idempotent).
- **Layout Responsif:** Otomatis tampil 2 kolom di **Tablet Android** dan mode layar penuh + floating cart di **HP Android**.
- **Thermal Bluetooth Printer (58mm/80mm):** Format struk ESC/POS 32-kolom siap cetak.

## 1. Install Dependensi
```bash
cd mobile
npm install
```

## 2. Tes Cepat di Expo Go
```bash
npx expo start
```
*(Catatan: transaksi offline, SQLite, dan sync berjalan penuh di Expo Go. Untuk cetak Bluetooth native, lanjut ke langkah 3.)*

## 3. Build APK Android (dengan Bluetooth Thermal Printer)
Untuk mengaktifkan modul Bluetooth native pada APK produksi:
```bash
cd mobile
npm install react-native-bluetooth-escpos-printer --legacy-peer-deps
eas login
eas build -p android --profile preview
```
Setelah selesai, unduh file **`.apk`** dari link Expo dan pasang di tablet & HP Android kasir.
