"use client";

import { useEffect, useState } from "react";

/*
 * Liquid glass, in three tiers, picked before anything heavy runs:
 *
 *   full   — SVG displacement refraction with a chromatic fringe
 *   lite   — same shapes and motion, no displacement filter (clip + magnify)
 *   static — no motion, no filters: the content is simply there
 *
 * The page itself is plain HTML, so it opens on anything; the glass is only
 * ever layered on top. A one-second frame-rate probe drops a struggling
 * "full" device to "lite". `?glass=full|lite|static` forces a tier.
 */
export type GlassTier = "full" | "lite" | "static";

const TIERS: GlassTier[] = ["full", "lite", "static"];

function detectTier(): GlassTier {
  if (typeof window === "undefined") return "static";
  const forced = new URLSearchParams(window.location.search).get("glass");
  if (forced && (TIERS as string[]).includes(forced)) return forced as GlassTier;

  const mm = (q: string) => window.matchMedia(q).matches;
  if (mm("(prefers-reduced-motion: reduce)")) return "static";

  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  if (nav.connection?.saveData) return "static";
  const mem = nav.deviceMemory ?? 8;
  const cores = nav.hardwareConcurrency ?? 8;
  if (mem <= 2 || cores <= 2) return "static";
  if (mem <= 4 || cores <= 4 || mm("(pointer: coarse)")) return "lite";
  return "full";
}

let tier: GlassTier | null = null;
const listeners = new Set<(t: GlassTier) => void>();

function setTier(next: GlassTier) {
  if (next === tier) return;
  tier = next;
  document.documentElement.dataset.tier = next;
  listeners.forEach((fn) => fn(next));
}

function init() {
  if (tier !== null) return;
  setTier(detectTier());
  if (tier !== "full") return;
  // Frame-rate probe: only ever downgrades.
  let frames = 0;
  let t0 = 0;
  const tick = (t: number) => {
    if (!t0) t0 = t;
    frames++;
    if (t - t0 < 1200) requestAnimationFrame(tick);
    else if ((frames * 1000) / (t - t0) < 45) setTier("lite");
  };
  window.setTimeout(() => requestAnimationFrame(tick), 600);
}

/** The current tier; "static" during SSR and the first client render. */
export function useGlassTier(): GlassTier {
  const [t, setT] = useState<GlassTier>("static");
  useEffect(() => {
    init();
    setT(tier!);
    listeners.add(setT);
    return () => {
      listeners.delete(setT);
    };
  }, []);
  return t;
}

/*
 * Displacement map for a rounded rectangle (a circle is a rounded rect whose
 * radius is half its size). Red = x offset, green = y offset, 128 = none.
 * Light bends inward at the rim and the middle bulges slightly — that is what
 * reads as a thick lump of glass rather than a blur.
 */
const mapCache = new Map<string, string>();
function displacementMap(w: number, h: number, radius: number, bezel: number, bulge: number) {
  const key = [w, h, radius, bezel, bulge].join(":");
  const hit = mapCache.get(key);
  if (hit) return hit;

  const scale = 0.5;
  const cw = Math.max(2, Math.round(w * scale));
  const ch = Math.max(2, Math.round(h * scale));
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(cw, ch);
  const r = radius * scale;
  const hw = cw / 2;
  const hh = ch / 2;
  const bz = Math.min(hw, hh) * bezel * 2;

  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const dx = x + 0.5 - hw;
      const dy = y + 0.5 - hh;
      const px = Math.abs(dx) - (hw - r);
      const py = Math.abs(dy) - (hh - r);
      let sdf: number, nx: number, ny: number;
      if (px > 0 && py > 0) {
        const l = Math.hypot(px, py) || 1;
        sdf = l - r;
        nx = (px / l) * Math.sign(dx);
        ny = (py / l) * Math.sign(dy);
      } else {
        sdf = Math.max(px, py) - r;
        if (px > py) {
          nx = Math.sign(dx);
          ny = 0;
        } else {
          nx = 0;
          ny = Math.sign(dy);
        }
      }
      let ox = 0;
      let oy = 0;
      const inside = -sdf;
      if (inside > 0) {
        const t = Math.max(0, 1 - inside / bz);
        const k = t * t * (3 - 2 * t);
        ox = -nx * k - (dx / hw) * bulge * 0.5;
        oy = -ny * k - (dy / hh) * bulge * 0.5;
      }
      const i = (y * cw + x) * 4;
      img.data[i] = 128 + Math.max(-1, Math.min(1, ox)) * 127;
      img.data[i + 1] = 128 + Math.max(-1, Math.min(1, oy)) * 127;
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const url = canvas.toDataURL();
  mapCache.set(key, url);
  return url;
}

