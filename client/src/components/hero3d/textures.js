// Procedural textures for the 3D hero, painted on canvases at runtime (no image downloads).
export const rng = (s = 1) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const C = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
const cl = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const tint = (p, c, t) => { p[0] = mix(p[0], c[0], t); p[1] = mix(p[1], c[1], t); p[2] = mix(p[2], c[2], t); };
const set = (p, c) => { p[0] = c[0]; p[1] = c[1]; p[2] = c[2]; };

/** Fractal value noise, 0..1, built by stacking upscaled random canvases (fast in the browser). */
export function field(w, h, seed, oct = 5, base = 4, gain = 0.55) {
  const r = rng(seed * 9301 + 49297); const [, g] = C(w, h);
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  let amp = 0.6;
  for (let o = 0; o < oct; o++) {
    const n = Math.max(2, Math.round(base * 2 ** o)), nh = Math.max(2, Math.round((n * h) / w));
    const [sc, sg] = C(n, nh); const id = sg.createImageData(n, nh);
    for (let i = 0; i < n * nh; i++) { const v = r() * 255; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; }
    sg.putImageData(id, 0, 0); g.globalAlpha = amp; g.drawImage(sc, 0, 0, w, h); amp *= gain;
  }
  const d = g.getImageData(0, 0, w, h).data; const f = new Float32Array(w * h); let lo = 1, hi = 0;
  for (let i = 0; i < f.length; i++) { const v = d[i * 4] / 255; f[i] = v; if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let i = 0; i < f.length; i++) f[i] = (f[i] - lo) / (hi - lo || 1);
  return f;
}

function paint(w, h, fn) {
  const [c, g] = C(w, h); const id = g.createImageData(w, h); const d = id.data; const p = [0, 0, 0, 255];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { p[3] = 255; fn(x, y, p, y * w + x); const i = (y * w + x) * 4; d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2]; d[i + 3] = p[3]; }
  g.putImageData(id, 0, 0); return c;
}
const gray = (w, h, f) => paint(w, h, (x, y, p, i) => { const v = cl(f(i)) * 255; p[0] = p[1] = p[2] = v; });

export function wood(S = 1024) {
  const n = field(S, S, 3, 5, 3), f = field(S, S, 7, 3, 96, 0.5); const rr = rng(5); const rows = new Float32Array(S); for (let i = 0; i < S; i++) rows[i] = rr();
  const g = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, w = y + n[i] * 38 + Math.sin(x * 0.003) * 10;
    const s = 0.5 + 0.5 * Math.sin(w * 0.16 + Math.sin(w * 0.02) * 2);
    g[i] = s * 0.3 + rows[Math.abs(Math.floor(w * 1.3)) % S] * 0.42 + f[i] * 0.28;
  }
  const L = [150, 98, 58], D = [92, 56, 30];
  const map = paint(S, S, (x, y, p, i) => { set(p, L); tint(p, D, Math.pow(g[i], 1.6) * 0.85); const k = 0.9 + 0.16 * n[i]; p[0] *= k; p[1] *= k; p[2] *= k; });
  return { map, bump: gray(S, S, i => g[i]) };
}

/** Crust texture for the lathe: u goes around, v runs from the centre (0) over the rim (~.46) to the underside. */
export function crust(W = 1024, H = 512) {
  const n = field(W, H, 13, 5, 6), hi = field(W, H, 17, 4, 28, 0.5), fl = field(W, H, 19, 3, 60, 0.5);
  const m = (x, y) => y * W + (x < W / 2 ? x : W - 1 - x); // mirrored so the lathe seam is invisible
  const map = paint(W, H, (x, y, p) => {
    const i = m(x, y), v = (y + 0.5) / H;
    set(p, [228, 178, 104]);
    const rim = ss(0.2, 0.26, v) * (1 - ss(0.75, 0.83, v));
    tint(p, [206, 132, 56], rim);
    const crest = Math.exp(-(((v - 0.54) / 0.12) ** 2)); tint(p, [160, 86, 34], crest * (0.45 + 0.5 * n[i]));
    if (v < 0.22) tint(p, [184, 118, 58], ss(0.22, 0.16, v));
    const ch = ss(0.66, 0.78, hi[i]) * (rim * 0.95 + (v < 0.2 ? 0.55 : 0));
    tint(p, [52, 30, 18], ch * 0.92);
    tint(p, [246, 232, 206], ss(0.8, 0.92, fl[i]) * rim * 0.35);
  });
  return { map, bump: gray(W, H, (k) => { const x = k % W, y = (k / W) | 0; const i = m(x, y); return hi[i] * 0.55 + n[i] * 0.45; }) };
}

