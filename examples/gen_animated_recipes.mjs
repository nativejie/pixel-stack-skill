// 生成高质量标准 *.stack.json 配方（8 帧平滑动画与复杂载具）
// 生成后的 JSON 完全符合 pixel-stack-skill 规范，直接交给 scripts/bake_stack.mjs 烘焙
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));

function r1(n) { return Math.round(n * 10) / 10; }

// =========================================================================
// 1. 精修版狐耳提灯冒险家（8 帧丝滑走路：圆润无面具脸 + 晃动暖光提灯 + 正弦摇尾）
// =========================================================================
function makeFoxWalkV2() {
  const frames = [];
  const N = 8;
  for (let i = 0; i < N; i++) {
    const phase = (i / N) * Math.PI * 2;
    const stride = Math.sin(phase);       // -1 .. +1
    const liftL = Math.max(0, Math.cos(phase)) * 2.2;
    const liftR = Math.max(0, -Math.cos(phase)) * 2.2;
    const bob = Math.abs(Math.sin(phase)) * 1.4;
    const tailWag = Math.sin(phase) * 2.8;

    const ly = r1(18 + stride * 3.8);
    const ry = r1(18 - stride * 3.8);
    const armLy = r1(18 - stride * 3.2);
    const armRy = r1(18 + stride * 3.2);

    // 右手提着一盏暖黄像素提灯，随摆臂前后轻轻晃动
    const lanternY = r1(armRy - 4.2);
    const lanternZ = r1(10 + bob + Math.sin(phase) * 0.8);

    frames.push([
      // 左腿 + 左靴
      { type: "box", from: [13, ly - 2.2, 1 + liftL], to: [16, ly + 2.2, 4 + liftL], color: "boot" },
      { type: "box", from: [13.5, ly - 1.2, 4 + liftL], to: [15.5, ly + 1.5, 11 + bob], color: "pants" },
      // 右腿 + 右靴
      { type: "box", from: [20, ry - 2.2, 1 + liftR], to: [23, ry + 2.2, 4 + liftR], color: "boot" },
      { type: "box", from: [20.5, ry - 1.2, 4 + liftR], to: [22.5, ry + 1.5, 11 + bob], color: "pants" },

      // 躯干与短斗篷（随步态轻微上下起伏）
      { type: "ellipsoid", center: [18, 18, 15.5 + bob], radius: [5.2, 3.8, 5.2], color: "coat" },
      { type: "box", from: [12, 13, 19.5 + bob], to: [24, 22, 22 + bob], color: "scarf" },
      // 飘动围巾尾
      { type: "box", from: [21, 21 + Math.abs(stride), 15 + bob], to: [23, 24 + Math.abs(stride), 20 + bob], color: "scarf" },

      // 左臂摆动
      { type: "box", from: [10, armLy - 1.5, 13 + bob], to: [12, armLy + 1.5, 19 + bob], color: "coatShade" },
      { type: "box", from: [10.5, armLy - 1, 11.5 + bob], to: [12, armLy + 1, 13 + bob], color: "skin" },

      // 右臂 + 手提暖光灯笼！
      { type: "box", from: [24, armRy - 1.5, 13.5 + bob], to: [26, armRy + 1.5, 19 + bob], color: "coat" },
      { type: "box", from: [24.5, armRy - 1, 12.5 + bob], to: [26, armRy + 1, 14 + bob], color: "skin" },
      { type: "line", from: [25, armRy - 0.5, 13 + bob], to: [25, lanternY, lanternZ + 2.5], color: "lanternMetal", r: 0.6 },
      { type: "box", from: [23.5, lanternY - 1.5, lanternZ - 1.5], to: [26.5, lanternY + 1.5, lanternZ + 2.2], color: "lanternMetal", metallic: true },
      { type: "box", from: [24, lanternY - 1, lanternZ - 1], to: [26, lanternY + 1, lanternZ + 1.5], color: "lanternGlow", emissive: true },

      // 蓬松大狐尾（丝滑正弦左右摇摆！）
      { type: "ellipsoid", center: [r1(18 + tailWag * 0.6), 24.5, 11.5 + bob], radius: [3.2, 4.2, 3.0], color: "hair" },
      { type: "ellipsoid", center: [r1(18 + tailWag), 28, 14 + bob], radius: [2.5, 3.1, 2.6], color: "white" },

      // 圆润光滑 Q 版大头（直接用完整椭球 + 球面五官，侧面完全圆润 0 面具穿帮！）
      { type: "ellipsoid", center: [18, 18, 28 + bob], radius: [6.8, 6.4, 6.2], color: "skin" },
      // 后脑与头顶包覆头发（用稍大球体偏后上 + 前额刘海，不切平脸！）
      { type: "ellipsoid", center: [18, 19.6, 29.2 + bob], radius: [7.1, 6.3, 6.3], color: "hair" },
      { type: "ellipsoid", center: [18, 17.5, 32.2 + bob], radius: [6.6, 6.0, 3.4], color: "hair" },
      // 俏皮前额刘海垂丝
      { type: "box", from: [13, 12, 30 + bob], to: [23, 14, 33 + bob], color: "hair" },
      { type: "box", from: [16, 11.6, 28.5 + bob], to: [19, 13, 30.5 + bob], color: "hair" },
      { type: "box", from: [12, 13, 25 + bob], to: [13, 15, 30 + bob], color: "hairTip", mirrorX: true },

      // 贴合球面的像素大眼 + 细腻眼神光 + 腮红（不超出球面！）
      { type: "box", from: [14, 11.8, 25.5 + bob], to: [15.5, 12.6, 28 + bob], color: "eye", mirrorX: true },
      { type: "box", from: [14.5, 11.8, 27.5 + bob], to: [14.5, 11.8, 27.5 + bob], color: "white", mirrorX: true },
      { type: "box", from: [12.5, 12.8, 24.5 + bob], to: [13.5, 13.5, 25.5 + bob], color: "blush", mirrorX: true },

      // 狐耳（随走路轻微一弹一弹）
      { type: "taperBox", cx: 13.5, cy: 17.5, z0: 33 + bob, z1: 41.5 + bob, rx0: 2.3, ry0: 1.7, rx1: 0.7, ry1: 0.7, shiftX: -1.6, color: "hair", mirrorX: true },
      { type: "box", from: [11, 16.5, 39.5 + bob], to: [12.5, 18, 41.5 + bob], color: "scarf", mirrorX: true },
      { type: "box", from: [12.5, 15.8, 34.5 + bob], to: [13.5, 16.8, 37.5 + bob], color: "earIn", mirrorX: true }
    ]);
  }

  return {
    name: "fox_walk",
    size: [37, 37, 45],
    defaultScale: 5.0,
    defaultHover: 0,
    fps: 12,
    palette: {
      boot: "#26222c",
      pants: "#3a4254",
      coat: "#f4eee1",
      coatShade: "#d9cfbb",
      scarf: "#e05232",
      skin: "#ffe0c4",
      hair: "#edf2f7",
      hairTip: "#cbd7e6",
      earIn: "#ff9d94",
      eye: "#161a24",
      eyeHi: "#5ce8ff",
      blush: "#ff9b9b",
      white: "#ffffff",
      lanternMetal: "#333942",
      lanternGlow: "#ffcb5c"
    },
    ops: [],
    frames
  };
}

