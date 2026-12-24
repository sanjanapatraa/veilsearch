"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Magnetic } from "@/components/fx/magnetic";
import { Reveal } from "@/components/fx/reveal";

export function Cta() {
  return (
    <section className="mx-auto max-w-4xl px-4 pt-10 pb-28 sm:px-6">
      <Reveal>
        <div className="glass relative overflow-hidden rounded-[32px] px-6 py-14 text-center sm:px-14">
          <div aria-hidden className="absolute inset-0 -z-10" style={{ background: "radial-gradient(60% 80% at 50% 0%, var(--aurora-1), transparent)" }} />
          <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Make VeilSearch your default.</h2>
          <p className="mx-auto mt-3 max-w-lg text-fg-muted">Add it to your browser in under a minute and every search from the address bar becomes private.</p>
          <div className="mt-8 flex justify-center">
            <Magnetic strength={0.35}>
              <Link
                href="/privacy#default-search"
                className="shine group inline-flex items-center gap-2 rounded-full px-6 py-3 font-medium text-white shadow-[0_10px_30px_-10px_var(--accent-1)]"
                style={{ backgroundImage: "linear-gradient(135deg, var(--accent-1), var(--accent-2))" }}
              >
                Show me how
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
            </Magnetic>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
