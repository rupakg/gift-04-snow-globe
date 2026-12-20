// Original canvas art for the globe: the glass, the scene inside, and the wooden base.
// Everything static is drawn once into two offscreen layers (behind the snow, in front of the snow);
// each animation frame only blits those layers and draws the flakes. No external assets.
import { floorY } from "./snow.js";

export const ASPECT = 1 / 1.12; // canvas width / height

/** Geometry in CSS pixels for a canvas of width w. */
export function layout(w) {
  return { w, h: Math.round(w * 1.12), cx: w / 2, cy: w * 0.49, R: w * 0.455 };
}

function hex(h) { const n = parseInt(h.replace("#", ""), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function mix(a, b, t) { const A = hex(a), B = hex(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join(""); }

const SNOW = "#F6F9FB", SNOW_SHADE = "#CFE0EA", PINE = "#1D5A44", PINE_DARK = "#143F31", GOLD = "#E3BE6E", WOOD = "#5B3A22", WOOD_LIGHT = "#7B5233";

function layer(w, h, dpr) {
  const c = document.createElement("canvas");
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  const ctx = c.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { c, ctx };
}

// Fixed star positions (unit-circle coordinates) so the sky never changes between redraws.
const STARS = [[-0.62, -0.5, 1.4], [-0.3, -0.72, 1], [0.12, -0.8, 1.6], [0.5, -0.58, 1.1], [0.7, -0.25, 1.3], [-0.78, -0.12, 1], [-0.05, -0.45, 0.9], [0.32, -0.88, 0.9], [-0.5, -0.88, 0.8]];

function pine(ctx, x, base, h, s) {
  const w = h * 0.55;
  ctx.fillStyle = WOOD; ctx.fillRect(x - w * 0.07, base - h * 0.12, w * 0.14, h * 0.14);
  for (let t = 0; t < 3; t++) {
    const top = base - h + t * h * 0.22, bot = base - h * 0.1 - (2 - t) * h * 0.2, half = w * (0.34 + t * 0.2) * 0.5 * 1.2;
    ctx.fillStyle = t % 2 ? PINE : PINE_DARK;
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + half, bot); ctx.lineTo(x - half, bot); ctx.closePath(); ctx.fill();
    ctx.fillStyle = SNOW; // snow on the tier
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + half * 0.5, top + (bot - top) * 0.5); ctx.quadraticCurveTo(x, top + (bot - top) * 0.42, x - half * 0.5, top + (bot - top) * 0.5); ctx.closePath(); ctx.fill();
  }
  if (s) { ctx.fillStyle = GOLD; star(ctx, x, base - h - h * 0.03, h * 0.07); }
}
function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = (Math.PI / 4) * i - Math.PI / 2, d = i % 2 ? r * 0.4 : r; ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
  ctx.closePath(); ctx.fill();
}

