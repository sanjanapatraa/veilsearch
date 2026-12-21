import { RotateCw, ServerCrash } from "lucide-react";

/** Shown when the SearXNG backend is down or rate limits are hit. */
export function SearchError({ title, message, retryHref }: { title: string; message: string; retryHref?: string }) {
  return (
    <div role="alert" className="glass rounded-3xl px-6 py-14 text-center">
      <ServerCrash className="mx-auto mb-4 h-8 w-8 text-fg-subtle" />
      <p className="font-display text-xl font-semibold">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-fg-muted">{message}</p>
      {retryHref && (
        <a
          href={retryHref}
          className="mt-6 inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
        >
          <RotateCw className="h-4 w-4" /> Try again
        </a>
      )}
    </div>
  );
}
