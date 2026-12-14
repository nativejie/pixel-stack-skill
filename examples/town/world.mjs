// 小镇的地图：哪里是海、草、路，东西摆在哪。坐标以镇中心为 0，一格等于一个体素
export const N = 1000, H = N / 2, PI = Math.PI, TAU = PI * 2;
export const M = { SEA: 0, SAND: 1, GRASS: 2, ROAD: 3, LINE: 4, WALK: 5, PLAZA: 6, GRAVEL: 7, TIE: 8, RAIL: 9, SOIL: 10, CROP: 11, PLANK: 12 };
export const hash = (x, y, s = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const smooth = (x, y, s = 0) => { const a = Math.floor(x), b = Math.floor(y), f = x - a, g = y - b, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(a, b, s) * (1 - u) + hash(a + 1, b, s) * u) * (1 - v) + (hash(a, b + 1, s) * (1 - u) + hash(a + 1, b + 1, s) * u) * v; };
// 圆角方框：里面是负的，外面是正的
export const box = (x, y, hw, hh, r) => { const a = Math.abs(x) - hw + r, b = Math.abs(y) - hh + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r; };
export const RING = 235, RAIL = 345;
// 沿着圆角方框走 d 远，在哪、朝哪。顺时针
export function loop(half, r, d) {
  const L = 2 * (half - r), C = (PI / 2) * r, all = 4 * (L + C); d = ((d % all) + all) % all; const k = Math.floor(d / (L + C)), q = d - k * (L + C), t = (k * PI) / 2, c = Math.cos(t), s = Math.sin(t);
  let x, y, h; if (q < L) { x = -half + r + q; y = -half; h = 0; } else { const a = (q - L) / r; x = half - r + Math.sin(a) * r; y = -half + r - Math.cos(a) * r; h = a; }
  return { x: x * c - y * s, y: x * s + y * c, h: h + t };
}
export const loopLen = (half, r) => 4 * (2 * (half - r) + (PI / 2) * r);

