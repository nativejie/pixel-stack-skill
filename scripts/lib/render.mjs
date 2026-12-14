// 打光 + 叠起来看。切片条、自检图、方向图走的是同一套，所以自检图里什么样，游戏里就什么样
import { clamp } from "./voxel.mjs";

// 光固定在屏幕左前上方。模型转了多少，光就反着转多少
const LIGHT = [-0.62, 0.42];

// 每个露在外面的体素：法线朝哪、被周围挡住多少。和光的方向无关，一帧只算一次
export function analyse(g) {
  const { sx, sy, sz } = g, n = g.data.length;
  const nx = new Float32Array(n), ny = new Float32Array(n), ao = new Float32Array(n).fill(1), top = new Uint8Array(n), rim = new Uint8Array(n);
  const around = [];
  for (let z = -1; z <= 3; z++) for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const d = Math.hypot(x, y, z); if (d > 0.5 && d <= 3.3) around.push([x, y, z, 1 / d, d]); }
  for (let z = 0; z < sz; z++) for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++) {
    const i = g.idx(x, y, z); if (!g.data[i]) continue;
    let a = 0, b = 0;
    for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) if ((u || v) && g.get(x + u, y + v, z)) { const w = 1 / (u * u + v * v); a -= u * w; b -= v * w; }
    const l = Math.hypot(a, b); if (l > 0.2) { nx[i] = a / l; ny[i] = b / l; }
    const T = !g.get(x, y, z + 1), side = !g.get(x + 1, y, z) || !g.get(x - 1, y, z) || !g.get(x, y + 1, z) || !g.get(x, y - 1, z);
    top[i] = T ? 1 : 0; rim[i] = T && side ? 1 : 0;
    if (!T && !side) continue;
    let h = 0, all = 0;
    for (const [u, v, w, k, d] of around) { const c = (T ? w : u * nx[i] + v * ny[i] + w * 0.35) / d; if (c <= 0.15) continue; all += k * c; if (g.get(x + u, y + v, z + w)) h += k * c; }
    if (!T && z < 3) h += all * (0.1 * (3 - z)); // 贴地的一圈压暗，东西才像放在地上
    ao[i] = 1 - 0.62 * Math.min(1, all ? (h / all) * 1.35 : 0);
  }
  return { nx, ny, top, ao, rim };
}

// 按某个朝向的光给所有切片上色，排成一条：宽 sx*sz，高 sy
export function shade(g, info, angle, out, row = 0, W = g.sx * g.sz) {
  const { sx, sy, sz } = g, c = Math.cos(-angle), s = Math.sin(-angle), lx = LIGHT[0] * c - LIGHT[1] * s, ly = LIGHT[0] * s + LIGHT[1] * c;
  for (let z = 0; z < sz; z++) for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++) {
    const i = g.idx(x, y, z), v = g.data[i]; if (!v) continue;
    const f = g.meta[i], p = ((row + y) * W + z * sx + x) * 4;
    let r = (v >> 16) & 255, gg = (v >> 8) & 255, b = v & 255;
    if (!(f & 1)) { // 自发光的不吃光
      const metal = f & 2, d = info.nx[i] * lx + info.ny[i] * ly;
      let k = info.top[i] ? 1.04 + (info.rim[i] ? (metal ? 0.2 : 0.11) : 0) : 0.8 + d * (metal ? 0.34 : 0.27);
      k *= (f & 4 ? 1 : info.ao[i]) * (0.93 + 0.1 * (sz > 1 ? z / (sz - 1) : 1));
      k = clamp(Math.round(k * 14) / 14, 0.3, 1.36); // 明暗分成十几档，像素画的色阶感，图也小
      const warm = Math.max(0, k - 1) * 30, cool = Math.max(0, 0.85 - k) * 26; // 亮处偏暖、暗处偏冷
      r = r * k + warm - cool * 0.5; gg = gg * k + warm * 0.6; b = b * k - warm * 0.2 + cool;
    }
    out[p] = clamp(Math.round(r), 0, 255); out[p + 1] = clamp(Math.round(gg), 0, 255); out[p + 2] = clamp(Math.round(b), 0, 255); out[p + 3] = 255;
  }
  return out;
}
export const shaded = (g, info, angle) => shade(g, info, angle, Buffer.alloc(g.sx * g.sz * g.sy * 4));

