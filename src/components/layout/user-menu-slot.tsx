import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { features } from "@/lib/env";
import { getSessionUser } from "@/lib/session";
import { UserMenu } from "@/components/layout/user-menu";

async function UserMenuInner() {
  await connection(); // decided per request, never baked into the static shell
  if (!features().accounts) return null;
  const user = await getSessionUser();
  if (!user) {
    return (
      <Link
        href="/signin"
        className="inline-flex h-9 items-center rounded-full border border-border px-4 text-sm text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
      >
        Sign in
      </Link>
    );
  }
  return <UserMenu user={user} />;
}

/** Account entry point in headers: "Sign in" or the avatar menu. Streams in after the shell. */
export function UserMenuSlot() {
  return (
    <Suspense fallback={<span className="inline-block h-9 w-9" aria-hidden />}>
      <UserMenuInner />
    </Suspense>
  );
}
