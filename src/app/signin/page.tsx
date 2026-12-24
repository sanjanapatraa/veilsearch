import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { Aurora } from "@/components/fx/aurora";
import { Reveal } from "@/components/fx/reveal";
import { Logo } from "@/components/layout/logo";
import { features } from "@/lib/env";
import { signInWith } from "@/lib/auth-actions";
import { getSessionUser } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in" };

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden fill="currentColor">
      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.29-1.69-1.29-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.26-1.7 3.7-5.5 3.7-3.3 0-6-2.74-6-6.1s2.7-6.1 6-6.1c1.88 0 3.14.8 3.86 1.49l2.63-2.54C16.84 2.99 14.64 2 12 2 6.98 2 2.9 6.08 2.9 11.1S6.98 20.2 12 20.2c6.93 0 9.1-4.86 9.1-7.37 0-.5-.05-.88-.12-1.26H12Z" />
    </svg>
  );
}

async function SignInOptions({ searchParams }: { searchParams: PageProps<"/signin">["searchParams"] }) {
  const f = features();
  if (!f.accounts) redirect("/");
  if (await getSessionUser()) redirect("/");
  const sp = await searchParams;
  const next = typeof sp.callbackUrl === "string" ? sp.callbackUrl : "/";
  const error = typeof sp.error === "string";

  const btn =
    "shine flex w-full items-center justify-center gap-3 rounded-2xl border border-border bg-bg-elevated px-5 py-3.5 font-medium transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong";

  return (
    <div className="space-y-3">
      {error && <p className="rounded-xl bg-rose-500/10 px-4 py-2.5 text-sm text-rose-400">Sign-in failed. Please try again.</p>}
      {f.github && (
        <form action={signInWith.bind(null, "github", next)}>
          <button type="submit" className={btn}>
            <GitHubIcon /> Continue with GitHub
          </button>
        </form>
      )}
      {f.google && (
        <form action={signInWith.bind(null, "google", next)}>
          <button type="submit" className={btn}>
            <GoogleIcon /> Continue with Google
          </button>
        </form>
      )}
    </div>
  );
}

export default function SignInPage({ searchParams }: PageProps<"/signin">) {
  return (
    <main id="main" className="grid min-h-svh place-items-center px-4">
      <Aurora intensity={0.8} />
      <Reveal className="glass w-full max-w-sm rounded-[28px] p-8">
        <Logo />
        <h1 className="mt-8 font-display text-2xl font-semibold tracking-tight">Sync your settings</h1>
        <p className="mt-2 text-sm text-fg-muted">An account is optional. It keeps your site rules, engine weights and saved searches across devices.</p>
        <div className="mt-7">
          <Suspense fallback={<div className="h-28" />}>
            <SignInOptions searchParams={searchParams} />
          </Suspense>
        </div>
        <p className="mt-6 flex items-start gap-2 text-xs text-fg-subtle">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
          We store only your name, email and avatar. Search history stays off unless you turn it on.
        </p>
      </Reveal>
    </main>
  );
}
