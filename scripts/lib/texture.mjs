// 花纹：配方里写 "texture": "bricks"，在上光之前把露在外面的体素按花样调深浅。只改颜色，不加体积
const h2 = (a, b, c = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647 ^ 0x2545f491); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const mod = (a, n) => ((a % n) + n) % n, fl = Math.floor;
const tone = (r) => (r < 0.28 ? -1 : r > 0.74 ? 1 : 0);   // 一块砖、一块板自己的深浅
const cells = (p, size, seed) => { // 不规则分块：离哪个点最近就算哪一块，顺便给出离缝多远
  const q = p.map((v) => fl(v / size)), n = p.length; let a = 1e9, b = 1e9, id = 0;
  for (let k = 0; k < 3 ** n; k++) {
    const c = q.map((v, i) => v + (fl(k / 3 ** i) % 3) - 1), r = h2(c[0], c[1], (c[2] || 0) + seed); let d = 0;
    for (let i = 0; i < n; i++) d += ((c[i] + 0.2 + 0.6 * h2(c[(i + 1) % n], c[i], i * 7 + seed)) * size - p[i]) ** 2;
    d = Math.sqrt(d); if (d < a) { b = a; a = d; id = r; } else if (d < b) b = d;
  }
  return [id, b - a, a];
};

// 每种花纹：给出这一格比底色亮几档（正）或暗几档（负）。u 顺着面横走，v 往上（朝上的面是往后），p 是空间坐标
export const TEXTURES = {
  wood: { say: "木板，一条条拼", f: ({ u, v, s, seed }) => {
    const W = Math.max(2, Math.round(4 * s)), b = fl(v / W), L = Math.round(15 * s), k = fl(h2(b, 5, seed) * L);
    if (mod(v, W) === 0) return -2.6;
    if (mod(u + k, L) === 0) return -2.2;
    return tone(h2(b, fl((u + k) / L), seed)) * 0.9 + (h2(fl((u + v * 7) / 4), v, seed + 1) < 0.22 ? -1 : 0);
  } },
  bricks: { say: "砖墙，上下错缝", f: ({ u, v, s, seed }) => {
    const H = Math.max(2, Math.round(3 * s)), L = Math.round(6 * s), r = fl(v / H), x = u + mod(r, 2) * (L >> 1);
    if (mod(v, H) === H - 1 || mod(x, L) === 0) return -2.6;
    return tone(h2(fl(x / L), r, seed)) * 1.1 + (mod(v, H) === H - 2 ? 0.5 : 0);
  } },
  tiles: { say: "瓦片，一排压一排", f: ({ u, v, s, seed }) => {
    const H = Math.max(2, Math.round(3 * s)), L = Math.max(3, Math.round(4 * s)), r = fl(v / H), x = u + mod(r, 2) * (L >> 1), k = mod(v, H);
    if (k === H - 1) return -2.4;
    if (mod(x, L) === 0) return -1.6;
    return (k === 0 ? 1.5 : 0.3) + tone(h2(fl(x / L), r, seed)) * 0.9;
  } },
  stone: { say: "石头，大小不一", f: ({ u, v, s, seed }) => { const [id, gap] = cells([u, v * 1.25], 5.2 * s, seed); return gap < 1.05 ? -2.6 : tone(id) * 1.3 + (gap > 3 ? 0.5 : 0); } },
  grass: { say: "草地，一撮撮深浅", f: ({ p, s, seed }) => { const a = h2(fl(p[0] / (3 * s)), fl(p[1] / (3 * s)), seed), b = h2(p[0], p[1], p[2] + seed); return (a < 0.3 ? -1 : a > 0.72 ? 0.8 : 0) + (b < 0.13 ? -1.2 : b > 0.86 ? 1.7 : 0); } },
  leaves: { say: "树叶，一团一团", f: ({ p, s, seed }) => { const [id, gap, d] = cells(p, 3.8 * s, seed); return gap < 0.55 ? -2.2 : tone(id) * 0.9 + (d < 1.25 ? 1.5 : 0); } },
  metal: { say: "铁皮，拼缝加铆钉", f: ({ u, v, s, seed }) => {
    const N = Math.max(5, Math.round(9 * s)), a = mod(u, N), b = mod(v, N);
    if (a === 0 || b === 0) return -2;
    if ((a === 2 || a === N - 2) && (b === 2 || b === N - 2)) return 2.4;
    return tone(h2(fl(u / N), fl(v / N), seed)) * 0.6 + (b === N - 1 ? 0.9 : 0);
  } },
  cloth: { say: "布，几道竖褶子", f: ({ u, s, seed }) => { const N = 9 * s, b = fl(u / N), k = mod(u, N) - fl(h2(b, 3, seed) * 3); return k === 0 ? -1.5 : k === 1 ? -0.5 : k > 3 && k < 6 ? 0.6 : 0; } },
  rough: { say: "粗糙面：灰泥、沙地、雪、铁锈", f: ({ p, s, seed }) => { const a = h2(fl(p[0] / (4 * s)), fl(p[1] / (4 * s)), fl(p[2] / (3 * s)) + seed), b = h2(p[0] + p[2] * 31, p[1], seed); return (a < 0.25 ? -0.8 : a > 0.8 ? 0.6 : 0) + (b < 0.1 ? -1 : b > 0.93 ? 0.9 : 0); } },
};