// 把一条切片叠到画布 T = { w, h, buf } 上。spread：层和层之间拉开几倍；clip：[x0, y0, x1, y1]
export function compose(T, strip, g, { angle = 0, scale = 4, tilt = 0.56, spread = 1, cx, cy, clip = [0, 0, T.w, T.h] }) {
  const { sx, sy, sz } = g, W = sx * sz, step = scale * spread * Math.sqrt(Math.max(0, 1 - tilt * tilt));
  const ca = Math.cos(angle), sa = Math.sin(angle), R = (Math.hypot(sx, sy) / 2) * scale + 1, tight = spread < 1.45;
  const sub = tight ? Math.max(1, Math.ceil(step)) : Math.max(1, Math.round(scale * 0.5)); // 合着时往下补满，竖墙不漏缝；拆开时每张只留一点厚度
  for (let z = 0; z < sz; z++) for (let k = sub - 1; k >= 0; k--) {
    const y0 = cy - z * step + k * (tight ? step / sub : 1);
    for (let py = Math.max(clip[1], Math.floor(y0 - R * tilt)); py < Math.min(clip[3], Math.ceil(y0 + R * tilt)); py++) {
      const dy = (py + 0.5 - y0) / (scale * tilt);
      for (let px = Math.max(clip[0], Math.floor(cx - R)); px < Math.min(clip[2], Math.ceil(cx + R)); px++) {
        const dx = (px + 0.5 - cx) / scale, ix = Math.floor(dx * ca + dy * sa + sx / 2), iy = Math.floor(-dx * sa + dy * ca + sy / 2);
        if (ix < 0 || ix >= sx || iy < 0 || iy >= sy) continue;
        const s = (iy * W + z * sx + ix) * 4; if (!strip[s + 3]) continue;
        const d = (py * T.w + px) * 4; T.buf[d] = strip[s]; T.buf[d + 1] = strip[s + 1]; T.buf[d + 2] = strip[s + 2]; T.buf[d + 3] = 255;
      }
    }
  }
}

const canvas = (w, h) => ({ w, h, buf: Buffer.alloc(w * h * 4) });
const bbox = (T) => {
  let a = 1e9, b = 1e9, c = -1, d = -1;
  for (let y = 0; y < T.h; y++) for (let x = 0; x < T.w; x++) if (T.buf[(y * T.w + x) * 4 + 3]) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; }
  return c < 0 ? null : [a, b, c + 1, d + 1];
};
const reach = (g, scale, spread = 1) => { const r = Math.ceil(Math.hypot(g.sx, g.sy) * scale) + 4; return canvas(r, Math.ceil(r + g.sz * scale * spread) + 4); };

// ---------- 自检图：六个角度，浅底，自动放到最大；多帧的在下面多一排 ----------
const FONT = { A: "75755", B: "65656", C: "34443", D: "65556", E: "74647", F: "74644", I: "72227", K: "55655", L: "44447", N: "65555", O: "75557", P: "75744", R: "65655", S: "34216", T: "72222", 0: "75557", 1: "26227", 2: "61247", 3: "61216", 4: "55711", 5: "74616", 6: "34757", 7: "71122", "/": "11244", " ": "00000" };
const text = (T, s, x, y, k = 3) => [...s].forEach((c, i) => [...(FONT[c] || "00000")].forEach((r, j) => {
  for (let b = 0; b < 3; b++) if (+r & (4 >> b)) for (let v = 0; v < k; v++) for (let u = 0; u < k; u++) { const d = ((y + j * k + v) * T.w + x + (i * 4 + b) * k + u) * 4; T.buf[d] = 92; T.buf[d + 1] = 88; T.buf[d + 2] = 82; T.buf[d + 3] = 255; }
}));
export function previewSheet(grids, infos) {
  const deg = Math.PI / 180, CW = 440, CH = 400, many = grids.length > 1, FH = many ? 260 : 0, T = canvas(CW * 3, CH * 2 + FH);
  for (let y = 0; y < T.h; y++) for (let x = 0; x < T.w; x++) {
    const d = (y * T.w + x) * 4, edge = y < CH * 2 ? x % CW === 0 || y % CH === 0 : y === CH * 2, c = edge ? 150 : ((x >> 4) + (y >> 4)) & 1 ? 206 : 212;
    T.buf[d] = c; T.buf[d + 1] = c - 2; T.buf[d + 2] = c - 6; T.buf[d + 3] = 255;
  }
  const put = (g, info, deg0, o, bx, by, bw, bh, max = 12) => {
    const angle = deg0 * deg, st = shaded(g, info, angle), tilt = o.tilt ?? 0.56, up = (o.spread || 1) * Math.sqrt(1 - tilt * tilt), ca = Math.cos(angle), sa = Math.sin(angle), b = [1e9, 1e9, -1e9, -1e9];
    for (let i = 0; i < g.data.length; i++) { // 每个体素投到屏幕上，算出真正占多大
      if (!g.data[i]) continue; const x = (i % g.sx) + 0.5 - g.sx / 2, y = (Math.floor(i / g.sx) % g.sy) + 0.5 - g.sy / 2, z = Math.floor(i / (g.sx * g.sy)), px = x * ca - y * sa, py = (x * sa + y * ca) * tilt - z * up;
      b[0] = Math.min(b[0], px - 0.7); b[2] = Math.max(b[2], px + 0.7); b[1] = Math.min(b[1], py - 0.7 * tilt); b[3] = Math.max(b[3], py + 0.7 * tilt + up / (o.spread || 1));
    }
    const s = Math.min(max, (bw - 44) / (b[2] - b[0]), (bh - 60) / (b[3] - b[1]));
    compose(T, st, g, { angle, scale: s, ...o, cx: bx + bw / 2 - ((b[0] + b[2]) / 2) * s, cy: by + bh / 2 + 10 - ((b[1] + b[3]) / 2) * s, clip: [bx + 1, by + 1, bx + bw - 1, by + bh - 1] });
  };
  [["FRONT 3/4", 215, {}], ["FRONT", 180, { tilt: 0.3 }], ["SIDE", 270, { tilt: 0.3 }], ["BACK 3/4", 35, {}], ["TOP", 180, { tilt: 0.985 }], ["SLICES", 215, { spread: 3.2 }]].forEach(([n, a, o], i) => {
    const x = (i % 3) * CW, y = Math.floor(i / 3) * CH; put(grids[0], infos[0], a, o, x, y, CW, CH); text(T, n, x + 16, y + 14);
  });
  if (many) { const n = Math.min(grids.length, 8), w = Math.floor(T.w / n); for (let i = 0; i < n; i++) { const k = Math.floor((i * grids.length) / n); put(grids[k], infos[k], 215, {}, i * w, CH * 2, w, FH, 5); text(T, "F" + k, i * w + 12, CH * 2 + 12); } }
  return T;
}