// =========================================================================
// 2. 重装双足步行机甲下盘（8 帧机械双腿重踏步行动画）+ 上半身独立旋转炮塔
// =========================================================================
function makeMechLegs() {
  const frames = [];
  const N = 8;
  for (let i = 0; i < N; i++) {
    const ph = (i / N) * Math.PI * 2;
    const s = Math.sin(ph);
    const liftL = Math.max(0, Math.cos(ph)) * 4.5;
    const liftR = Math.max(0, -Math.cos(ph)) * 4.5;
    const yL = r1(22 + s * 6.5);
    const yR = r1(22 - s * 6.5);
    const hipBob = Math.abs(Math.sin(ph)) * 1.6;

    frames.push([
      // 左重甲机械脚掌 + 反向关节小腿 + 大腿
      { type: "box", from: [9, yL - 4.5, 1 + liftL], to: [15, yL + 4.5, 4 + liftL], color: "darkMetal", metallic: true },
      { type: "box", from: [10, yL - 5.5, 1 + liftL], to: [14, yL - 3.5, 3 + liftL], color: "amber", metallic: true },
      { type: "line", from: [12, yL + 1, 4 + liftL], to: [12, r1(24 + s * 2), 11 + hipBob], color: "armorMid", r: 2.3 },
      { type: "line", from: [12, r1(24 + s * 2), 11 + hipBob], to: [14, 22, 16 + hipBob], color: "armorHi", r: 2.5 },
      // 膝盖关节灯
      { type: "box", from: [11, r1(22 + s * 2) - 2, 10 + hipBob], to: [13, r1(22 + s * 2) - 1, 12 + hipBob], color: "cyan", emissive: true },

      // 右重甲机械脚掌 + 反向关节腿
      { type: "box", from: [29, yR - 4.5, 1 + liftR], to: [35, yR + 4.5, 4 + liftR], color: "darkMetal", metallic: true },
      { type: "box", from: [30, yR - 5.5, 1 + liftR], to: [34, yR - 3.5, 3 + liftR], color: "amber", metallic: true },
      { type: "line", from: [32, yR + 1, 4 + liftR], to: [32, r1(24 - s * 2), 11 + hipBob], color: "armorMid", r: 2.3 },
      { type: "line", from: [32, r1(24 - s * 2), 11 + hipBob], to: [30, 22, 16 + hipBob], color: "armorHi", r: 2.5 },
      { type: "box", from: [31, r1(22 - s * 2) - 2, 10 + hipBob], to: [33, r1(22 - s * 2) - 1, 12 + hipBob], color: "cyan", emissive: true },

      // 骨盆转盘与液压连杆
      { type: "box", from: [13, 18, 15 + hipBob], to: [31, 26, 18 + hipBob], color: "darkMetal", metallic: true },
      { type: "cylinderZ", cx: 22, cy: 22, z0: 17 + hipBob, z1: 20 + hipBob, r: 5.5, color: "armorDark", metallic: true }
    ]);
  }
  return {
    name: "mech_legs",
    size: [45, 45, 22],
    defaultScale: 4.8,
    defaultHover: 0,
    fps: 10,
    palette: {
      darkMetal: "#46525f",
      armorDark: "#5c6b7b",
      armorMid: "#7d90a2",
      armorHi: "#a3b5c4",
      amber: "#e8922c",
      cyan: "#4cf0ff"
    },
    ops: [],
    frames
  };
}

