import "server-only";
import { connection } from "next/server";
import { features } from "@/lib/env";

export interface SessionUser {
  id: string;
  name: string | null;
  email: string | null;
  image: string | null;
}

/** The signed-in user, or null (also null when accounts aren't configured). */
export async function getSessionUser(): Promise<SessionUser | null> {
  await connection(); // per-request: reads cookies and may generate tokens
  if (!features().accounts) return null;
  const { auth } = await import("@/lib/auth");
  const session = await auth();
  const u = session?.user;
  if (!u?.id) return null;
  return { id: u.id, name: u.name ?? null, email: u.email ?? null, image: u.image ?? null };
}
