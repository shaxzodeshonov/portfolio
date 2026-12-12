/*
 * Liquid glass — shared engine for the three demos.
 *
 * The site must open instantly on any device, so the glass is layered on top
 * of plain HTML in three tiers, picked before anything heavy runs:
 *
 *   full   — SVG displacement refraction + chromatic fringe, pointer physics
 *   lite   — the same shapes and reveal, but no displacement filter (clip +
 *            magnify only), lighter blur
 *   static — no animation and no backdrop blur at all; the content is simply
 *            there. Used for reduced-motion, Save-Data, and low-end hardware.
 *
 * After start-up a one-second frame-rate probe runs; if a "full" device can't
 * hold ~45 fps it drops itself to "lite". ?tier=full|lite|static forces one.
 */
(function () {
  const root = document.documentElement;
  const mm = (q) => window.matchMedia(q).matches;
  const forced = new URLSearchParams(location.search).get("tier");

  function detect() {
    if (mm("(prefers-reduced-motion: reduce)")) return "static";
    const conn = navigator.connection;
    if (conn && conn.saveData) return "static";
    const mem = navigator.deviceMemory || 8;
    const cores = navigator.hardwareConcurrency || 8;
    if (mem <= 2 || cores <= 2) return "static";
    if (mem <= 4 || cores <= 4 || mm("(pointer: coarse)")) return "lite";
    return "full";
  }

  let tier = ["full", "lite", "static"].includes(forced) ? forced : detect();
  let auto = !forced;
  const listeners = new Set();

  function setTier(next, isAuto = false) {
    if (next === tier) return;
    tier = next;
    auto = isAuto;
    root.dataset.tier = tier;
    listeners.forEach((fn) => fn(tier));
    renderBadge();
  }
  root.dataset.tier = tier;

  // Frame-rate probe: only meaningful on "full", only downgrades.
  function probe() {
    if (tier !== "full" || !auto) return;
    let frames = 0;
    const t0 = performance.now();
    function tick(t) {
      frames++;
      if (t - t0 < 1200) requestAnimationFrame(tick);
      else {
        const fps = (frames * 1000) / (t - t0);
        if (fps < 45) setTier("lite", true);
      }
    }
    requestAnimationFrame(tick);
  }
  window.addEventListener("load", () => setTimeout(probe, 400));

  /*
   * Displacement map for a rounded rectangle (a circle is a rounded rect with
   * radius = size/2). Red = x offset, green = y offset, 128 = none.
   * Light bends inward at the rim (the "bezel") and the middle bulges a little,
   * which is what makes it read as a thick piece of glass instead of a blur.
   */
  const mapCache = new Map();
  function displacementMap(w, h, radius, { bezel = 0.22, bulge = 0.35 } = {}) {
    const key = [w, h, radius, bezel, bulge].join(":");
    if (mapCache.has(key)) return mapCache.get(key);
    const scale = 0.5; // half-res map is plenty; the filter scales it up
    const cw = Math.max(2, Math.round(w * scale));
    const ch = Math.max(2, Math.round(h * scale));
    const c = document.createElement("canvas");
    c.width = cw;
    c.height = ch;
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(cw, ch);
    const r = radius * scale;
    const hw = cw / 2, hh = ch / 2;
    const bz = Math.min(hw, hh) * bezel * 2;
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const dx = x + 0.5 - hw, dy = y + 0.5 - hh;
        const px = Math.abs(dx) - (hw - r), py = Math.abs(dy) - (hh - r);
        let sdf, nx, ny;
        if (px > 0 && py > 0) {
          const l = Math.hypot(px, py);
          sdf = l - r;
          nx = (px / (l || 1)) * Math.sign(dx);
          ny = (py / (l || 1)) * Math.sign(dy);
        } else {
          sdf = Math.max(px, py) - r;
          if (px > py) { nx = Math.sign(dx); ny = 0; } else { nx = 0; ny = Math.sign(dy); }
        }
        const inside = -sdf;
        let ox = 0, oy = 0;
        if (inside > 0) {
          // rim refraction: strongest at the very edge, gone by the bezel width
          const t = Math.max(0, 1 - inside / bz);
          const k = t * t * (3 - 2 * t);
          ox -= nx * k;
          oy -= ny * k;
          // gentle centre magnification (sample towards the middle)
          ox -= (dx / hw) * bulge * 0.5;
          oy -= (dy / hh) * bulge * 0.5;
        }
        const i = (y * cw + x) * 4;
        img.data[i] = 128 + Math.max(-1, Math.min(1, ox)) * 127;
        img.data[i + 1] = 128 + Math.max(-1, Math.min(1, oy)) * 127;
        img.data[i + 2] = 128;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const url = c.toDataURL();
    mapCache.set(key, url);
    return url;
  }

  /*
   * Injects an SVG filter sized for one glass element and returns its id.
   * Full tier gets three displacement passes (R, G, B slightly apart) for the
   * chromatic fringe real glass has; lite never uses this.
   */
  let filterCount = 0;
  function makeFilter(w, h, radius, { strength = 70, fringe = 8, bezel, bulge } = {}) {
    const id = "liquid-" + ++filterCount;
    const href = displacementMap(w, h, radius, { bezel, bulge });
    const ns = "http://www.w3.org/2000/svg";
    let svg = document.getElementById("glass-defs");
    if (!svg) {
      svg = document.createElementNS(ns, "svg");
      svg.id = "glass-defs";
      svg.setAttribute("width", "0");
      svg.setAttribute("height", "0");
      svg.style.position = "absolute";
      svg.setAttribute("aria-hidden", "true");
      document.body.appendChild(svg);
    }
    const s = (v) => String(v);
    svg.insertAdjacentHTML(
      "beforeend",
      `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB" filterUnits="objectBoundingBox" primitiveUnits="userSpaceOnUse">
        <feImage href="${href}" x="0" y="0" width="${s(w)}" height="${s(h)}" preserveAspectRatio="none" result="map"/>
        <feDisplacementMap in="SourceGraphic" in2="map" scale="${s(strength + fringe)}" xChannelSelector="R" yChannelSelector="G" result="dr"/>
        <feDisplacementMap in="SourceGraphic" in2="map" scale="${s(strength)}" xChannelSelector="R" yChannelSelector="G" result="dg"/>
        <feDisplacementMap in="SourceGraphic" in2="map" scale="${s(strength - fringe)}" xChannelSelector="R" yChannelSelector="G" result="db"/>
        <feColorMatrix in="dr" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r"/>
        <feColorMatrix in="dg" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g"/>
        <feColorMatrix in="db" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b"/>
        <feBlend in="r" in2="g" mode="screen" result="rg"/>
        <feBlend in="rg" in2="b" mode="screen"/>
      </filter>`
    );
    return id;
  }

  /** Critically-damped-ish spring for pointer following. */
  function spring(stiffness = 0.12, damping = 0.78) {
    const s = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
    s.step = () => {
      s.vx = (s.vx + (s.tx - s.x) * stiffness) * damping;
      s.vy = (s.vy + (s.ty - s.y) * stiffness) * damping;
      s.x += s.vx;
      s.y += s.vy;
      return Math.abs(s.vx) + Math.abs(s.vy) > 0.01 || Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) > 0.1;
    };
    s.jump = (x, y) => { s.x = s.tx = x; s.y = s.ty = y; s.vx = s.vy = 0; };
    return s;
  }

  // ---- Demo badge: shows the tier and lets you force one ----------------
  let badge;
  function renderBadge() {
    if (!badge) return;
    badge.querySelector("[data-cur]").textContent = tier + (auto ? " · auto" : " · forced");
    badge.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.t === tier)));
  }
  function mountBadge() {
    badge = document.createElement("div");
    badge.className = "tier-badge";
    badge.innerHTML = `
      <span class="tb-label">Glass tier: <b data-cur></b></span>
      <span class="tb-btns">
        <button data-t="full">Full</button><button data-t="lite">Lite</button><button data-t="static">Weak device</button>
      </span>
      <a class="tb-back" href="index.html">All demos</a>`;
    badge.addEventListener("click", (e) => {
      const t = e.target.closest("button")?.dataset.t;
      if (t) setTier(t, false);
    });
    document.body.appendChild(badge);
    renderBadge();
  }
  document.addEventListener("DOMContentLoaded", mountBadge);

  window.Glass = {
    get tier() { return tier; },
    onTier(fn) { listeners.add(fn); },
    makeFilter,
    spring,
  };
})();