function makeMechTorso() {
  return {
    name: "mech_torso",
    size: [48, 48, 26],
    defaultScale: 4.8,
    defaultHover: 0,
    palette: {
      darkMetal: "#242b33",
      armorDark: "#394654",
      armorMid: "#526478",
      armorHi: "#748aa1",
      orange: "#e05232",
      visor: "#4df2ff",
      glowRed: "#ff3b3b",
      barrel: "#2d3540"
    },
    ops: [
      // 宽厚重甲主躯干
      { type: "taperBox", cx: 23.5, cy: 24, z0: 0, z1: 16, rx0: 7.5, ry0: 7.5, rx1: 10.5, ry1: 9.5, color: "armorMid" },
      { type: "box", from: [14, 15, 11], to: [33, 31, 17], color: "armorHi" },
      // 胸口警示橙条 + 亮青全景独眼驾驶舱
      { type: "box", from: [17, 13, 8], to: [30, 16, 13], color: "darkMetal", metallic: true },
      { type: "box", from: [18, 12, 9], to: [29, 14, 12], color: "visor", emissive: true },
      { type: "box", from: [15, 16, 15], to: [17, 29, 17], color: "orange", mirrorX: true },

      // 左右重型肩甲 + 双联等离子加农炮（朝 -Y）
      { type: "box", from: [5, 17, 8], to: [13, 30, 18], color: "armorDark", metallic: true, mirrorX: true },
      { type: "box", from: [6, 18, 16], to: [12, 29, 19], color: "orange", mirrorX: true },
      { type: "cylinderY", cx: 8.5, y0: 1, y1: 19, cz: 10.5, r: 2.1, color: "barrel", metallic: true, mirrorX: true },
      { type: "box", from: [8, 2, 11.5], to: [9, 16, 12.5], color: "visor", emissive: true, mirrorX: true },
      { type: "box", from: [7, 1, 9], to: [10, 3, 12], color: "darkMetal", metallic: true, mirrorX: true },

      // 肩背多管导弹巢 + 反应堆排热口
      { type: "box", from: [15, 25, 17], to: [21, 33, 23], color: "armorDark", metallic: true, mirrorX: true },
      { type: "box", from: [16, 24, 18], to: [20, 25, 22], color: "glowRed", emissive: true, mirrorX: true },
      { type: "box", from: [19, 32, 6], to: [28, 36, 14], color: "darkMetal", metallic: true },
      { type: "box", from: [21, 36, 8], to: [26, 37, 12], color: "visor", emissive: true },
      // 通信天线
      { type: "line", from: [31, 29, 17], to: [33, 31, 25], color: "armorHi", r: 0.7 }
    ]
  };
}