export function ground() {
  const mat = new Uint8Array(N * N), far = new Uint8Array(N * N).fill(255), col = new Uint32Array(N * N), edge = new Uint8Array(N * N);
  const rgb = (c, k = 1) => (0xff000000 | (Math.min(255, (c & 255) * k) << 16) | (Math.min(255, ((c >> 8) & 255) * k) << 8) | Math.min(255, (c >> 16) * k)) >>> 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i - H + 0.5, y = j - H + 0.5, p = j * N + i, ax = Math.abs(x), ay = Math.abs(y), n = smooth(x / 46, y / 46) * 26 + smooth(x / 14, y / 14, 3) * 7 - 14, isle = box(x, y, 425, 425, 150) + n, ring = box(x, y, RING, RING, 60), rad = Math.hypot(x, y), rail = Math.abs(box(x, y, RAIL, RAIL, 100));
    let m = M.SEA, c = 0; const h = hash(i, j), h2 = hash(i >> 1, j >> 1, 5);
    const road = Math.min(Math.abs(ring), ax < RING ? ay : 999, ay < RING ? ax : 999, x > 0 && x < 396 ? ay : 999, Math.abs(rad - 74) + 4), east = x > RING && ay < 40;
    if (isle > 0) far[p] = Math.min(255, isle * 4);
    else if (isle > -30) { m = M.SAND; c = rgb(h2 < 0.12 ? 0xe2c48c : h < 0.06 ? 0xcfae78 : isle > -7 ? 0xd8b981 : 0xecd3a0); edge[p] = 1; }
    else { m = M.GRASS; const t = smooth(x / 30, y / 30, 8); c = rgb(h < 0.07 ? 0x8fbf5e : h2 < 0.16 ? 0x6ca34c : t > 0.62 ? 0x82b457 : t < 0.3 ? 0x70a64f : 0x79ad53); if (h2 > 0.993) c = rgb([0xfff3d0, 0xf0a0b8, 0xf6d35c][(i >> 1) % 3]); }
    if (m !== M.SEA && rail < 11) { m = M.GRAVEL; c = rgb(h < 0.3 ? 0x8f8678 : h < 0.6 ? 0xa39a8b : 0x99907f); if (rail < 9.5) { const a = ax > 245 && ay > 245 ? Math.atan2(ay - 245, ax - 245) * 100 : Math.max(0, ax < ay ? ax : ay); if (a % 9 < 4) { m = M.TIE; c = rgb(h2 < 0.3 ? 0x6b4a34 : 0x7a563c); } } if (rail > 5 && rail < 7) { m = M.RAIL; c = rgb(rail < 6 ? 0xd5d9de : 0x8b929c); } }
    if (m !== M.SEA && road < 36 && !(east && x > 300)) { m = M.WALK; const g = i % 8 === 0 || j % 8 === 0; c = rgb(road < 29.5 ? 0xb9b2a4 : g ? 0xc2b9a7 : h2 < 0.2 ? 0xd0c8b7 : 0xd9d2c2); }
    if (m !== M.SEA && road < 28) { m = M.ROAD; c = rgb(h < 0.06 ? 0x75767c : h2 < 0.14 ? 0x66676d : 0x6c6d73);
      const at = ring > -60 && Math.abs(ring) < 1 ? (ax > 175 && ay > 175 ? Math.atan2(ay - 175, ax - 175) * 60 : Math.min(ax, ay)) : rad > 112 && ay < 1 && ring < -30 ? ax : rad > 112 && ax < 1 && ring < -30 ? ay : x > 268 && x < 325 && ay < 1 ? x : -1;
      if (at >= 0 && at % 16 < 8 && !(Math.abs(ring) < 1 && Math.min(ax, ay) < 34)) { m = M.LINE; c = rgb(0xefe6cf, h < 0.15 ? 0.9 : 1); }
      const z = rad > 112 && rad < 128 && Math.min(ax, ay) < 25 ? Math.min(ax, ay) : -1; if (z >= 0 && z % 8 < 4) { m = M.LINE; c = rgb(0xefe6cf, h < 0.15 ? 0.9 : 1); } // 斑马线
    }
    if (rad < 50) { m = M.PLAZA; const g = Math.floor(rad / 7), a = Math.floor((Math.atan2(y, x) + PI) * (g + 2) * 1.1); c = rgb(rad > 47 ? 0xa9a294 : rad % 7 < 1 ? 0xb59378 : hash(g, a) < 0.5 ? 0xd9b391 : 0xcfa684); }
    if (x > -126 && x < -44 && y > 122 && y < 200) { m = M.SOIL; const r = (i + 1000) % 12; c = rgb(r < 2 ? 0x6f4c34 : h < 0.2 ? 0x8a6243 : 0x7d5739); if (r > 4 && r < 10 && hash(i >> 2, j >> 2, 2) < 0.8) { m = M.CROP; c = rgb(h < 0.12 ? 0xf3c552 : h < 0.5 ? 0x5c9f45 : 0x74b654); } }
    if (x > 372 && x < 478 && ay < 15) { m = M.PLANK; c = rgb(j % 5 === 0 && 0 ? 0 : i % 6 === 0 ? 0x7b5535 : ay > 13 ? 0x8b6240 : hash(i / 6, 0, 4) < 0.5 ? 0xb58455 : 0xa87849); }
    mat[p] = m; col[p] = c;
  }
  return { mat, col, far };
}

