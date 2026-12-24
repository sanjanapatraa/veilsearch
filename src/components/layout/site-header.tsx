import { Settings } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserMenuSlot } from "@/components/layout/user-menu-slot";

/** Sticky glass header used on inner pages. Anchored during view transitions. */
export function SiteHeader({ children, below }: { children?: React.ReactNode; below?: React.ReactNode }) {
  return (
    <header style={{ viewTransitionName: "site-header" }} className="sticky top-0 z-40 border-b border-border bg-bg/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:gap-6 sm:px-6">
        <Logo responsive />
        <div className="min-w-0 flex-1">{children}</div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link
            href="/settings"
            aria-label="Settings"
            className="grid h-9 w-9 place-items-center rounded-full border border-border text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
          >
            <Settings className="h-4 w-4 transition-transform duration-500 ease-[var(--ease-out-expo)] hover:rotate-90" />
          </Link>
          <UserMenuSlot />
        </div>
      </div>
      {below && <div className="mx-auto max-w-6xl px-4 pb-2 sm:px-6 sm:pl-[calc(1.5rem+148px)]">{below}</div>}
    </header>
  );
}