// ---------- 方向图：普通精灵图，列是朝向、行是动作帧。不会叠的引擎也能直接用 ----------
// 先画四倍大再缩：每格取占得最多的那种颜色，像素边才干净
function shrink(big, K, w, h) {
  const c = canvas(w + 2, h + 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const m = new Map(); let n = 0;
    for (let v = 0; v < K; v++) for (let u = 0; u < K; u++) {
      const X = x * K + u, Y = y * K + v; if (X >= big.w || Y >= big.h) continue; const s = (Y * big.w + X) * 4; if (!big.buf[s + 3]) continue; n++;
      const key = ((big.buf[s] >> 4) << 8) | ((big.buf[s + 1] >> 4) << 4) | (big.buf[s + 2] >> 4), e = m.get(key) || [0, 0, 0, 0];
      e[0]++; e[1] += big.buf[s]; e[2] += big.buf[s + 1]; e[3] += big.buf[s + 2]; m.set(key, e);
    }
    if (n * 2 < K * K) continue;
    let best; for (const e of m.values()) if (!best || e[0] > best[0]) best = e;
    const t = ((y + 1) * c.w + x + 1) * 4; for (let q = 0; q < 3; q++) c.buf[t + q] = Math.round(best[q + 1] / best[0]); c.buf[t + 3] = 255;
  }
  return c;
}
function ink(c) {
  const src = Buffer.from(c.buf), on = (x, y) => x >= 0 && y >= 0 && x < c.w && y < c.h && src[(y * c.w + x) * 4 + 3];
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) if (!on(x, y) && (on(x + 1, y) || on(x - 1, y) || on(x, y + 1) || on(x, y - 1))) { const t = (y * c.w + x) * 4; c.buf[t] = 30; c.buf[t + 1] = 26; c.buf[t + 2] = 34; c.buf[t + 3] = 255; }
}
export function directionSheet(grids, infos, { dirs = 16, px = 1, outline = true, tilt = 0.56 } = {}) {
  const K = 4, cells = [];
  grids.forEach((g, f) => {
    for (let d = 0; d < dirs; d++) {
      const angle = (d / dirs) * Math.PI * 2, big = reach(g, px * K), w = Math.ceil(big.w / K), h = Math.ceil(big.h / K), cx = Math.floor(w / 2), cy = h - Math.floor(w / 2);
      compose(big, shaded(g, infos[f], angle), g, { angle, scale: px * K, tilt, cx: cx * K, cy: cy * K });
      const c = shrink(big, K, w, h); if (outline) ink(c); cells.push({ c, ax: cx + 1, ay: cy + 1, k: bbox(c) });
    }
  });
  let l = 0, r = 0, u = 0, b = 0;
  for (const q of cells) if (q.k) { l = Math.max(l, q.ax - q.k[0]); r = Math.max(r, q.k[2] - q.ax); u = Math.max(u, q.ay - q.k[1]); b = Math.max(b, q.k[3] - q.ay); }
  const w = l + r, h = u + b, S = canvas(w * dirs, h * grids.length);
  cells.forEach((q, i) => {
    if (!q.k) return; const ox = (i % dirs) * w + l - q.ax, oy = Math.floor(i / dirs) * h + u - q.ay;
    for (let y = q.k[1]; y < q.k[3]; y++) q.c.buf.copy(S.buf, ((oy + y) * S.w + ox + q.k[0]) * 4, (y * q.c.w + q.k[0]) * 4, (y * q.c.w + q.k[2]) * 4);
  });
  return { ...S, cellWidth: w, cellHeight: h, anchorX: l, anchorY: u };
}
