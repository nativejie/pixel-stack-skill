// 像素小镇：地面一个像素一个像素算，房子和车贴方向图，灯光单独一层乘上去。没有 3D，也没有别的库
import { drawDirection } from "../../runtime/stack2d-engine.js";
import { N, H, PI, TAU, M, RING, RAIL, TOUR, hash, smooth, loop, loopLen, box, ground, layout } from "./world.mjs";
const TILT = 0.56, UP = 0.83, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t), turn = (a) => Math.atan2(Math.sin(a), Math.cos(a)), make = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
const CARS = { ice_cream_truck: { max: 120, acc: 105, len: 13, r: 12 }, cyber_car: { max: 190, acc: 185, len: 11, r: 11 }, icecream_van: { max: 130, acc: 115, len: 13, r: 11 }, helicopter: { max: 170, acc: 130, fly: 46, len: 0, r: 12 } };
const SOLID = { house_red: 25, house_blue: 25, house_green: 25, bakery: [24, 20], townhouse: 20, windmill: 15, lighthouse: 17, shrine: 22, fountain: 27 };
const SOFT = { bench: [10, 4, 25], crates: [12, 11, 25], fence: [16, 3, 20], lamp: [2, 2, 45], bush: [6, 6, 20], hay: [10, 9, 25], tree_oak: [3, 3, 80], tree_gold: [3, 3, 80], tree_cherry: [3, 3, 80], tree_pine: [3, 3, 80] }; // 半长、半宽、多快能撞散

export async function load(base) {
  const all = await (await fetch(new URL("town.json", base))).json(), img = (f) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("读不到 " + f)); i.src = new URL(f, base); }), A = {};
  await Promise.all(Object.entries(all).map(async ([n, meta]) => { const d = meta.directions, [a, s, g, w] = await Promise.all([img(`${n}/${d.image}`), img(`${n}/${d.shadow.image}`), d.glowImage && img(`${n}/${d.glowImage}`), meta.snow && img(`${n}/${n}_snow.png`)]); A[n] = { meta, dirsImg: a, dirsShadowImg: s, glow: g && { meta, dirsImg: g }, snow: w && { meta, dirsImg: w } }; }));
  return A;
}

