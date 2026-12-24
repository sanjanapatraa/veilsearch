import Link from "next/link";
import { Aurora } from "@/components/fx/aurora";

export default function NotFound() {
  return (
    <main id="main" className="grid min-h-svh place-items-center px-6 text-center">
      <Aurora intensity={0.6} />
      <div>
        <p className="text-gradient font-display text-8xl font-semibold tracking-tighter">404</p>
        <p className="mt-4 text-lg text-fg-muted">This page slipped behind the veil.</p>
        <Link href="/" className="mt-8 inline-flex rounded-full border border-border px-5 py-2.5 text-sm transition-colors hover:border-border-strong">
          Back to search
        </Link>
      </div>
    </main>
  );
}
