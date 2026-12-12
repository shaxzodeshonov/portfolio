// Builds the hero portrait from the repo root:
//   node design/portrait/build.mjs, then run the two commands it prints.
// public/portrait.png        480 × 600, source.jpg cut out of its grey
//                            background and cropped to head and shoulders.
// public/portrait-accent.png the same frame: the sunglasses frame in white,
//                            the lenses in blue (the dots turn orange / dark),
//                            traced from the photo's own dark pixels.
// source.jpg and the build page are git-ignored; only the PNGs ship.
import fs from "node:fs";

const dir = "design/portrait";
const b64 = fs.readFileSync(`${dir}/source.jpg`).toString("base64");

// Crop (source pixels, 4:5), and the box the sunglasses sit in. The frame is
// not drawn: it is traced from the photo. Frame and lenses together are the
// dark shape over the eyes; the frame is the band along its outline.
const crop = { x: 493, y: 80, w: 1338, h: 1672 };
const glasses = {
  box: { x0: 826, y0: 662, x1: 1472, y1: 900 }, // top = the frame's top edge
  seeds: [
    [990, 760],
    [1330, 760],
  ],
  dark: 46, // luminance below this is frame or lens
  close: 10, // px: fills the glossy highlight along the top of the frame
  band: 24, // px: frame width, measured in from the outline
  bridge: [1104, 1212], // x span of the solid bridge between the lenses
};

