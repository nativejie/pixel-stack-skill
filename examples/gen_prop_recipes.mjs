// 生成 4 款游戏顶级 3D 像素道具标准 *.stack.json 配方（宝箱8帧开盖 / 篝火6帧跳焰 / 魔药瓶 / 附魔石中剑）
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
function r1(n) { return Math.round(n * 10) / 10; }

// =========================================================================
// 1. 黄金像素宝箱（8 帧开盖吐金光动画！绕后沿铰链真实翻转箱盖）
// =========================================================================
function makeChest() {
  const baseOps = [
    // 底部胡桃木箱体 (x: 6..35, y: 11..30, z: 1..15)
    { type: "box", from: [7, 12, 1], to: [34, 29, 14], color: "woodDark" },
    { type: "box", from: [8, 11, 2], to: [33, 30, 13], color: "woodMid", texture: "wood" },
    // 掏空箱内，留厚实箱壁
    { type: "clearBox", from: [10, 14, 5], to: [31, 27, 15] },
    // 黄金四角包边 + 底框 + 顶沿包金
    { type: "box", from: [6, 11, 1], to: [9, 14, 14], color: "gold", metallic: true, mirrorX: true },
    { type: "box", from: [6, 27, 1], to: [9, 30, 14], color: "gold", metallic: true, mirrorX: true },
    { type: "box", from: [7, 11, 1], to: [34, 30, 2], color: "goldDark", metallic: true },
    { type: "box", from: [7, 11, 13], to: [34, 13, 14], color: "gold", metallic: true },
    { type: "box", from: [7, 28, 13], to: [34, 30, 14], color: "gold", metallic: true },
    // 前面黄金大锁扣
    { type: "box", from: [18, 10, 10], to: [23, 12, 15], color: "goldHi", metallic: true },
    { type: "box", from: [20, 10, 11], to: [21, 11, 13], color: "woodDark" },

    // 箱内堆尖的发光金币山 + 中央大红宝石！
    { type: "ellipsoid", center: [20.5, 20.5, 11], radius: [10.2, 6.2, 4.5], color: "coin", emissive: true },
    { type: "ellipsoid", center: [15, 20, 12.5], radius: [4.2, 3.6, 2.8], color: "coinHi", emissive: true },
    { type: "ellipsoid", center: [26, 21, 12.5], radius: [4.2, 3.6, 2.8], color: "coinHi", emissive: true },
    { type: "ellipsoid", center: [20.5, 20.5, 15], radius: [2.8, 2.8, 2.6], color: "ruby", emissive: true },
  ];

  // 8 帧平滑开合（闭 -> 缓开 -> 全开停留 -> 缓闭）
  const openAngles = [0, 0.22, 0.55, 0.92, 1.12, 1.05, 0.65, 0.25];
  const frames = [];
  const hingeY = 29;
  const hingeZ = 15;

  for (const ang of openAngles) {
    const ops = [];
    const cosA = Math.cos(ang), sinA = Math.sin(ang);
    // 用 5 条沿弧顶分布的木梁 + 两侧黄金箍带绕后铰链 (hingeY, hingeZ) 旋转
    const lidStrips = [
      { dy: -18, dz: 1, col: "gold", met: true },
      { dy: -16, dz: 3.5, col: "woodMid", met: false },
      { dy: -13, dz: 6.2, col: "woodHi", met: false },
      { dy: -9, dz: 7.4, col: "woodHi", met: false },
      { dy: -5, dz: 6.2, col: "woodMid", met: false },
      { dy: -2, dz: 3.5, col: "woodDark", met: false },
      { dy: 0, dz: 1, col: "gold", met: true },
    ];
    for (const s of lidStrips) {
      // 绕 X 轴向后上方掀开：新 dy' = dy*cosA - dz*sinA，新 dz' = -dy*sinA + dz*cosA
      const ny = r1(hingeY + s.dy * cosA - s.dz * sinA);
      const nz = r1(hingeZ - s.dy * sinA + s.dz * cosA);
      ops.push({ type: "box", from: [7, ny - 1.4, nz - 1.2], to: [34, ny + 1.4, nz + 1.2], color: s.col, metallic: s.met });
      // 两侧黄金加强箍带
      ops.push({ type: "box", from: [6, ny - 1.6, nz - 1.4], to: [9, ny + 1.6, nz + 1.4], color: "gold", metallic: true, mirrorX: true });
      ops.push({ type: "box", from: [14, ny - 1.5, nz - 1.3], to: [15, ny + 1.5, nz + 1.3], color: "gold", metallic: true, mirrorX: true });
    }
    // 开盖时从箱内飘出一颗悬浮闪光星星
    if (ang > 0.5) {
      const lift = r1(18 + ang * 7);
      ops.push({ type: "box", from: [20, 20, lift], to: [21, 21, lift + 1], color: "coinHi", emissive: true });
    }
    frames.push(ops);
  }

  return {
    name: "chest_open",
    size: [42, 46, 36],
    defaultScale: 5.0,
    defaultHover: 0,
    fps: 8,
    palette: {
      woodDark: "#472919",
      woodMid: "#6b3e24",
      woodHi: "#8a5432",
      goldDark: "#9c6d1c",
      gold: "#e0ab36",
      goldHi: "#ffdb6e",
      coin: "#ffc436",
      coinHi: "#fff3a6",
      ruby: "#ff3355"
    },
    ops: baseOps,
    frames
  };
}

