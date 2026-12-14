// 3D 网格 → 体素。认 .obj（含 .mtl 颜色）和 .glb（节点位置、材质色、顶点色、贴图）
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { VoxelGrid, clamp } from "./voxel.mjs";
import { decodePNG } from "./png.mjs";

const toS = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055) * 255; // 线性 → sRGB
const toL = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };

// 贴图解码：PNG 自己解，JPEG / WebP 借系统的 sips 或 ffmpeg 转一下；都没有就退回材质色
function readImage(buf, warn) {
  if (buf.readUInt32BE(0) === 0x89504e47) { try { return decodePNG(buf); } catch { /* 换工具再试 */ } }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "stack-")), a = path.join(dir, "a.img"), b = path.join(dir, "b.png"); fs.writeFileSync(a, buf);
  try {
    for (const [cmd, args] of [["sips", ["-s", "format", "png", "-Z", "1024", a, "--out", b]], ["ffmpeg", ["-v", "error", "-y", "-i", a, "-vf", "scale='min(1024,iw)':-1", "-pix_fmt", "rgba", b]]])
      try { execFileSync(cmd, args, { stdio: "ignore" }); return decodePNG(fs.readFileSync(b)); } catch { /* 下一个 */ }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  warn("贴图解不开（JPEG / WebP 需要系统里有 sips 或 ffmpeg），先用材质颜色代替"); return null;
}

export function parseOBJ(file, warn) {
  const dir = path.dirname(file), V = [], T = [], tris = [], mats = {}; let cur = "default";
  const mtl = (name) => { const f = path.join(dir, name); if (!fs.existsSync(f)) { warn(`找不到材质文件 ${name}，颜色用 --color`); return; } let m; for (const raw of fs.readFileSync(f, "utf8").split(/\r?\n/)) { const p = raw.trim().split(/\s+/); if (p[0] === "newmtl") m = mats[p[1]] = {}; else if (m && p[0] === "Kd") m.col = p.slice(1, 4).map((v) => clamp(+v * 255, 0, 255)); else if (m && p[0] === "Ke") m.glow = p.slice(1, 4).some((v) => +v > 0.05); else if (m && p[0] === "map_Kd") { const t = path.join(dir, p[p.length - 1]); if (fs.existsSync(t)) m.tex = readImage(fs.readFileSync(t), warn); } } };
  for (const raw of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const p = raw.trim().split(/\s+/);
    if (p[0] === "v") V.push({ p: p.slice(1, 4).map(Number), c: p.length >= 7 ? p.slice(4, 7).map((v) => +v * 255) : null });
    else if (p[0] === "vt") T.push([+p[1], 1 - +p[2]]); else if (p[0] === "mtllib") mtl(p.slice(1).join(" ")); else if (p[0] === "usemtl") cur = p[1];
    else if (p[0] === "f") { const c = p.slice(1).map((s) => { const [v, t] = s.split("/").map((n) => parseInt(n, 10)); return { v: V[v < 0 ? V.length + v : v - 1], t: T[t < 0 ? T.length + t : t - 1] }; }); for (let i = 1; i + 1 < c.length; i++) { const k = [c[0], c[i], c[i + 1]]; tris.push({ p: k.map((q) => q.v.p), c: k.every((q) => q.v.c) ? k.map((q) => q.v.c) : null, uv: k.every((q) => q.t) ? k.map((q) => q.t) : null, name: cur, m: cur }); } }
  }
  for (const t of tris) t.m = mats[t.m] || {};
  return tris;
}

