"use client";

import { useEffect, useRef } from "react";

import { identity } from "@/content/site";
import { useGlassTier } from "@/lib/glass";
import { registerGsap } from "@/lib/gsap";

/**
 * The name, edge to edge and faint, fading into the bottom rule. Letters
 * near the pointer stretch upward and light up orange; with no pointer a
 * slow wave runs through them. Entering the viewport, the letters rise into place.
 * On the "static" tier it is simply the name.
 */
export default function FooterName() {
  const tier = useGlassTier();
  const wrapRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLParagraphElement>(null);

  // Fit to the width: one line from `sm` up, a line per word on phones.
  useEffect(() => {
    const wrap = wrapRef.current;
    const line = lineRef.current;
    if (!wrap || !line) return;
    const fit = () => {
      line.style.fontSize = "100px";
      const w = line.scrollWidth;
      line.style.fontSize = `${(100 * wrap.clientWidth) / w}px`;
    };
    fit();
    document.fonts?.ready.then(fit);
    const ro = new ResizeObserver(fit);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, []);

  // Entrance.
  useEffect(() => {
    const line = lineRef.current;
    if (!line || tier === "static") return;
    const { gsap } = registerGsap();
    const ctx = gsap.context(() => {
      gsap.fromTo(
        line.querySelectorAll("[data-letter]"),
        { yPercent: 100 },
        {
          yPercent: 0,
          duration: 1.2,
          ease: "expo.out",
          stagger: 0.035,
          scrollTrigger: { trigger: line, start: "top 95%", once: true },
        }
      );
    }, line);
    return () => ctx.revert();
  }, [tier]);

  // Stretch towards the pointer.
  useEffect(() => {
    const wrap = wrapRef.current;
    const line = lineRef.current;
    if (!wrap || !line || tier === "static") return;
    const letters = Array.from(line.querySelectorAll<HTMLElement>("[data-glyph]"));
    const cur = new Float32Array(letters.length);
    let centres: number[] = [];
    const measure = () => {
      const r = wrap.getBoundingClientRect();
      centres = letters.map((el) => {
        const b = el.getBoundingClientRect();
        return b.left - r.left + b.width / 2;
      });
    };
    let px = -1;
    let pointerAt = 0;
    let visible = false;
    let running = false;
    const t0 = performance.now();

    const frame = (now: number) => {
      if (!visible) {
        running = false;
        return;
      }
      const W = wrap.clientWidth;
      const idle = now - pointerAt > 1500;
      const wave = ((now - t0) / 1000) * 0.18;
      const spread = W * 0.09;
      letters.forEach((el, i) => {
        let target: number;
        if (idle) {
          const phase = ((wave % 1.3) - 0.15) * W;
          target = 0.55 * Math.exp(-(((centres[i] - phase) / (spread * 1.6)) ** 2));
        } else {
          target = Math.exp(-(((centres[i] - px) / spread) ** 2));
        }
        cur[i] += (target - cur[i]) * 0.14;
        el.style.transform = `scaleY(${1 + cur[i] * 0.35})`;
        el.style.setProperty("--heat", cur[i].toFixed(3));
      });
      requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!running && visible) {
        running = true;
        requestAnimationFrame(frame);
      }
    };
    const onMove = (e: PointerEvent) => {
      px = e.clientX - wrap.getBoundingClientRect().left;
      pointerAt = performance.now();
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) measure();
      kick();
    });
    io.observe(wrap);
    wrap.addEventListener("pointermove", onMove);
    return () => {
      visible = false;
      ro.disconnect();
      io.disconnect();
      wrap.removeEventListener("pointermove", onMove);
      letters.forEach((el) => {
        el.style.transform = "";
        el.style.removeProperty("--heat");
      });
    };
  }, [tier]);

  const words = identity.name.toUpperCase().split(" ");

  return (
    <div ref={wrapRef} className="relative overflow-hidden pt-[3vw]" aria-label={identity.name} role="img">
      <p
        ref={lineRef}
        aria-hidden="true"
        className="display -mb-[0.06em] flex w-max select-none flex-col whitespace-nowrap !leading-[0.82] sm:flex-row"
      >
        {words.map((word, wi) => (
          <span key={word} className={`flex ${wi ? "sm:ml-[0.18em]" : ""}`}>
            {Array.from(word).map((ch, i) => (
              <span key={i} className="-mt-[0.6em] inline-block overflow-hidden pt-[0.6em]">
                <span data-letter className="inline-block">
                  <span
                    data-glyph
                    className="footer-glyph inline-block origin-bottom will-change-transform"
                  >
                    {ch}
                  </span>
                </span>
              </span>
            ))}
          </span>
        ))}
      </p>
    </div>
  );
}