let filterCount = 0;

/**
 * Adds an SVG refraction filter sized for one glass element and returns a
 * CSS `filter` value for it. Three displacement passes, slightly apart, give
 * the red/blue fringe real glass has at its edge.
 */
export function makeGlassFilter(
  w: number,
  h: number,
  radius: number,
  { strength = 56, fringe = 4, bezel = 0.3, bulge = 0.2 } = {}
): string {
  const href = displacementMap(Math.round(w), Math.round(h), radius, bezel, bulge);
  if (!href) return "";
  const id = `liquid-glass-${++filterCount}`;
  const ns = "http://www.w3.org/2000/svg";
  let svg = document.getElementById("liquid-glass-defs") as SVGSVGElement | null;
  if (!svg) {
    const el = document.createElementNS(ns, "svg");
    el.id = "liquid-glass-defs";
    el.setAttribute("width", "0");
    el.setAttribute("height", "0");
    el.setAttribute("aria-hidden", "true");
    el.style.position = "absolute";
    document.body.appendChild(el);
    svg = el;
  }
  const R = "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0";
  const G = "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0";
  const B = "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0";
  svg.insertAdjacentHTML(
    "beforeend",
    `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB" primitiveUnits="userSpaceOnUse">
      <feImage href="${href}" x="0" y="0" width="${Math.round(w)}" height="${Math.round(h)}" preserveAspectRatio="none" result="map"/>
      <feDisplacementMap in="SourceGraphic" in2="map" scale="${strength + fringe}" xChannelSelector="R" yChannelSelector="G" result="dr"/>
      <feDisplacementMap in="SourceGraphic" in2="map" scale="${strength}" xChannelSelector="R" yChannelSelector="G" result="dg"/>
      <feDisplacementMap in="SourceGraphic" in2="map" scale="${strength - fringe}" xChannelSelector="R" yChannelSelector="G" result="db"/>
      <feColorMatrix in="dr" type="matrix" values="${R}" result="r"/>
      <feColorMatrix in="dg" type="matrix" values="${G}" result="g"/>
      <feColorMatrix in="db" type="matrix" values="${B}" result="b"/>
      <feBlend in="r" in2="g" mode="screen" result="rg"/>
      <feBlend in="rg" in2="b" mode="screen"/>
    </filter>`
  );
  return `url(#${id})`;
}

/** A small damped spring for pointer following. */
export function createSpring(stiffness = 0.1, damping = 0.8) {
  const s = {
    x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0,
    /** Advances one frame; returns false once it has settled. */
    step() {
      s.vx = (s.vx + (s.tx - s.x) * stiffness) * damping;
      s.vy = (s.vy + (s.ty - s.y) * stiffness) * damping;
      s.x += s.vx;
      s.y += s.vy;
      return Math.abs(s.vx) + Math.abs(s.vy) > 0.01 || Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) > 0.1;
    },
    jump(x: number, y: number) {
      s.x = s.tx = x;
      s.y = s.ty = y;
      s.vx = s.vy = 0;
    },
  };
  return s;
}