const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const local = (n) => { if (n.matrix) return n.matrix; const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [a, b, c] = n.scale || [1, 1, 1], [i, j, k] = n.translation || [0, 0, 0]; return [(1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0, 2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 0, 2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0, i, j, k, 1]; };

export function parseGLB(file, warn) {
  const buf = fs.readFileSync(file); if (buf.length < 20 || buf.readUInt32LE(0) !== 0x46546c67) throw new Error("不是 GLB 文件");
  let o = 12, g, bin; while (o + 8 <= buf.length) { const n = buf.readUInt32LE(o), t = buf.readUInt32LE(o + 4), d = buf.subarray(o + 8, o + 8 + n); if (t === 0x4e4f534a) g = JSON.parse(d.toString("utf8")); else if (t === 0x004e4942) bin = d; o += 8 + n; }
  if (!g || !bin) throw new Error("GLB 里缺 JSON 或 BIN 数据块");
  const bad = (g.extensionsRequired || []).filter((x) => /draco|meshopt/i.test(x)); if (bad.length) throw new Error(`这个 GLB 压缩过（${bad.join("、")}），导出时关掉网格压缩再来`);
  const RD = { 5120: [1, (b, p) => b.readInt8(p), 127], 5121: [1, (b, p) => b[p], 255], 5122: [2, (b, p) => b.readInt16LE(p), 32767], 5123: [2, (b, p) => b.readUInt16LE(p), 65535], 5125: [4, (b, p) => b.readUInt32LE(p), 1], 5126: [4, (b, p) => b.readFloatLE(p), 1] };
  const acc = (i) => { const a = g.accessors[i], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], [sz, rd, mx] = RD[a.componentType], out = []; const v = g.bufferViews[a.bufferView]; if (!v) return Array.from({ length: a.count }, () => Array(n).fill(0)); const st = v.byteStride || n * sz, s = (v.byteOffset || 0) + (a.byteOffset || 0); for (let k = 0; k < a.count; k++) { const r = []; for (let c = 0; c < n; c++) r.push(rd(bin, s + k * st + c * sz) / (a.normalized ? mx : 1)); out.push(n === 1 ? r[0] : r); } return out; };
  const imgs = {}, tex = (i) => { const t = g.textures?.[i], s = t?.source ?? t?.extensions?.EXT_texture_webp?.source; if (s === undefined) return null; if (!(s in imgs)) { const v = g.bufferViews[g.images[s].bufferView]; imgs[s] = v ? readImage(bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), warn) : null; } return imgs[s]; };
  const mats = (g.materials || []).map((m) => {
    const b = m.pbrMetallicRoughness || {}, sg = m.extensions?.KHR_materials_pbrSpecularGlossiness || {}, e = m.emissiveFactor || [0, 0, 0], lit = e.some((v) => v > 0.05);
    const f = b.baseColorFactor || sg.diffuseFactor || [1, 1, 1, 1], t = b.baseColorTexture || sg.diffuseTexture, name = m.name || "";
    // 卡通材质常把颜色全放在自发光里、底色是黑的：拿自发光当颜色，不当成灯
    if (!t && lit && f.slice(0, 3).every((v) => v < 0.02)) { if (!m.emissiveTexture && e.every((v) => v > 0.95)) warn("有材质导出时丢了颜色（纯白自发光），在建模软件里改成普通底色再导出"); return { lin: e, tex: m.emissiveTexture ? tex(m.emissiveTexture.index) : null, hasTex: Boolean(m.emissiveTexture), glow: false, name }; }
    return { lin: f, tex: t ? tex(t.index) : null, hasTex: Boolean(t), glow: lit && !m.emissiveTexture, name };
  });
  const tris = [];
  const walk = (i, M) => {
    const n = g.nodes[i], W = mul(M, local(n));
    for (const pr of n.mesh !== undefined ? g.meshes[n.mesh].primitives : []) {
      if ((pr.mode ?? 4) !== 4 || pr.attributes.POSITION === undefined) continue;
      const pos = acc(pr.attributes.POSITION).map(([x, y, z]) => [W[0] * x + W[4] * y + W[8] * z + W[12], W[1] * x + W[5] * y + W[9] * z + W[13], W[2] * x + W[6] * y + W[10] * z + W[14]]);
      const uv = pr.attributes.TEXCOORD_0 !== undefined ? acc(pr.attributes.TEXCOORD_0) : null, col = pr.attributes.COLOR_0 !== undefined ? acc(pr.attributes.COLOR_0) : null, idx = pr.indices !== undefined ? acc(pr.indices) : pos.map((_, k) => k);
      const m = mats[pr.material] || { lin: null };
      for (let k = 0; k + 2 < idx.length; k += 3) { const q = [idx[k], idx[k + 1], idx[k + 2]]; tris.push({ p: q.map((v) => pos[v]), uv: uv && q.map((v) => uv[v]), c: col && q.map((v) => col[v].slice(0, 3).map(toS)), m, name: m.name }); }
    }
    for (const c of n.children || []) walk(c, W);
  };
  const roots = g.scenes?.[g.scene || 0]?.nodes || g.nodes.map((_, i) => i).filter((i) => !g.nodes.some((n) => n.children?.includes(i)));
  for (const r of roots) walk(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  return tris;
}

