"use client";

import { useEffect, useRef } from "react";

import type { GlassTier } from "@/lib/glass";

/** Dot colours, packed little-endian (ABGR) for a Uint32 pixel view. */
const INK = (232 << 16) | (239 << 8) | 242; // #f2efe8
const ACCENT = (31 << 16) | (90 << 8) | 255; // #ff5a1f

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (v: number) => {
  const c = clamp01(v);
  return c * c * (3 - 2 * c);
};
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** The finial's grid is this many times finer than the body's. */
const FINE = 1.6;

/** Entrance: each dot drifts home over this long, the middle first. */
const INTRO_MS = 1500;
const INTRO_SPREAD_MS = 1100;

/** Dots laid out on the grid: positions (px), opacity (0..255), orange flag. */
type Dots = { pts: number[]; alpha: number[]; accent: number[]; small: number[] };

type Field = {
  n: number;
  x: Float32Array; // where each dot is now
  y: Float32Array;
  hx: Float32Array; // its home in the piece
  hy: Float32Array;
  alpha: Uint8Array; // resting opacity, 0..255
  accent: Uint8Array; // 1 = orange (the finial)
  small: Uint8Array; // 1 = a finial dot, on the finer grid
  sx: Float32Array; // entrance start
  sy: Float32Array;
  delay: Float32Array;
};

type Ripple = { x: number; y: number; t: number; amp: number; life: number; speed: number };

function loadImage(src: string) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Lays the piece onto a grid over the whole field: one dot per cell it
 * covers, its shading carried in the dots' opacity, and the top `accentTop`
 * of it (the finial) in orange. Nothing else is drawn, so there is no box and
 * no edge. Without an image it draws `fallback` in type.
 */
function layout(
  W: number,
  H: number,
  step: number,
  img: HTMLImageElement | null,
  accentTop: number,
  fallback: string
) {
  const cols = Math.ceil(W / step);
  const rows = Math.ceil(H / step);
  const out: Dots = { pts: [], alpha: [], accent: [], small: [] };

  const c = document.createElement("canvas");
  c.width = cols;
  c.height = rows;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return out;
  ctx.imageSmoothingQuality = "high";

  // As tall as the field allows, centred; on phones the name sits above and
  // below, so the piece leaves room for it.
  const ih = rows * (W < 640 ? 0.68 : 0.96);
  const iw = img ? ih * (img.width / img.height) : 0;
  const iy = (rows - ih) / 2;
  if (img) {
    ctx.drawImage(img, (cols - iw) / 2, iy, iw, ih);
  } else {
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `400 ${Math.round(rows * 0.6)}px Anton, Impact, sans-serif`;
    ctx.fillText(fallback, cols / 2, rows / 2);
  }
  const d = ctx.getImageData(0, 0, cols, rows).data;

  // Auto-levels over the piece only.
  const lums: number[] = [];
  for (let k = 0; k < cols * rows; k++) {
    if (d[k * 4 + 3] > 128) lums.push(0.2126 * d[k * 4] + 0.7152 * d[k * 4 + 1] + 0.0722 * d[k * 4 + 2]);
  }
  lums.sort((a, b) => a - b);
  const lo = lums[Math.floor(lums.length * 0.03)] ?? 0;
  const hi = lums[Math.floor(lums.length * 0.97)] ?? 255;
  const accentEnd = img ? iy + ih * accentTop : -1;

  // The finial (the flared cross on top) is too small for the main grid: it
  // would come out a square. It is sampled from the image itself on a grid
  // FINE times as fine, so its arms and the notches between them survive.
  if (img && accentEnd > 0) {
    const fc = document.createElement("canvas");
    fc.width = Math.ceil(cols * FINE);
    fc.height = Math.ceil(accentEnd * FINE) + 2;
    const fx = fc.getContext("2d", { willReadFrequently: true });
    if (fx) {
      fx.imageSmoothingQuality = "high";
      fx.drawImage(img, ((cols - iw) / 2) * FINE, iy * FINE, iw * FINE, ih * FINE);
      const fd = fx.getImageData(0, 0, fc.width, fc.height).data;
      for (let fy = 0; fy + 0.5 < accentEnd * FINE; fy++) {
        for (let fxi = 0; fxi < fc.width; fxi++) {
          const a = fd[(fy * fc.width + fxi) * 4 + 3];
          if (a < 60) continue;
          out.pts.push(((fxi + 0.5) * step) / FINE, ((fy + 0.5) * step) / FINE);
          out.alpha.push(Math.round(255 * smooth((a - 60) / 140)));
          out.accent.push(1);
          out.small.push(1);
        }
      }
    }
  }

  for (let gy = 0; gy < rows; gy++) {
    if (gy + 0.5 < accentEnd) continue;
    for (let gx = 0; gx < cols; gx++) {
      const i = (gy * cols + gx) * 4;
      if (d[i + 3] <= 128) continue;
      const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      // Dark reflections settle to a dim floor, so the outline stays whole.
      const v = Math.max(0.2, smooth((l - lo) / Math.max(1, hi - lo)) ** 0.9);
      out.pts.push((gx + 0.5) * step, (gy + 0.5) * step);
      out.alpha.push(Math.round(v * 255));
      out.accent.push(0);
      out.small.push(0);
    }
  }
  return out;
}

