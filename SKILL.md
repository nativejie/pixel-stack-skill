---
name: pixel-stack-skill
description: >
  做能 360° 旋转的像素载具、道具、建筑，不用 3D 引擎（精灵堆叠 / Sprite Stacking）。AI 写一份体素配方（JSON），或者直接丢一个 OBJ / GLB 模型，
  一条命令切成 PNG 切片条 + 16 方向像素精灵图 + 六角度自检图；带网页 Canvas 2D 运行时（平滑旋转、俯冲侧倾、拆开成一层层纸片、旋翼炮塔）和 Godot 4 节点。只要 Node，不装任何包。
  用户说「做个像素车 / 船 / 飞机 / 宝箱，要能转」「八方向 / 十六方向精灵图」「像素 3D」「精灵堆叠」「把 3D 模型变成像素图 / 像素精灵」「体素模型切片」时就用它。
  Build rotatable pixel-art vehicles, props and buildings without a 3D engine: voxel recipe or OBJ/GLB in, sprite-stack strips + 16-direction sprite sheets + QA sheet out, with Canvas 2D and Godot 4 runtimes.
---

# 精灵堆叠套件 v1.3

把一个东西横着切成几十层薄片，从下往上一层层叠着画，每层往上错开一点，看起来就是立体的；所有薄片一起转，它就能 360° 转。

**适合**：车、船、飞机、机甲、建筑、宝箱、药水、武器。**不适合**：精细的人物，脸和头发会变成方块。

## 做一个新东西

1. **写配方**：`名字.stack.json`，格式和画法见 [references/voxel-recipe-spec.md](references/voxel-recipe-spec.md)。先抄一个最像的例子改：车看 `examples/ice_cream_truck`，船看 `pirate_ship`，建筑看 `cottage`、`shrine`，多帧动作看 `chest_open`。
   大块的墙、屋顶、地面、甲板、帆都加上花纹：`"texture": "bricks"`，有木板、砖、瓦、石头、草、树叶、铁皮、布、粗糙面九种。不加就是一整块纯色，像积木。
   手上有 3D 模型就跳过这步，直接拿 `.obj` / `.glb` 去烤。
2. **烤**：
   ```bash
   node scripts/bake_stack.mjs 名字.stack.json --out out/名字 --dirs 16
   ```
   配方写错会停下来，说清是第几条、哪个字写错、是不是想写某某，照着改。
3. **看图**：打开 `out/名字/名字_preview.png`。里面是前斜、正面、侧面、后斜、俯视、拆开六个角度，和游戏里的画面是同一套算法画的。命令行也会报悬空的零件、伸出画布的部分、颜色是不是太暗。
   对着图问三件事：不看名字认得出是什么吗；零件接对地方了吗；哪个特征该再夸张一点。常见毛病（雨棚挡窗口、招牌图案躺下、车灯变十字、浅色发脏）的改法在配方说明「第一轮常要改的」。改配方再烤，通常两三轮。
4. **交给用户**：把自检图给用户看，说清放在哪、怎么用。没看过图不要说做好了。

单个模型烤一次约 0.5–5 秒，多帧动作慢一些。

## 出来的文件

| 文件 | 用途 |
|---|---|
| `*_dirs16.png` | 16 个方向的普通像素精灵图，1 像素描边，收成 48 色，每行一个动作帧。**任何引擎都能直接用，不用写堆叠代码** |
| `*_dirs16_shadow.png` | 和方向图一格对一格的地面影子，半透明。先画它再画东西，东西才像站在地上 |
| `*_strip.png` | 切片条，给运行时叠。每行是一个光照方向（光固定在屏幕左前上方，模型转，光不转） |
| `*_emissive.png` `*_shadow.png` | 发光部分、地面影子 |
| `*_meta.json` | 尺寸、层数、帧数、光向、方向图每格大小和脚底锚点 |
| `*_preview.png` | 自检图 |

## 用哪一种

- **满屏很多个、或者引擎不限**：用方向图。我们测过 300 辆车同屏（1920×1080）：方向图每帧约 2 毫秒（那次没画影子，带影子要多画一遍），一层层叠约 75 毫秒。
- **主角、展示、要平滑转 / 俯冲 / 侧倾 / 拆开 / 带旋翼炮塔**：用切片条一层层叠。

