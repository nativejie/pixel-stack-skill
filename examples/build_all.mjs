// 把 examples/ 里的配方和模型全部重新烘焙到 examples/dist/：node examples/build_all.mjs [--strict]
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const dir = path.dirname(fileURLToPath(import.meta.url)), bake = path.join(dir, "../scripts/bake_stack.mjs"); let bad = 0;
for (const f of fs.readdirSync(dir).filter((f) => /\.(stack\.json|obj|glb)$/.test(f)).sort()) {
  const n = f.replace(/\.stack\.json$|\.obj$|\.glb$/, ""), r = spawnSync(process.execPath, [bake, path.join(dir, f), "--out", path.join(dir, "dist", n), "--dirs", "16", ...process.argv.slice(2)], { stdio: "inherit" }); if (r.status) bad++;
}
if (spawnSync(process.execPath, [path.join(dir, "town/build.mjs")], { stdio: "inherit" }).status) bad++; // 小镇用的房子、树、车
process.exit(bad ? 1 : 0);
