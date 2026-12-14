#!/usr/bin/env node
// pixel-stack-skill v1.3：配方（*.stack.json）或 3D 模型（.obj / .glb）→ 切片条 + 自检图 + 方向图。只要 Node 18+，不装任何包
import fs from "node:fs";
import path from "node:path";
import { encodePNG } from "./lib/png.mjs";
import { checkRecipe, buildRecipe, inspect } from "./lib/voxel.mjs";
import { coverSnow } from "./lib/texture.mjs";
import { parseOBJ, parseGLB, voxelize } from "./lib/mesh.mjs";
import { analyse, shade, previewSheet, directionSheet, shadowSheet, limit } from "./lib/render.mjs";

const HELP = `pixel-stack-skill v1.3
  node scripts/bake_stack.mjs <配方.stack.json | 模型.obj | 模型.glb> [--out 目录]

  --lights 16     切片条里烤几个方向的光（默认：静态 32、多帧 8；1 = 光跟着模型转）
  --dirs 16       另出一张 N 方向的普通精灵图（列 = 朝向，行 = 动作帧），不用写堆叠代码
  --px 1          方向图一个体素占几像素          --no-outline  方向图不描边
  --dir-colors 32 方向图收成几种颜色（默认 48，0 = 不收）  --no-cast       零件之间不落影子
  --snow          顶上落一层雪，同一个配方再切一份冬天的
  --check         只检查，不出图                  --strict      自检有问题就按失败退出
 只对 3D 模型有用：
  --size 48 --layers 48   最大宽深 / 最多几层      --yaw 90      正面朝向转几度
  --colors 16     收成几种颜色（0 = 不收）         --color "#c97b4b"  模型自己没颜色时用
  --z-up          模型是 Z 轴朝上                 --hollow      只要外壳，不填实`;

const VAL = ["--out", "--lights", "--dirs", "--px", "--size", "--layers", "--yaw", "--colors", "--color", "--dir-colors"];
const BOOL = ["--no-outline", "--no-cast", "--snow", "--check", "--strict", "--z-up", "--hollow", "-h", "--help"];
const die = (...m) => { console.error(m.join("\n")); process.exit(1); };
const args = process.argv.slice(2), opt = {}, files = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (VAL.includes(a)) { if (args[i + 1] === undefined) die(`${a} 后面要跟一个值`); opt[a] = args[++i]; }
  else if (BOOL.includes(a)) opt[a] = true;
  else if (a.startsWith("-")) die(`不认识参数 ${a}`, HELP);
  else files.push(a);
}
if (opt["-h"] || opt["--help"] || !files.length) { console.log(HELP); process.exit(0); }
const num = (k, d, lo, hi) => { if (opt[k] === undefined) return d; const v = Number(opt[k]); if (!Number.isFinite(v) || v < lo || v > hi) die(`${k} 要在 ${lo}–${hi} 之间`); return v; };

const input = path.resolve(files[0]), ext = path.extname(input).toLowerCase(), t0 = performance.now(), warns = [];
if (!fs.existsSync(input)) die(`找不到 ${files[0]}`);
const warn = (m) => { if (!warns.includes(m)) warns.push(m); };
let name = path.basename(input).replace(/\.stack\.json$|\.json$|\.obj$|\.glb$/i, ""), recipe = {}, grids, lost = [];
try {
  if (ext === ".obj" || ext === ".glb") {
    const hex = (opt["--color"] || "#c97b4b").replace("#", ""); if (!/^[0-9a-f]{6}$/i.test(hex)) die("--color 要写成 #rrggbb");
    const tris = ext === ".obj" ? parseOBJ(input, warn) : parseGLB(input, warn);
    const yaw = num("--yaw", 0, -360, 360) + (ext === ".glb" ? 180 : 0); // GLB 规定 +Z 是正面，我们的正面是 -y，差 180 度
    grids = [voxelize(tris, { size: num("--size", 48, 8, 160), layers: num("--layers", 48, 4, 160), color: parseInt(hex, 16), yUp: !opt["--z-up"], yaw, colors: num("--colors", 16, 0, 64), hollow: opt["--hollow"] })];
  } else {
    try { recipe = JSON.parse(fs.readFileSync(input, "utf8")); } catch (e) { die(`配方不是合法的 JSON：${e.message}`); }
    const errs = checkRecipe(recipe); if (errs.length) die(`配方有 ${errs.length} 处写错，没有出图：`, ...errs.slice(0, 20).map((e) => "  ✗ " + e));
    name = recipe.name || name; ({ grids, lost } = buildRecipe(recipe));
  }
} catch (e) { die(`读不了这个文件：${e.message}`); }

