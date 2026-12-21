import { ViewTransition } from "react";
import { Settings } from "lucide-react";
import Link from "next/link";
import { Aurora } from "@/components/fx/aurora";
import { Cta } from "@/components/home/cta";
import { EngineMarquee } from "@/components/home/marquee";
import { Features } from "@/components/home/features";
import { Hero } from "@/components/home/hero";
import { HomeHeader } from "@/components/home/home-header";
import { HowItWorks } from "@/components/home/how-it-works";
import { Logo } from "@/components/layout/logo";
import { SiteFooter } from "@/components/layout/site-footer";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserMenuSlot } from "@/components/layout/user-menu-slot";

export default function HomePage() {
  return (
    <>
      <Aurora />
      <HomeHeader>
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Logo />
          <nav className="flex items-center gap-2">
            <a href="#features" className="hidden rounded-full px-3 py-1.5 text-sm text-fg-muted transition-colors hover:text-fg sm:block">
              Features
            </a>
            <a href="#how" className="hidden rounded-full px-3 py-1.5 text-sm text-fg-muted transition-colors hover:text-fg sm:block">
              How it works
            </a>
            <ThemeToggle />
            <Link
              href="/settings"
              aria-label="Settings"
              className="grid h-9 w-9 place-items-center rounded-full border border-border text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
            >
              <Settings className="h-4 w-4" />
            </Link>
            <UserMenuSlot />
          </nav>
        </div>
      </HomeHeader>
      <ViewTransition enter="page-in" exit="page-out" default="none">
        <main id="main">
          <Hero />
          <EngineMarquee />
          <Features />
          <HowItWorks />
          <Cta />
        </main>
      </ViewTransition>
      <SiteFooter />
    </>
  );
}
