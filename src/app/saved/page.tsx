import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Aurora } from "@/components/fx/aurora";
import { Reveal } from "@/components/fx/reveal";
import { SiteHeader } from "@/components/layout/site-header";
import { EntryList } from "@/components/account/entry-list";
import { features } from "@/lib/env";
import { listSaved } from "@/lib/saved";
import { getSessionUser } from "@/lib/session";

export const metadata: Metadata = { title: "Saved searches" };

async function Loader() {
  if (!features().accounts) redirect("/settings");
  const user = await getSessionUser();
  if (!user) redirect("/signin?callbackUrl=/saved");
  const entries = (await listSaved(user.id)).map((e) => ({ id: e.id, query: e.query, category: e.category, label: e.label, at: e.createdAt.toISOString() }));
  return <EntryList kind="saved" initial={entries} />;
}

export default function Page() {
  return (
    <>
      <Aurora intensity={0.4} />
      <SiteHeader />
      <main id="main" className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <Reveal className="mb-8">
          <h1 className="font-display text-4xl font-semibold tracking-tight">Saved searches</h1>
          <p className="mt-2 text-fg-muted">Searches you starred. Only you can see them.</p>
        </Reveal>
        <Suspense fallback={<div className="glass h-64 animate-pulse rounded-3xl" />}>
          <Loader />
        </Suspense>
      </main>
    </>
  );
}