export function createTown(canvas, A) {
  const ctx = canvas.getContext("2d", { alpha: false }), G = ground(), mark = new Uint8Array(N * N), things = layout().map((o) => ({ ...o, a: A[o.name], rot: (o.q * PI) / 2, seed: hash(o.x, o.y, 9) }));
  let W = 0, HH = 0, S = 3, zoom = 0, lastDt = 1 / 60, img, px, light, lamp, sea = 0, t = 0;
  const S0 = (o) => SOLID[o.name] ?? SOFT[o.name]; // 碰撞框，转 90 度就把长宽换一下
  for (const o of things) { const b = [S0(o)].flat(); o.hw = b[0]; o.hh = b[1] ?? b[0]; if (o.q % 2) [o.hw, o.hh] = [o.hh, o.hw]; o.soft = SOFT[o.name]?.[2]; o.tall = !!SOLID[o.name]; }
  const cam = { x: 0, y: 0, k: 2, to: 2, wait: 0, c: 1, s: 0, sx: 0, sy: 0, a: 0 };
  const sky = { hour: 14, to: null, flow: true, weather: "sun", rain: 0, snow: 0, cover: 0, wet: 0, lit: 0 };
  const me = { kind: "ice_cream_truck", x: -13, y: -170, vx: 0, vy: 0, h: PI / 2, hover: 0, slip: 0, spin: 0, player: true };
  const npc = [["cyber_car", RING - 13, 47, 1, 300, 58], ["icecream_van", RING + 13, 73, -1, 900, 46], ["icecream_van", RING - 13, 47, 1, 1050, 50]].map(([kind, half, r, dir, d, v]) => ({ kind, half, r, dir, d, v, now: v, x: 0, y: 0, h: 0, kx: 0, ky: 0, kh: 0 }));
  const train = { d: 400, v: 52 }, ship = { d: 900 }, folk = Array.from({ length: 7 }, (_, i) => ({ half: i < 4 ? RING + 33 : RING - 33, r: i < 4 ? 93 : 27, dir: i % 2 ? 1 : -1, d: i * 411, v: 13 + i, z: 0, vz: 0, ox: 0, oy: 0, x: 0, y: 0, h: 0 }));
  const bits = [], flakes = Array.from({ length: 260 }, (_, i) => ({ x: hash(i, 1) * 999, y: hash(i, 2) * 999, v: 0.7 + hash(i, 3) * 0.6, w: hash(i, 4) * TAU }));
  const input = { x: 0, y: 0, brake: false, aim: null }, state = { auto: true, idle: 0, way: 0, smashed: 0, paused: false, speed: 0, stuck: 0, back: 0 };

  function resize() { const d = window.devicePixelRatio || 1, w = window.innerWidth * d, h = window.innerHeight * d; S = Math.max(2, Math.round(Math.sqrt((w * h) / (440 * 270))) + zoom); W = Math.ceil(w / S); HH = Math.ceil(h / S); canvas.width = W; canvas.height = HH; canvas.style.width = (W * S) / d + "px"; canvas.style.height = (HH * S) / d + "px"; img = ctx.createImageData(W, HH); px = new Uint32Array(img.data.buffer); light = make(W, HH).getContext("2d"); lamp = make(W, HH).getContext("2d"); }
  const toS = (x, y) => [Math.round(x * cam.c - y * cam.s - cam.sx + W / 2), Math.round((x * cam.s + y * cam.c) * TILT - cam.sy + HH / 2)];
  const toW = (i, j) => { const a = i - W / 2 + cam.sx, b = (j - HH / 2 + cam.sy) / TILT; return [a * cam.c + b * cam.s, -a * cam.s + b * cam.c]; };
  const at = (x, y) => { const i = Math.floor(x + H), j = Math.floor(y + H); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };

  // ---------- 地面 ----------
  const U = (r, g, b) => (0xff000000 | (b << 16) | (g << 8) | r) >>> 0, SEA = [U(62, 134, 176), U(70, 146, 187), U(84, 162, 199)], SHOAL = [U(96, 178, 203), U(112, 192, 211), U(134, 206, 218)], FOAM = U(236, 246, 244), SNOW = [U(240, 245, 251), U(226, 234, 244), U(250, 252, 255)], RUT = U(188, 202, 220), PUD = [U(96, 132, 168), U(126, 166, 200), U(214, 232, 244)];
  const wave = new Uint8Array(256 * 256), thr = new Uint8Array(N * N), pool = new Uint8Array(N * N); // 波纹、积雪先后、哪里会积水
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) wave[j * 256 + i] = 255 * (0.5 + 0.25 * Math.sin((i / 256) * TAU * 5 + Math.sin((j / 256) * TAU * 3) * 1.7) + 0.25 * Math.sin((j / 256) * TAU * 14 + Math.sin((i / 256) * TAU * 4) * 2.2));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const p = j * N + i, m = G.mat[p], road = m === M.ROAD || m === M.LINE, n = smooth(i / 9, j / 9, 31); thr[p] = clamp((n * 0.55 + hash(i >> 1, j >> 1, 6) * 0.25 + (road ? 0.66 : m === M.RAIL ? 0.9 : m === M.GRAVEL || m === M.TIE ? 0.25 : m === M.PLAZA ? 0.1 : 0)) * 255, 0, 255); const q = smooth(i / 17, j / 17, 41); pool[p] = (road || m === M.PLAZA || m === M.WALK || m === M.PLANK) && q > 0.7 ? clamp((q - 0.7) * 1100, 0, 255) : 0; }
  function paint() {
    const { c, s } = cam, cover = sky.cover * 255, wet = sky.wet, a = Math.floor(sea * 5), b = Math.floor(sea * 3), wetK = Math.round(256 * (1 - wet * 0.24)), puddle = 255 - wet * 235, drop = Math.floor(t * 9);
    for (let j = 0, o = 0; j < HH; j++) {
      const v = (j + 0.5 - HH / 2 + cam.sy) / TILT, u = 0.5 - W / 2 + cam.sx; let x = u * c + v * s + H, y = -u * s + v * c + H;
      for (let i = 0; i < W; i++, o++, x += c, y -= s) {
        const ix = x | 0, iy = y | 0, p = x < 0 || y < 0 || ix >= N || iy >= N ? -1 : iy * N + ix;
        if (p < 0 || G.mat[p] === 0) { // 海：两层波纹叠着走，靠岸一圈白沫
          const f = p < 0 ? 255 : G.far[p], w = wave[((iy + b) & 255) * 256 + ((ix + a) & 255)] + wave[((iy - a) & 255) * 256 + ((ix * 2 + b) & 255)], k = w > 372 ? 2 : w > 250 ? 1 : 0;
          px[o] = f < 12 + w * 0.05 ? FOAM : f > 46 && f < 56 && w > 250 ? SHOAL[2] : f < 110 ? SHOAL[k] : w > 452 && f > 180 ? FOAM : SEA[k]; continue;
        }
        let q = G.col[p]; const k = mark[p];
        if (cover > thr[p]) q = k > 90 ? RUT : SNOW[(ix * 7 + iy * 13 + ((ix * iy) >> 2)) % 9 === 0 ? 1 : (ix + iy * 3) % 11 === 0 ? 2 : 0];
        else {
          if (k > 40 && cover < 20) { const d = 256 - (k >> 2); q = (0xff000000 | ((((q >> 16) & 255) * d >> 8) << 16) | ((((q >> 8) & 255) * d >> 8) << 8) | ((q & 255) * d >> 8)) >>> 0; }
          if (wet > 0.02) { q = (0xff000000 | (Math.min(255, (((q >> 16) & 255) * (wetK + 16)) >> 8) << 16) | ((((q >> 8) & 255) * wetK >> 8) << 8) | ((q & 255) * wetK >> 8)) >>> 0; if (pool[p] > puddle) { const w = wave[((iy * 3 + a) & 255) * 256 + ((ix * 3 + b) & 255)]; q = pool[p] < puddle + 14 ? PUD[0] : sky.rain > 0.2 && hash(ix >> 2, iy >> 2, drop) > 0.93 ? PUD[2] : w > 190 ? PUD[1] : PUD[0]; } }
        }
        px[o] = q;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const press = (x, y, r, v) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const p = at(x + i, y + j); if (p >= 0 && mark[p] < v) mark[p] = v; } };
  let fade = 0; const unmark = () => { for (let k = 0; k < 9; k++) { const j = (fade++ % N) * N; for (let i = 0; i < N; i++) if (mark[j + i]) mark[j + i] = Math.max(0, mark[j + i] - (sky.snow > 0.2 ? 26 : 12)); } }; // 车辙慢慢淡掉

  // ---------- 撞散再拼回去：把当前那一格切成小方块 ----------
  const alpha = new Map(); const pixels = (a) => { if (!alpha.has(a)) { const c = make(a.dirsImg.width, a.dirsImg.height).getContext("2d", { willReadFrequently: true }); c.drawImage(a.dirsImg, 0, 0); alpha.set(a, c.getImageData(0, 0, c.canvas.width, c.canvas.height)); } return alpha.get(a); };
  function smash(o, vx, vy) {
    if (o.bits) return; const d = o.a.meta.directions, P = pixels(o.a), col = cell(o), B = o.name.startsWith("tree") ? 4 : 3, list = [], sx = vx * cam.c - vy * cam.s, sy = vx * cam.s + vy * cam.c;
    for (let y = 0; y < d.cellHeight; y += B) for (let x = 0; x < d.cellWidth; x += B) { const ax = col * d.cellWidth + x; if (P.data[((y + (B >> 1)) * P.width + ax + (B >> 1)) * 4 + 3] < 9) continue; const ox = x - d.anchorX, up = d.anchorY - y, r = Math.random; list.push({ ax, ay: y, ox, up: Math.max(0, up), g: Math.min(0, up) * -1, x: ox, y: 0, z: Math.max(0, up), vx: sx * (0.35 + r() * 0.5) + ox * 2.2 + (r() - 0.5) * 46, vy: sy * (0.3 + r() * 0.5) + (r() - 0.5) * 60, vz: 34 + r() * 78 + up * 0.7 }); }
    o.bits = { list, t: 0, B }; state.smashed++; puff(o.x, o.y, 10, 5);
  }
  function rebuild(o, dt) {
    const b = o.bits; b.t += dt; if (b.t > 2.6 && b.t < 2.7 && Math.hypot(me.x - o.x, me.y - o.y) < 34 && !me.hover) b.t = 2.6;
    for (const q of b.list) if (b.t < 2.7) { q.vz -= 250 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.z < 0) { q.z = 0; q.vz *= -0.38; q.vx *= 0.6; q.vy *= 0.6; if (Math.abs(q.vz) < 12) q.vz = q.vx = q.vy = 0; } q.fx = q.x; q.fy = q.y; q.fz = q.z; } else { const k = ease(clamp((b.t - 2.7 - (q.up / 90) * 0.5) / 0.55, 0, 1)); q.x = mix(q.fx, q.ox, k); q.y = mix(q.fy, 0, k); q.z = mix(q.fz, q.up, k) + Math.sin(k * PI) * 9; }
    if (b.t > 3.9) o.bits = null;
  }

  // ---------- 车 ----------
  function blocked(o, dt) { // 车头车尾各一个圆，碰到墙推出来，碰到小东西够快就撞散
    const c = CARS[o.kind]; if (o.hover > 22) return; let hit = 0;
    for (const e of [1, -1]) {
      const cx = o.x + Math.cos(o.h) * c.len * e, cy = o.y + Math.sin(o.h) * c.len * e;
      for (const b of things) {
        if (b.bits || Math.abs(b.x - cx) > 46 || Math.abs(b.y - cy) > 46) continue; const nx = clamp(cx, b.x - b.hw, b.x + b.hw), ny = clamp(cy, b.y - b.hh, b.y + b.hh); let dx = cx - nx, dy = cy - ny, d = Math.hypot(dx, dy); if (d >= c.r) continue;
        const sp = Math.hypot(o.vx, o.vy); if (b.soft && sp > b.soft) { smash(b, o.vx, o.vy); o.vx *= 0.82; o.vy *= 0.82; continue; }
        if (d < 0.01) { dx = cx - b.x; dy = cy - b.y; d = Math.hypot(dx, dy) || 1; } dx /= d; dy /= d; const out = c.r - Math.min(d, c.r) || 1; o.x += dx * out; o.y += dy * out; const vn = o.vx * dx + o.vy * dy; if (vn < 0) { o.vx -= dx * vn * 1.35; o.vy -= dy * vn * 1.35; hit = Math.max(hit, -vn); }
      }
    }
    const p = at(o.x, o.y); if (p < 0 || G.mat[p] === M.SEA) { const a = Math.atan2(o.y, o.x); o.x -= Math.cos(a) * 60 * dt; o.y -= Math.sin(a) * 60 * dt; o.vx *= 0.9; o.vy *= 0.9; if (Math.random() < 0.5) spray(o.x, o.y); } // 别开进海里
    if (hit > 30) puff(o.x, o.y, 5, 4);
  }
  function drive(dt) {
    const c = CARS[me.kind]; let gas = input.y, steer = input.x, brake = input.brake; const f = [Math.cos(me.h), Math.sin(me.h)]; let vf = me.vx * f[0] + me.vy * f[1];
    let goal = input.aim; if (state.auto) { goal = TOUR[state.way]; if (Math.hypot(goal[0] - me.x, goal[1] - me.y) < 26) state.way = (state.way + 1) % TOUR.length; }
    if (goal) {
      const d = Math.hypot(goal[0] - me.x, goal[1] - me.y), want = turn(Math.atan2(goal[1] - me.y, goal[0] - me.x) - me.h); steer = clamp(want * 2.6, -1, 1); gas = d < 18 && !state.auto ? 0 : 1; const top = state.auto ? mix(74, 34, clamp(Math.abs(want) * 1.6, 0, 1)) : c.max; if (vf > top) gas = -0.4;
      if (state.auto) { for (const n of npc) { const dx = n.x - me.x, dy = n.y - me.y, e = dx * f[0] + dy * f[1]; if (e > 0 && e < 62 && Math.abs(dx * -f[1] + dy * f[0]) < 17) gas = vf > 12 ? -1 : 0; } const tr = loop(RAIL, 100, train.d); if (Math.hypot(tr.x - me.x, tr.y - me.y) < 50) gas = -1; state.stuck = vf < 6 ? state.stuck + dt : 0; if (state.stuck > 2.5) { state.back = 0.9; state.stuck = 0; } if ((state.back -= dt) > 0) { gas = -1; steer = -steer; } }
      else if (Math.abs(want) > 2.2 && vf < 30) { gas = 0.5; }
    }
    const slick = 1 - sky.cover * 0.55 - sky.wet * 0.25; let grip = (brake ? 1.1 : 7) * slick;
    if (c.fly) { me.hover = mix(me.hover, c.fly, 1 - Math.exp(-dt * 2)); me.h += steer * 2.3 * dt; me.vx += f[0] * gas * c.acc * dt; me.vy += f[1] * gas * c.acc * dt; const k = Math.exp(-dt * 0.9); me.vx *= k; me.vy *= k; grip = 1.2; } else {
      me.hover = Math.max(0, me.hover - 60 * dt); const p = at(me.x, me.y), m = p < 0 ? 0 : G.mat[p], rough = m === M.GRASS || m === M.SAND || m === M.SOIL || m === M.CROP ? 0.66 : 1;
      const push = gas > 0 ? (vf < c.max * rough ? gas * c.acc : 0) : gas * (vf > 5 ? 210 : vf > -42 ? 90 : 0); me.vx += f[0] * push * dt; me.vy += f[1] * push * dt; const drag = Math.exp(-dt * (gas ? 0.35 : 1.1) * (rough < 1 ? 2.2 : 1)); me.vx *= drag; me.vy *= drag; me.h += steer * clamp(vf / 42, -1, 1) * (brake ? 3.4 : 2.5) * dt * mix(1, 0.72, clamp(vf / 180, 0, 1));
    }
    const g = [Math.cos(me.h), Math.sin(me.h)], side = me.vx * -g[1] + me.vy * g[0], cut = side * (1 - Math.exp(-grip * dt)); me.vx += g[1] * cut; me.vy -= g[0] * cut; me.slip = Math.abs(side);
    me.x += me.vx * dt; me.y += me.vy * dt; blocked(me, dt); vf = me.vx * g[0] + me.vy * g[1]; state.speed = vf; tracks(me, vf);
    const lim = H - 30; if (c.fly) { me.x = clamp(me.x, -lim, lim); me.y = clamp(me.y, -lim, lim); }
    for (const n of npc) { const dx = n.x + n.kx - me.x, dy = n.y + n.ky - me.y, d = Math.hypot(dx, dy); if (d < 27 && me.hover < 20) { const k = (27 - d) / (d || 1), v = Math.hypot(me.vx, me.vy); n.kx += dx * k * 0.8; n.ky += dy * k * 0.8; n.kh += (Math.random() - 0.5) * v * 0.006; me.vx *= 0.94; me.vy *= 0.94; n.now *= 0.6; } }
    for (const b of train.cars || []) { const dx = me.x - b.x, dy = me.y - b.y, d = Math.hypot(dx, dy); if (d < 26 && me.hover < 20) { me.x += (dx / (d || 1)) * (26 - d); me.y += (dy / (d || 1)) * (26 - d); me.vx += (dx / (d || 1)) * 90; me.vy += (dy / (d || 1)) * 90; me.h += 2 * dt; puff(me.x, me.y, 3, 4); } }
  }
  function tracks(o, v) {
    if (o.hover > 2 || Math.abs(v) < 6) return; const c = Math.cos(o.h), s = Math.sin(o.h), p = at(o.x, o.y), m = p < 0 ? 0 : G.mat[p], soft = m === M.GRASS || m === M.SAND || m === M.SOIL || m === M.CROP, skid = (o.slip || 0) > 26;
    for (const w of [-8, 8]) for (const l of [-13, 10]) { const x = o.x + c * l - s * w, y = o.y + s * l + c * w; if (sky.cover > 0.2) press(x, y, 1, 220); else if (skid) press(x, y, 1, 200); else if (soft) press(x, y, 1, 100); }
    if ((skid || (soft && Math.abs(v) > 40)) && Math.random() < 0.4) puff(o.x - c * 14, o.y - s * 14, 1, 2); if (sky.wet > 0.4 && Math.abs(v) > 50 && Math.random() < 0.5) spray(o.x - c * 14, o.y - s * 14);
  }
  // ---------- 冒烟、水花 ----------
  const puff = (x, y, n, z = 0, o = {}) => { for (let i = 0; i < n && bits.length < 420; i++) bits.push({ x: x + (Math.random() - 0.5) * 8, y: y + (Math.random() - 0.5) * 8, z, vx: (Math.random() - 0.5) * 16, vy: (Math.random() - 0.5) * 16, vz: 9 + Math.random() * 9, life: 0.7 + Math.random() * 0.5, age: 0, r: 2 + Math.random() * 2.5, c: sky.cover > 0.3 ? "#f2f6fb" : "#e9dfcb", a: 0.75, ...o }); };
  const spray = (x, y) => puff(x, y, 2, 1, { r: 1, c: "#d8ecf4", life: 0.4, vz: 22, fall: 90 });
  const chimney = { house_red: [10, 10], house_blue: [10, 10], house_green: [10, 10] };

  // ---------- 每一帧 ----------
  function step(dt) {
    lastDt = dt; t += dt; sea += dt * (1 + sky.rain); if (cam.k !== cam.to && (cam.wait -= dt) <= 0) { cam.k += Math.sign(cam.to - cam.k); cam.wait = 0.05; }
    if (sky.to !== null) { const d = (sky.to - sky.hour + 24) % 24; if (d < 0.08) { sky.hour = sky.to; sky.to = null; } else sky.hour = (sky.hour + Math.min(d, dt * Math.max(2.5, d * 2.2))) % 24; } else if (sky.flow) sky.hour = (sky.hour + dt / 11) % 24;
    const go = (a, b, v) => a + clamp(b - a, -v * dt, v * dt); sky.rain = go(sky.rain, +(sky.weather === "rain"), 0.8); sky.snow = go(sky.snow, +(sky.weather === "snow"), 0.8); sky.wet = go(sky.wet, sky.rain > 0.3 ? 1 : 0, sky.rain > 0.3 ? 0.28 : 0.09); sky.cover = go(sky.cover, sky.snow > 0.3 ? 1 : 0, sky.snow > 0.3 ? 0.2 : 0.16); unmark();
    if (!state.auto && !input.x && !input.y && !input.aim) { state.idle += dt; if (state.idle > 25) { state.auto = true; state.way = near(); } } else state.idle = 0;
    npc.forEach((n) => { // 路上的车：前面有东西就慢下来
      const p = loop(n.half, n.r, n.d), h = n.dir > 0 ? p.h : p.h + PI, c = Math.cos(h), s = Math.sin(h); let want = n.v; for (const o of [me, ...npc]) { if (o === n || o.hover > 20) continue; const dx = o.x - p.x, dy = o.y - p.y, e = dx * c + dy * s; if (e > 4 && e < 58 && Math.abs(dy * c - dx * s) < 16) want = Math.min(want, Math.max(0, e - 40) * 2.5); }
      n.now += clamp(want - n.now, -120 * dt, 40 * dt); n.d += n.dir * n.now * dt; const k = Math.exp(-dt * 1.4); n.kx *= k; n.ky *= k; n.kh *= k; n.x = p.x + n.kx; n.y = p.y + n.ky; n.h = h + n.kh; n.hover = 0; tracks(n, n.now);
    });
    train.d += train.v * dt; train.cars = [0, 40, 76, 112].map((g, i) => ({ ...loop(RAIL, 100, train.d - g), name: i ? "train_car" : "steam_train" })); if (Math.random() < dt * 9) { const e = train.cars[0]; puff(e.x + Math.cos(e.h) * 12, e.y + Math.sin(e.h) * 12, 1, 27, { c: "#f4efe6", r: 3, life: 1.6, vz: 16, vx: 0, vy: 0 }); }
    ship.d += 15 * dt; Object.assign(ship, loop(478, 175, ship.d)); if (Math.random() < dt * 6) puff(ship.x - Math.cos(ship.h) * 26, ship.y - Math.sin(ship.h) * 26, 1, 0, { c: "#eaf4f4", r: 2, life: 1.4, vz: 0, vx: 0, vy: 0 });
    for (const f of folk) { const p = loop(f.half, f.r, f.d), dx = p.x + f.ox - me.x, dy = p.y + f.oy - me.y, d = Math.hypot(dx, dy); if (d < 34 && me.hover < 20 && Math.abs(state.speed) > 8 && f.z === 0) { f.vz = 78; f.jx = (dx / d) * 46; f.jy = (dy / d) * 46; } if (f.vz || f.z > 0) { f.z += f.vz * dt; f.vz -= 230 * dt; f.ox += f.jx * dt; f.oy += f.jy * dt; if (f.z <= 0) f.z = f.vz = 0; } else { f.d += f.dir * f.v * dt; const k = Math.exp(-dt * 0.5); f.ox *= k; f.oy *= k; } f.x = p.x + f.ox; f.y = p.y + f.oy; f.h = f.dir > 0 ? p.h : p.h + PI; }
    drive(dt); me.spin += dt * 26; for (const o of things) { if (o.bits) rebuild(o, dt); else if (chimney[o.name] && Math.random() < dt * 0.9) { const a = o.rot, [x, y] = chimney[o.name]; puff(o.x + x * Math.cos(a) - y * Math.sin(a), o.y + x * Math.sin(a) + y * Math.cos(a), 1, 40, { c: "#efe9de", r: 2, life: 2.2, vz: 10, vx: 4, vy: 1, a: 0.55 }); } }
    for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.age += dt; if (b.age > b.life) { bits.splice(i, 1); continue; } b.x += b.vx * dt; b.y += b.vy * dt; b.z = Math.max(0, b.z + b.vz * dt); if (b.fall) b.vz -= b.fall * dt; }
  }
  const near = () => { let best = 0, d = 1e9; TOUR.forEach(([x, y], i) => { const q = Math.hypot(x - me.x, y - me.y) + Math.abs(turn(Math.atan2(y - me.y, x - me.x) - me.h)) * 40; if (q < d) { d = q; best = i; } }); return best; };
  const cell = (o, h) => { const n = o.a.meta.directions.count; return ((Math.round(((h ?? o.rot) + cam.a) / TAU * n) % n) + n) % n; };
  const HOURS = [[0, 70, 82, 142], [5, 78, 88, 148], [6.6, 226, 178, 170], [8.2, 255, 252, 244], [16, 255, 255, 250], [18, 255, 214, 184], [19.4, 176, 136, 178], [20.8, 78, 88, 150], [24, 70, 82, 142]];
  function ambient() { const h = sky.hour; let k = 1; while (HOURS[k][0] < h) k++; const a = HOURS[k - 1], b = HOURS[k], u = (h - a[0]) / (b[0] - a[0]), g = 1 - sky.rain * 0.2 - sky.snow * 0.06, c = [1, 2, 3].map((i) => mix(a[i], b[i], u)), m = (c[0] + c[1] + c[2]) / 3; return c.map((v, i) => Math.round(mix(v, [m * 0.93, m, m * 1.08][i], sky.rain * 0.8) * g)); }

  // 光斑：一圈一圈分成几档，像素画的那种
  const glowOf = (r, steps, rgb) => { const c = make(r * 2, Math.ceil(r * 2 * TILT)), g = c.getContext("2d"), d = g.createImageData(c.width, c.height); for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const q = 1 - Math.hypot(x - r + 0.5, (y + 0.5) / TILT - r) / r, v = Math.ceil(q * steps + (((x + y) & 1) - 0.5) * 0.35) / steps, i = (y * c.width + x) * 4; if (q <= 0) continue; d.data[i] = rgb[0]; d.data[i + 1] = rgb[1]; d.data[i + 2] = rgb[2]; d.data[i + 3] = clamp(v, 0, 1) ** 1.5 * 255; } g.putImageData(d, 0, 0); return c; };
  const POOL = glowOf(46, 6, [255, 206, 128]), WARM = glowOf(58, 5, [190, 130, 62]), BIG = glowOf(80, 6, [230, 170, 96]), beams = new Map();
  const beam = (a) => { const k = ((Math.round((a / TAU) * 64) % 64) + 64) % 64; if (!beams.has(k)) { const R = 96, c = make(R * 2, R * 2), g = c.getContext("2d"), d = g.createImageData(R * 2, R * 2), h = (k / 64) * TAU; for (let y = 0; y < R * 2; y++) for (let x = 0; x < R * 2; x++) { const gx = x - R, gy = (y - R) / TILT, r = Math.hypot(gx, gy), f = Math.abs(turn(Math.atan2(gy, gx) - h)), q = (1 - r / 92) * clamp(1.5 - f / 0.3, 0, 1); if (q <= 0 || r < 5) continue; const v = Math.ceil(q * 6 + (((x + y) & 1) - 0.5) * 0.4) / 6, i = (y * R * 2 + x) * 4; d.data[i] = 255; d.data[i + 1] = 226; d.data[i + 2] = 160; d.data[i + 3] = clamp(v, 0, 1) * 235; } g.putImageData(d, 0, 0); beams.set(k, c); } return beams.get(k); };

  function draw() {
    cam.a = (cam.k * TAU) / 16; cam.c = Math.cos(cam.a); cam.s = Math.sin(cam.a); const look = 0.32, tx = me.x + me.vx * look, ty = me.y + me.vy * look; const hold = (o, v) => (o === undefined || Math.abs(v - o) > 0.8 ? Math.round(v) : o), f = 1 - Math.exp(-lastDt * 4.4); cam.x = cam.x === undefined ? tx : mix(cam.x, tx, f); cam.y = mix(cam.y, ty, f); // 跟车快慢按时间算，60 帧、120 帧的屏一样
    // 地面只跟镜头自己取整（镜头是平滑的，地面就只往一个方向一格一格走）；车在屏上的位置单独算，偏移量在整数附近抖时不跟着变，差够 0.8 像素才挪一格。
    // 以前车和镜头各自取整，车相对地面一秒来回跳二十几次，窗口一大（一像素放成六七个屏幕像素）就是满屏晃
    const kx = cam.x * cam.c - cam.y * cam.s, ky = (cam.x * cam.s + cam.y * cam.c) * TILT - (me.hover || 0) * 0.5; cam.sx = Math.round(kx); cam.sy = Math.round(ky);
    cam.ox = hold(cam.ox, me.x * cam.c - me.y * cam.s - kx); cam.oy = hold(cam.oy, (me.x * cam.s + me.y * cam.c) * TILT - ky);
    const amb = ambient(), lit = clamp((205 - (amb[0] + amb[1] + amb[2]) / 3) / 60, 0, 1); sky.lit = lit; paint();
    const show = []; const see = (a, x, y, h, o = {}) => { const [sx, sy] = o.at || toS(x, y); if (sx < -110 || sx > W + 110 || sy < -60 || sy > HH + 130) return; const n = a.meta.directions.count; show.push({ a, x: sx, y: sy, sort: o.car && o.hover > 20 ? sy + 70 : sy, ang: Math.round(((h + cam.a) / TAU) * n) * (TAU / n), ...o }); };
    for (const o of things) see(o.a, o.x, o.y, o.rot, { o, frame: o.a.meta.frames > 1 ? (o.name === "fountain" && sky.cover > 0.5 ? 0 : Math.floor(t * o.a.meta.fps) % o.a.meta.frames) : 0 });
    for (const n of npc) see(A[n.kind], n.x, n.y, n.h + PI / 2, { car: n }); for (const b of train.cars) see(A[b.name], b.x, b.y, b.h + PI / 2, { car: b.name === "steam_train" ? b : null, item: b.name }); see(A.pirate_ship, ship.x, ship.y, ship.h + PI / 2, { item: "pirate_ship", dip: Math.round(Math.sin(t * 1.4)) }); for (const f of folk) see(A.fox_walk, f.x, f.y, f.h + PI / 2, { frame: Math.floor(t * 10 + f.d) % 8, hover: Math.max(0, Math.round(f.z)), item: "fox_walk" });
    see(A[me.kind], me.x, me.y, me.h + PI / 2, { at: [Math.round(cam.ox + W / 2), Math.round(cam.oy + HH / 2)], hero: true, car: me, hover: Math.round(me.hover) }); const hero = show.at(-1);
    for (const b of bits) { const [x, y] = toS(b.x, b.y); if (x > -9 && x < W + 9 && y > -9 && y < HH + 60) show.push({ bit: b, x, y: y - Math.round(b.z * UP), sort: y }); }
    const q = { scale: 1 }; for (const s of show) if (!s.bit && !s.o?.bits) drawDirection(ctx, s.a, { ...q, x: s.x, y: s.y + (s.dip || 0), angle: s.ang, frame: s.frame || 0, hover: s.hover || 0, only: "shadow" });
    show.sort((a, b) => a.sort - b.sort || (a.hero ? 1 : 0)); const night = lit > 0.01; if (night) lamp.clearRect(0, 0, W, HH); const snow = clamp(sky.cover * 1.5 - 0.25, 0, 1);
    for (const s of show) {
      if (s.bit) { const b = s.bit, k = b.age / b.life, r = Math.max(1, Math.round(b.r * (0.6 + k) * 1.1)); ctx.globalAlpha = b.a * (1 - k * k); ctx.fillStyle = b.c; if (r < 2) ctx.fillRect(s.x, s.y, 1, 1); else { ctx.fillRect(s.x - r + 1, s.y - r, r * 2 - 2, r * 2); ctx.fillRect(s.x - r, s.y - r + 1, r * 2, r * 2 - 2); } ctx.globalAlpha = 1; continue; }
      if (s.o?.bits) { const b = s.o.bits, I = (snow > 0.5 && s.a.snow ? s.a.snow : s.a).dirsImg; ctx.fillStyle = "rgba(24,22,40,.28)"; for (const p of b.list) ctx.fillRect(Math.round(s.x + p.x), Math.round(s.y + p.y * TILT + p.g), b.B, 1); for (const p of b.list) ctx.drawImage(I, p.ax, p.ay, b.B, b.B, Math.round(s.x + p.x), Math.round(s.y + p.y * TILT + p.g - p.z), b.B, b.B); continue; }
      const o = { ...q, x: s.x, y: s.y + (s.dip || 0), angle: s.ang, frame: s.frame || 0, hover: s.hover || 0, only: "body" }; drawDirection(ctx, s.a, o);
      if (snow > 0 && s.a.snow) { ctx.globalAlpha = snow; drawDirection(ctx, s.a.snow, o); ctx.globalAlpha = 1; }
      if (night) { lamp.globalCompositeOperation = "destination-out"; drawDirection(lamp, s.a, o); lamp.globalCompositeOperation = "source-over"; if (s.a.glow) drawDirection(lamp, s.a.glow, o); } // 前面的东西会把后面的窗户挡住
      if (s.car?.kind === "helicopter") { const a = s.ang, rx = Math.round(s.x + 7 * Math.sin(a)), ry = Math.round(s.y - 7 * Math.cos(a) * TILT - s.hover - 15); drawDirection(ctx, A.heli_rotor, { ...q, x: rx, y: ry, angle: me.spin, only: "body" }); ctx.globalAlpha = 0.35; drawDirection(ctx, A.heli_rotor, { ...q, x: rx, y: ry, angle: me.spin - 0.5, only: "body" }); ctx.globalAlpha = 1; }
    }
    if (hero?.hero) { ctx.globalAlpha = 0.28; drawDirection(ctx, hero.a, { ...q, x: hero.x, y: hero.y, angle: hero.ang, hover: hero.hover, only: "body" }); ctx.globalAlpha = 1; } // 躲到房子后面也看得见自己
    // 灯光：一张底色是天色的图，路灯、窗户、车灯往上加，再整张乘到画面上
    if (amb[0] + amb[1] + amb[2] < 758) {
      light.globalCompositeOperation = "source-over"; light.globalAlpha = 1; light.fillStyle = `rgb(${amb})`; light.fillRect(0, 0, W, HH);
      if (night) { light.globalCompositeOperation = "lighter"; const put = (c, x, y, k) => { light.globalAlpha = k * lit; light.drawImage(c, Math.round(x - c.width / 2), Math.round(y - c.height / 2)); };
        for (const s of show) { if (s.bit || s.o?.bits) continue; if (s.o?.name === "lamp") put(POOL, s.x, s.y, 0.95); else if (s.o?.name === "shrine" || s.o?.name === "bakery" || s.o?.name === "townhouse") put(BIG, s.x, s.y, 0.7); else if (s.o && s.a.glow) put(WARM, s.x, s.y, 0.75); if (s.car) put(beam(s.car.h + cam.a), s.x, s.y - (s.hover || 0) * 0.2, 0.9); } }
      light.globalAlpha = 1; ctx.globalCompositeOperation = "multiply"; ctx.drawImage(light.canvas, 0, 0); ctx.globalCompositeOperation = "source-over";
      if (night) { ctx.globalAlpha = lit; ctx.drawImage(lamp.canvas, 0, 0); ctx.globalCompositeOperation = "lighter"; for (const s of show) { if (s.o?.name === "lamp" && !s.o.bits) { ctx.globalAlpha = 0.16 * lit; ctx.fillStyle = "#ffd98a"; ctx.fillRect(s.x - 5, s.y - 33, 10, 8); ctx.fillRect(s.x - 4, s.y - 34, 8, 10); }
          if (s.o?.name === "lighthouse") for (const e of [0, PI]) { const a = t * 0.55 + e, y = s.y - 58, g = ctx.createLinearGradient(s.x, y, s.x + Math.cos(a) * 230, y + Math.sin(a) * 230 * TILT); g.addColorStop(0, "rgba(255,238,180,.5)"); g.addColorStop(1, "rgba(255,238,180,0)"); ctx.globalAlpha = lit * 0.75; ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(s.x, y); for (const d of [-0.13, 0.13]) ctx.lineTo(s.x + Math.cos(a + d) * 230, y + Math.sin(a + d) * 230 * TILT); ctx.fill(); } }
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; }
    }
    if (sky.rain > 0.02) { ctx.fillStyle = `rgba(214,230,244,${0.5 * sky.rain})`; for (const f of flakes) { const x = (((f.x * 3 - cam.sx - t * 70 * f.v) % (W + 20)) + W + 20) % (W + 20) - 10, y = (((f.y * 3 - cam.sy + t * 430 * f.v) % (HH + 20)) + HH + 20) % (HH + 20) - 10; ctx.fillRect(x | 0, y | 0, 1, 4); ctx.fillRect((x | 0) - 1, (y | 0) + 4, 1, 3); } }
    if (sky.snow > 0.02) { ctx.fillStyle = "#fff"; ctx.globalAlpha = 0.9 * sky.snow; for (const f of flakes) { const x = (((f.x * 3 - cam.sx + Math.sin(t * 1.3 + f.w) * 9 - t * 12) % (W + 20)) + W + 20) % (W + 20) - 10, y = (((f.y * 3 - cam.sy + t * 38 * f.v) % (HH + 20)) + HH + 20) % (HH + 20) - 10, r = f.v > 1.05 ? 2 : 1; ctx.fillRect(x | 0, y | 0, r, r); } ctx.globalAlpha = 1; }
    hit = show.filter((s) => !s.bit && !s.o?.bits);
  }
  let hit = []; const pick = (cx, cy) => { const k = (window.devicePixelRatio || 1) / S, x = Math.floor(cx * k), y = Math.floor(cy * k); for (const s of [...hit].reverse()) { const d = s.a.meta.directions, n = d.count, c = ((Math.round((s.ang / TAU) * n) % n) + n) % n, ix = x - s.x + d.anchorX, iy = y - s.y + (s.hover || 0) + d.anchorY; if (ix < 0 || iy < 0 || ix >= d.cellWidth || iy >= d.cellHeight) continue; const P = pixels(s.a); if (P.data[(((s.frame || 0) * d.cellHeight + iy) * P.width + c * d.cellWidth + ix) * 4 + 3]) return s.hero ? me.kind : s.o?.name || s.item || s.car?.kind; } return null; };

  resize(); cam.x = me.x; cam.y = me.y; window.addEventListener("resize", resize);
  return { me, sky, cam, input, state, things, step, draw, pick, smash, resize, cars: Object.keys(CARS), take() { state.auto = false; state.idle = 0; }, ground: (cx, cy) => { const k = (window.devicePixelRatio || 1) / S; return toW(cx * k, cy * k); }, swap(n) { me.kind = n; if (!CARS[n].fly && me.hover > 5) { const p = loop(RING - 13, 47, 0); let b = 1e9; for (let d = 0; d < loopLen(RING - 13, 47); d += 12) { const q = loop(RING - 13, 47, d), e = Math.hypot(q.x - me.x, q.y - me.y); if (e < b) { b = e; Object.assign(p, q); } } me.x = p.x; me.y = p.y; me.h = p.h; me.vx = me.vy = 0; } }, spin(k) { cam.to += k; }, zoom(k) { zoom = clamp(zoom + k, -2, 4); resize(); } };
}