const SCENES = {
  pines(ctx, g) {
    const f = (ux) => g.cy + g.R * floorY(ux) + 2;
    pine(ctx, g.cx - 0.42 * g.R, f(-0.42), g.R * 0.5, false);
    pine(ctx, g.cx + 0.42 * g.R, f(0.42), g.R * 0.44, false);
    pine(ctx, g.cx - 0.02 * g.R, f(-0.02), g.R * 0.7, true);
  },
  cottage(ctx, g) {
    const R = g.R, base = g.cy + R * floorY(0) + 2, x0 = g.cx - R * 0.3, wd = R * 0.6, ht = R * 0.32;
    pine(ctx, g.cx + R * 0.56, g.cy + R * floorY(0.56) + 2, R * 0.46, false);
    ctx.fillStyle = "#C98B5A"; ctx.fillRect(x0, base - ht, wd, ht);                      // walls
    ctx.fillStyle = "#A8714A"; ctx.fillRect(x0 + wd * 0.74, base - ht - R * 0.12, wd * 0.12, R * 0.16); // chimney
    ctx.fillStyle = SNOW; ctx.fillRect(x0 + wd * 0.72, base - ht - R * 0.14, wd * 0.16, R * 0.035);
    ctx.fillStyle = "#6B3F2A"; ctx.beginPath(); ctx.moveTo(x0 - wd * 0.08, base - ht); ctx.lineTo(g.cx, base - ht - R * 0.26); ctx.lineTo(x0 + wd * 1.08, base - ht); ctx.closePath(); ctx.fill();
    ctx.fillStyle = SNOW; ctx.beginPath(); ctx.moveTo(x0 - wd * 0.1, base - ht + 2); ctx.lineTo(g.cx, base - ht - R * 0.29); ctx.lineTo(x0 + wd * 1.1, base - ht + 2);
    ctx.lineTo(x0 + wd * 1.02, base - ht - 1); ctx.lineTo(g.cx, base - ht - R * 0.23); ctx.lineTo(x0 - wd * 0.02, base - ht - 1); ctx.closePath(); ctx.fill();
    const gl = ctx.createRadialGradient(x0 + wd * 0.27, base - ht * 0.58, 1, x0 + wd * 0.27, base - ht * 0.58, R * 0.2); // window glow
    gl.addColorStop(0, "rgba(255,214,120,0.55)"); gl.addColorStop(1, "rgba(255,214,120,0)");
    ctx.fillStyle = gl; ctx.fillRect(x0 - R * 0.1, base - ht - R * 0.1, wd * 0.8, ht * 1.5);
    ctx.fillStyle = "#FFD982"; ctx.fillRect(x0 + wd * 0.17, base - ht * 0.76, wd * 0.2, ht * 0.36);
    ctx.fillStyle = "#6B3F2A"; ctx.fillRect(x0 + wd * 0.265, base - ht * 0.76, wd * 0.012, ht * 0.36); ctx.fillRect(x0 + wd * 0.17, base - ht * 0.6, wd * 0.2, wd * 0.012);
    ctx.fillStyle = "#5B3A22"; ctx.fillRect(x0 + wd * 0.56, base - ht * 0.62, wd * 0.17, ht * 0.62);
  },
  snowman(ctx, g, accent) {
    const R = g.R, bx = g.cx - R * 0.08, base = g.cy + R * floorY(-0.08) - R * 0.04;
    pine(ctx, g.cx + R * 0.5, g.cy + R * floorY(0.5) + 2, R * 0.52, false);
    pine(ctx, g.cx - R * 0.58, g.cy + R * floorY(-0.58) + 2, R * 0.4, false);
    const ball = (x, y, r) => { const gr = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r); gr.addColorStop(0, "#FFFFFF"); gr.addColorStop(1, SNOW_SHADE); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
    const r1 = R * 0.2, r2 = R * 0.15, r3 = R * 0.11;
    const y1 = base - r1, y2 = base - r1 * 1.55 - r2 * 0.7, y3 = y2 - r2 * 0.95 - r3 * 0.6;
    ctx.strokeStyle = WOOD; ctx.lineWidth = Math.max(2, R * 0.016); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(bx - r2 * 0.8, y2); ctx.lineTo(bx - r2 * 2.0, y2 - r2 * 0.7); ctx.moveTo(bx + r2 * 0.8, y2); ctx.lineTo(bx + r2 * 2.0, y2 - r2 * 0.5); ctx.stroke();
    ball(bx, y1, r1); ball(bx, y2, r2); ball(bx, y3, r3);
    ctx.fillStyle = "#2B2B2B"; ctx.fillRect(bx - r3 * 0.95, y3 - r3 * 0.95, r3 * 1.9, r3 * 0.28); ctx.fillRect(bx - r3 * 0.6, y3 - r3 * 1.75, r3 * 1.2, r3 * 0.9); // hat
    ctx.fillStyle = "#222"; ctx.beginPath(); ctx.arc(bx - r3 * 0.35, y3 - r3 * 0.1, r3 * 0.09, 0, 7); ctx.arc(bx + r3 * 0.35, y3 - r3 * 0.1, r3 * 0.09, 0, 7); ctx.fill();
    ctx.fillStyle = "#E58A2B"; ctx.beginPath(); ctx.moveTo(bx, y3 + r3 * 0.05); ctx.lineTo(bx + r3 * 0.9, y3 + r3 * 0.2); ctx.lineTo(bx, y3 + r3 * 0.35); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#B3202A"; ctx.fillRect(bx - r3 * 1.0, y3 + r3 * 0.7, r3 * 2.0, r3 * 0.38); ctx.fillRect(bx + r3 * 0.2, y3 + r3 * 0.7, r3 * 0.42, r3 * 1.1); // scarf
    ctx.fillStyle = "#222"; for (const k of [0, 1]) { ctx.beginPath(); ctx.arc(bx, y2 - r2 * 0.1 + k * r2 * 0.55, r2 * 0.07, 0, 7); ctx.fill(); }
  },
};

