"use server";

import { features } from "@/lib/env";
import { signIn, signOut } from "@/lib/auth";

const PROVIDERS = new Set(["github", "google"]);

/** Starts OAuth sign-in. `next` must be a same-site path. */
export async function signInWith(provider: string, next: string) {
  if (!features().accounts || !PROVIDERS.has(provider)) return;
  const redirectTo = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  await signIn(provider, { redirectTo });
}

export async function signOutAction() {
  if (!features().accounts) return;
  await signOut({ redirectTo: "/" });
}