// =========================================================================
// 2. 像素立体露营篝火（6 帧真实跳动三色立体火焰 + 石圈 + 交叉原木）
// =========================================================================
function makeCampfire() {
  const cx = 19.5, cy = 19.5;
  const baseOps = [
    // 焦土灰烬底座
    { type: "cylinderZ", cx, cy, z0: 0, z1: 1, r: 13.5, color: "ash" },
    { type: "cylinderZ", cx, cy, z0: 1, z1: 2, r: 7.5, color: "ember", emissive: true },
    // 4 根交叉原木柴堆（倾斜堆成篝火锥！）
    { type: "line", from: [10, 10, 2], to: [27, 27, 9], color: "log", r: 2.1 },
    { type: "line", from: [29, 10, 2], to: [12, 27, 9], color: "logDark", r: 2.1 },
    { type: "line", from: [19.5, 8, 2], to: [19.5, 29, 8], color: "log", r: 1.9 },
    { type: "line", from: [8, 19.5, 2], to: [30, 19.5, 7], color: "logDark", r: 1.9 },
  ];
  // 一圈 10 块立体鹅卵石围栏
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const sx = r1(cx + Math.cos(a) * 12.8);
    const sy = r1(cy + Math.sin(a) * 12.8);
    baseOps.push({
      type: "ellipsoid",
      center: [sx, sy, 3],
      radius: [2.8, 2.5, 2.4 + (i % 2) * 0.6],
      color: i % 2 === 0 ? "stoneMid" : "stoneHi"
    });
  }

  // 6 帧立体跳动螺旋火焰！
  const frames = [];
  for (let f = 0; f < 6; f++) {
    const ph = (f / 6) * Math.PI * 2;
    const ox1 = r1(Math.cos(ph) * 2.1), oy1 = r1(Math.sin(ph) * 2.1);
    const ox2 = r1(Math.cos(ph + 2.1) * 2.5), oy2 = r1(Math.sin(ph + 2.1) * 2.5);
    const tipX = r1(Math.sin(ph) * 3.0), tipY = r1(Math.cos(ph) * 2.4);
    const hBoost = r1(Math.sin(ph * 2) * 2.5);

    frames.push([
      // 外层炽红大火焰锥
      { type: "cone", cx: r1(cx + ox1 * 0.5), cy: r1(cy + oy1 * 0.5), z0: 4, z1: r1(20 + hBoost), r0: 6.2, r1: 0.8, color: "fireRed", emissive: true },
      // 侧翼副火舌
      { type: "cone", cx: r1(cx + ox2), cy: r1(cy + oy2), z0: 5, z1: r1(16 - hBoost * 0.6), r0: 4.2, r1: 0.6, color: "fireOrange", emissive: true },
      // 中层亮橙火芯
      { type: "cone", cx: r1(cx - ox1 * 0.4), cy: r1(cy - oy1 * 0.4), z0: 4, z1: r1(15 + hBoost * 0.8), r0: 4.4, r1: 0.6, color: "fireOrange", emissive: true },
      // 内层白黄炽热火核
      { type: "ellipsoid", center: [cx, cy, 8], radius: [3.2, 3.2, 3.8], color: "fireCore", emissive: true },
      // 飘升的像素火星
      { type: "box", from: [r1(cx + tipX), r1(cy + tipY), r1(22 + (f % 3) * 3)], to: [r1(cx + tipX + 1), r1(cy + tipY + 1), r1(23 + (f % 3) * 3)], color: "fireCore", emissive: true },
      { type: "box", from: [r1(cx - tipX), r1(cy - tipY), r1(18 + ((f + 2) % 3) * 3)], to: [r1(cx - tipX), r1(cy - tipY), r1(19 + ((f + 2) % 3) * 3)], color: "fireOrange", emissive: true },
    ]);
  }

  return {
    name: "campfire",
    size: [40, 40, 32],
    defaultScale: 5.2,
    defaultHover: 0,
    fps: 10,
    palette: {
      ash: "#2a282c",
      ember: "#ff4824",
      log: "#6e4228",
      logDark: "#4f2d1b",
      stoneMid: "#5b6470",
      stoneHi: "#7d8896",
      fireRed: "#ff4229",
      fireOrange: "#ff9b26",
      fireCore: "#fff4a8"
    },
    ops: baseOps,
    frames
  };
}

