"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { Ban, EyeOff, Gauge, Layers, Sparkles, UserRound } from "lucide-react";
import { useRef } from "react";
import { SpotlightCard } from "@/components/fx/spotlight-card";
import { Reveal } from "@/components/fx/reveal";
import { fadeUp, revealViewport, staggerContainer, stagger } from "@/lib/motion";

const FEATURES = [
  { icon: EyeOff, title: "Invisible to engines", body: "Searches go out from our server, never your browser. Google, Bing and friends never see your IP, cookies or history." },
  { icon: Layers, title: "Many engines, one answer", body: "Results from Google, Bing, Brave, DuckDuckGo, Wikipedia and more are merged and de-duplicated into one clean list." },
  { icon: Ban, title: "Spam filtered out", body: "Content farms and copy-paste scrapers are removed automatically. Block, lower, raise or pin any site yourself." },
  { icon: Sparkles, title: "AI overview, on request", body: "Get a short summary with numbered sources. Off by default, and only public snippets are ever sent." },
  { icon: Gauge, title: "Fast by design", body: "Streaming results, instant suggestions and a lightweight interface that respects your time and battery." },
  { icon: UserRound, title: "Accounts are optional", body: "Sign in only to sync settings. History is off unless you turn it on, and it deletes itself automatically." },
];

/**
 * Feature cards: staggered scroll reveal, cursor spotlight, gentle 3D tilt, and
 * column parallax (middle column drifts at a different speed while scrolling).
 */
export function Features() {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  // Parallax distances in px: tweak for more/less depth.
  const yA = useTransform(scrollYProgress, [0, 1], reduced ? [0, 0] : [40, -40]);
  const yB = useTransform(scrollYProgress, [0, 1], reduced ? [0, 0] : [90, -90]);

  return (
    <section ref={ref} id="features" className="relative mx-auto max-w-6xl px-4 py-24 sm:px-6">
      <Reveal className="mx-auto mb-14 max-w-2xl text-center">
        <p className="mb-3 font-mono text-xs tracking-[0.2em] text-accent-2 uppercase">Why VeilSearch</p>
        <h2 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">Everything search should be. Nothing it shouldn&apos;t.</h2>
      </Reveal>

      <motion.div
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        initial="hidden"
        whileInView="show"
        viewport={revealViewport}
        variants={staggerContainer(stagger.grid)}
      >
        {FEATURES.map((f, i) => (
          <motion.div key={f.title} variants={fadeUp} style={{ y: i % 3 === 1 ? yB : yA }}>
            <SpotlightCard tilt={6} className="glass h-full rounded-3xl p-6 [transform-style:preserve-3d]">
              <div
                className="mb-5 grid h-11 w-11 place-items-center rounded-2xl text-white shadow-[0_8px_24px_-10px_var(--accent-1)] [transform:translateZ(30px)]"
                style={{ backgroundImage: "linear-gradient(135deg, var(--accent-1), var(--accent-2))" }}
              >
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="mb-2 text-lg font-semibold tracking-tight [transform:translateZ(20px)]">{f.title}</h3>
              <p className="text-[14.5px] leading-relaxed text-fg-muted">{f.body}</p>
            </SpotlightCard>
          </motion.div>
        ))}
      </motion.div>
    </section>
  );
}