const NAMED = { roof: 0x3f5f7c, wood: 0x8c5433, metal: 0x7a8a97, gold: 0xe6b547, accent: 0xe05232, glass: 0x56cfe8, glow: 0xffcc5c, stone: 0x9a958c, leaf: 0x6fa04e };
const split = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];

export function voxelize(tris, { size = 48, layers = 48, color = 0xc97b4b, yUp = true, yaw = 0, colors = 16, hollow = false } = {}) {
  if (!tris.length) throw new Error("模型里没有三角面");
  const a = (yaw * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a), map = (v) => { const [x, y, z] = yUp ? [v[0], v[2], v[1]] : v; return [x * ca - y * sa, x * sa + y * ca, z]; };
  const lo = [1e30, 1e30, 1e30], hi = [-1e30, -1e30, -1e30]; for (const t of tris) { t.q = t.p.map(map); for (const v of t.q) for (let k = 0; k < 3; k++) { if (v[k] < lo[k]) lo[k] = v[k]; if (v[k] > hi[k]) hi[k] = v[k]; } }
  const span = hi.map((v, k) => Math.max(1e-6, v - lo[k])), s = Math.min((size - 3) / Math.max(span[0], span[1]), (layers - 1) / span[2]);
  const sx = Math.ceil(span[0] * s) + 3, sy = Math.ceil(span[1] * s) + 3, sz = Math.ceil(span[2] * s) + 1; // 画布收到刚好够放，不留一圈空白
  const g = new VoxelGrid(sx, sy, sz), n = sx * sy * sz, sum = new Float32Array(n * 4), glow = new Uint8Array(n);
  const px = (v) => [(v[0] - lo[0]) * s + 1, (v[1] - lo[1]) * s + 1, (v[2] - lo[2]) * s];
  for (const t of tris) {
    const [A, B, C] = t.q.map(px), d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), st = Math.max(1, Math.ceil(Math.max(d(A, B), d(A, C), d(B, C)) * 1.8)), m = t.m || {};
    const flat = m.col || (m.lin && !m.hasTex ? m.lin.slice(0, 3).map(toS) : null) || (t.name in NAMED ? split(NAMED[t.name]) : null) || split(color), lit = m.glow || t.name === "glow";
    for (let i = 0; i <= st; i++) for (let j = 0; j <= st - i; j++) {
      const u = i / st, v = j / st, w = 1 - u - v, at = (P, k) => P[0][k] * w + P[1][k] * u + P[2][k] * v;
      let c = flat; if (m.tex && t.uv) { const T = m.tex, fx = at(t.uv, 0), fy = at(t.uv, 1), ix = Math.min(T.w - 1, Math.floor((fx - Math.floor(fx)) * T.w)), iy = Math.min(T.h - 1, Math.floor((fy - Math.floor(fy)) * T.h)), o = (iy * T.w + ix) * 4; c = [T.rgba[o], T.rgba[o + 1], T.rgba[o + 2]]; if (m.lin) c = c.map((x, k) => toS(toL(x) * m.lin[k])); } else if (t.c) c = [0, 1, 2].map((k) => at(t.c, k));
      const x = Math.round(A[0] * w + B[0] * u + C[0] * v), y = Math.round(A[1] * w + B[1] * u + C[1] * v), z = Math.round(A[2] * w + B[2] * u + C[2] * v); if (!g.inBounds(x, y, z)) continue;
      const o = g.idx(x, y, z); sum[o * 4] += c[0]; sum[o * 4 + 1] += c[1]; sum[o * 4 + 2] += c[2]; sum[o * 4 + 3]++; if (lit) glow[o] = 1;
    }
  }
  const list = []; for (let i = 0; i < n; i++) if (sum[i * 4 + 3]) list.push([i, sum[i * 4] / sum[i * 4 + 3], sum[i * 4 + 1] / sum[i * 4 + 3], sum[i * 4 + 2] / sum[i * 4 + 3]]);
  const pal = colors > 0 ? palette(list, colors) : null;
  for (const [i, r, gg, b] of list) { let c = [r, gg, b]; if (pal) { let best = 1e30; for (const q of pal) { const e = (q[0] - r) ** 2 * 0.3 + (q[1] - gg) ** 2 * 0.59 + (q[2] - b) ** 2 * 0.11; if (e < best) { best = e; c = q; } } } g.data[i] = (0xff000000 | (Math.round(c[0]) << 16) | (Math.round(c[1]) << 8) | Math.round(c[2])) >>> 0; g.meta[i] = glow[i]; }
  if (!hollow) fill(g); return g;
}