// =========================================================================
// 3. 像素双桅海盗帆船（48 层 · 弧形木船体 + 鼓胀风帆 + 船长室暖光 + 旗帜）
// =========================================================================
function makePirateShip() {
  const ops = [
    // 弧形龙骨与多层船身（z=0..15）
    { type: "ellipsoid", center: [24, 30, 8], radius: [11, 23, 8.5], color: "woodDark" },
    { type: "clearBox", from: [0, 0, 14], to: [47, 63, 25] },
    // 甲板凹槽与船舷围栏
    { type: "box", from: [15, 14, 10], to: [33, 46, 13], color: "deck" },
    { type: "box", from: [13, 12, 12], to: [15, 48, 15], color: "woodMid", mirrorX: true },
    { type: "box", from: [13, 12, 15], to: [15, 48, 16], color: "gold", metallic: true, mirrorX: true },
    // 船头斜桅（朝 -Y 伸出）
    { type: "line", from: [24, 10, 12], to: [24, 1, 18], color: "woodLight", r: 1.2 },
    // 侧舷火炮口（左右各 3 门黑铁炮）
    { type: "cylinderX", x0: 10, x1: 15, cy: 20, cz: 10, r: 1.2, color: "iron", metallic: true, mirrorX: true },
    { type: "cylinderX", x0: 10, x1: 15, cy: 28, cz: 10, r: 1.2, color: "iron", metallic: true, mirrorX: true },
    { type: "cylinderX", x0: 10, x1: 15, cy: 36, cz: 10, r: 1.2, color: "iron", metallic: true, mirrorX: true },

    // 高起船尾船长室 + 暖黄海灯窗户 + 舵轮
    { type: "box", from: [14, 41, 12], to: [34, 53, 20], color: "woodMid" },
    { type: "box", from: [15, 42, 20], to: [33, 52, 21], color: "deck" },
    { type: "box", from: [16, 53, 14], to: [32, 54, 18], color: "lantern", emissive: true },
    { type: "box", from: [14, 52, 21], to: [15, 53, 24], color: "lantern", emissive: true, mirrorX: true },

    // 主桅杆（居中）与前桅杆
    { type: "cylinderZ", cx: 24, cy: 28, z0: 12, z1: 45, r: 1.4, color: "woodLight" },
    { type: "cylinderZ", cx: 24, cy: 17, z0: 12, z1: 35, r: 1.1, color: "woodLight" },
    // 主桅横桁 + 鼓风大白帆（用弧形错位片做出被风吹鼓的帆面！）
    { type: "box", from: [8, 27, 38], to: [40, 29, 39], color: "woodDark" },
    { type: "box", from: [10, 27, 20], to: [38, 29, 21], color: "woodDark" },
    // 鼓胀主帆（中间往 -Y 鼓出 4 像素）
    { type: "box", from: [10, 25, 21], to: [38, 27, 24], color: "sail" },
    { type: "box", from: [10, 24, 24], to: [38, 26, 33], color: "sailHi" },
    { type: "box", from: [10, 25, 33], to: [38, 27, 38], color: "sail" },
    // 主帆正中朱砂红海盗徽章条纹
    { type: "box", from: [19, 23, 26], to: [29, 24, 31], color: "flagRed" },

    // 前帆
    { type: "box", from: [13, 16, 31], to: [35, 17, 32], color: "woodDark" },
    { type: "box", from: [14, 14, 19], to: [34, 16, 31], color: "sail" },
    { type: "box", from: [14, 13, 22], to: [34, 14, 28], color: "sailHi" },

    // 桅顶瞭望斗 + 迎风红黑海盗旗
    { type: "box", from: [21, 25, 40], to: [27, 31, 42], color: "woodDark" },
    { type: "box", from: [24, 28, 43], to: [24, 37, 46], color: "flagRed" },
    { type: "box", from: [24, 31, 44], to: [24, 33, 45], color: "sailHi" }
  ];

  return {
    name: "pirate_ship",
    size: [48, 60, 48],
    defaultScale: 4.5,
    defaultHover: 0,
    palette: {
      woodDark: "#4a2c1d",
      woodMid: "#6e422a",
      woodLight: "#8f5c3a",
      deck: "#b58353",
      gold: "#e8b849",
      iron: "#262c34",
      sail: "#e3dcc8",
      sailHi: "#f7f3e8",
      flagRed: "#d93b2b",
      lantern: "#ffcf5c"
    },
    ops
  };
}