fs.writeFileSync(
  `${dir}/build.html`,
  `<body style="margin:0;background:transparent"><canvas id="out" width="480" height="600" style="display:block"></canvas>
<script>
const crop = ${JSON.stringify(crop)};
const g = ${JSON.stringify(glasses)};
const accent = location.hash === "#accent";
const img = new Image();
img.onload = () => {
  const w = crop.w, h = crop.h;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const x = c.getContext("2d");
  x.drawImage(img, -crop.x, -crop.y);
  const out = document.getElementById("out").getContext("2d");
  out.imageSmoothingQuality = "high";

  if (accent) {
    const B = g.box;
    const bw = B.x1 - B.x0, bh = B.y1 - B.y0;
    const src = document.createElement("canvas");
    src.width = bw; src.height = bh;
    const sc = src.getContext("2d");
    sc.drawImage(img, -B.x0, -B.y0);
    const sd = sc.getImageData(0, 0, bw, bh).data;
    let m = new Uint8Array(bw * bh);
    for (let i = 0; i < bw * bh; i++) m[i] = (sd[i * 4] + sd[i * 4 + 1] + sd[i * 4 + 2]) / 3 < g.dark ? 1 : 0;
    // Close (dilate, then erode) with a round kernel.
    const offs = [];
    for (let dy = -g.close; dy <= g.close; dy++) for (let dx = -g.close; dx <= g.close; dx++) if (dx * dx + dy * dy <= g.close * g.close) offs.push(dx, dy);
    const morph = (src, grow) => {
      const out = new Uint8Array(bw * bh);
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        let v = grow ? 0 : 1;
        for (let k = 0; k < offs.length; k += 2) {
          const xx = x + offs[k], yy = y + offs[k + 1];
          const s = xx < 0 || yy < 0 || xx >= bw || yy >= bh ? 0 : src[yy * bw + xx];
          if (grow && s) { v = 1; break; }
          if (!grow && !s) { v = 0; break; }
        }
        out[y * bw + x] = v;
      }
      return out;
    };
    m = morph(morph(m, true), false);
    // Keep only the shape connected to the two lenses.
    const keep = new Uint8Array(bw * bh);
    const st = [];
    for (const [sx, sy] of g.seeds) { const i = (sy - B.y0) * bw + (sx - B.x0); if (m[i]) { keep[i] = 1; st.push(i); } }
    while (st.length) {
      const i = st.pop(); const x = i % bw, y = (i / bw) | 0;
      for (const j of [x > 0 ? i - 1 : -1, x < bw - 1 ? i + 1 : -1, y > 0 ? i - bw : -1, y < bh - 1 ? i + bw : -1]) {
        if (j >= 0 && m[j] && !keep[j]) { keep[j] = 1; st.push(j); }
      }
    }
    // The box's top is the frame's top edge, but a reflection on the left
    // lens reaches up to it: start every column of the glasses there.
    let lx = bw, rx = -1;
    for (let i = 0; i < bw * bh; i++) if (keep[i]) { lx = Math.min(lx, i % bw); rx = Math.max(rx, i % bw); }
    for (let x = lx; x <= rx; x++) keep[x] = 1;
    // Fill reflections: every column of the glasses is solid from its top
    // edge to its bottom edge (the nose notch only opens downward, so it
    // stays open). out = 1 means outside.
    const out = new Uint8Array(bw * bh).fill(1);
    for (let x = 0; x < bw; x++) {
      let top = -1, bot = -1;
      for (let y = 0; y < bh; y++) if (keep[y * bw + x]) { if (top < 0) top = y; bot = y; }
      for (let y = top; top >= 0 && y <= bot; y++) out[y * bw + x] = 0;
    }
    // Distance from the outline (chamfer), inside the shape.
    const dist = new Float32Array(bw * bh);
    for (let i = 0; i < bw * bh; i++) dist[i] = out[i] ? 0 : 1e9;
    const D = 1, E = Math.SQRT2;
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      const i = y * bw + x; if (!dist[i]) continue;
      let v = dist[i];
      if (x > 0) v = Math.min(v, dist[i - 1] + D);
      if (y > 0) { v = Math.min(v, dist[i - bw] + D); if (x > 0) v = Math.min(v, dist[i - bw - 1] + E); if (x < bw - 1) v = Math.min(v, dist[i - bw + 1] + E); }
      if (x === 0 || y === 0 || x === bw - 1 || y === bh - 1) v = Math.min(v, 1);
      dist[i] = v;
    }
    for (let y = bh - 1; y >= 0; y--) for (let x = bw - 1; x >= 0; x--) {
      const i = y * bw + x; if (!dist[i]) continue;
      let v = dist[i];
      if (x < bw - 1) v = Math.min(v, dist[i + 1] + D);
      if (y < bh - 1) { v = Math.min(v, dist[i + bw] + D); if (x < bw - 1) v = Math.min(v, dist[i + bw + 1] + E); if (x > 0) v = Math.min(v, dist[i + bw - 1] + E); }
      dist[i] = v;
    }
    const mask = sc.createImageData(bw, bh);
    for (let i = 0; i < bw * bh; i++) {
      if (out[i]) continue;
      const sx = B.x0 + (i % bw);
      const frame = dist[i] <= g.band || (sx >= g.bridge[0] && sx <= g.bridge[1]);
      mask.data[i * 4] = frame ? 255 : 0;
      mask.data[i * 4 + 1] = frame ? 255 : 0;
      mask.data[i * 4 + 2] = 255;
      mask.data[i * 4 + 3] = 255;
    }
    sc.putImageData(mask, 0, 0);
    const o = document.getElementById("out").getContext("2d");
    o.imageSmoothingQuality = "high";
    o.drawImage(src, ((B.x0 - crop.x) * 480) / crop.w, ((B.y0 - crop.y) * 600) / crop.h, (bw * 480) / crop.w, (bh * 600) / crop.h);
    document.title = "done";
    return;
  }

  // Flood the grey background from the edges: a pixel joins if it is grey
  // (low saturation, mid lightness) and close to the pixel it was reached
  // from, so the flood follows the backdrop's gradient but stops at hair,
  // skin and the brighter shirt.
  const d = x.getImageData(0, 0, w, h);
  const p = d.data;
  const bg = new Uint8Array(w * h);
  const grey = (i) => {
    const r = p[i * 4], gg = p[i * 4 + 1], b = p[i * 4 + 2];
    const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
    const l = (r + gg + b) / 3;
    return mx - mn < 16 && l > 120 && l < 229;
  };
  const near = (i, j) => Math.abs(p[i * 4] - p[j * 4]) + Math.abs(p[i * 4 + 1] - p[j * 4 + 1]) + Math.abs(p[i * 4 + 2] - p[j * 4 + 2]) < 14;
  // Shoulder line, in output pixels (480 × 600), and everything under it.
  const sl = document.createElement("canvas");
  sl.width = w; sl.height = h;
  const slx = sl.getContext("2d", { willReadFrequently: true });
  slx.scale(w / 480, h / 600);
  slx.beginPath();
  slx.moveTo(0, 600);
  for (const [px, py] of [[0,470],[50,452],[100,425],[140,400],[165,385],[315,385],[345,400],[390,422],[440,445],[480,465]]) slx.lineTo(px, py);
  slx.lineTo(480, 600);
  slx.closePath();
  slx.fill();
  const shirt = slx.getImageData(0, 0, w, h).data;
  const stack = [];
  const seed = (i) => { if (!bg[i] && !shirt[i * 4 + 3] && grey(i)) { bg[i] = 1; stack.push(i); } };
  for (let i = 0; i < w; i++) seed(i);
  for (let j = 0; j < h; j++) { seed(j * w); seed(j * w + w - 1); }

  while (stack.length) {
    const i = stack.pop();
    const cx = i % w, cy = (i / w) | 0;
    for (const j of [cx > 0 ? i - 1 : -1, cx < w - 1 ? i + 1 : -1, cy > 0 ? i - w : -1, cy < h - 1 ? i + w : -1]) {
      // The shirt's shadowed side is the backdrop's grey, so the flood may not
      // cross the shoulder line (traced just inside the shirt).
      if (j < 0 || bg[j] || shirt[j * 4 + 3] > 0 || !grey(j) || !near(i, j)) continue;
      bg[j] = 1;
      stack.push(j);
    }
  }
  // Mask: blurred, then pulled in by a couple of pixels so the backdrop's
  // light fringe around the hair goes, with a soft but clean edge.
  const m = document.createElement("canvas");
  m.width = w; m.height = h;
  const mx = m.getContext("2d");
  const md = mx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) md.data[i * 4 + 3] = bg[i] ? 0 : 255;
  mx.putImageData(md, 0, 0);
  const soft = document.createElement("canvas");
  soft.width = w; soft.height = h;
  const sx = soft.getContext("2d");
  sx.filter = "blur(3px)";
  sx.drawImage(m, 0, 0);
  const sd = sx.getImageData(0, 0, w, h);
  for (let i = 3; i < sd.data.length; i += 4) {
    const a = Math.min(1, Math.max(0, (sd.data[i] / 255 - 0.62) / 0.3));
    sd.data[i] = Math.round(a * a * (3 - 2 * a) * 255);
  }
  sx.putImageData(sd, 0, 0);
  x.globalCompositeOperation = "destination-in";
  x.drawImage(soft, 0, 0);
  out.drawImage(c, 0, 0, 480, 600);
  document.title = "done";
};
img.src = "data:image/jpeg;base64,${b64}";
</script></body>
`
);
const url = `file:///${process.cwd().replaceAll("\\", "/")}/${dir}/build.html`;
const edge = `msedge --headless=new --disable-gpu --hide-scrollbars --default-background-color=00000000 --window-size=480,600 --virtual-time-budget=8000`;
console.log(`${edge} --screenshot=public/portrait.png "${url}"`);
console.log(`${edge} --screenshot=public/portrait-accent.png "${url}#accent"`);
