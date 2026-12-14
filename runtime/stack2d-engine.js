// pixel-stack-skill v1.3 运行时：纯 HTML5 Canvas 2D，不用 WebGL、不用任何 3D 库
// 三种用法：drawSpriteStack 一层层叠（能平滑转、能倾斜、能拆开）；drawRiggedStack 带旋翼 / 炮塔这类零件；
//          drawDirection 直接贴方向图（一次 drawImage，适合满屏几百个单位）

const loadImage = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("图片加载失败：" + src)); i.src = src; });
const TAU = Math.PI * 2, wrap = (n, m) => ((n % m) + m) % m;

export async function loadSpriteStack(metaUrl) {
  const res = await fetch(metaUrl); if (!res.ok) throw new Error(`读不到 ${metaUrl}（${res.status}）`);
  const meta = await res.json(), base = metaUrl.slice(0, metaUrl.lastIndexOf("/") + 1), get = (f) => (f ? loadImage(base + f) : null);
  const [stripImg, emissiveImg, shadowImg, dirsImg, dirsShadowImg] = await Promise.all([get(meta.stripImage), get(meta.emissiveImage), get(meta.shadowImage), get(meta.directions?.image), get(meta.directions?.shadow?.image)]);
  return { meta, stripImg, emissiveImg, shadowImg, dirsImg, dirsShadowImg };
}

// 每往上一层，在屏幕上挪多少像素
export const layerPx = (scale, tilt = 0.56, layerStep = 1) => scale * layerStep * Math.sqrt(Math.max(0, 1 - tilt * tilt));
// 机身前倾 pitch、侧倾 roll → 每一层往屏幕哪边错开一点
const lean = (angle, pitch, roll, scale, tilt) => { const s = Math.sin(angle), c = Math.cos(angle); return [(s * pitch + c * roll) * scale * 0.95, (-c * pitch + s * roll) * scale * tilt * 0.95]; };

/**
 * 画一个堆叠资产
 * angle 朝向（弧度，0 = 车头朝屏幕上方）  scale 一个体素几像素  tilt 俯视角（1 = 正上方，0.56 = 斜 45 度左右）
 * pitch 低头为正、抬头为负  roll 向右压为正（都建议 ±0.35 以内）  frame 动作帧
 * layerStep 层距，1 = 合着，3 以上就是拆开的纸片  zStart / zEnd 只画第几层到第几层
 */
export function drawSpriteStack(ctx, asset, opts = {}) {
  const { meta, stripImg, emissiveImg, shadowImg } = asset;
  const { x = 0, y = 0, angle = 0, scale = meta.defaultScale || 4, tilt = 0.56, layerStep = 1, hoverOffset = meta.defaultHover || 0, pitch = 0, roll = 0, frame = 0,
    drawShadow = true, shadowAlpha = 0.34, showGlow = true, subSteps = 3, zStart = 0, zEnd = meta.layers } = opts;
  const w = meta.sliceWidth, h = meta.sliceHeight, F = meta.frames || 1, L = meta.lights || 1, f = wrap(Math.floor(frame), F);
  const row = (wrap(Math.round((angle / TAU) * L), L) * F + f) * h; // 光固定在屏幕左前方：转到哪个角度，就用哪一行的光
  const step = layerPx(scale, tilt, layerStep), [lx, ly] = lean(angle, pitch, roll, scale, tilt), c = Math.cos(angle), s = Math.sin(angle);
  const at = (px, py, k = 1) => ctx.transform(c * scale * k, s * scale * tilt * k, -s * scale * k, c * scale * tilt * k, px, py);
  const to = Math.min(meta.layers, Math.max(0, zEnd)), baseY = y - hoverOffset;

  if (drawShadow && shadowImg) { ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha *= shadowAlpha; at(x + hoverOffset * 0.38, y + hoverOffset * 0.68, 1.06); ctx.drawImage(shadowImg, -w / 2, -h / 2); ctx.restore(); }

  ctx.save(); ctx.imageSmoothingEnabled = false; const m = ctx.getTransform();
  const n = layerStep < 1.45 ? Math.max(1, Math.min(subSteps, Math.ceil(step))) : 1; // 合着时每层往下补几道，竖墙才不漏缝；拆开时就是一张张纸片
  const glow = showGlow && emissiveImg ? new Set(meta.glowLayers || Array.from({ length: meta.layers }, (_, i) => i)) : null, alpha = ctx.globalAlpha;
  for (let z = Math.max(0, zStart); z < to; z++) {
    const px = x + lx * z, py = baseY - z * step + ly * z;
    for (let k = n - 1; k >= 0; k--) { ctx.setTransform(m); at(px, py + (k * step) / n); ctx.drawImage(stripImg, z * w, row, w, h, -w / 2, -h / 2, w, h); }
    if (glow?.has(z)) { // 光晕跟着这一层画，上面的层会把它挡住，光才不会穿墙
      ctx.setTransform(m); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha * 0.16; ctx.imageSmoothingEnabled = true; at(px, py, 1.1);
      ctx.drawImage(emissiveImg, z * w, f * h, w, h, -w / 2, -h / 2, w, h); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = alpha; ctx.imageSmoothingEnabled = false;
    }
  }
  ctx.restore();
}

