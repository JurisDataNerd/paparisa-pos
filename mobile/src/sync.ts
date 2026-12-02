import AsyncStorage from "@react-native-async-storage/async-storage";
import { getPendingOrders, markOrdersSynced, saveMenuSnapshot, type LocalCategory, type LocalProduct, type LocalSettings } from "./db";

export type AuthSession = {
  serverUrl: string;
  token: string;
  offlineOnly?: boolean;
  user: { id: string; name: string; email: string; role: string };
};

const SESSION_KEY = "ppr_mobile_session_v2";

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (e) {
    if (e instanceof Error && e.name === "AbortError") {
      throw new Error("Waktu koneksi habis (timeout). Pastikan server aktif & di Wi-Fi yang sama, atau gunakan Mode Offline.");
    }
    throw new Error("Server tidak dapat dijangkau. Pastikan server POS menyala di jaringan yang sama, atau klik 'Masuk Mode Offline' di bawah.");
  } finally {
    clearTimeout(id);
  }
}

export async function loadSession(): Promise<AuthSession | null> {
  const raw = await AsyncStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthSession;
  } catch {
    return null;
  }
}

export async function saveSession(session: AuthSession) {
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export async function clearSession() {
  await AsyncStorage.removeItem(SESSION_KEY);
}

export async function enterOfflineMode(serverUrl: string, email: string): Promise<AuthSession> {
  const name = email.includes("admin") ? "Admin Paparisa (Offline)" : "Kasir Paparisa (Offline)";
  const session: AuthSession = {
    serverUrl: serverUrl.trim().replace(/\/+$/, ""),
    token: "",
    offlineOnly: true,
    user: { id: "offline-user", name, email: email.trim() || "kasir@paparisa.id", role: "CASHIER" },
  };
  await saveSession(session);
  return session;
}

export async function loginMobile(serverUrl: string, email: string, password: string): Promise<AuthSession> {
  const cleanUrl = serverUrl.trim().replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(cleanUrl)) {
    throw new Error("URL Server harus diawali http:// atau https://");
  }
  const res = await fetchWithTimeout(`${cleanUrl}/api/mobile/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim(), password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Email atau kata sandi salah.");
  const session: AuthSession = { serverUrl: cleanUrl, token: data.token, offlineOnly: false, user: data.user };
  await saveSession(session);
  return session;
}

export async function syncMenuFromServer(session: AuthSession) {
  if (!session.token) throw new Error("Mode Offline aktif. Sambungkan ke server terlebih dahulu di menu Server.");
  const res = await fetchWithTimeout(`${session.serverUrl}/api/sync/menu`, {
    headers: { Authorization: `Bearer ${session.token}` },
  });
  if (!res.ok) throw new Error("Gagal mengunduh menu dari server.");
  const data = (await res.json()) as {
    syncedAt: string;
    categories: LocalCategory[];
    products: LocalProduct[];
    settings: LocalSettings;
  };
  saveMenuSnapshot(data.categories, data.products, data.settings);
  return data;
}

export async function syncPendingOrders(session: AuthSession): Promise<{ synced: number; failed: number }> {
  const pending = getPendingOrders();
  if (!pending.length) return { synced: 0, failed: 0 };
  if (!session.token) throw new Error("Mode Offline aktif. Hubungkan akun ke server di menu Server untuk sinkronisasi.");

  const res = await fetchWithTimeout(`${session.serverUrl}/api/sync/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.token}`,
    },
    body: JSON.stringify({ orders: pending }),
  });
  if (!res.ok) throw new Error("Gagal mengirim transaksi offline.");
  const data = (await res.json()) as {
    syncedCodes: string[];
    skippedCodes: string[];
    errors: { code: string; error: string }[];
  };
  const done = [...(data.syncedCodes || []), ...(data.skippedCodes || [])];
  markOrdersSynced(done);
  return { synced: done.length, failed: data.errors?.length || 0 };
}
