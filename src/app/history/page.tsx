import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Aurora } from "@/components/fx/aurora";
import { Reveal } from "@/components/fx/reveal";
import { SiteHeader } from "@/components/layout/site-header";
import { EntryList } from "@/components/account/entry-list";
import { features } from "@/lib/env";
import { listHistory } from "@/lib/history";
import { getPreferences } from "@/lib/prefs-store";
import { getSessionUser } from "@/lib/session";

export const metadata: Metadata = { title: "History" };

async function Loader() {
  if (!features().accounts) redirect("/settings");
  const user = await getSessionUser();
  if (!user) redirect("/signin?callbackUrl=/history");
  const prefs = await getPreferences();
  if (!prefs.historyEnabled) {
    return (
      <div className="glass rounded-3xl px-6 py-14 text-center">
        <p className="font-display text-xl font-semibold">History is off</p>
        <p className="mx-auto mt-2 max-w-md text-sm text-fg-muted">VeilSearch doesn&apos;t keep your searches unless you ask it to.</p>
        <Link href="/settings" className="mt-6 inline-flex rounded-full border border-border px-4 py-2 text-sm transition-colors hover:border-border-strong">
          Turn it on in settings
        </Link>
      </div>
    );
  }
  const entries = (await listHistory(user.id)).map((e) => ({ id: e.id, query: e.query, category: e.category, at: e.searchedAt.toISOString() }));
  return <EntryList kind="history" initial={entries} />;
}

export default function Page() {
  return (
    <>
      <Aurora intensity={0.4} />
      <SiteHeader />
      <main id="main" className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <Reveal className="mb-8">
          <h1 className="font-display text-4xl font-semibold tracking-tight">History</h1>
          <p className="mt-2 text-fg-muted">Your recent searches. Kept only while history is on, and deleted automatically.</p>
        </Reveal>
        <Suspense fallback={<div className="glass h-64 animate-pulse rounded-3xl" />}>
          <Loader />
        </Suspense>
      </main>
    </>
  );
}
