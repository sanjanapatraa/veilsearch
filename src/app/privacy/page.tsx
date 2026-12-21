import type { Metadata } from "next";
import { Aurora } from "@/components/fx/aurora";
import { Reveal } from "@/components/fx/reveal";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

export const metadata: Metadata = { title: "Privacy" };

const SECTIONS: { id?: string; title: string; body: React.ReactNode }[] = [
  {
    title: "What we never do",
    body: (
      <ul className="list-disc space-y-1.5 pl-5">
        <li>We never log your searches. The app has no query logging, and our search backend runs with request logs off.</li>
        <li>We never send your IP address, cookies or browser details to search engines. Our server asks them on your behalf.</li>
        <li>No ads, no analytics, no third-party scripts or fonts. Thumbnails load through our own image proxy.</li>
        <li>Links go straight to the site, with tracking parameters removed and no referrer sent.</li>
      </ul>
    ),
  },
  {
    title: "What is stored, and only if you choose",
    body: (
      <ul className="list-disc space-y-1.5 pl-5">
        <li>
          <strong>Settings without an account</strong> live in a cookie in your browser (theme, safe search, site rules). We can&apos;t see them
          between visits.
        </li>
        <li>
          <strong>With an account</strong> (optional, via GitHub or Google) we store your name, email, avatar and settings so they sync across
          devices.
        </li>
        <li>
          <strong>Search history</strong> is off by default. If you turn it on, entries delete themselves after the number of days you pick (30 by
          default), and you can wipe them at any time.
        </li>
        <li>
          <strong>Rate limiting</strong> uses a one-way hash of your IP address that changes every day and expires within 24 hours.
        </li>
      </ul>
    ),
  },
  {
    title: "AI summaries",
    body: (
      <p>
        Off by default. When you ask for one, we send your query and the titles, snippets and links of the top results to Anthropic&apos;s API to
        write the summary. No account or identifying information is sent, and the summary isn&apos;t stored by VeilSearch.
      </p>
    ),
  },
  {
    title: "Honest limits",
    body: (
      <p>
        Search URLs contain your query (that&apos;s what makes back, refresh and sharing work). Our hosting provider keeps short-lived request logs
        that can include those URLs. For zero third-party logs, self-host VeilSearch: it&apos;s open source.
      </p>
    ),
  },
  {
    id: "default-search",
    title: "Make VeilSearch your default search engine",
    body: (
      <ul className="list-disc space-y-1.5 pl-5">
        <li>
          <strong>Chrome, Edge, Brave:</strong> visit VeilSearch once, then Settings → Search engine → Manage search engines → VeilSearch → Make
          default. If it isn&apos;t listed, add it with the URL <code className="rounded bg-fg/[0.06] px-1.5 py-0.5 font-mono text-[13px]">/search?q=%s</code>{" "}
          on this site.
        </li>
        <li>
          <strong>Firefox:</strong> right-click the address bar → Add “VeilSearch”, then Settings → Search → Default Search Engine.
        </li>
        <li>
          <strong>Search operators:</strong> type <code className="font-mono">!!w term</code> to jump straight to Wikipedia, or{" "}
          <code className="font-mono">!ddg term</code> to use only DuckDuckGo.
        </li>
      </ul>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <>
      <Aurora intensity={0.5} />
      <SiteHeader />
      <main id="main" className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <Reveal>
          <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">Privacy, in plain words.</h1>
          <p className="mt-4 text-lg text-fg-muted">VeilSearch is built so that there is as little as possible to protect in the first place.</p>
        </Reveal>
        <div className="mt-12 space-y-6">
          {SECTIONS.map((s) => (
            <Reveal key={s.title} as="section">
              <div id={s.id} className="glass scroll-mt-28 rounded-3xl p-6 leading-relaxed text-fg-muted sm:p-8">
                <h2 className="mb-3 text-xl font-semibold tracking-tight text-fg">{s.title}</h2>
                {s.body}
              </div>
            </Reveal>
          ))}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
