// 体素网格 + 配方图元。坐标：x 左右，y 前后（-y 是正面 / 车头），z 从下往上
import { TEXTURES, texOf, applyTextures } from "./texture.mjs";
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export class VoxelGrid {
  constructor(sx, sy, sz) { Object.assign(this, { sx, sy, sz }); this.data = new Uint32Array(sx * sy * sz); this.meta = new Uint8Array(sx * sy * sz); }
  idx(x, y, z) { return (z * this.sy + y) * this.sx + x; }
  inBounds(x, y, z) { return x >= 0 && x < this.sx && y >= 0 && y < this.sy && z >= 0 && z < this.sz; }
  get(x, y, z) { return this.inBounds(x, y, z) ? this.data[this.idx(x, y, z)] : 0; }
  put(x, y, z, rgb, flags, tex = 0) { const i = this.idx(x, y, z); this.data[i] = rgb === null ? 0 : (0xff000000 | rgb) >>> 0; this.meta[i] = rgb === null ? 0 : flags; if (this.tex) this.tex[i] = rgb === null ? 0 : tex; }
}

const N = "number", P = "xyz";
// 每种图元必须给的字段。写错名字、漏字段都会报出是第几条
const NEED = {
  box: { from: P, to: P }, clearBox: { from: P, to: P }, line: { from: P, to: P }, ellipsoid: { center: P, radius: P },
  taperBox: { cx: N, cy: N, z0: N, z1: N, rx0: N, ry0: N, rx1: N, ry1: N }, cone: { cx: N, cy: N, z0: N, z1: N, r0: N, r1: N },
  cylinderZ: { cx: N, cy: N, z0: N, z1: N, r: N }, cylinderY: { cx: N, y0: N, y1: N, cz: N, r: N }, cylinderX: { x0: N, x1: N, cy: N, cz: N, r: N },
};
const OPT = ["type", "color", "emissive", "metallic", "noAO", "mirrorX", "paint", "repeat", "radial", "hollow", "shiftX", "shiftY", "r", "round", "note", "texture"];
const near = (s, list) => {
  const d = (a, b) => { const m = [...Array(a.length + 1)].map((_, i) => [i, ...Array(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) m[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return m[a.length][b.length]; };
  const best = list.map((x) => [d(String(s).toLowerCase(), x.toLowerCase()), x]).sort((a, b) => a[0] - b[0])[0]; return best && best[0] <= 3 ? `，是不是想写 "${best[1]}"？` : `。可用：${list.join("、")}`;
};
const HEX = /^#?[0-9a-f]{6}$/i, okNum = (v) => typeof v === "number" && Number.isFinite(v);

export function checkRecipe(r) {
  const e = [], pal = r.palette || {};
  if (!Array.isArray(r.size) || r.size.length !== 3 || !r.size.every((v) => Number.isInteger(v) && v > 0 && v <= 160)) e.push('"size" 要写成 [宽, 深, 高]，三个 1–160 的整数');
  for (const [k, v] of Object.entries(pal)) if (!HEX.test(v)) e.push(`色板 "${k}" 的颜色 "${v}" 不是 #rrggbb`);
  const one = (op, at) => {
    const need = NEED[op?.type]; if (!need && OPT.includes(op?.type)) { e.push(`${at}："${op.type}" 不是图元，是写在图元里的开关，例如 { "type": "box", "${op.type}": ... }`); return; } if (!need) { e.push(`${at}：没有 "${op?.type}" 这种图元${near(op?.type, Object.keys(NEED))}`); return; }
    for (const [k, kind] of Object.entries(need)) { const v = op[k]; if (kind === P ? !(Array.isArray(v) && v.length === 3 && v.every(okNum)) : !okNum(v)) e.push(`${at}（${op.type}）：缺 "${k}"${kind === P ? "，要写成 [x, y, z]" : "，要写数字"}`); }
    for (const k of Object.keys(op)) if (!(k in need) && !OPT.includes(k)) e.push(`${at}（${op.type}）：不认识字段 "${k}"${near(k, [...Object.keys(need), ...OPT])}`);
    if (op.type !== "clearBox" && !(op.color in pal) && !HEX.test(op.color || "")) e.push(`${at}（${op.type}）：色板里没有 "${op.color}"${near(op.color, Object.keys(pal))}`);
    if (op.texture !== undefined) {
      const t = texOf(op) || {}, names = Object.keys(TEXTURES);
      if (!(t.name in TEXTURES)) e.push(`${at}（${op.type}）：${t.name ? `没有 "${t.name}" 这种花纹${near(t.name, names)}` : `"texture" 要写花纹名字，例如 "bricks"。可用：${names.join("、")}`}`);
      for (const k of Object.keys(t)) if (!["name", "scale", "strength", "turn"].includes(k)) e.push(`${at}（${op.type}）：花纹里不认识 "${k}"，只有 name、scale、strength、turn`);
      if (!(t.scale >= 0.5 && t.scale <= 4)) e.push(`${at}（${op.type}）：花纹的 "scale" 要在 0.5–4 之间`);
      if (!(t.strength >= 0 && t.strength <= 2)) e.push(`${at}（${op.type}）：花纹的 "strength" 要在 0–2 之间`);
    }
    if (op.repeat && !(op.repeat.n > 0 && Array.isArray(op.repeat.step) && op.repeat.step.length === 3)) e.push(`${at}："repeat" 要写成 { "n": 4, "step": [dx, dy, dz] }`);
    if (op.radial && !(op.radial.n > 0)) e.push(`${at}："radial" 要写成 { "n": 6, "cx": 中心x, "cy": 中心y }`);
  };
  (r.ops || []).forEach((op, i) => one(op, `ops[${i}]`));
  (r.frames || []).forEach((f, k) => (Array.isArray(f) ? f : (e.push(`frames[${k}] 要是一个数组`), [])).forEach((op, i) => one(op, `frames[${k}][${i}]`)));
  if (!(r.ops || []).length && !(r.frames || []).some((f) => f?.length)) e.push('"ops" 和 "frames" 都是空的');
  return e;
}

// 把一个图元拆成体素坐标，逐个交给 put
function raster(op, put) {
  const span = (a, b, f) => { for (let v = Math.floor(Math.min(a, b)); v <= Math.ceil(Math.max(a, b)); v++) f(v); };
  const disc = (ca, cb, r, f) => span(ca - r, ca + r, (a) => span(cb - r, cb + r, (b) => { if ((a - ca) ** 2 + (b - cb) ** 2 <= r * r) f(a, b); }));
  const ramp = (f) => { const z0 = Math.floor(op.z0), z1 = Math.ceil(op.z1), n = Math.max(1, z1 - z0); for (let z = z0; z <= z1; z++) f(z, (z - z0) / n, z === z1); };
  if (op.type === "box" || op.type === "clearBox") {
    const [x0, y0, z0] = op.from, [x1, y1, z1] = op.to, R = op.round || 0, xa = Math.min(x0, x1), xb = Math.max(x0, x1), ya = Math.min(y0, y1), yb = Math.max(y0, y1);
    span(z0, z1, (z) => span(ya, yb, (y) => span(xa, xb, (x) => { const dx = Math.max(xa + R - x, x - (xb - R), 0), dy = Math.max(ya + R - y, y - (yb - R), 0); if (!R || dx * dx + dy * dy <= (R + 0.3) ** 2) put(x, y, z); })));
  } else if (op.type === "taperBox") ramp((z, t, last) => {
    const rx = op.rx0 + (op.rx1 - op.rx0) * t, ry = op.ry0 + (op.ry1 - op.ry0) * t, cx = op.cx + (op.shiftX || 0) * t, cy = op.cy + (op.shiftY || 0) * t;
    span(cy - ry, cy + ry, (y) => span(cx - rx, cx + rx, (x) => { if (op.hollow && !last && Math.abs(x - cx) < rx - 1.1 && Math.abs(y - cy) < ry - 1.1) return; put(x, y, z); }));
  });
  else if (op.type === "ellipsoid") { const [cx, cy, cz] = op.center, [rx, ry, rz] = op.radius; span(cz - rz, cz + rz, (z) => span(cy - ry, cy + ry, (y) => span(cx - rx, cx + rx, (x) => { if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 <= 1) put(x, y, z); }))); }
  else if (op.type === "cone") ramp((z, t) => disc(op.cx, op.cy, op.r0 + (op.r1 - op.r0) * t, (x, y) => put(x, y, z)));
  else if (op.type === "cylinderZ") span(op.z0, op.z1, (z) => disc(op.cx, op.cy, op.r, (x, y) => put(x, y, z)));
  else if (op.type === "cylinderY") disc(op.cx, op.cz, op.r, (x, z) => span(op.y0, op.y1, (y) => put(x, y, z)));
  else if (op.type === "cylinderX") disc(op.cy, op.cz, op.r, (y, z) => span(op.x0, op.x1, (x) => put(x, y, z)));
  else if (op.type === "line") {
    const a = op.from, b = op.to, r = op.r ?? 0.8, n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 2)), k = Math.ceil(r);
    for (let s = 0; s <= n; s++) { const p = a.map((v, i) => v + (b[i] - v) * s / n); for (let dz = -k; dz <= k; dz++) for (let dy = -k; dy <= k; dy++) for (let dx = -k; dx <= k; dx++) if (dx * dx + dy * dy + dz * dz <= r * r + 0.15) put(p[0] + dx, p[1] + dy, p[2] + dz); }
  }
}