// 收成几种颜色，才像像素画，不像糊掉的照片
function palette(list, k) {
  let cs = [list.map((p) => p.slice(1))];
  while (cs.length < k) { let bi = -1, bs = 60, bc = 0; cs.forEach((c, i) => { if (c.length < 2) return; for (let d = 0; d < 3; d++) { let a = 1e9, b = -1; for (const p of c) { if (p[d] < a) a = p[d]; if (p[d] > b) b = p[d]; } const w = (b - a) * Math.log2(c.length + 1); if (b - a > 12 && w > bs) { bs = w; bi = i; bc = d; } } }); if (bi < 0) break; const c = cs[bi].sort((p, q) => p[bc] - q[bc]), m = c.length >> 1; cs.splice(bi, 1, c.slice(0, m), c.slice(m)); }
  return cs.map((c) => [0, 1, 2].map((d) => c.reduce((s, p) => s + p[d], 0) / c.length));
}

// 把封闭的壳里面填实：从外面灌水，灌不到的就是里面，颜色取最近的壳
function fill(g) {
  const { sx, sy, sz } = g, n = g.data.length, out = new Uint8Array(n), D = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], xyz = (i) => [i % sx, Math.floor(i / sx) % sy, Math.floor(i / (sx * sy))];
  const q = []; for (let i = 0; i < n; i++) { const [x, y, z] = xyz(i); if ((!x || !y || !z || x === sx - 1 || y === sy - 1 || z === sz - 1) && !g.data[i]) { out[i] = 1; q.push(i); } }
  while (q.length) { const [x, y, z] = xyz(q.pop()); for (const [a, b, c] of D) if (g.inBounds(x + a, y + b, z + c)) { const k = g.idx(x + a, y + b, z + c); if (!out[k] && !g.data[k]) { out[k] = 1; q.push(k); } } }
  let edge = []; for (let i = 0; i < n; i++) if (g.data[i]) edge.push(i);
  while (edge.length) { const next = []; for (const i of edge) { const [x, y, z] = xyz(i); for (const [a, b, c] of D) if (g.inBounds(x + a, y + b, z + c)) { const k = g.idx(x + a, y + b, z + c); if (!out[k] && !g.data[k]) { g.data[k] = g.data[i]; g.meta[k] = g.meta[i]; next.push(k); } } } edge = next; }
}
