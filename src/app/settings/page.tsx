import type { Metadata } from "next";
import { Suspense } from "react";
import { Aurora } from "@/components/fx/aurora";
import { Reveal } from "@/components/fx/reveal";
import { SiteHeader } from "@/components/layout/site-header";
import { SettingsView } from "@/components/settings/settings-view";
import { features } from "@/lib/env";
import { getPreferences } from "@/lib/prefs-store";
import { searxngEngines } from "@/lib/searxng";
import { getSessionUser } from "@/lib/session";

export const metadata: Metadata = { title: "Settings" };

async function SettingsLoader() {
  const [prefs, engines, user] = await Promise.all([getPreferences(), searxngEngines(), getSessionUser()]);
  const f = features();
  return (
    <SettingsView
      initial={prefs}
      engines={engines}
      signedIn={user !== null}
      accountsEnabled={f.accounts}
      aiAvailable={f.aiSummaries}
      userEmail={user?.email ?? null}
    />
  );
}

export default function SettingsPage() {
  return (
    <>
      <Aurora intensity={0.4} />
      <SiteHeader />
      <main id="main" className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <Reveal className="mb-10">
          <h1 className="font-display text-4xl font-semibold tracking-tight">Settings</h1>
          <p className="mt-2 text-fg-muted">Tune results to you. Nothing here is shared with search engines.</p>
        </Reveal>
        <Suspense fallback={<div className="glass h-96 animate-pulse rounded-3xl" />}>
          <SettingsLoader />
        </Suspense>
      </main>
    </>
  );
}