const SAUCE = {
  red: { a: [150, 22, 12], b: [208, 54, 26], edge: [204, 92, 44], speck: [64, 70, 26], at: 0.86 },
  hot: { a: [128, 14, 8], b: [184, 32, 14], edge: [190, 70, 34], speck: [66, 8, 4], at: 0.8 },
  white: { a: [232, 218, 188], b: [250, 243, 224], edge: [226, 196, 140], speck: [64, 92, 30], at: 0.8 },
  pesto: { a: [58, 94, 26], b: [104, 140, 48], edge: [150, 160, 80], speck: [222, 204, 150], at: 0.84 },
  oil: { a: [192, 146, 50], b: [226, 186, 92], edge: [222, 184, 112], speck: [62, 86, 28], at: 0.78 },
};
export function sauce(S = 512, kind = 'red') {
  const P = SAUCE[kind === true ? 'white' : kind] || SAUCE.red;
  const n = field(S, S, 31, 5, 4), h = field(S, S, 37, 3, 52, 0.5);
  const map = paint(S, S, (x, y, p, i) => {
    const r = Math.hypot((x + 0.5) / S - 0.5, (y + 0.5) / S - 0.5) / 0.5, edge = 0.9 + 0.09 * (n[i] - 0.5) * 2;
    set(p, P.a); tint(p, P.b, n[i]);
    if (r > edge) { p[3] = 0; return; }
    tint(p, P.edge, ss(0.86, 1, r / edge) * 0.6);
    if (h[i] > P.at) set(p, P.speck);
    p[3] = Math.max(0.15, cl(1 - 0.86 * (r / edge) + (n[i] - 0.5) * 0.1)) * 255; // alpha encodes spread order
  });
  return { map, bump: gray(S, S, i => n[i] * 0.6 + h[i] * 0.4) };
}

export function cheese(S = 1024) {
  const c1 = field(S, S, 41, 5, 5), c2 = field(S, S, 43, 5, 8), b = field(S, S, 47, 4, 30, 0.55);
  const map = paint(S, S, (x, y, p, i) => {
    const r = Math.hypot((x + 0.5) / S - 0.5, (y + 0.5) / S - 0.5) / 0.5, edge = 0.88 + 0.1 * (c1[i] - 0.5);
    set(p, [250, 226, 160]);
    const brown = ss(0.58, 0.8, c2[i]), blister = ss(0.8, 0.93, b[i] * 0.6 + c2[i] * 0.4);
    tint(p, [228, 168, 74], brown * 0.85); tint(p, [150, 84, 30], blister * 0.85);
    if (r > edge) { p[3] = 0; return; }
    const cov = c1[i] * 0.55 + b[i] * 0.25 + c2[i] * 0.2;
    const a = cl((cov - 0.12) * 1.6 + (1 - r / edge) * 0.42);
    tint(p, [238, 196, 116], ss(0.62, 0.5, a) * 0.6);
    p[3] = a * 255; // alpha encodes melt order; final threshold .5 leaves holes where sauce shows
  });
  const height = new Float32Array(S * S); for (let i = 0; i < height.length; i++) height[i] = b[i] * 0.7 + c2[i] * 0.3;
  return { map, bump: gray(S, S, i => height[i]), height, size: S };
}

export function tomatoSlice(S = 256) {
  return paint(S, S, (x, y, p) => {
    const dx = (x + 0.5) / S - 0.5, dy = (y + 0.5) / S - 0.5, r = Math.hypot(dx, dy) / 0.5, a = Math.atan2(dy, dx);
    if (r > 0.92) { set(p, [150, 16, 10]); return; }
    set(p, [212, 42, 24]); tint(p, [180, 24, 14], ss(0.8, 0.92, r));
    const sec = (((a / (Math.PI * 2)) * 5 + 5.5) % 1), ds = Math.abs(sec - 0.5) * 2;
    if (r > 0.26 && r < 0.76 && ds < 0.74 - (r - 0.26) * 0.35) {
      set(p, [238, 100, 66]);
      const sr = (r - 0.26) / 0.5; if (Math.abs(sr - 0.45) < 0.22 && Math.abs(Math.sin(a * 46)) > 0.82 && Math.abs(Math.sin(r * 70)) > 0.55) set(p, [246, 218, 146]);
    } else if (r <= 0.26) set(p, [232, 96, 64]);
  });
}

