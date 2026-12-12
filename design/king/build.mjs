// Builds public/king.png, the chess king the hero dots morph into on hover:
//   node design/king/build.mjs, then run the command it prints.
// It cuts source.png out of its white background (a flood fill from the
// edges, so bright highlights inside the piece stay) and fits it to 300 × 800.
import fs from "node:fs";

const dir = "design/king";
const b64 = fs.readFileSync(`${dir}/source.png`).toString("base64");
fs.writeFileSync(
  `${dir}/cutout.html`,
  `<body style="margin:0;background:transparent"><canvas id="out" width="300" height="800" style="display:block"></canvas>
<script>
const img = new Image();
img.onload = () => {
  const w = img.width, h = img.height;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const x = c.getContext("2d");
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, w, h);
  const p = d.data;
  const bg = new Uint8Array(w * h);
  const light = (i) => p[i * 4] > 228 && p[i * 4 + 1] > 228 && p[i * 4 + 2] > 228;
  const stack = [];
  for (let i = 0; i < w; i++) stack.push(i, (h - 1) * w + i);
  for (let j = 0; j < h; j++) stack.push(j * w, j * w + w - 1);
  while (stack.length) {
    const i = stack.pop();
    if (bg[i] || !light(i)) continue;
    bg[i] = 1;
    const cx = i % w, cy = (i / w) | 0;
    if (cx > 0) stack.push(i - 1);
    if (cx < w - 1) stack.push(i + 1);
    if (cy > 0) stack.push(i - w);
    if (cy < h - 1) stack.push(i + w);
  }
  // A turned piece is one solid span per row: fill each row from its first
  // to its last piece pixel (bright highlights touching the background were
  // flooded away with it), with the edges median-smoothed over a few rows.
  // Not the finial on top (the flared cross, above FINIAL_END source rows):
  // filling its rows would fill the notches between its arms, so it keeps
  // its own outline from the flood.
  const FINIAL_END = 200;
  const L = new Int32Array(h).fill(-1), R = new Int32Array(h).fill(-1);
  for (let y = 0; y < h; y++) {
    let l = -1, r = -1, run = 0;
    for (let x = 0; x < w; x++) {
      // Ignore specks: a row edge needs 3 piece pixels in a row.
      run = bg[y * w + x] ? 0 : run + 1;
      if (run === 3) { if (l < 0) l = x - 2; }
    }
    run = 0;
    for (let x = w - 1; x >= 0; x--) {
      run = bg[y * w + x] ? 0 : run + 1;
      if (run === 3) { r = x + 2; break; }
    }
    if (l >= 0 && r >= l) { L[y] = l; R[y] = r; }
  }
  const med = (arr, y) => {
    const v = [];
    for (let k = -3; k <= 3; k++) if (arr[y + k] >= 0) v.push(arr[y + k]);
    v.sort((a, b) => a - b);
    return v[v.length >> 1];
  };
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) {
    const on = L[y] >= 0;
    const l = on ? med(L, y) : 0, r = on ? med(R, y) : -1;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      p[i * 4 + 3] = y < FINIAL_END ? (bg[i] ? 0 : 255) : on && x >= l && x <= r ? 255 : 0;
    }
    if (on) { x0 = Math.min(x0, l); x1 = Math.max(x1, r); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  x.putImageData(d, 0, 0);
  const out = document.getElementById("out").getContext("2d");
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const s = Math.min(300 / bw, 800 / bh);
  out.imageSmoothingQuality = "high";
  out.drawImage(c, x0, y0, bw, bh, (300 - bw * s) / 2, 800 - bh * s, bw * s, bh * s);
  document.title = [x0, y0, bw, bh].join(",");
};
img.src = "data:image/png;base64,${b64}";
</script></body>
`
);
console.log(
  `msedge --headless=new --disable-gpu --hide-scrollbars --default-background-color=00000000 --window-size=300,800 --screenshot=public/king.png "file:///${process.cwd().replaceAll("\\", "/")}/${dir}/cutout.html"`
);
