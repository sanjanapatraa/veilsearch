import { Suspense, ViewTransition } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Aurora } from "@/components/fx/aurora";
import { ScrollProgress } from "@/components/fx/scroll-progress";
import { SiteHeader } from "@/components/layout/site-header";
import { CategoryTabs } from "@/components/search/category-tabs";
import { SearchBox } from "@/components/search/search-box";
import { ResultsSkeleton } from "@/components/results/results-skeleton";
import { ResultsView } from "@/components/results/results-view";
import { SearchError } from "@/components/results/search-error";
import { features } from "@/lib/env";
import { recordHistory } from "@/lib/history";
import { getPreferences } from "@/lib/prefs-store";
import { rateLimit } from "@/lib/rate-limit";
import { runSearch } from "@/lib/search";
import { isSaved } from "@/lib/saved";
import { SearxngError } from "@/lib/searxng";
import { getSessionUser } from "@/lib/session";
import { firstValues, searchParamsSchema } from "@/lib/validation";
import type { SearchResponse } from "@/types/search";

type Params = PageProps<"/search">["searchParams"];

async function parse(searchParams: Params) {
  const parsed = searchParamsSchema.safeParse(firstValues(await searchParams));
  if (!parsed.success) redirect("/");
  return parsed.data;
}

async function Header({ searchParams }: { searchParams: Params }) {
  const p = await parse(searchParams);
  return (
    <SiteHeader below={<CategoryTabs query={p.q} active={p.category} />}>
      <SearchBox key={`${p.q}|${p.category}`} initialQuery={p.q} category={p.category} />
    </SiteHeader>
  );
}

async function Results({ searchParams }: { searchParams: Params }) {
  const p = await parse(searchParams);
  const limit = await rateLimit("search", await headers());
  if (!limit.ok) {
    return <SearchError title="Slow down a little" message={`You've searched a lot in a short time. Try again in ${limit.retryAfter} seconds.`} />;
  }

  const [prefs, user] = await Promise.all([getPreferences(), getSessionUser()]);
  let data: SearchResponse;
  try {
    data = await runSearch(p, prefs);
  } catch (err) {
    if (err instanceof SearxngError) {
      const qs = new URLSearchParams({ q: p.q, ...(p.category !== "general" ? { category: p.category } : {}) });
      return (
        <SearchError
          title="Search is taking a break"
          message={err.kind === "timeout" ? "The engines took too long to answer. Please try again." : "The search backend is not reachable right now. Please try again in a moment."}
          retryHref={`/search?${qs.toString()}`}
        />
      );
    }
    throw err;
  }

  if (data.redirect) redirect(data.redirect);
  const [, saved] = await Promise.all([recordHistory(p.q, p.category, prefs), user ? isSaved(user.id, p.q, p.category) : false]);

  const f = features();
  return (
    <ResultsView
      data={data}
      newTab={prefs.openInNewTab}
      aiAvailable={f.aiSummaries && prefs.aiSummaryEnabled}
      aiAuto={prefs.aiSummaryAuto}
      signedIn={user !== null}
      saved={saved}
    />
  );
}

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <>
      <ScrollProgress />
      <Aurora intensity={0.45} />
      <Suspense
        fallback={
          <SiteHeader>
            <SearchBox />
          </SiteHeader>
        }
      >
        <Header searchParams={searchParams} />
      </Suspense>
      <main id="main" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:pl-[calc(1.5rem+148px)]">
        <Suspense
          fallback={
            <ViewTransition exit="slide-down" default="none">
              <ResultsSkeleton />
            </ViewTransition>
          }
        >
          <ViewTransition enter="slide-up" default="none">
            <Results searchParams={searchParams} />
          </ViewTransition>
        </Suspense>
      </main>
    </>
  );
}
