import { getSettings, requirePage } from "@/lib/auth";
import { SettingsClient } from "./client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await requirePage(["ADMIN"]);
  const settings = await getSettings();
  return <SettingsClient settings={settings} />;
}
