"use client";

import { useEffect, useRef } from "react";

import type { Project } from "@/content/site";
import { createSpring, makeGlassFilter, useGlassTier } from "@/lib/glass";

import ProjectArt from "./ProjectArt";

const MAGNIFY = 1.18;

/** Where each block sits on the 12-column desktop grid (rows are fixed). */
const PLACEMENT = [
  "lg:col-span-7 lg:row-span-2",
  "lg:col-span-5",
  "lg:col-span-5",
  "lg:col-span-5",
  "lg:col-span-7",
];

/**
 * The projects as a wall of blocks. The pictures sit blurred and dimmed; a
 * lump of glass drifts over the wall and shows a sharp, magnified, refracted
 * copy of whatever is under it. It follows the pointer over the wall and
 * otherwise wanders around the part of the wall that is on screen, so it also
 * works on touch. Each block is a normal link and the captions stay sharp.
 *
 * Tiers (lib/glass.ts): "full" refracts, "lite" only magnifies, "static" has
 * no glass and no blur.
 */
export default function WorkMosaic({ projects }: { projects: Project[] }) {
  const tier = useGlassTier();
  const stageRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const lens = lensRef.current;
    const inner = innerRef.current;
    const copy = copyRef.current;
    const label = labelRef.current;
    if (!stage || !lens || !inner || !copy || !label || tier === "static") return;

    const s = createSpring(0.12, 0.78);
    let W = 0;
    let H = 0;
    let size = 0;
    let tiles: { name: string; x: number; y: number; w: number; h: number }[] = [];

    const measure = () => {
      W = stage.clientWidth;
      H = stage.clientHeight;
      size = Math.round(Math.max(170, Math.min(W * 0.26, 320)));
      lens.style.width = lens.style.height = `${size}px`;
      copy.style.width = `${W}px`;
      inner.style.filter =
        tier === "full" ? makeGlassFilter(size, size, size / 2, { strength: 56, fringe: 4, bezel: 0.3, bulge: 0.22 }) : "";
      tiles = Array.from(stage.querySelectorAll<HTMLElement>("[data-base] [data-tile]")).map((el) => ({
        name: el.dataset.tile ?? "",
        x: el.offsetLeft,
        y: el.offsetTop,
        w: el.offsetWidth,
        h: el.offsetHeight,
      }));
    };

    let current = "";
    const render = () => {
      const half = size / 2;
      const x = s.x;
      const y = s.y;
      lens.style.transform = `translate3d(${x - half}px, ${y - half}px, 0)`;
      copy.style.transformOrigin = `${x}px ${y}px`;
      copy.style.transform = `translate3d(${half - x}px, ${half - y}px, 0) scale(${MAGNIFY})`;
      const hit = tiles.find((t) => x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h);
      const name = hit?.name ?? "";
      if (name !== current) {
        current = name;
        label.textContent = name ? `${name} ↗` : "work";
      }
    };

    let pointerIn = false;
    let lastMove = 0;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      const r = stage.getBoundingClientRect();
      s.tx = e.clientX - r.left;
      s.ty = e.clientY - r.top;
      pointerIn = true;
      lastMove = performance.now();
    };
    const onLeave = () => {
      pointerIn = false;
    };

    let running = false;
    let visible = false;
    const t0 = performance.now();
    const frame = (now: number) => {
      if (!visible) {
        running = false;
        return;
      }
      if (!pointerIn || now - lastMove > 2500) {
        // Wander over the part of the wall that is on screen.
        const t = (now - t0) / 1000;
        const r = stage.getBoundingClientRect();
        const half = size / 2;
        const mid = window.innerHeight / 2 - r.top;
        s.tx = W * (0.5 + 0.34 * Math.sin(t * 0.45));
        s.ty = Math.max(half, Math.min(H - half, mid + window.innerHeight * 0.22 * Math.sin(t * 0.31 + 1.2)));
      }
      s.step();
      render();
      requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!running && visible) {
        running = true;
        requestAnimationFrame(frame);
      }
    };

    measure();
    s.jump(W * 0.62, Math.min(H * 0.3, window.innerHeight * 0.4));
    render();

    const ro = new ResizeObserver(() => {
      measure();
      render();
    });
    ro.observe(stage);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting && !document.hidden;
      kick();
    });
    io.observe(stage);
    const onVis = () => {
      visible = !document.hidden;
      kick();
    };
    document.addEventListener("visibilitychange", onVis);
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerleave", onLeave);
    return () => {
      visible = false;
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", onLeave);
    };
  }, [tier]);

  return (
    <div ref={stageRef} className="relative">
      <Wall projects={projects} base />

      {tier !== "static" && (
        <div
          ref={lensRef}
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 z-[2] rounded-full will-change-transform"
        >
          <div ref={innerRef} className="absolute inset-0 overflow-hidden rounded-full bg-paper">
            <div ref={copyRef} className="absolute left-0 top-0">
              <Wall projects={projects} />
            </div>
          </div>
          <div className="glass-rim" />
          <span
            ref={labelRef}
            className="absolute bottom-[16%] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/15 bg-black/60 px-3 py-1.5 font-mono text-[0.72rem] text-white"
          >
            work
          </span>
        </div>
      )}
    </div>
  );
}