// 摆东西：[名字, x, y, 朝向（0 门朝上，1 朝右，2 朝下，3 朝左）]
export function layout() {
  const list = [], add = (name, x, y, q = 0) => list.push({ name, x, y, q });
  add("fountain", 0, 0);
  // 左上：三栋小房子
  add("house_red", -167, -167, 3); add("house_blue", -78, -169, 0); add("house_green", -169, -78, 3); add("tree_oak", -122, -176); add("tree_gold", -122, -128); add("tree_oak", -178, -122); add("bush", -90, -126); add("bush", -128, -88); add("bench", -100, -112, 2); add("fence", -122, -198); add("crates", -192, -126, 3);
  // 右上：街区
  add("townhouse", 167, -168, 1); add("bakery", 78, -168, 2); add("townhouse", 170, -80, 1); add("crates", 120, -190); add("tree_cherry", 122, -158); add("tree_oak", 178, -124); add("bench", 120, -118, 2); add("bush", 100, -138); add("bush", 138, -100); add("tree_oak", 96, -106);
  // 左下：农场
  add("windmill", -165, 164, 2); add("hay", -190, 110, 1); add("hay", -160, 104); add("hay", -176, 84, 1); add("crates", -140, 196, 2); for (let k = 0; k < 3; k++) { if (k < 2) add("fence", -110 + k * 34, 114); if (k < 2) add("fence", -134, 139 + k * 34, 1); } add("tree_gold", -196, 60); add("bush", -120, 96); add("tree_oak", -92, 92);
  // 右下：院子和樱花
  add("shrine", 130, 130, 3); for (const [x, y] of [[178, 92], [92, 178], [186, 140], [140, 186], [184, 186], [86, 112]]) add("tree_cherry", x, y); add("bench", 112, 84, 0); add("bush", 160, 176); add("bush", 70, 148);
  // 路环外面
  add("house_green", -90, -298, 2); add("house_red", 92, -298, 2); add("house_blue", 298, -110, 3); add("house_red", 298, 110, 3); add("house_blue", -298, 92, 1); add("bakery", -298, -90, 1); add("townhouse", 100, 300, 0); add("house_green", -96, 298, 0);
  add("lighthouse", 385, 385, 0); add("crates", 388, 6, 1); add("crates", 452, -5, 0);
  for (const [x, y] of [[40, 115], [-40, -115], [115, -40], [-115, 40]]) add("lamp", x, y);
  for (const s of [-1, 1]) for (const t of [-1, 1]) { add("lamp", 33 * s, 178 * t); add("lamp", 178 * t, -33 * s); add("lamp", 100 * s, 268 * t); add("lamp", 268 * t, 100 * s); }
  // 剩下的草地随便种树，离路、铁轨、房子远一点
  const grid = []; for (let k = 0; k < 4200 && grid.length < 120; k++) {
    const x = (hash(k, 1, 77) - 0.5) * 800, y = (hash(k, 2, 77) - 0.5) * 800; if (box(x, y, 425, 425, 150) > -52 || Math.abs(box(x, y, RAIL, RAIL, 100)) < 24 || box(x, y, RING, RING, 60) < 52 || (x > 200 && Math.abs(y) < 48)) continue;
    if ([...list, ...grid].some((o) => Math.hypot(o.x - x, o.y - y) < (/house|bakery|light/.test(o.name) ? 50 : 23))) continue;
    const f = smooth(x / 90, y / 90, 21), r = hash(k, 3, 77); grid.push({ name: r < 0.16 ? "bush" : f > 0.58 ? "tree_pine" : f < 0.36 ? "tree_cherry" : r < 0.34 ? "tree_gold" : r < 0.5 ? "tree_pine" : "tree_oak", x, y, q: k % 4 });
  }
  return [...list, ...grid];
}
// 自己开的时候走的路线：先左半圈，再右半圈
export const TOUR = [[-13, -190], [-13, -108], [-52, -52], [-74, 0], [-52, 52], [-13, 108], [-13, 190], [-34, 222], [-178, 222], [-214, 208], [-222, 170], [-222, -170], [-210, -210], [-178, -222], [-40, -222], [-13, -190], [-13, -108], [-52, -52], [-74, 0], [-52, 52], [-13, 108], [-13, 190], [30, 248], [185, 248], [232, 232], [248, 180], [248, -180], [232, -232], [185, -248], [30, -248]];