// =========================================================================
// 4. 像素蒸汽小火车（车头 + 发光窗户客车厢，过弯首尾联动）
// =========================================================================
function makeSteamTrain() {
  return {
    name: "steam_train",
    size: [32, 50, 32],
    defaultScale: 4.6,
    defaultHover: 0,
    palette: {
      wheel: "#b83227",
      iron: "#232830",
      boiler: "#2a4d3e",
      boilerHi: "#3c6e58",
      brass: "#e6b445",
      cabRed: "#c73c2c",
      roof: "#333a45",
      headlight: "#fff2a8",
      winGlow: "#ffca5c"
    },
    ops: [
      // 底盘与左右 3 对红铁车轮
      { type: "box", from: [8, 7, 3], to: [23, 44, 7], color: "iron", metallic: true },
      { type: "cylinderX", x0: 6, x1: 9, cy: 14, cz: 4, r: 3.2, color: "wheel", mirrorX: true },
      { type: "cylinderX", x0: 6, x1: 9, cy: 25, cz: 4, r: 3.2, color: "wheel", mirrorX: true },
      { type: "cylinderX", x0: 6, x1: 9, cy: 37, cz: 4, r: 3.8, color: "wheel", mirrorX: true },
      // 排障器（车头斜铲）
      { type: "taperBox", cx: 15.5, cy: 5, z0: 1, z1: 6, rx0: 7, ry0: 3.5, rx1: 5, ry1: 1.5, color: "cabRed" },

      // 经典圆筒蒸汽锅炉（沿 Y 轴）+ 黄铜箍圈
      { type: "cylinderY", cx: 15.5, y0: 8, y1: 31, cz: 13.5, r: 6.2, color: "boiler", metallic: true },
      { type: "cylinderY", cx: 15.5, y0: 12, y1: 13, cz: 13.5, r: 6.5, color: "brass", metallic: true },
      { type: "cylinderY", cx: 15.5, y0: 21, y1: 22, cz: 13.5, r: 6.5, color: "brass", metallic: true },
      { type: "cylinderY", cx: 15.5, y0: 7, y1: 9, cz: 13.5, r: 5.5, color: "iron", metallic: true },
      // 车头大探照灯（自发光）
      { type: "cylinderY", cx: 15.5, y0: 6, y1: 8, cz: 18, r: 2.1, color: "headlight", emissive: true },

      // 高耸喇叭形烟囱 + 蒸汽汽包
      { type: "cone", cx: 15.5, cy: 12, z0: 19, z1: 30, r0: 2.1, r1: 3.4, color: "iron", metallic: true },
      { type: "cylinderZ", cx: 15.5, cy: 12, z0: 29, z1: 30, r: 3.5, color: "brass", metallic: true },
      { type: "ellipsoid", center: [15.5, 22, 20.5], radius: [3.2, 3.2, 3.0], color: "brass", metallic: true },

      // 后部朱红驾驶室 + 暖黄发光车窗 + 拱顶
      { type: "box", from: [7, 30, 8], to: [24, 44, 24], color: "cabRed" },
      { type: "box", from: [7, 33, 15], to: [24, 41, 21], color: "winGlow", emissive: true },
      { type: "box", from: [10, 30, 15], to: [21, 31, 21], color: "winGlow", emissive: true },
      { type: "box", from: [6, 29, 24], to: [25, 45, 26], color: "roof" },
      { type: "box", from: [8, 30, 26], to: [23, 44, 27], color: "brass", metallic: true }
    ]
  };
}