### 网页（Canvas 2D）

```js
import { loadSpriteStack, drawSpriteStack, drawRiggedStack, drawDirection } from "./runtime/stack2d-engine.js";
const van = await loadSpriteStack("./out/icecream_van/icecream_van_meta.json");

drawSpriteStack(ctx, van, { x, y, angle, scale: 5 });                       // 平滑旋转
drawSpriteStack(ctx, van, { x, y, angle, scale: 5, layerStep: 3.4 });       // 拆成一层层纸片
drawSpriteStack(ctx, van, { x, y, angle, scale: 5, roll: -0.16 });          // 转弯侧倾；pitch 是低头
drawSpriteStack(ctx, chest, { x, y, angle, scale: 5, frame: 4 });           // 动作帧
drawRiggedStack(ctx, heli, [{ asset: rotor, dy: -10, z: 26, worldAngle: t * 20 }], { x, y, angle, scale: 4, hoverOffset: 40 });
drawDirection(ctx, van, { x, y, angle, scale: 2 });                         // 贴方向图，自带地面影子，scale 用整数
```

本地看例子：在套件目录起一个静态服务器，打开 `examples/viewer.html`，是一个能开车的像素小镇，点任何一件都能拆开看。`?item=cottage` 直接看单件，`?hour=22&weather=snow` 定时间和天气。用户要做一整个场景时，照 `examples/town/` 抄：`gen.mjs` 写配方，`world.mjs` 是地图，`town.mjs` 是地面、灯光、开车和撞散。

### Godot 4

把 `templates/GodotSpriteStack.gd` 挂到 Node2D，`meta_path` 选 `*_meta.json`，改 `facing` 就转。层数、帧数、光向自己读，不用手填。方向图当普通 `Sprite2D` 用：`hframes` = 方向数，`vframes` = 帧数。影子再放一个 `Sprite2D` 垫在下面，`frame` 跟着改；它的格子比方向图大，两张图按 `meta` 里各自的锚点对齐。

### 别的引擎

用 `*_dirs16.png`。第 0 列车头朝屏幕上方，往右每列顺时针转 22.5°；格子大小和锚点在 `meta.directions`，影子的在 `meta.directions.shadow`。

## 影子和颜色

默认就有，不用在配方里写：

- 零件之间会落影子（屋檐落在墙上、烟囱落在屋顶上），光固定在屏幕左前上方。不要就加 `--no-cast`。
- 方向图收成 48 色。想更复古用 `--dir-colors 24`，不收用 `--dir-colors 0`。
- 有发光零件的，多出一张 `*_dirs16_glow.png`，只有会亮的那些格子。夜里先把整个画面压暗，再贴它，窗户就亮了。
- `--snow` 在顶上落一层雪，同一个配方再切一份，就是冬天的版本，格子和锚点都不变。
- 切片条烤 32 个光向，平滑转的时候影子才不跳。要省体积就 `--lights 16`。

## 直接切 3D 模型

```bash
node scripts/bake_stack.mjs 模型.glb --out out/模型 --size 48 --layers 48 --dirs 16
```

- 读 OBJ（含 .mtl 颜色和贴图）和 GLB（节点位置、材质颜色、贴图、顶点色）。颜色默认收成 16 种，`--colors 0` 不收。
- 正面朝错了用 `--yaw 90`；Z 轴朝上的模型加 `--z-up`；模型没颜色用 `--color "#c97b4b"`。
- 骨骼动作不会套用，切出来是模型的初始姿势。Draco、meshopt 压缩过的 GLB 读不了，先导出成没压缩的。

## 规矩

1. **不要让生图模型直接画切片**。它会画出几十张「从上往下看的整辆车」，不是横切面，叠起来是一块砖。用配方或模型切。
2. **看过自检图才算做完。**
3. **会转的零件单独一个文件**（旋翼、炮塔），用 `drawRiggedStack` 挂上去。
4. 自检说有悬空，先想是不是故意的：浮着的水晶可以，离开车身 1 格的轮子不行。
5. 配方放进用户的项目里留着，以后改颜色、加零件都靠它。

全部例子重烤：`node examples/build_all.mjs`。
