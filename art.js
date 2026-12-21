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

function giftBox(ctx, x, y, w, h, col) { // x,y = bottom-left; ribbon and bow in gold
  ctx.fillStyle = col; ctx.fillRect(x, y - h, w, h);
  ctx.fillStyle = GOLD; ctx.fillRect(x + w * 0.42, y - h, w * 0.16, h); ctx.fillRect(x, y - h * 0.58, w, h * 0.16);
  ctx.beginPath(); ctx.arc(x + w * 0.36, y - h - w * 0.06, w * 0.13, 0, 7); ctx.arc(x + w * 0.64, y - h - w * 0.06, w * 0.13, 0, 7); ctx.fill();
}
function house(ctx, x, base, w, h, wall) {
  ctx.fillStyle = wall; ctx.fillRect(x - w / 2, base - h, w, h);
  ctx.fillStyle = "#8A3B2E"; ctx.beginPath(); ctx.moveTo(x - w * 0.62, base - h); ctx.lineTo(x, base - h - w * 0.42); ctx.lineTo(x + w * 0.62, base - h); ctx.closePath(); ctx.fill();
  ctx.fillStyle = SNOW; ctx.beginPath(); ctx.moveTo(x - w * 0.64, base - h + 1); ctx.lineTo(x, base - h - w * 0.45); ctx.lineTo(x + w * 0.64, base - h + 1);
  ctx.lineTo(x + w * 0.5, base - h - 1); ctx.lineTo(x, base - h - w * 0.32); ctx.lineTo(x - w * 0.5, base - h - 1); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#6E4630"; ctx.fillRect(x + w * 0.2, base - h - w * 0.4, w * 0.14, w * 0.3);
  ctx.fillStyle = SNOW; ctx.fillRect(x + w * 0.18, base - h - w * 0.42, w * 0.18, w * 0.05);
  ctx.fillStyle = "#FFD982"; ctx.fillRect(x - w * 0.34, base - h * 0.72, w * 0.26, h * 0.34); ctx.fillRect(x + w * 0.1, base - h * 0.72, w * 0.26, h * 0.34);
  ctx.fillStyle = "#5B3A22"; ctx.fillRect(x - w * 0.07, base - h * 0.5, w * 0.14, h * 0.5);
}
function reindeer(ctx, x, y, s) {
  ctx.fillStyle = "#6E4630"; ctx.strokeStyle = "#6E4630"; ctx.lineWidth = Math.max(1.2, s * 0.012); ctx.lineCap = "round";
  ctx.beginPath(); ctx.ellipse(x, y, s * 0.065, s * 0.032, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + s * 0.045, y - s * 0.01); ctx.lineTo(x + s * 0.085, y - s * 0.055); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + s * 0.095, y - s * 0.062, s * 0.02, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - s * 0.045, y + s * 0.02); ctx.lineTo(x - s * 0.09, y + s * 0.07); ctx.moveTo(x - s * 0.02, y + s * 0.025); ctx.lineTo(x - s * 0.06, y + s * 0.075);
  ctx.moveTo(x + s * 0.03, y + s * 0.025); ctx.lineTo(x + s * 0.09, y + s * 0.05); ctx.moveTo(x + s * 0.05, y + s * 0.02); ctx.lineTo(x + s * 0.115, y + s * 0.035); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + s * 0.09, y - s * 0.08); ctx.lineTo(x + s * 0.075, y - s * 0.115); ctx.moveTo(x + s * 0.1, y - s * 0.08); ctx.lineTo(x + s * 0.125, y - s * 0.11); ctx.stroke();
  ctx.fillStyle = "#C62828"; ctx.beginPath(); ctx.arc(x + s * 0.113, y - s * 0.062, s * 0.008, 0, 7); ctx.fill();
}
function elf(ctx, x, base, s, dir, hand) { // dir: +1 faces right; hand = [x, y] where the arm reaches
  const hip = base - s * 0.9, sh = base - s * 3.1;
  ctx.fillStyle = "#3E2A1C"; ctx.fillRect(x - s * 0.6, base - s * 0.9, s * 0.45, s * 0.9); ctx.fillRect(x + s * 0.15, base - s * 0.9, s * 0.45, s * 0.9);
  ctx.fillStyle = "#2F7A4D"; ctx.beginPath(); ctx.moveTo(x - s * 0.8, hip); ctx.lineTo(x - s * 0.55, sh); ctx.lineTo(x + s * 0.55, sh); ctx.lineTo(x + s * 0.8, hip); ctx.closePath(); ctx.fill();
  ctx.fillStyle = GOLD; ctx.fillRect(x - s * 0.74, hip - s * 0.55, s * 1.48, s * 0.2);
  ctx.strokeStyle = "#2F7A4D"; ctx.lineWidth = s * 0.34; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x + dir * s * 0.4, sh + s * 0.2); ctx.lineTo(hand[0], hand[1]); ctx.stroke();
  ctx.fillStyle = "#F2C9A0"; ctx.beginPath(); ctx.arc(hand[0], hand[1], s * 0.2, 0, 7); ctx.fill();
  const hy = sh - s * 0.65;
  ctx.fillStyle = "#F2C9A0"; ctx.beginPath(); ctx.arc(x, hy, s * 0.72, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - dir * s * 0.65, hy - s * 0.1); ctx.lineTo(x - dir * s * 1.15, hy - s * 0.45); ctx.lineTo(x - dir * s * 0.6, hy + s * 0.25); ctx.fill(); // ear
  ctx.fillStyle = "#C62828"; ctx.beginPath(); ctx.moveTo(x - s * 0.78, hy - s * 0.2); ctx.quadraticCurveTo(x - dir * s * 0.1, hy - s * 1.7, x - dir * s * 1.35, hy - s * 2.0); ctx.lineTo(x + s * 0.78, hy - s * 0.2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.fillRect(x - s * 0.8, hy - s * 0.38, s * 1.6, s * 0.22);
  ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(x - dir * s * 1.35, hy - s * 2.0, s * 0.2, 0, 7); ctx.fill();
  ctx.fillStyle = "#222"; ctx.beginPath(); ctx.arc(x + dir * s * 0.28, hy + s * 0.02, s * 0.07, 0, 7); ctx.arc(x + dir * s * 0.58, hy + s * 0.02, s * 0.07, 0, 7); ctx.fill();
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
  sleigh(ctx, g) {
    const R = g.R, base = (ux) => g.cy + R * floorY(ux) + 2;
    house(ctx, g.cx - R * 0.5, base(-0.5), R * 0.3, R * 0.17, "#C98B5A");
    house(ctx, g.cx + R * 0.02, base(0.02), R * 0.36, R * 0.21, "#B9754B");
    house(ctx, g.cx + R * 0.54, base(0.54), R * 0.28, R * 0.15, "#D39A6A");
    const x = g.cx - R * 0.2, y = g.cy - R * 0.3, s = R;
    ctx.fillStyle = GOLD; for (const [dx, dy, r] of [[-0.3, 0.02, 1.8], [-0.4, 0.05, 1.3], [-0.5, 0.07, 1.6], [-0.36, -0.03, 1], [-0.55, 0.02, 1]]) { ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * Math.max(0.8, R / 150), 0, 7); ctx.fill(); }
    ctx.strokeStyle = "#6E4630"; ctx.lineWidth = Math.max(1, s * 0.007); ctx.beginPath(); ctx.moveTo(x + s * 0.17, y + s * 0.01); ctx.lineTo(x + s * 0.27, y - s * 0.02); ctx.lineTo(x + s * 0.43, y - s * 0.02); ctx.stroke();
    reindeer(ctx, x + s * 0.43, y - s * 0.02, s * 0.9); reindeer(ctx, x + s * 0.28, y - s * 0.015, s * 0.9);
    ctx.strokeStyle = GOLD; ctx.lineWidth = Math.max(1.5, s * 0.012); ctx.lineCap = "round"; // runner
    ctx.beginPath(); ctx.moveTo(x - s * 0.17, y + s * 0.095); ctx.lineTo(x + s * 0.13, y + s * 0.095); ctx.quadraticCurveTo(x + s * 0.2, y + s * 0.09, x + s * 0.19, y + s * 0.03); ctx.stroke();
    ctx.fillStyle = "#B3202A"; ctx.beginPath(); ctx.moveTo(x - s * 0.16, y - s * 0.02); ctx.lineTo(x + s * 0.14, y - s * 0.02); ctx.quadraticCurveTo(x + s * 0.2, y - s * 0.02, x + s * 0.18, y + s * 0.04);
    ctx.lineTo(x + s * 0.12, y + s * 0.08); ctx.lineTo(x - s * 0.12, y + s * 0.08); ctx.quadraticCurveTo(x - s * 0.17, y + s * 0.05, x - s * 0.16, y - s * 0.02); ctx.fill();
    ctx.fillStyle = GOLD; ctx.fillRect(x - s * 0.14, y + s * 0.03, s * 0.28, s * 0.012);
    ctx.fillStyle = "#7B5233"; ctx.beginPath(); ctx.arc(x - s * 0.1, y - s * 0.05, s * 0.06, 0, 7); ctx.fill(); ctx.fillStyle = GOLD; ctx.fillRect(x - s * 0.115, y - s * 0.1, s * 0.03, s * 0.02);
    ctx.fillStyle = "#C62828"; ctx.beginPath(); ctx.arc(x + s * 0.03, y - s * 0.035, s * 0.052, 0, 7); ctx.fill();
    ctx.fillStyle = "#F2C9A0"; ctx.beginPath(); ctx.arc(x + s * 0.045, y - s * 0.105, s * 0.03, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x + s * 0.055, y - s * 0.088, s * 0.028, 0, Math.PI); ctx.fill();
    ctx.fillStyle = "#C62828"; ctx.beginPath(); ctx.moveTo(x + s * 0.015, y - s * 0.115); ctx.lineTo(x + s * 0.075, y - s * 0.115); ctx.lineTo(x + s * 0.01, y - s * 0.17); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x + s * 0.008, y - s * 0.17, s * 0.014, 0, 7); ctx.fill(); ctx.fillRect(x + s * 0.012, y - s * 0.124, s * 0.068, s * 0.012);
  },
  workshop(ctx, g) {
    const R = g.R, base = g.cy + R * floorY(0) + 2, W = R * 1.2, x0 = g.cx - W / 2, H = R * 0.52, top = base - H;
    ctx.fillStyle = "#3C2616"; ctx.fillRect(x0 - R * 0.03, top, W + R * 0.06, H + 2);               // frame
    const wall = ctx.createLinearGradient(0, top, 0, base); wall.addColorStop(0, "#F7D58F"); wall.addColorStop(1, "#E6A95E");
    ctx.fillStyle = wall; ctx.fillRect(x0, top, W, H);
    ctx.strokeStyle = "rgba(91,58,34,0.25)"; ctx.lineWidth = 1; for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(x0 + (W * i) / 6, top); ctx.lineTo(x0 + (W * i) / 6, base - H * 0.12); ctx.stroke(); }
    ctx.fillStyle = WOOD; ctx.fillRect(x0, base - H * 0.12, W, H * 0.12);                              // floor boards
    ctx.fillStyle = "#6B3F2A"; ctx.beginPath(); ctx.moveTo(x0 - W * 0.07, top); ctx.lineTo(g.cx, top - R * 0.27); ctx.lineTo(x0 + W * 1.07, top); ctx.closePath(); ctx.fill();
    ctx.fillStyle = SNOW; ctx.beginPath(); ctx.moveTo(x0 - W * 0.09, top + 2); ctx.lineTo(g.cx, top - R * 0.3); ctx.lineTo(x0 + W * 1.09, top + 2);
    ctx.lineTo(x0 + W * 1.0, top - 1); ctx.lineTo(g.cx, top - R * 0.23); ctx.lineTo(x0 - W * 0.0, top - 1); ctx.closePath(); ctx.fill();
    const bulbs = ["#E53935", GOLD, "#43A047"]; // string lights
    ctx.strokeStyle = "#3C2616"; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i <= 12; i++) { const t = i / 12; ctx[i ? "lineTo" : "moveTo"](x0 + W * (0.03 + 0.94 * t), top + R * 0.045 + Math.sin(t * Math.PI) * R * 0.05); } ctx.stroke();
    for (let i = 1; i < 12; i++) { const t = i / 12; ctx.fillStyle = bulbs[i % 3]; ctx.beginPath(); ctx.arc(x0 + W * (0.03 + 0.94 * t), top + R * 0.045 + Math.sin(t * Math.PI) * R * 0.05 + R * 0.015, Math.max(1.5, R * 0.014), 0, 7); ctx.fill(); }
    const sy = top + H * 0.42; ctx.fillStyle = WOOD_LIGHT;                                             // shelves with gifts
    ctx.fillRect(x0 + W * 0.05, sy, W * 0.26, R * 0.014); ctx.fillRect(x0 + W * 0.69, sy, W * 0.26, R * 0.014);
    giftBox(ctx, x0 + W * 0.07, sy, R * 0.09, R * 0.075, "#C62828"); giftBox(ctx, x0 + W * 0.18, sy, R * 0.07, R * 0.1, "#2F7A4D");
    giftBox(ctx, x0 + W * 0.71, sy, R * 0.1, R * 0.07, "#2F6FB3"); giftBox(ctx, x0 + W * 0.83, sy, R * 0.08, R * 0.09, "#C62828");
    const ty = base - H * 0.12 - R * 0.17;                                                              // table
    ctx.fillStyle = WOOD_LIGHT; ctx.fillRect(g.cx - R * 0.27, ty, R * 0.54, R * 0.03);
    ctx.fillStyle = WOOD; ctx.fillRect(g.cx - R * 0.24, ty + R * 0.03, R * 0.025, R * 0.14); ctx.fillRect(g.cx + R * 0.215, ty + R * 0.03, R * 0.025, R * 0.14);
    ctx.fillStyle = "#E8E3D6"; ctx.fillRect(g.cx - R * 0.2, ty - R * 0.05, R * 0.09, R * 0.05); ctx.fillStyle = "#C62828"; ctx.fillRect(g.cx - R * 0.2, ty - R * 0.05, R * 0.012, R * 0.05); // paper roll
    giftBox(ctx, g.cx - R * 0.05, ty, R * 0.12, R * 0.09, "#2F6FB3"); giftBox(ctx, g.cx + R * 0.12, ty, R * 0.08, R * 0.06, "#C62828");
    const s = R * 0.085, fy = base - H * 0.12;
    elf(ctx, g.cx - R * 0.4, fy, s, 1, [g.cx - R * 0.17, ty - R * 0.01]);
    elf(ctx, g.cx + R * 0.4, fy, s, -1, [g.cx + R * 0.17, ty - R * 0.01]);
    ctx.fillStyle = SNOW; ctx.beginPath(); ctx.ellipse(g.cx, base + R * 0.02, W * 0.58, R * 0.05, 0, Math.PI, 0); ctx.fill(); // drift at the door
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