// 返回每条图元掉到画布外面的体素数，给自检用
export function applyOps(grid, ops, palette = {}, tag = "ops") {
  const lost = [];
  (ops || []).forEach((op, i) => {
    const rgb = op.type === "clearBox" ? null : parseInt(String(palette[op.color] || op.color).replace("#", ""), 16);
    const flags = (op.emissive ? 1 : 0) | (op.metallic ? 2 : 0) | (op.noAO ? 4 : 0);
    const t = op.type === "clearBox" ? null : texOf(op); let tex = 0;
    if (t) { grid.tex ||= new Uint16Array(grid.data.length); grid.texOps ||= []; tex = grid.texOps.push({ op, t, seed: i * 13 + 1 }); }
    let out = 0, all = 0;
    const set = (x, y, z) => { x = Math.round(x); y = Math.round(y); z = Math.round(z); all++; if (!grid.inBounds(x, y, z)) { out++; return; } if (op.paint && !grid.data[grid.idx(x, y, z)]) return; grid.put(x, y, z, rgb, flags, tex); };
    const mir = op.mirrorX ? (x, y, z) => { set(x, y, z); set(grid.sx - 1 - x, y, z); } : set;
    const rad = op.radial, cx = rad?.cx ?? (grid.sx - 1) / 2, cy = rad?.cy ?? (grid.sy - 1) / 2;
    const spin = !rad ? mir : (x, y, z) => { for (let k = 0; k < rad.n; k++) { const a = (k / rad.n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), sub = Math.abs(c * s) > 1e-6 ? [-0.25, 0.25] : [0]; for (const u of sub) for (const v of sub) { const dx = x + u - cx, dy = y + v - cy; mir(cx + dx * c - dy * s, cy + dx * s + dy * c, z); } } };
    const rep = op.repeat; if (!rep) raster(op, spin); else for (let k = 0; k < rep.n; k++) raster(op, (x, y, z) => spin(x + rep.step[0] * k, y + rep.step[1] * k, z + rep.step[2] * k));
    if (out && op.type !== "clearBox") lost.push({ at: `${tag}[${i}] ${op.type}`, out, all });
  });
  return lost;
}