/** Pixel offsets and coverage for a round dot of the given diameter. */
function makeKernel(diameter: number) {
  const r = Math.max(1, diameter / 2);
  const span = Math.ceil(r);
  const out: { dx: number; dy: number; w: number }[] = [];
  for (let dy = -span; dy <= span; dy++) {
    for (let dx = -span; dx <= span; dx++) {
      let hit = 0;
      for (let sy = 0; sy < 4; sy++) {
        for (let sx = 0; sx < 4; sx++) {
          const ox = dx - 0.5 + (sx + 0.5) / 4;
          const oy = dy - 0.5 + (sy + 0.5) / 4;
          if (ox * ox + oy * oy <= r * r) hit++;
        }
      }
      if (hit) out.push({ dx, dy, w: hit / 16 });
    }
  }
  return out;
}

/**
 * The hero piece: a chess king in an even grid of dots, its chrome shading in
 * their opacity and its finial (the flared cross on top) in orange. The dots drift in from a loose
 * cloud and settle; moving the pointer through them sends small ripples, a
 * click or tap a bigger one. The loop sleeps when nothing moves.
 *
 * Tiers: "full" uses device resolution, "lite" 1× with a coarser grid,
 * "static" draws the finished piece once with no motion or interaction.
 */
export default function KingField({
  src,
  accentTop = 0.158,
  fallback,
  tier,
  className = "",
}: {
  /** Transparent PNG of the piece. */
  src: string | null;
  /** Share of the image height, from the top, drawn as the orange finial. */
  accentTop?: number;
  /** Drawn in type when there is no image. */
  fallback: string;
  tier: GlassTier;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const animate = tier !== "static";
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0;
    let H = 0;
    let scale = 1;
    let image: ImageData | null = null;
    let pixels: Uint32Array | null = null;
    let kernel: { dx: number; dy: number; w: number }[] = [];
    let kernelSmall: { dx: number; dy: number; w: number }[] = [];
    let field: Field | null = null;
    let img: HTMLImageElement | null = null;
    let loaded = false;
    let disposed = false;
    let introAt = 0; // 0 = no entrance running
    let raf = 0;
    let running = false;
    let visible = true;
    const ripples: Ripple[] = [];
    const pointer = { lastX: -9999, lastY: -9999, lastSpawn: 0 };

    const build = () => {
      if (!loaded) return;
      const rect = canvas.getBoundingClientRect();
      W = rect.width;
      H = rect.height;
      if (!W || !H) return;
      const dpr = tier === "full" ? Math.min(2, window.devicePixelRatio || 1) : 1;
      scale = dpr;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      image = ctx.createImageData(canvas.width, canvas.height);
      pixels = new Uint32Array(image.data.buffer);

      // Distinct dots on an even grid; device-pixel snapped so they stay sharp.
      const step = Math.max(tier === "lite" ? 6 : 5, H / 115);
      kernel = makeKernel(step * 0.64 * dpr);
      kernelSmall = makeKernel((step / FINE) * 0.6 * dpr);
      const dots = layout(W, H, step, img, accentTop, fallback);
      const n = dots.alpha.length;
      const first = !field;
      const f: Field = {
        n,
        x: new Float32Array(n),
        y: new Float32Array(n),
        hx: new Float32Array(n),
        hy: new Float32Array(n),
        alpha: Uint8Array.from(dots.alpha),
        accent: Uint8Array.from(dots.accent),
        small: Uint8Array.from(dots.small),
        sx: new Float32Array(n),
        sy: new Float32Array(n),
        delay: new Float32Array(n),
      };
      let y0 = Infinity;
      let y1 = -Infinity;
      for (let i = 0; i < n; i++) {
        f.hx[i] = dots.pts[i * 2];
        f.hy[i] = dots.pts[i * 2 + 1];
        y0 = Math.min(y0, f.hy[i]);
        y1 = Math.max(y1, f.hy[i]);
      }
      const cx = W / 2;
      const cy = (y0 + y1) / 2;
      const reach = Math.max(1, (y1 - y0) * 0.6);
      const intro = first && animate && !calm;
      for (let i = 0; i < n; i++) {
        const dx = f.hx[i] - cx;
        const dy = f.hy[i] - cy;
        // From a loose cloud just outside, the middle first.
        const away = (0.15 + 0.35 * Math.random()) * reach;
        const ang = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.9;
        f.sx[i] = f.hx[i] + Math.cos(ang) * away;
        f.sy[i] = f.hy[i] + Math.sin(ang) * away;
        f.delay[i] = clamp01(Math.hypot(dx, dy) / reach) * INTRO_SPREAD_MS * 0.75 + Math.random() * INTRO_SPREAD_MS * 0.25;
        f.x[i] = intro ? f.sx[i] : f.hx[i];
        f.y[i] = intro ? f.sy[i] : f.hy[i];
      }
      field = f;
      introAt = intro ? performance.now() : 0;
      draw(performance.now());
      kick();
    };

    /** Ripple displacement and brightening for a dot at (x, y). */
    const splash = (x: number, y: number, now: number) => {
      let ox = 0;
      let oy = 0;
      let glow = 0;
      for (const rp of ripples) {
        const age = now - rp.t;
        const radius = age * rp.speed;
        const dx = x - rp.x;
        const dy = y - rp.y;
        const d2 = dx * dx + dy * dy;
        const w = 14 + radius * 0.12;
        const inner = Math.max(0, radius - 3 * w);
        const outer = radius + 3 * w;
        if (d2 > outer * outer || d2 < inner * inner) continue;
        const d = Math.sqrt(d2) || 1;
        const band = Math.exp(-(((d - radius) / w) ** 2));
        const fade = 1 - age / rp.life;
        const k = band * fade * fade * rp.amp;
        ox += (dx / d) * k;
        oy += (dy / d) * k;
        glow += band * fade;
      }
      return { ox, oy, glow };
    };

    const draw = (now: number) => {
      const f = field;
      if (!f || !image || !pixels) return;
      const cw = image.width;
      const ch = image.height;
      pixels.fill(0);
      const hasRipples = ripples.length > 0;
      const intro = introAt ? now - introAt : Infinity;
      for (let i = 0; i < f.n; i++) {
        let x = f.x[i];
        let y = f.y[i];
        let a = f.alpha[i];
        if (intro < Infinity) {
          const p = easeOut(clamp01((intro - f.delay[i]) / INTRO_MS));
          x = f.sx[i] + (f.hx[i] - f.sx[i]) * p;
          y = f.sy[i] + (f.hy[i] - f.sy[i]) * p;
          a *= smooth((intro - f.delay[i]) / (INTRO_MS * 0.6));
        }
        if (hasRipples) {
          const s = splash(x, y, now);
          x += s.ox;
          y += s.oy;
          if (s.glow > 0.01) a = Math.min(255, a + s.glow * 170);
        }
        if (a < 3) continue;
        const px0 = Math.round(x * scale);
        const py0 = Math.round(y * scale);
        const color = f.accent[i] ? ACCENT : INK;
        for (const k of f.small[i] ? kernelSmall : kernel) {
          const px = px0 + k.dx;
          const py = py0 + k.dy;
          if (px < 0 || py < 0 || px >= cw || py >= ch) continue;
          const p = py * cw + px;
          const na = (a * k.w) | 0;
          if (na > pixels[p] >>> 24) pixels[p] = ((na << 24) | color) >>> 0;
        }
      }
      ctx.putImageData(image, 0, 0);
    };

    const frame = (now: number) => {
      if (!visible || disposed) {
        running = false;
        return;
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        if (now - ripples[i].t > ripples[i].life) ripples.splice(i, 1);
      }
      if (introAt && now - introAt >= INTRO_SPREAD_MS + INTRO_MS) {
        // Entrance over: every dot is home from here on.
        introAt = 0;
        const f = field;
        if (f) {
          f.x.set(f.hx);
          f.y.set(f.hy);
        }
      }
      draw(now);
      if (introAt || ripples.length) raf = requestAnimationFrame(frame);
      else running = false;
    };
    const kick = () => {
      if (!animate || running || !visible || disposed) return;
      running = true;
      raf = requestAnimationFrame(frame);
    };

    const local = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      return x >= 0 && y >= 0 && x <= rect.width && y <= rect.height ? { x, y } : null;
    };
    const addRipple = (x: number, y: number, amp: number, life: number, speed: number) => {
      if (calm) return;
      ripples.push({ x, y, t: performance.now(), amp, life, speed });
      if (ripples.length > 8) ripples.shift();
      kick();
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const p = local(e);
      if (!p) return;
      const now = performance.now();
      const moved = Math.hypot(p.x - pointer.lastX, p.y - pointer.lastY);
      if (moved > 30 || (moved > 4 && now - pointer.lastSpawn > 160)) {
        addRipple(p.x, p.y, 7, 1000, 0.24);
        pointer.lastX = p.x;
        pointer.lastY = p.y;
        pointer.lastSpawn = now;
      }
    };
    const onDown = (e: PointerEvent) => {
      const p = local(e);
      if (p) addRipple(p.x, p.y, 16, 1500, 0.38);
    };

    if (animate) {
      window.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("pointerdown", onDown, { passive: true });
    }

    (src ? loadImage(src) : Promise.resolve(null)).then((i) => {
      if (disposed) return;
      img = i;
      loaded = true;
      build();
    });

    const ro = new ResizeObserver(() => {
      const rect = canvas.getBoundingClientRect();
      if (Math.abs(rect.width - W) > 2 || Math.abs(rect.height - H) > 2) build();
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      kick();
    });
    io.observe(canvas);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [src, accentTop, fallback, tier]);

  return <canvas ref={canvasRef} aria-hidden="true" className={`block h-full w-full ${className}`} />;
}
