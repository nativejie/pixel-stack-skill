# pixel-stack-skill：一句话做一台会转的像素车

跟 AI 说「做一台冰淇淋车」，它写一份配方，一条命令切成几十张小图，叠起来就是一台能 360° 转的像素车。同时还给你一张 16 方向的精灵图，任何游戏引擎都能直接贴。

![转一圈](docs/spin.gif)

English: an agent skill that turns one sentence (or an OBJ / GLB model) into a rotatable pixel-art object, with a 16-direction sprite sheet, sliced layers, and Canvas 2D / Godot 4 runtimes. Node 18+, no dependencies.

车、船、飞机、房子、宝箱、武器都能做。**人物的脸做不好**，会变成方块，人还是得画。

只要 Node 18 以上，不用装别的包，也不用 3D 引擎。

## 你会拿到什么

16 个方向的精灵图，`*_dirs16.png`：

![十六方向](docs/dirs16.png)

六个角度的检查图，`*_preview.png`。AI 会自己看这张图，哪里不对就改配方再切：

![检查图](docs/preview.png)

另外还有切片条（`*_strip.png`）、发光层、地面影子和一份 `*_meta.json`。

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

- **满屏很多个**：贴 16 方向图。之前在一台 Mac 的 Chrome 里测过 300 辆车同屏，约 2 毫秒一帧。
- **主角**：一层一层叠，能压弯、低头、散成一地纸片。网页用 `runtime/stack2d-engine.js`，Godot 4 用 `templates/GodotSpriteStack.gd`。

例子在 `examples/`，起一个静态服务器打开 `examples/viewer.html` 就能看。配方怎么写见 [references/voxel-recipe-spec.md](references/voxel-recipe-spec.md)。

## 许可

MIT。做出来的图随便用，商用也行。