/** Render the static layers. Returns { back, front } canvases sized for the current width and dpr. */
export function buildLayers(w, dpr, sceneId, accent) {
  const g = layout(w), { cx, cy, R } = g;
  const back = layer(w, g.h, dpr), front = layer(w, g.h, dpr);
  const b = back.ctx;

  // wooden base behind the glass bottom
  const by = cy + R * 0.8, bh = g.h - by - w * 0.012;
  const wood = b.createLinearGradient(0, by, 0, by + bh); wood.addColorStop(0, WOOD_LIGHT); wood.addColorStop(1, WOOD);
  b.fillStyle = wood; b.beginPath(); b.moveTo(cx - R * 0.74, by); b.lineTo(cx + R * 0.74, by); b.lineTo(cx + R * 0.9, by + bh); b.lineTo(cx - R * 0.9, by + bh); b.closePath(); b.fill();
  b.fillStyle = accent; b.fillRect(cx - R * 0.8, by + bh * 0.4, R * 1.6, bh * 0.14);
  b.fillStyle = GOLD; b.fillRect(cx - R * 0.8, by + bh * 0.4, R * 1.6, 1.5); b.fillRect(cx - R * 0.8, by + bh * 0.54 - 1.5, R * 1.6, 1.5);
  b.fillStyle = "rgba(0,0,0,0.18)"; b.fillRect(cx - R * 0.9, by + bh - 3, R * 1.8, 3);

  // inside the glass
  b.save(); b.beginPath(); b.arc(cx, cy, R, 0, Math.PI * 2); b.clip();
  const sky = b.createLinearGradient(0, cy - R, 0, cy + R);
  sky.addColorStop(0, mix(accent, "#05131C", 0.62)); sky.addColorStop(0.6, mix(accent, "#0A2230", 0.15)); sky.addColorStop(1, mix(accent, "#FFFFFF", 0.3));
  b.fillStyle = sky; b.fillRect(cx - R, cy - R, R * 2, R * 2);
  b.fillStyle = "rgba(255,255,255,0.85)"; for (const [x, y, r] of STARS) { b.beginPath(); b.arc(cx + x * R, cy + y * R, r * Math.max(0.8, R / 150), 0, 7); b.fill(); }
  const moon = b.createRadialGradient(cx + R * 0.52, cy - R * 0.5, 1, cx + R * 0.52, cy - R * 0.5, R * 0.14);
  moon.addColorStop(0, "#FFF6DA"); moon.addColorStop(0.7, "#F3E3B0"); moon.addColorStop(1, "rgba(243,227,176,0)");
  b.fillStyle = moon; b.beginPath(); b.arc(cx + R * 0.52, cy - R * 0.5, R * 0.14, 0, 7); b.fill();
  // back hill, then the snowy floor
  b.fillStyle = mix(accent, "#FFFFFF", 0.55); b.beginPath(); b.moveTo(cx - R, cy + R * 0.58);
  for (let i = 0; i <= 20; i++) { const ux = -1 + i * 0.1; b.lineTo(cx + ux * R, cy + R * (0.46 + 0.1 * Math.sin(ux * 3 + 0.5) + 0.05 * ux * ux)); }
  b.lineTo(cx + R, cy + R); b.lineTo(cx - R, cy + R); b.closePath(); b.fill();
  b.fillStyle = SNOW; b.beginPath(); b.moveTo(cx - R, cy + R);
  for (let i = 0; i <= 40; i++) { const ux = -1 + i * 0.05; b.lineTo(cx + ux * R, cy + R * floorY(ux)); }
  b.lineTo(cx + R, cy + R); b.closePath(); b.fill();
  b.fillStyle = SNOW_SHADE; b.beginPath(); b.moveTo(cx - R, cy + R);
  for (let i = 0; i <= 40; i++) { const ux = -1 + i * 0.05; b.lineTo(cx + ux * R, cy + R * (floorY(ux) + 0.07)); }
  b.lineTo(cx + R, cy + R); b.closePath(); b.fill();
  (SCENES[sceneId] || SCENES.pines)(b, g, accent);
  b.restore();

  // glass over the snow: soft highlights and rim
  const f = front.ctx;
  f.save(); f.beginPath(); f.arc(cx, cy, R, 0, Math.PI * 2); f.clip();
  const hl = f.createRadialGradient(cx - R * 0.4, cy - R * 0.5, R * 0.05, cx - R * 0.4, cy - R * 0.5, R * 0.75);
  hl.addColorStop(0, "rgba(255,255,255,0.32)"); hl.addColorStop(1, "rgba(255,255,255,0)");
  f.fillStyle = hl; f.fillRect(cx - R, cy - R, R * 2, R * 2);
  const edge = f.createRadialGradient(cx, cy, R * 0.82, cx, cy, R);
  edge.addColorStop(0, "rgba(255,255,255,0)"); edge.addColorStop(1, "rgba(255,255,255,0.22)");
  f.fillStyle = edge; f.fillRect(cx - R, cy - R, R * 2, R * 2);
  f.restore();
  f.strokeStyle = "rgba(255,255,255,0.55)"; f.lineWidth = Math.max(2, R * 0.014); f.beginPath(); f.arc(cx, cy, R, 0, Math.PI * 2); f.stroke();
  f.strokeStyle = "rgba(255,255,255,0.7)"; f.lineWidth = Math.max(2, R * 0.022); f.lineCap = "round";
  f.beginPath(); f.arc(cx, cy, R * 0.86, Math.PI * 1.12, Math.PI * 1.38); f.stroke();
  return { back: back.c, front: front.c, geometry: g };
}

/** Draw one frame: back layer, flakes, front layer. ctx is already scaled to CSS pixels. */
export function drawFrame(ctx, layers, world) {
  const { cx, cy, R, w, h } = layers.geometry;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(layers.back, 0, 0, w, h);
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.beginPath();
  const n = world.active;
  for (let i = 0; i < n; i++) {
    const r = world.r[i] * R, x = cx + world.x[i] * R;
    ctx.moveTo(x + r, cy + world.y[i] * R);
    ctx.arc(x, cy + world.y[i] * R, r, 0, 6.2832);
  }
  ctx.fill();
  ctx.drawImage(layers.front, 0, 0, w, h);
}
