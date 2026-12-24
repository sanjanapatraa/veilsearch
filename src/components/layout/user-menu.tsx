"use client";

import { AnimatePresence, motion } from "motion/react";
import { Bookmark, History, LogOut, Settings } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { signOutAction } from "@/lib/auth-actions";
import { dur, spring } from "@/lib/motion";
import type { SessionUser } from "@/lib/session";

export function UserMenu({ user }: { user: SessionUser }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const initial = (user.name ?? user.email ?? "?").charAt(0).toUpperCase();
  const item = "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-fg transition-colors hover:bg-fg/[0.06]";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className="grid h-9 w-9 place-items-center overflow-hidden rounded-full border border-border text-sm font-semibold transition-transform hover:scale-105"
        style={{ backgroundImage: "linear-gradient(135deg, var(--accent-1), var(--accent-2))", color: "white" }}
      >
        {user.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- OAuth avatar; referrer stripped
          <img src={user.image} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
        ) : (
          initial
        )}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, scale: 0.92, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, transition: { duration: dur.xs } }}
            transition={spring.ui}
            style={{ transformOrigin: "top right" }}
            className="menu-surface absolute top-11 right-0 z-50 w-60 rounded-2xl p-1.5 shadow-2xl"
          >
            <div className="px-3 pt-2 pb-2.5">
              <p className="truncate text-sm font-medium">{user.name ?? "Signed in"}</p>
              {user.email && <p className="truncate text-xs text-fg-subtle">{user.email}</p>}
            </div>
            <div className="my-1 h-px bg-border" />
            <Link role="menuitem" href="/saved" className={item} onClick={() => setOpen(false)}>
              <Bookmark className="h-4 w-4" /> Saved searches
            </Link>
            <Link role="menuitem" href="/history" className={item} onClick={() => setOpen(false)}>
              <History className="h-4 w-4" /> History
            </Link>
            <Link role="menuitem" href="/settings" className={item} onClick={() => setOpen(false)}>
              <Settings className="h-4 w-4" /> Settings
            </Link>
            <div className="my-1 h-px bg-border" />
            <form action={signOutAction}>
              <button type="submit" role="menuitem" className={`${item} w-full text-left`}>
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