export function leaf(W = 256, H = 512) {
  const n = field(W, H, 59, 4, 6);
  return paint(W, H, (x, y, p, i) => {
    const u = (x + 0.5) / W - 0.5, v = 1 - (y + 0.5) / H, au = Math.abs(u);
    const w = 0.47 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(v, 0.72))), 0.85), t = w ? au / w : 2;
    set(p, [52, 132, 38]); tint(p, [26, 86, 22], cl(t * 0.7 + n[i] * 0.35));
    if (au < 0.014 * (1 - v * 0.7)) set(p, [140, 196, 96]);
    else if (Math.abs((((v - au * 1.15) * 8) % 1 + 1) % 1 - 0.5) < 0.045 && t < 0.88) tint(p, [120, 180, 80], 0.45);
    if (t > 0.9) tint(p, [22, 70, 18], 0.4);
    p[3] = t <= 1 ? 255 : 0;
  });
}

export function steam(S = 128) {
  const n = field(S, S, 71, 4, 3);
  return paint(S, S, (x, y, p, i) => {
    const r = Math.hypot((x + 0.5) / S - 0.5, (y + 0.5) / S - 0.5) / 0.5;
    p[0] = p[1] = p[2] = 255; p[3] = cl(Math.pow(1 - cl(r), 2.2) * (0.45 + 0.75 * n[i])) * 255;
  });
}

export function pepperoni(S = 256) {
  const n = field(S, S, 83, 4, 6), f = field(S, S, 89, 3, 40, 0.5);
  return paint(S, S, (x, y, p, i) => {
    const r = Math.hypot((x + 0.5) / S - 0.5, (y + 0.5) / S - 0.5) / 0.5;
    set(p, [168, 38, 26]); tint(p, [128, 22, 16], n[i] * 0.7);
    if (f[i] > 0.74) tint(p, [236, 160, 140], ss(0.74, 0.86, f[i]));
    tint(p, [96, 26, 16], ss(0.82, 1, r) * 0.8);
  });
}

export function brick(W = 1024, H = 512) {
  const n = field(W, H, 97, 5, 8), f = field(W, H, 101, 3, 90, 0.5); const r = rng(13);
  const rows = 12, cols = 16, bh = H / rows, bw = W / cols; const tones = Array.from({ length: rows * cols * 2 }, () => r());
  const map = paint(W, H, (x, y, p, i) => {
    const row = Math.floor(y / bh), off = row % 2 ? bw / 2 : 0, col = Math.floor((x + off) / bw);
    const bx = (x + off) % bw, by = y % bh, mortar = bx < 5 || by < 5;
    if (mortar) { set(p, [148, 132, 112]); tint(p, [96, 84, 70], n[i] * 0.6); return; }
    const t = tones[(row * cols + col) % tones.length];
    set(p, [150, 62, 38]); tint(p, [112, 44, 28], t * 0.8); tint(p, [178, 104, 66], (1 - t) * 0.35 * n[i]);
    tint(p, [70, 40, 30], ss(0.7, 0.95, f[i]) * 0.3);
  });
  const bump = paint(W, H, (x, y, p, i) => { const row = Math.floor(y / bh), off = row % 2 ? bw / 2 : 0, bx = (x + off) % bw, by = y % bh; const v = bx < 5 || by < 5 ? 0.15 : 0.7 + 0.3 * f[i]; p[0] = p[1] = p[2] = v * 255; });
  return { map, bump };
}
export function fire(S = 256) {
  const n = field(S, S, 113, 4, 5);
  return paint(S, S, (x, y, p, i) => {
    const u = (x + 0.5) / S - 0.5, v = (y + 0.5) / S; const r = Math.hypot(u * 1.2, (v - 0.82) * 1.1);
    const heat = cl(1 - r * 1.35 + (n[i] - 0.5) * 0.35);
    set(p, [18, 8, 4]); tint(p, [150, 40, 8], ss(0.05, 0.4, heat)); tint(p, [255, 140, 30], ss(0.35, 0.7, heat)); tint(p, [255, 226, 150], ss(0.7, 0.95, heat));
  });
}