/**
 * The blocks. Rendered twice: once as the real, focusable wall (`base`) and
 * once, sharp and inert, inside the glass.
 */
function Wall({ projects, base = false }: { projects: Project[]; base?: boolean }) {
  return (
    <div
      data-base={base || undefined}
      className="grid gap-3 sm:gap-4 lg:grid-cols-12 lg:grid-rows-[repeat(3,19rem)]"
    >
      {projects.map((project, i) => {
        const primary = project.links[0];
        const big = i === 0;
        return (
          <article
            key={project.name}
            data-tile={project.name}
            className={`group/tile relative min-h-[24rem] overflow-hidden rounded-[20px] border border-white/10 bg-raised sm:min-h-[28rem] lg:min-h-0 ${PLACEMENT[i] ?? "lg:col-span-6"}`}
          >
            <div data-art className="absolute inset-0">
              <ProjectArt project={project} sizes={big ? "(min-width: 1024px) 58vw, 100vw" : "(min-width: 1024px) 42vw, 100vw"} />
            </div>
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.92),rgba(0,0,0,0.55)_38%,transparent_70%)]" />

            <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7">
              <p className="font-mono text-[0.75rem] text-white/60">
                <span className="text-accent-ink">{project.index.padStart(2, "0")}</span> / {project.year} · {project.role}
              </p>
              <h3 className={`display mt-2 text-white ${big ? "text-[clamp(3rem,6vw,6.5rem)]" : "text-[clamp(2.5rem,3.6vw,3.75rem)]"}`}>
                <a
                  href={primary.href}
                  target="_blank"
                  rel="noreferrer noopener"
                  tabIndex={base ? undefined : -1}
                  className="outline-none after:absolute after:inset-0 after:rounded-[20px] after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-accent"
                >
                  {project.name}
                  <span className="sr-only">: {primary.label}</span>
                </a>
              </h3>
              <p className="mt-2 max-w-[44ch] text-[0.95rem] leading-snug text-white/80">{project.summary}</p>
              <p className="mt-3 font-mono text-[0.72rem] text-white/50">{project.stack.join(" · ")}</p>
            </div>

            <ul className="absolute right-4 top-4 z-[1] flex gap-2">
              {project.links.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noreferrer noopener"
                    tabIndex={base ? undefined : -1}
                    className="inline-flex min-h-9 items-center gap-1 rounded-full border border-white/15 bg-black/55 px-3 font-mono text-[0.72rem] text-white transition-colors hover:bg-accent hover:text-black"
                  >
                    <span className="sr-only">{project.name}: </span>
                    {link.label} <span aria-hidden="true">↗</span>
                  </a>
                </li>
              ))}
            </ul>
          </article>
        );
      })}
    </div>
  );
}
