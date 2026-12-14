# pixel-stack-skill：一句话做一台会转的像素车

[English](README.md) | **中文**

跟 AI 说「做一台冰淇淋车」，它写一份配方，一条命令切成几十张小图，叠起来就是一台能 360° 转的像素车。同时还给你一张 16 方向的精灵图，任何游戏引擎都能直接贴。

![转一圈](docs/spin.gif)

车、船、飞机、房子、宝箱、武器都能做。**人物的脸做不好**，会变成方块，人还是得画。

只要 Node 18 以上，不用装别的包，也不用 3D 引擎。

## 你会拿到什么

16 个方向的精灵图，`*_dirs16.png`：

![十六方向](docs/dirs16.png)

六个角度的检查图，`*_preview.png`。AI 会自己看这张图，哪里不对就改配方再切：

![检查图](docs/preview.png)

墙、屋顶、地面不用一块块画，配方里写个名字就自动铺上花纹：木板、砖、瓦、石头、草、树叶、铁皮、布、粗糙面。

![小屋和九种花纹](docs/textures.png)

零件之间会落影子：屋檐压在墙上，甜筒压在车顶上。方向图还配一张对得上的地面影子，垫在下面，东西就站在地上了。

另外还有切片条（`*_strip.png`）、发光层和一份 `*_meta.json`。

## 示例页是一个小镇

![白天、夜里和下雪的像素小镇](docs/town.png)

能开车、开直升机，能换白天夜里、下雨下雪，整个镇子能转着看。撞上长椅它会散成一地，过几秒自己拼回去。点任何一栋房子、一辆车，都能一层层拉开。里面的东西全是这个 skill 切的，代码在 `examples/town/`。

打开方法：在这个文件夹里跑下面这句，再打开 `http://localhost:8000/examples/viewer.html`。

```bash
python3 -m http.server 8000
```

## 安装

把整个文件夹放进你用的 AI 工具的 skills 文件夹。以 Claude Code 为例：

```bash
git clone https://github.com/nativejie/pixel-stack-skill ~/.claude/skills/pixel-stack-skill
```

Codex、WorkBuddy 这类能读 SKILL.md 的工具，放进它们自己的 skills 文件夹就行。目前只在 Claude Code 里完整跑过。

装好以后直接说：

> 做一台冰淇淋车，要能转

## 不用 AI 也能跑

```bash
node scripts/bake_stack.mjs examples/ice_cream_truck.stack.json --out out/ice_cream_truck --dirs 16
```

手上有现成的 3D 模型，OBJ 和没压缩过的 GLB 可以直接切：

```bash
node scripts/bake_stack.mjs 模型.glb --out out/模型 --size 48 --layers 48 --dirs 16
```

## 放进游戏

- **满屏很多个**：贴 16 方向图。之前在一台 Mac 的 Chrome 里测过 300 辆车同屏，约 2 毫秒一帧（那次没画影子，带影子每辆多画一遍）。
- **主角**：一层一层叠，能压弯、低头、散成一地纸片。网页用 `runtime/stack2d-engine.js`，Godot 4 用 `templates/GodotSpriteStack.gd`。

全部配方在 `examples/` 和 `examples/town/`。配方怎么写见 [references/voxel-recipe-spec.md](references/voxel-recipe-spec.md)。

## 许可

MIT。做出来的图随便用，商用也行。
