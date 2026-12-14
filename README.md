# pixel-stack-skill: one sentence in, a rotatable pixel-art truck out

**English** | [中文](README.zh-CN.md)

Tell your AI agent "make an ice cream truck". It writes a recipe, and one command cuts that recipe into dozens of small images. Stack them and you get a pixel truck that turns a full 360°. You also get a 16-direction sprite sheet that any game engine can draw as is.

![A full turn](docs/spin.gif)

It works for cars, boats, aircraft, buildings, chests and weapons. **It is bad at faces**: people come out blocky, so draw those by hand.

You need Node 18 or later. There are no packages to install and no 3D engine.

## What you get

A 16-direction sprite sheet, `*_dirs16.png`:

![Sixteen directions](docs/dirs16.png)

A check sheet with six views, `*_preview.png`. The agent looks at this image itself, fixes the recipe if something is off, and cuts again:

![Check sheet](docs/preview.png)

Walls, roofs and ground do not have to be drawn block by block. Name a texture in the recipe and it is laid for you: wood, bricks, tiles, stone, grass, leaves, metal, cloth or rough.

![A cottage and the nine textures](docs/textures.png)

Parts cast shadows on each other: the eaves darken the wall, the cone darkens the truck roof. The sprite sheet comes with a matching ground-shadow sheet, so things look like they stand on the floor.

You also get the slice strip (`*_strip.png`), a glow layer if anything lights up, and a `*_meta.json`.

## The example page is a small town

![Pixel Town by day, at night and in snow](docs/town.png)

Drive the truck, fly the helicopter, switch to night, rain or snow, turn the whole view. Run into a bench and it falls to pieces, then puts itself back together. Click any house or car to pull its layers apart. Everything in it was cut by this skill; the code is in `examples/town/`.

To open it, run this in the repo folder, then go to `http://localhost:8000/examples/viewer.html`:

```bash
python3 -m http.server 8000
```

## Install

Put the whole folder in your agent's skills folder. For Claude Code:

```bash
git clone https://github.com/nativejie/pixel-stack-skill ~/.claude/skills/pixel-stack-skill
```

For Codex, WorkBuddy or any other tool that reads `SKILL.md`, use that tool's own skills folder. So far it has only been run end to end in Claude Code. `SKILL.md` and the recipe guide are written in Chinese, which agents read fine, and you can ask in English.

Then just say:

> Make an ice cream truck I can rotate

## Use it without an agent

```bash
node scripts/bake_stack.mjs examples/ice_cream_truck.stack.json --out out/ice_cream_truck --dirs 16
```

If you already have a 3D model, OBJ and uncompressed GLB files can be cut directly:

```bash
node scripts/bake_stack.mjs model.glb --out out/model --size 48 --layers 48 --dirs 16
```

## Put it in a game

- **Lots of them on screen:** draw the 16-direction sheet. In Chrome on one Mac, 300 trucks took about 2 ms per frame (measured before the shadow sheet was added, which is one more draw each).
- **The hero object:** draw it layer by layer, so it can lean into turns, dip its nose, or burst into loose sheets. Use `runtime/stack2d-engine.js` on the web and `templates/GodotSpriteStack.gd` in Godot 4.

All the recipes are in `examples/` and `examples/town/`. The recipe format is in [references/voxel-recipe-spec.md](references/voxel-recipe-spec.md) (Chinese).

## License

MIT. Use the images you make however you like, including commercially.