function makeTrainCar() {
  return {
    name: "train_car",
    size: [30, 44, 28],
    defaultScale: 4.6,
    defaultHover: 0,
    palette: {
      iron: "#3c4450",
      wheel: "#b83227",
      body: "#3f7d5f",
      stripe: "#e6b445",
      roof: "#69758a",
      winGlow: "#ffcb5c"
    },
    ops: [
      { type: "box", from: [7, 4, 3], to: [22, 39, 7], color: "iron", metallic: true },
      { type: "cylinderX", x0: 6, x1: 8, cy: 11, cz: 3.8, r: 2.8, color: "wheel", mirrorX: true },
      { type: "cylinderX", x0: 6, x1: 8, cy: 32, cz: 3.8, r: 2.8, color: "wheel", mirrorX: true },
      { type: "box", from: [6, 5, 7], to: [23, 38, 22], color: "body" },
      { type: "box", from: [6, 5, 12], to: [23, 38, 13], color: "stripe", metallic: true },
      // 三扇暖黄透光客厢窗
      { type: "box", from: [6, 9, 14], to: [23, 14, 19], color: "winGlow", emissive: true },
      { type: "box", from: [6, 19, 14], to: [23, 24, 19], color: "winGlow", emissive: true },
      { type: "box", from: [6, 29, 14], to: [23, 34, 19], color: "winGlow", emissive: true },
      { type: "box", from: [5, 4, 22], to: [24, 39, 24], color: "roof" },
      { type: "box", from: [8, 6, 24], to: [21, 37, 25], color: "roof" }
    ]
  };
}

const files = [
  ["fox_walk.stack.json", makeFoxWalkV2()],
  ["mech_legs.stack.json", makeMechLegs()],
  ["mech_torso.stack.json", makeMechTorso()],
  ["pirate_ship.stack.json", makePirateShip()],
  ["steam_train.stack.json", makeSteamTrain()],
  ["train_car.stack.json", makeTrainCar()],
];

for (const [name, obj] of files) {
  fs.writeFileSync(path.join(DIR, name), JSON.stringify(obj, null, 2) + "\n");
  console.log("wrote", name);
}
