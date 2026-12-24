import Link from "next/link";
import { LogoMark } from "@/components/layout/logo";

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-fg-subtle sm:flex-row sm:px-6">
        <div className="flex items-center gap-2">
          <LogoMark className="h-5 w-5" />
          <span>VeilSearch · open source, MIT licensed</span>
        </div>
        <nav className="flex gap-5">
          <Link href="/privacy" className="transition-colors hover:text-fg">
            Privacy
          </Link>
          <Link href="/settings" className="transition-colors hover:text-fg">
            Settings
          </Link>
          <a href="https://github.com/sanjanapatraa/veilsearch" rel="noreferrer" className="transition-colors hover:text-fg">
            GitHub
          </a>
        </nav>
      </div>
    </footer>
  );
}
