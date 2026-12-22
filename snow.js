// Snow physics. Pure functions over typed arrays so Node tests and the browser share them.
//
// Units: the globe is a circle of radius 1 centered on (0, 0); y grows downward.
// Particle cap: MAX_PARTICLES is a hard ceiling; budget() picks fewer on small screens.
// States: moving (rest = 0) or resting on the floor (rest = 1). A world where every flake rests
// costs nothing: the app stops its animation loop until the next shake, stir or tap.

export const MAX_PARTICLES = 160;
export const MIN_PARTICLES = 50;
const GRAVITY = 0.55;      // units/s^2, deliberately floaty
const DRAG = 2.2;          // 1/s; terminal fall speed is GRAVITY / DRAG = 0.25 units/s
const FLOOR_BASE = 0.58;
const FLOOR_CURVE = 0.08;
const MAX_SPEED = 3;

export const floorY = (x) => FLOOR_BASE + FLOOR_CURVE * x * x;

/** How many flakes to simulate for a given canvas width (CSS px). Never above the cap. */
export function budget(cssWidth, reducedMotion = false) {
  const n = reducedMotion ? 90 : cssWidth < 480 ? 110 : MAX_PARTICLES;
  return Math.max(MIN_PARTICLES, Math.min(MAX_PARTICLES, n));
}

export function createWorld(count, rng = Math.random) {
  const n = Math.max(0, Math.min(MAX_PARTICLES, Math.floor(count)));
  const w = {
    n, active: n, t: 0,
    x: new Float32Array(n), y: new Float32Array(n), vx: new Float32Array(n), vy: new Float32Array(n),
    r: new Float32Array(n), phase: new Float32Array(n), rest: new Uint8Array(n),
  };
  for (let i = 0; i < n; i++) {
    w.r[i] = 0.011 + rng() * 0.017;
    w.phase[i] = rng() * Math.PI * 2;
  }
  settleAll(w, rng);
  return w;
}

/** Put a flake at a random spot inside the glass (used for the static, reduced-motion view). */
function place(w, i, rng) {
  const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * 0.9;
  w.x[i] = Math.cos(a) * d;
  w.y[i] = Math.min(Math.sin(a) * d, floorY(w.x[i]) - w.r[i]);
  w.vx[i] = w.vy[i] = 0;
  w.rest[i] = 0;
}

/** Freeze every flake in mid-air at a random position. No motion needed to look snowy. */
export function scatter(w, rng = Math.random) {
  for (let i = 0; i < w.n; i++) place(w, i, rng);
}

/** Lay every flake on the floor (the calm state after the snow settles). */
export function settleAll(w, rng = Math.random) {
  for (let i = 0; i < w.n; i++) {
    const x = (rng() * 2 - 1) * 0.76;
    w.x[i] = x;
    w.y[i] = floorY(x) - w.r[i] * 0.5 - rng() * 0.03;
    w.vx[i] = w.vy[i] = 0;
    w.rest[i] = 1;
  }
}

/** A hard shake: every flake lifts off with an upward kick and a sideways scatter. */
export function shake(w, strength = 1, rng = Math.random) {
  const s = Math.max(0.2, Math.min(2, strength));
  for (let i = 0; i < w.n; i++) {
    if (w.rest[i]) w.y[i] -= 0.02;
    w.rest[i] = 0;
    w.vy[i] = -(0.7 + rng() * 1.4) * s;
    w.vx[i] = (rng() - 0.5) * 1.6 * s;
  }
}

/** Dragging a finger through the glass: flakes near (px, py) pick up the pointer velocity. */
export function stir(w, px, py, pvx, pvy, radius = 0.32) {
  const r2 = radius * radius;
  let touched = 0;
  for (let i = 0; i < w.n; i++) {
    const dx = w.x[i] - px, dy = w.y[i] - py, d2 = dx * dx + dy * dy;
    if (d2 > r2) continue;
    const k = 1 - Math.sqrt(d2) / radius;
    w.rest[i] = 0;
    w.vx[i] += pvx * k * 0.6 + dx * k * 2;
    w.vy[i] += pvy * k * 0.6 + dy * k * 2 - 0.15 * k;
    clampSpeed(w, i);
    touched++;
  }
  return touched;
}

function clampSpeed(w, i) {
  const v = Math.hypot(w.vx[i], w.vy[i]);
  if (v > MAX_SPEED) { w.vx[i] *= MAX_SPEED / v; w.vy[i] *= MAX_SPEED / v; }
}

/** Advance the world by dt seconds. Returns how many flakes are still moving. */
export function step(w, dt, rng = Math.random) {
  const h = Math.min(dt, 0.05); // a long pause (tab switch) must not teleport flakes
  w.t += h;
  const damp = Math.exp(-DRAG * h);
  let moving = 0;
  for (let i = 0; i < w.active; i++) {
    if (w.rest[i]) continue;
    // gentle flutter so falling snow wanders
    w.vx[i] += Math.sin(w.t * 1.7 + w.phase[i] * 3) * 0.18 * h;
    w.vy[i] += GRAVITY * h;
    w.vx[i] *= damp; w.vy[i] *= damp;
    let x = w.x[i] + w.vx[i] * h, y = w.y[i] + w.vy[i] * h;
    const r = w.r[i];
    // glass wall
    const lim = 1 - r, d = Math.hypot(x, y);
    if (d > lim) {
      const nx = x / d, ny = y / d, vn = w.vx[i] * nx + w.vy[i] * ny;
      x = nx * lim; y = ny * lim;
      if (vn > 0) { w.vx[i] -= 1.5 * vn * nx; w.vy[i] -= 1.5 * vn * ny; }
    }
    // floor: settle
    const fy = floorY(x) - r * 0.5;
    if (y >= fy) {
      y = fy - rng() * 0.03;
      w.rest[i] = 1; w.vx[i] = w.vy[i] = 0;
    } else moving++;
    w.x[i] = x; w.y[i] = y;
  }
  return moving;
}

/** True when nothing is moving, so the loop may sleep. */
export function isCalm(w) {
  for (let i = 0; i < w.active; i++) if (!w.rest[i]) return false;
  return true;
}

/** Lower the active count (never below MIN_PARTICLES) when frames are slow. Returns the new count. */
export function degrade(w, factor = 0.8) {
  w.active = Math.max(Math.min(MIN_PARTICLES, w.n), Math.floor(w.active * factor));
  return w.active;
}

/** Phone shake detector. Pass a devicemotion-like event; returns the strength in m/s^2 (0 if unknown). */
export function shakeMagnitude(ev) {
  const a = ev && ev.acceleration;
  if (a && a.x != null && a.y != null && a.z != null) return Math.hypot(a.x, a.y, a.z);
  const g = ev && ev.accelerationIncludingGravity;
  if (g && g.x != null && g.y != null && g.z != null) return Math.abs(Math.hypot(g.x, g.y, g.z) - 9.81);
  return 0;
}
export const SHAKE_THRESHOLD = 12;
export const SHAKE_COOLDOWN_MS = 900;