// =========================================================================
// 3. 发光红魔药瓶（38 层 · 切面圆肚玻璃瓶 + 发光血红药水 + 金环 + 软木塞）
// =========================================================================
function makePotion() {
  const cx = 17.5, cy = 17.5;
  return {
    name: "potion",
    size: [36, 36, 38],
    defaultScale: 5.2,
    defaultHover: 10,
    palette: {
      glassDark: "#6a9fb5",
      glassHi: "#c2f0ff",
      liquidDark: "#b81432",
      liquidGlow: "#ff2e55",
      liquidTop: "#ff85a1",
      gold: "#e6b445",
      cork: "#b07d4f",
      corkDark: "#825834",
      tag: "#f0e4cc"
    },
    ops: [
      // 玻璃厚底托
      { type: "cylinderZ", cx, cy, z0: 1, z1: 3, r: 8.6, color: "glassDark", metallic: true },
      // 上半截透明玻璃肩部（先画完整玻璃球，再用饱满发光红魔药覆盖下半瓶肚）
      { type: "ellipsoid", center: [cx, cy, 14.5], radius: [11.2, 11.2, 9.5], color: "glassDark", metallic: true },
      { type: "ellipsoid", center: [cx, cy, 15.2], radius: [10.8, 10.8, 8.6], color: "glassHi", metallic: true },
      // 饱满鲜红发光魔药（下半满瓶，透亮红光直接呈现！）
      { type: "ellipsoid", center: [cx, cy, 12.2], radius: [11.3, 11.3, 8.8], color: "liquidGlow", emissive: true },
      { type: "clearBox", from: [0, 0, 17], to: [35, 35, 22] },
      { type: "ellipsoid", center: [cx, cy, 16.5], radius: [9.8, 9.8, 6.2], color: "glassHi", metallic: true },
      { type: "cylinderZ", cx, cy, z0: 16, z1: 17, r: 10.6, color: "liquidTop", emissive: true },
      // 玻璃瓶身侧翼高光纵条（营造晶莹玻璃外壳反光感）
      { type: "box", from: [7, 15, 9], to: [8, 18, 16], color: "glassHi", metallic: true, mirrorX: true },
      { type: "box", from: [15, 7, 9], to: [18, 8, 16], color: "glassHi", metallic: true },
      // 细瓶颈 + 金环 + 软木瓶塞
      { type: "cylinderZ", cx, cy, z0: 21, z1: 23, r: 6.4, color: "gold", metallic: true },
      { type: "cylinderZ", cx, cy, z0: 23, z1: 29, r: 4.4, color: "glassHi", metallic: true },
      { type: "cylinderZ", cx, cy, z0: 28, z1: 30, r: 5.8, color: "gold", metallic: true },
      { type: "cone", cx, cy, z0: 30, z1: 36, r0: 3.4, r1: 4.3, color: "cork" },
      { type: "cylinderZ", cx, cy, z0: 35, z1: 36, r: 4.2, color: "corkDark" },
      { type: "box", from: [21, 10, 15], to: [25, 12, 20], color: "tag" }
    ]
  };
}

