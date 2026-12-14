// 小镇素材：写配方 → 每样切平时和下雪两份 → examples/dist/town/。node examples/town/build.mjs [名字…]
import fs from "node:fs"; import path from "node:path"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const dir = path.dirname(fileURLToPath(import.meta.url)), ex = path.join(dir, ".."), bake = path.join(ex, "../scripts/bake_stack.mjs"), run = (...a) => { const r = spawnSync(process.execPath, a, { stdio: "inherit" }); if (r.status) process.exit(r.status); };
run(path.join(dir, "gen.mjs"));
const want = process.argv.slice(2), dist = path.join(ex, "dist/town"), jobs = fs.readdirSync(dir).filter((f) => f.endsWith(".stack.json")).map((f) => [path.join(dir, f), 16, 1, f.startsWith("windmill") ? ["--lights", "4"] : []]);
for (const [n, dirs, px, more = []] of [["shrine", 16, 1], ["pirate_ship", 32, 1], ["steam_train", 32, 0.8], ["train_car", 32, 0.8], ["ice_cream_truck", 32, 0.55], ["icecream_van", 32, 0.55], ["cyber_car", 32, 0.55], ["helicopter", 32, 0.7], ["heli_rotor", 16, 0.7, ["--no-outline"]], ["fox_walk", 16, 0.36]]) jobs.push([path.join(ex, n + ".stack.json"), dirs, px, more]);
const still = ["pirate_ship", "steam_train", "train_car", "ice_cream_truck", "icecream_van", "cyber_car", "helicopter", "heli_rotor", "fox_walk"]; // 会动的不积雪
for (const [f, dirs, px, more] of jobs) {
  const n = path.basename(f, ".stack.json"), to = path.join(dist, n), opt = ["--dirs", dirs, "--px", px, "--lights", 8, ...more].map(String); if (want.length && !want.includes(n)) continue;
  run(bake, f, "--out", to, ...opt);
  if (still.includes(n)) continue;
  const tmp = path.join(dist, "_snow"); run(bake, f, "--out", tmp, ...opt, "--snow"); fs.copyFileSync(path.join(tmp, `${n}_dirs${dirs}.png`), path.join(to, `${n}_snow.png`)); fs.rmSync(tmp, { recursive: true }); // 下雪版形状没变，只留一张换皮图
}
const all = {}; for (const n of fs.readdirSync(dist)) { const m = path.join(dist, n, n + "_meta.json"); if (fs.existsSync(m)) all[n] = { ...JSON.parse(fs.readFileSync(m)), snow: fs.existsSync(path.join(dist, n, n + "_snow.png")) }; }
fs.writeFileSync(path.join(dist, "town.json"), JSON.stringify(all)); console.log(`小镇素材 ${Object.keys(all).length} 样 → examples/dist/town/`);
