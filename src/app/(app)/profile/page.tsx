import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/auth";
import { ProfileClient } from "./client";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const me = await requirePage();
  const user = await prisma.user.findUnique({ where: { id: me.id }, select: { name: true, email: true, phone: true, role: true } });
  return <ProfileClient user={user ?? { name: me.name, email: me.email, phone: null, role: me.role }} />;
}
