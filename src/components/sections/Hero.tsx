"use client";

import { useEffect, useRef } from "react";

import KingField from "@/components/hero/KingField";
import Magnetic from "@/components/ui/Magnetic";
import { identity } from "@/content/site";
import { useGlassTier } from "@/lib/glass";
import { gsap } from "@/lib/gsap";

/**
 * Minimal: a chess king in the middle, drawn in dots on the bare page (no
 * box, no edges), the name split either side of it,
 * and one line of intro with the two actions underneath. Everything readable
 * is plain HTML; the king is decoration and degrades with the device tier
 * (see lib/glass.ts).
 */
export default function Hero() {
  const tier = useGlassTier();
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = sectionRef.current;
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.set(root.querySelectorAll("[data-hero]"), { opacity: 1, y: 0 });
      return;
    }
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
      tl.fromTo("[data-hero-line]", { yPercent: 105 }, { yPercent: 0, duration: 1.4, stagger: 0.12 }, 0.9);
      tl.fromTo("[data-hero]", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.9, stagger: 0.08 }, 1.2);
    }, root);
    return () => ctx.revert();
  }, []);

  const [lead, rest] = identity.tagline.split("—");
  const [first, last] = identity.name.split(" ");

  return (
    <section
      ref={sectionRef}
      id="top"
      className="relative flex min-h-[100svh] flex-col overflow-hidden pb-8 pt-20 sm:pb-10 sm:pt-24"
    >
      <div className="relative shell flex items-center justify-end gap-6">
        <p data-hero className="label hidden items-center gap-2 opacity-0 sm:flex">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-accent" />
          {identity.availability.label}
        </p>
      </div>

      {/* --- king and name ----------------------------------------------- */}
      <div className="relative mt-4 flex min-h-[62svh] flex-1">
        <div className="absolute inset-0">
          <KingField src={identity.heroPiece} fallback="SE" tier={tier} />
        </div>

        <h1
          className="display pointer-events-none relative shell flex w-full flex-col justify-between py-2 text-[clamp(3.5rem,9vw,9.5rem)] text-ink lg:flex-row lg:items-center lg:py-0"
          aria-label={identity.name}
        >
          <span className="block overflow-hidden lg:-translate-y-[0.3em]" aria-hidden="true">
            <span data-hero-line className="block">
              {first}
            </span>
          </span>
          <span className="block self-end overflow-hidden lg:self-auto lg:-translate-y-[0.3em]" aria-hidden="true">
            <span data-hero-line className="block">
              {last}
            </span>
          </span>
        </h1>
      </div>

      {/* --- intro line and actions --------------------------------------- */}
      <div className="relative shell mt-6">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-12">
          <p data-hero className="max-w-[44ch] text-[length:var(--text-lede)] leading-[1.45] text-ink opacity-0">
            {lead}
            <span className="text-muted">—{rest}</span>
          </p>

          <div data-hero className="flex flex-wrap items-center gap-3 opacity-0">
            <Magnetic strength={0.28}>
              <a
                href="#contact"
                className="group inline-flex h-12 items-center gap-3 rounded-full border border-ink/30 px-6 text-[0.95rem] font-medium text-ink transition-colors hover:border-ink hover:bg-ink hover:text-paper"
              >
                Get in touch
                <span aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-0.5">
                  →
                </span>
              </a>
            </Magnetic>
          </div>
        </div>
      </div>
    </section>
  );
}
