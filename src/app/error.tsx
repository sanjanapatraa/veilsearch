"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main" className="grid min-h-svh place-items-center px-6 text-center">
      <div>
        <p className="font-display text-3xl font-semibold">Something went wrong.</p>
        <p className="mt-3 text-fg-muted">The error has not been logged with any of your data. Try again, or head home.</p>
        <div className="mt-8 flex justify-center gap-3">
          <button type="button" onClick={reset} className="rounded-full border border-border px-5 py-2.5 text-sm hover:border-border-strong">
            Try again
          </button>
          <Link href="/" className="rounded-full border border-border px-5 py-2.5 text-sm hover:border-border-strong">
            Home
          </Link>
        </div>
      </div>
    </main>
  );
}