// 积雪：从天上往下看得见的顶面换成雪，边上随机挂下来一格。屋檐底下、发光的东西不落雪
export function coverSnow(g) {
  const { sx, sy, sz } = g;
  for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++) for (let z = sz - 1; z >= 0; z--) {
    const i = g.idx(x, y, z); if (!g.data[i]) continue; if (g.meta[i] & 1) break;
    const n = h2(x, y, z), c = n < 0.14 ? 0xdbe6f2 : n > 0.8 ? 0xffffff : 0xf0f5fb; g.data[i] = (0xff000000 | c) >>> 0; g.meta[i] &= ~2;
    if (z && g.data[i - sx * sy] && !(g.meta[i - sx * sy] & 1) && h2(x >> 1, y >> 1, 9) < 0.45) g.data[i - sx * sy] = 0xffe4ecf6; break;
  }
}

export const texOf = (op) => { if (!op.texture) return null; const t = typeof op.texture === "string" ? { name: op.texture } : op.texture; return { scale: 1, strength: 1, turn: false, ...t }; };

// 这一格在零件表面上的位置：屋顶、柱子、墙各有各的铺法
function locate(op, x, y, z, side, top) {
  const t = op.type;
  if (t === "taperBox" || t === "cone" || t === "cylinderZ") {
    const dx = x - op.cx, dy = y - op.cy, z0 = Math.floor(op.z0);
    if (top && !side && z >= Math.ceil(op.z1)) return [x - Math.floor(op.cx), y - Math.floor(op.cy)];
    if (t !== "taperBox") return [Math.round(Math.atan2(dy, dx) * Math.max(op.r ?? 0, op.r0 ?? 0, op.r1 ?? 0)), z - z0];
    const k = (z - op.z0) / Math.max(1, op.z1 - op.z0), alongY = Math.abs(dx) / Math.max(1, op.rx0 + (op.rx1 - op.rx0) * k) >= Math.abs(dy) / Math.max(1, op.ry0 + (op.ry1 - op.ry0) * k);
    const run = alongY ? op.rx0 - op.rx1 : op.ry0 - op.ry1, flat = run > op.z1 - op.z0; // 坡比墙缓：顺着坡面量，不按高度量
    return [Math.round(alongY ? dy : dx), flat ? Math.round((alongY ? op.rx0 - Math.abs(dx) : op.ry0 - Math.abs(dy))) : z - z0];
  }
  if (t === "cylinderY") return [y - Math.floor(op.y0), Math.round(Math.atan2(z - op.cz, x - op.cx) * op.r)];
  if (t === "cylinderX") return [x - Math.floor(op.x0), Math.round(Math.atan2(z - op.cz, y - op.cy) * op.r)];
  const o = t === "ellipsoid" ? op.center.map((v, i) => v - op.radius[i]) : op.from.map((v, i) => Math.min(v, op.to[i])), e = t === "ellipsoid" ? op.radius : op.from.map((v, i) => Math.abs(v - op.to[i]));
  const X = x - Math.floor(o[0]), Y = y - Math.floor(o[1]), Z = z - Math.floor(o[2]);
  if (!side) return e[0] > e[1] ? [X, Y] : [Y, X]; // 朝上的面：板子顺着长的那头
  return [side === 1 ? Y : X, Z];
}

export function applyTextures(g) {
  if (!g.tex) return;
  const out = [];
  for (let z = 0; z < g.sz; z++) for (let y = 0; y < g.sy; y++) for (let x = 0; x < g.sx; x++) {
    const i = g.idx(x, y, z), k = g.tex[i]; if (!k || !g.data[i] || g.meta[i] & 1) continue;
    const top = !g.get(x, y, z + 1), sx = !g.get(x + 1, y, z) || !g.get(x - 1, y, z), sy = !g.get(x, y + 1, z) || !g.get(x, y - 1, z); if (!top && !sx && !sy) continue;
    const { op, t, seed } = g.texOps[k - 1]; let [u, v] = locate(op, x, y, z, sx ? 1 : sy ? 2 : 0, top); if (t.turn) [u, v] = [v, u];
    const n = TEXTURES[t.name].f({ u, v, p: [x, y, z], s: t.scale, seed }) * t.strength, c = g.data[i], m = 1 + n * 0.085, d = n < 0 ? -n * 2.2 : 0, w = n > 0 ? n * 3 : 0; // 暗处偏冷，亮处偏暖
    const q = (a, b) => Math.max(0, Math.min(255, Math.round(a * m + b)));
    out.push(i, ((0xff << 24) | (q((c >> 16) & 255, w - d) << 16) | (q((c >> 8) & 255, w * 0.6 - d * 0.3) << 8) | q(c & 255, d * 0.8)) >>> 0);
  }
  for (let j = 0; j < out.length; j += 2) g.data[out[j]] = out[j + 1];
}