if (opt["--snow"]) grids.forEach(coverSnow);
const g = grids[0], F = grids.length, { sx, sy, sz } = g, L = Math.round(num("--lights", recipe.lights || (F > 1 ? 8 : sy * 32 <= 4096 ? 32 : 16), 1, 32)), W = sx * sz, H = sy * F * L;
if (W > 8192 || H > 8192) die(`切片条有 ${W}×${H}，超过 8192，很多设备读不了。把 size 或 --lights 调小`);
if (W > 4096 || H > 4096) warn(`切片条 ${W}×${H}，老手机只认 4096，要上手机就把 --lights 调小`);
const qa = inspect(grids, lost); qa.notes.unshift(...warns); qa.ok = !qa.notes.length;
const report = () => { if (qa.ok) console.log("  自检：没有悬空、没有出界、亮度正常"); else qa.notes.forEach((n) => console.log("  ! " + n)); };
if (!qa.parts) die("模型是空的，一个体素都没有");
if (opt["--check"]) { console.log(`[${name}] 只检查`); report(); process.exit(qa.ok || !opt["--strict"] ? 0 : 2); }

const infos = grids.map((q) => Object.assign(analyse(q), { cast: !opt["--no-cast"] })), strip = Buffer.alloc(W * H * 4), glow = Buffer.alloc(W * sy * F * 4), shadow = Buffer.alloc(sx * sy * 4);
let solid = 0, lit = 0;
for (let l = 0; l < L; l++) for (let f = 0; f < F; f++) shade(grids[f], infos[f], (l / L) * Math.PI * 2, strip, (l * F + f) * sy, W);
limit(strip, 254); // 不超过 256 种颜色才能存成索引图，体积小一半多
grids.forEach((q, f) => {
  for (let i = 0; i < q.data.length; i++) {
    if (!q.data[i]) continue;
    const x = i % sx, y = Math.floor(i / sx) % sy, z = Math.floor(i / (sx * sy)), p = ((f * sy + y) * W + z * sx + x) * 4;
    if (!f) { solid++; const s = (y * sx + x) * 4; shadow[s] = 10; shadow[s + 1] = 16; shadow[s + 2] = 22; shadow[s + 3] = 255; }
    if (q.meta[i] & 1) { if (!f) lit++; strip.copy(glow, p, p, p + 4); }
  }
});
const glowLayers = []; for (let z = 0; z < sz; z++) if (grids.some((q) => q.meta.subarray(z * sx * sy, (z + 1) * sx * sy).some((m) => m & 1))) glowLayers.push(z);

const out = path.resolve(opt["--out"] || path.join(path.dirname(input), name)); fs.mkdirSync(out, { recursive: true });
const save = (k, w, h, b) => { fs.writeFileSync(path.join(out, `${name}_${k}.png`), encodePNG(w, h, b)); return `${name}_${k}.png`; };
const meta = {
  name, kit: "1.3", sliceWidth: sx, sliceHeight: sy, layers: sz, frames: F, lights: L, fps: recipe.fps || 8, stripWidth: W, stripHeight: H,
  stripImage: save("strip", W, H, strip), emissiveImage: glowLayers.length ? save("emissive", W, sy * F, glow) : null, shadowImage: save("shadow", sx, sy, shadow),
  defaultScale: recipe.defaultScale || 5, defaultHover: recipe.defaultHover || 0,
};
if (recipe.parts) meta.parts = recipe.parts;
if (glowLayers.length) meta.glowLayers = glowLayers;
const pv = previewSheet(grids, infos); meta.previewImage = save("preview", pv.w, pv.h, pv.buf);
if (opt["--dirs"]) {
  const n = Math.round(num("--dirs", 16, 1, 64)), d = directionSheet(grids, infos, { dirs: n, px: num("--px", 1, 0.25, 8), outline: !opt["--no-outline"], colors: num("--dir-colors", 48, 0, 256) }), sh = shadowSheet(grids, { dirs: n, px: num("--px", 1, 0.25, 8) });
  meta.directions = { image: save(`dirs${n}`, d.w, d.h, d.buf), count: n, rows: F, cellWidth: d.cellWidth, cellHeight: d.cellHeight, anchorX: d.anchorX, anchorY: d.anchorY, order: "第 0 列车头朝屏幕上方（背对镜头），往右每列顺时针转 360/count 度",
    shadow: { image: save(`dirs${n}_shadow`, sh.w, sh.h, sh.buf), cellWidth: sh.cellWidth, cellHeight: sh.cellHeight, anchorX: sh.anchorX, anchorY: sh.anchorY } };
  if (d.glow) meta.directions.glowImage = save(`dirs${n}_glow`, d.w, d.h, d.glow);
}
meta.stats = { solidVoxels: solid, emissiveVoxels: lit }; meta.qa = qa;
fs.writeFileSync(path.join(out, `${name}_meta.json`), JSON.stringify(meta, null, 2) + "\n");
console.log(`[${name}] ${sx}×${sy}×${sz} 层${F > 1 ? ` × ${F} 帧` : ""}，${solid} 体素，${L} 个光向${meta.directions ? `，${meta.directions.count} 方向图每格 ${meta.directions.cellWidth}×${meta.directions.cellHeight}` : ""} → ${path.relative(process.cwd(), out) || out}，${Math.round(performance.now() - t0)}ms`);
report(); if (!qa.ok && opt["--strict"]) process.exit(2);
