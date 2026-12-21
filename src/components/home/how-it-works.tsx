"use client";

import { motion, useScroll, useSpring, useTransform } from "motion/react";
import { Filter, Search, Send } from "lucide-react";
import { useRef } from "react";
import { Reveal } from "@/components/fx/reveal";

const STEPS = [
  { icon: Search, title: "You search", body: "Your query goes to VeilSearch over HTTPS. No cookies are required and nothing is logged." },
  { icon: Send, title: "We ask for you", body: "Our private SearXNG server asks many engines at once, from its own IP, with a random anonymous profile." },
  { icon: Filter, title: "You get clean results", body: "Results are merged, spam is removed, your rules are applied, and trackers are stripped from every link." },
];

/** Three steps joined by a line that draws itself as you scroll (scaleY, scroll-linked). */
export function HowItWorks() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 75%", "end 55%"] });
  const scaleY = useSpring(useTransform(scrollYProgress, [0, 1], [0, 1]), { stiffness: 140, damping: 30 });

  return (
    <section ref={ref} id="how" className="relative mx-auto max-w-3xl px-4 py-24 sm:px-6">
      <Reveal className="mb-14 text-center">
        <p className="mb-3 font-mono text-xs tracking-[0.2em] text-accent-2 uppercase">How it works</p>
        <h2 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">Private in three hops.</h2>
      </Reveal>

      <div className="relative">
        <div aria-hidden className="absolute top-2 bottom-2 left-[27px] w-px bg-border" />
        <motion.div
          aria-hidden
          className="absolute top-2 bottom-2 left-[27px] w-px origin-top"
          style={{ scaleY, backgroundImage: "linear-gradient(var(--accent-1), var(--accent-2))" }}
        />
        <ol className="space-y-12">
          {STEPS.map((s, i) => (
            <Reveal as="li" key={s.title} delay={i * 0.05} className="relative flex gap-6">
              <div className="glass relative z-10 grid h-14 w-14 shrink-0 place-items-center rounded-2xl">
                <s.icon className="h-5 w-5 text-accent-1" />
              </div>
              <div className="pt-2">
                <p className="mb-1 font-mono text-xs text-fg-subtle">0{i + 1}</p>
                <h3 className="mb-1.5 text-xl font-semibold tracking-tight">{s.title}</h3>
                <p className="leading-relaxed text-fg-muted">{s.body}</p>
              </div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