export function buildRecipe(r) {
  const [sx, sy, sz] = r.size, lost = [], list = r.frames?.length ? r.frames : [null];
  const grids = list.map((f, k) => { const g = new VoxelGrid(sx, sy, sz), a = applyOps(g, r.ops, r.palette); if (!k) lost.push(...a); if (f) lost.push(...applyOps(g, f, r.palette, `frames[${k}]`)); applyTextures(g); return g; });
  return { grids, lost };
}

// 自检：悬空零件、出界、太暗
export function inspect(grids, lost = []) {
  const g = grids[0], { sx, sy, sz } = g, seen = new Uint8Array(g.data.length), parts = [], notes = [];
  for (let i = 0; i < g.data.length; i++) {
    if (!g.data[i] || seen[i]) continue;
    const q = [i]; seen[i] = 1; const p = { n: 0, dull: 0, lo: [1e9, 1e9, 1e9], hi: [-1, -1, -1] };
    while (q.length) {
      const j = q.pop(), x = j % sx, y = Math.floor(j / sx) % sy, z = Math.floor(j / (sx * sy)); p.n++; if (!(g.meta[j] & 1)) p.dull++;
      [x, y, z].forEach((v, k) => { if (v < p.lo[k]) p.lo[k] = v; if (v > p.hi[k]) p.hi[k] = v; });
      for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (g.inBounds(x + dx, y + dy, z + dz)) { const k = g.idx(x + dx, y + dy, z + dz); if (g.data[k] && !seen[k]) { seen[k] = 1; q.push(k); } }
    }
    parts.push(p);
  }
  parts.sort((a, b) => b.n - a.n);
  if (!parts.length) return { ok: false, notes: ["模型是空的，一个体素都没有"], parts: 0 };
  // 整块都在发光的不算（火星、悬浮水晶本来就飘着）
  for (const p of parts.slice(1).filter((p) => p.dull).slice(0, 6)) notes.push(`悬空：有一块 ${p.n} 体素的零件没连上主体，位置 x${p.lo[0]}–${p.hi[0]} y${p.lo[1]}–${p.hi[1]} z${p.lo[2]}–${p.hi[2]}`);
  for (const l of lost.filter((l) => l.out / l.all >= 0.25).slice(0, 6)) notes.push(`出界：${l.at} 有 ${Math.round(l.out / l.all * 100)}% 在画布外面，被切掉了`);
  let lum = 0, n = 0;
  for (let z = 0; z < sz; z++) for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++) { const v = g.get(x, y, z); if (v && !g.get(x, y, z + 1)) { lum += 0.3 * ((v >> 16) & 255) + 0.59 * ((v >> 8) & 255) + 0.11 * (v & 255); n++; } }
  lum = Math.round(lum / n); if (lum < 78) notes.push(`太暗：顶面平均亮度 ${lum} / 255，放进深色场景会糊成一团，主体色提到 90 以上`);
  return { ok: !notes.length, notes, parts: parts.length, brightness: lum };
}