// =========================================================================
// 4. 石中附魔圣剑（48 层 · 符文石座 + 宽刃银剑 + 蓝光符文脊 + 宝石护手）
// =========================================================================
function makeMagicSword() {
  const cx = 19.5, cy = 19.5;
  return {
    name: "magic_sword",
    size: [40, 40, 48],
    defaultScale: 4.8,
    defaultHover: 0,
    palette: {
      stoneDark: "#3e4652",
      stoneMid: "#5b6575",
      stoneHi: "#7c889c",
      moss: "#477a45",
      rune: "#4cf0ff",
      bladeDark: "#8fa2b5",
      bladeHi: "#dcebf7",
      gold: "#e8b43c",
      goldDark: "#a6751d",
      grip: "#3c284f",
      gem: "#ff3355"
    },
    ops: [
      // 圣坛石底座 + 青苔点缀 + 发光符文环
      { type: "taperBox", cx, cy, z0: 0, z1: 4, rx0: 14, ry0: 14, rx1: 11.5, ry1: 11.5, color: "stoneDark" },
      { type: "taperBox", cx, cy, z0: 4, z1: 9, rx0: 10.5, ry0: 10.5, rx1: 7.5, ry1: 7.5, color: "stoneMid" },
      { type: "box", from: [10, 10, 4], to: [13, 14, 7], color: "moss" },
      { type: "box", from: [26, 24, 4], to: [29, 28, 7], color: "moss" },
      // 石座顶面四个青色发光符文槽
      { type: "box", from: [11, 19, 4], to: [13, 20, 5], color: "rune", emissive: true, mirrorX: true },
      { type: "box", from: [19, 11, 4], to: [20, 13, 5], color: "rune", emissive: true },
      { type: "box", from: [19, 26, 4], to: [20, 28, 5], color: "rune", emissive: true },

      // 插在石座里的巨型圣剑宽刃（z=9..31，竖直立起，剑刃宽大锐利）
      { type: "box", from: [15, 18.5, 9], to: [24, 20.5, 30], color: "bladeDark", metallic: true },
      { type: "box", from: [16, 18, 9], to: [23, 21, 30], color: "bladeHi", metallic: true },
      // 贯穿剑脊的附魔发光青色符文能量槽！
      { type: "box", from: [18.5, 17.6, 10], to: [20.5, 21.4, 29], color: "rune", emissive: true },

      // 华丽暗金翼形护手（z=30..34，向左右展开翼尖上翘）
      { type: "box", from: [8, 17.5, 30], to: [31, 21.5, 33], color: "gold", metallic: true },
      { type: "box", from: [6, 18, 32], to: [9, 21, 35], color: "gold", metallic: true, mirrorX: true },
      { type: "box", from: [17, 17, 29], to: [22, 22, 34], color: "goldDark", metallic: true },
      // 护手中央镶嵌发光大红宝石
      { type: "box", from: [18.5, 16.5, 30.5], to: [20.5, 22.5, 32.5], color: "gem", emissive: true },

      // 紫色皮质缠绕剑柄 + 黄金宝石配重球（z=34..46）
      { type: "cylinderZ", cx, cy, z0: 34, z1: 42, r: 2.2, color: "grip" },
      { type: "cylinderZ", cx, cy, z0: 36, z1: 37, r: 2.5, color: "gold", metallic: true },
      { type: "cylinderZ", cx, cy, z0: 39, z1: 40, r: 2.5, color: "gold", metallic: true },
      { type: "ellipsoid", center: [cx, cy, 44], radius: [3.2, 3.2, 2.8], color: "gold", metallic: true },
      { type: "box", from: [19, 19, 46], to: [20, 20, 47], color: "rune", emissive: true }
    ]
  };
}

const props = [
  ["chest_open.stack.json", makeChest()],
  ["campfire.stack.json", makeCampfire()],
  ["potion.stack.json", makePotion()],
  ["magic_sword.stack.json", makeMagicSword()],
];
for (const [name, obj] of props) {
  fs.writeFileSync(path.join(DIR, name), JSON.stringify(obj, null, 2) + "\n");
  console.log("wrote", name);
}
