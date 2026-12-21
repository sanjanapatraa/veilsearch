"use client";

import { motion } from "motion/react";
import { Globe, Image as ImageIcon, Newspaper, PlaySquare } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { spring } from "@/lib/motion";
import type { Category } from "@/types/search";

const TABS: { id: Category; label: string; icon: typeof Globe }[] = [
  { id: "general", label: "All", icon: Globe },
  { id: "images", label: "Images", icon: ImageIcon },
  { id: "news", label: "News", icon: Newspaper },
  { id: "videos", label: "Videos", icon: PlaySquare },
];

/** Category tabs with a spring-driven sliding pill (shared layoutId). */
export function CategoryTabs({ query, active }: { query: string; active: Category }) {
  return (
    <nav aria-label="Result categories" className="-mx-1 overflow-x-auto">
      <ul className="flex items-center gap-1 px-1">
        {TABS.map((tab) => {
          const selected = tab.id === active;
          const params = new URLSearchParams({ q: query });
          if (tab.id !== "general") params.set("category", tab.id);
          const Icon = tab.icon;
          return (
            <li key={tab.id} className="relative">
              <Link
                href={`/search?${params.toString()}`}
                aria-current={selected ? "page" : undefined}
                scroll={false}
                className={cn(
                  "relative z-10 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm transition-colors duration-200",
                  selected ? "text-fg" : "text-fg-muted hover:text-fg",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </Link>
              {selected && (
                <motion.span
                  layoutId="category-pill"
                  transition={spring.ui}
                  className="absolute inset-0 rounded-full border border-border-strong bg-fg/[0.06]"
                />
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