/**
 * 带活动零件的：旋翼、炮塔各自一个切片文件，挂在主体上跟着转、跟着倾斜、跟着拆开
 * parts：[{ asset, dx, dy, z（主体坐标里的挂点，中心为 0）, localAngle 或 worldAngle, frame, blurRingRadius }]
 */
export function drawRiggedStack(ctx, root, parts = [], opts = {}) {
  drawSpriteStack(ctx, root, opts);
  const { x = 0, y = 0, angle = 0, scale = root.meta.defaultScale || 4, tilt = 0.56, layerStep = 1, hoverOffset = root.meta.defaultHover || 0, pitch = 0, roll = 0 } = opts;
  const step = layerPx(scale, tilt, layerStep), [lx, ly] = lean(angle, pitch, roll, scale, tilt), c = Math.cos(angle), s = Math.sin(angle);
  for (const p of parts) {
    if (!p.asset) continue; const { dx = 0, dy = 0, z = 0 } = p;
    const px = x + (dx * c - dy * s) * scale + lx * z, py = y + (dx * s + dy * c) * scale * tilt - hoverOffset - z * step + ly * z;
    if (p.blurRingRadius) { ctx.save(); ctx.translate(px, py - 2 * step); ctx.scale(1, tilt); ctx.strokeStyle = p.blurRingColor || "rgba(255, 224, 140, 0.22)"; ctx.lineWidth = scale * 0.85; ctx.beginPath(); ctx.arc(0, 0, p.blurRingRadius * scale, 0, TAU); ctx.stroke(); ctx.restore(); }
    drawSpriteStack(ctx, p.asset, { ...opts, x: px, y: py, angle: p.worldAngle ?? angle + (p.localAngle || 0), hoverOffset: 0, drawShadow: false, frame: p.frame || 0, zStart: 0, zEnd: p.asset.meta.layers });
  }
}

/**
 * 贴方向图（烘焙时加 --dirs 16）。scale 用整数，像素才不糊
 * hover 离地几像素，东西往上抬、影子往后挪。满屏很多个挨着时，先全部用 only: "shadow" 画一遍影子，再用 only: "body" 画东西，影子才不会压到别人身上
 */
