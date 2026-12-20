import test from "node:test";
import assert from "node:assert/strict";
import { createWorld, step, shake, stir, scatter, settleAll, isCalm, degrade, budget, floorY, shakeMagnitude, MAX_PARTICLES, MIN_PARTICLES, SHAKE_THRESHOLD } from "../snow.js";

// Small seeded generator (mulberry32) so runs are repeatable.
function seeded(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const inGlass = (w) => { for (let i = 0; i < w.n; i++) if (Math.hypot(w.x[i], w.y[i]) > 1.0001) return false; return true; };

test("particle cap: never more than MAX_PARTICLES, whatever is asked", () => {
  assert.equal(createWorld(10000).n, MAX_PARTICLES);
  assert.equal(createWorld(-5).n, 0);
  for (const w of [0, 320, 479, 480, 1920]) { const b = budget(w); assert.ok(b >= MIN_PARTICLES && b <= MAX_PARTICLES, `${w}: ${b}`); }
  assert.ok(budget(375) < budget(1024));
});

test("a new world is calm: everything rests inside the glass and on the floor", () => {
  const w = createWorld(120, seeded(1));
  assert.ok(isCalm(w) && inGlass(w));
  for (let i = 0; i < w.n; i++) assert.ok(w.y[i] <= floorY(w.x[i]));
});

test("shake wakes every flake, upward and sideways", () => {
  const w = createWorld(100, seeded(2));
  shake(w, 1, seeded(3));
  assert.ok(!isCalm(w));
  for (let i = 0; i < w.n; i++) assert.ok(w.vy[i] < 0 && w.rest[i] === 0);
});

test("after a shake the snow falls, stays in the glass, and settles within 30 s", () => {
  for (const seed of [1, 7, 42]) {
    const w = createWorld(160, seeded(seed)); const rng = seeded(seed + 100);
    shake(w, 2, rng);
    let t = 0, calmAt = null;
    for (; t < 30; t += 1 / 60) { step(w, 1 / 60, rng); assert.ok(inGlass(w), `escaped at ${t}`); if (calmAt === null && isCalm(w)) { calmAt = t; break; } }
    assert.ok(calmAt !== null, "never settled");
    assert.ok(calmAt > 1.5, `settled implausibly fast: ${calmAt}`);
    for (let i = 0; i < w.n; i++) assert.ok(w.y[i] <= floorY(w.x[i]) + 1e-6 && Number.isFinite(w.x[i]) && Number.isFinite(w.y[i]));
  }
});

test("a long pause (tab switch) is clamped and cannot teleport flakes out", () => {
  const w = createWorld(100, seeded(4)); shake(w, 2, seeded(5));
  step(w, 30, seeded(6));
  assert.ok(inGlass(w));
});

test("stir only moves flakes inside the radius", () => {
  const w = createWorld(160, seeded(8));
  const before = Array.from(w.rest);
  const n = stir(w, 0, 0.5, 1, 0, 0.2);
  let woke = 0, farWoke = 0;
  for (let i = 0; i < w.n; i++) { if (!w.rest[i]) { woke++; if (Math.hypot(w.x[i], w.y[i] - 0.5) > 0.2) farWoke++; } }
  assert.equal(woke, n); assert.equal(farWoke, 0); assert.ok(before.every((r) => r === 1));
  assert.equal(stir(w, 5, 5, 1, 1), 0);
});

test("stir speed is clamped", () => {
  const w = createWorld(50, seeded(9)); stir(w, 0, 0.5, 500, 500, 2);
  for (let i = 0; i < w.n; i++) assert.ok(Math.hypot(w.vx[i], w.vy[i]) <= 3.0001);
});

test("scatter (static reduced-motion view) puts flakes in the glass, in the air, not moving", () => {
  const w = createWorld(90, seeded(10)); scatter(w, seeded(11));
  assert.ok(inGlass(w));
  assert.ok(Array.from(w.vx).every((v) => v === 0));
  settleAll(w, seeded(12)); assert.ok(isCalm(w));
});

test("degrade lowers the active count but not below the minimum", () => {
  const w = createWorld(160, seeded(13));
  let prev = w.active; for (let i = 0; i < 20; i++) { const a = degrade(w); assert.ok(a <= prev); prev = a; }
  assert.equal(w.active, MIN_PARTICLES);
  assert.equal(degrade(createWorld(20)), 20); // tiny worlds are left alone
});

test("same seed, same snow (deterministic)", () => {
  const run = () => { const w = createWorld(60, seeded(21)); const r = seeded(22); shake(w, 1, r); for (let i = 0; i < 300; i++) step(w, 1 / 60, r); return Array.from(w.x).join(","); };
  assert.equal(run(), run());
});

test("shakeMagnitude: user acceleration, gravity fallback, missing data", () => {
  assert.equal(shakeMagnitude({ acceleration: { x: 3, y: 4, z: 0 } }), 5);
  assert.ok(Math.abs(shakeMagnitude({ acceleration: { x: null, y: null, z: null }, accelerationIncludingGravity: { x: 0, y: 9.81, z: 0 } })) < 1e-9);
  assert.ok(shakeMagnitude({ accelerationIncludingGravity: { x: 0, y: 25, z: 0 } }) > SHAKE_THRESHOLD);
  assert.equal(shakeMagnitude({}), 0); assert.equal(shakeMagnitude(null), 0);
});