export function drawDirection(ctx, asset, { x = 0, y = 0, angle = 0, frame = 0, scale = 2, hover = 0, only = "" } = {}) {
  const d = asset.meta.directions; if (!d) throw new Error(`${asset.meta.name} 没有方向图，烘焙时加 --dirs 16`);
  const i = wrap(Math.round((angle / TAU) * d.count), d.count), f = wrap(Math.floor(frame), d.rows), was = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
  const put = (img, c, px, py) => ctx.drawImage(img, i * c.cellWidth, f * c.cellHeight, c.cellWidth, c.cellHeight, Math.round(px - c.anchorX * scale), Math.round(py - c.anchorY * scale), c.cellWidth * scale, c.cellHeight * scale);
  if (asset.dirsShadowImg && only !== "body") put(asset.dirsShadowImg, d.shadow, x + hover * 0.65, y - hover * 0.25);
  if (only !== "shadow") put(asset.dirsImg, d, x, y - hover);
  ctx.imageSmoothingEnabled = was;
}

/**
 * 纯 Canvas 2D 定向像素草海（支持多股下洗风场/尾流吹弯草叶）
 */
export class PixelGrassField {
  constructor(count = 4200, w = 1280, h = 720) {
    this.count = count;
    this.blades = [];
    this.init(w, h);
  }

  init(w, h) {
    this.w = w;
    this.h = h;
    this.blades = new Array(this.count);
    let seed = 20261214;
    const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const palette = ["#1d3b2b", "#244a32", "#2d5b39", "#386d3f", "#488144", "#5c9449", "#325335"];
    for (let i = 0; i < this.count; i++) {
      this.blades[i] = {
        x: rand() * w,
        y: rand() * h,
        len: 7 + rand() * 10,
        thick: rand() > 0.72 ? 2.8 : 2.0,
        color: palette[Math.floor(rand() * palette.length)],
        tipColor: rand() > 0.65 ? "#96be5c" : "#6fa04e",
        phase: rand() * Math.PI * 2,
        bx: 0,
        by: 0,
      };
    }
    this.blades.sort((a, b) => a.y - b.y);
  }

  render(ctx, time, wind = null) {
    const blades = this.blades;
    const hasWind = wind && wind.strength > 0;
    const wx = hasWind ? wind.x : 0;
    const wy = hasWind ? wind.y : 0;
    const wr = hasWind ? wind.radius : 1;
    const wr2 = wr * wr;
    const ws = hasWind ? wind.strength : 0;

    for (let i = 0; i < blades.length; i++) {
      const b = blades[i];
      const gust = Math.sin(time * 2.4 + b.x * 0.013 + b.y * 0.011 + b.phase) * 0.65
                 + Math.sin(time * 4.2 + b.x * 0.026) * 0.35;
      let tx = gust * 6.0;
      let ty = -b.len;
      let hit = 0;

      if (hasWind) {
        const dx = b.x - wx;
        const dy = (b.y - wy) * 1.48;
        const d2 = dx * dx + dy * dy;
        if (d2 < wr2 && d2 > 4) {
          const d = Math.sqrt(d2);
          const fall = 1 - d / wr;
          const ring = Math.sin(d * 0.085 - time * 15.0) * 0.3 + 0.85;
          const f = fall * fall * ws * ring;
          hit = Math.min(1, fall * 1.4);
          const inv = 1 / d;
          tx += (dx * inv * 0.9 - dy * inv * 0.3) * f * 26;
          ty += (dy * inv * 0.45 + fall * 0.75) * f * 12;
        }
      }

      if (b.bx === 0 && b.by === 0) { b.bx = tx; b.by = ty; }
      else { b.bx += (tx - b.bx) * 0.25; b.by += (ty - b.by) * 0.25; }

      const x0 = b.x | 0, y0 = b.y | 0;
      const xm = (b.x + b.bx * 0.5) | 0, ym = (b.y + b.by * 0.58) | 0;
      const x1 = (b.x + b.bx) | 0, y1 = (b.y + b.by) | 0;

      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.thick;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(xm, ym); ctx.stroke();

      ctx.strokeStyle = hit > 0.35 ? "#a8d66b" : b.tipColor;
      ctx.lineWidth = Math.max(1.4, b.thick - 0.8);
      ctx.beginPath(); ctx.moveTo(xm, ym); ctx.lineTo(x1, y1); ctx.stroke();
    }
  }
}
