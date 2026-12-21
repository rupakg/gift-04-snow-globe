// Snow Globe. Entry point: shell, share, then the globe.
// Primary path is drag (stir) and tap (shake). Phone-shake is an optional enhancement behind a button.
// Reduced motion: a still snowy globe; "shake" re-scatters the flakes instantly, nothing animates.
import config from "./series-config.js";
import { getGift, renderHeader, renderFooter, applyGiftTheme } from "./shell.js";
import { initShare } from "./share.js";
import { fitCanvas } from "./tokens/graphics.js";
import { encode, decode, cleanMessage, length, MAX_MESSAGE, SCENES } from "./link.js";
import { createWorld, step, shake, stir, scatter, settleAll, isCalm, degrade, budget, shakeMagnitude, SHAKE_THRESHOLD, SHAKE_COOLDOWN_MS } from "./snow.js";
import { ASPECT, buildLayers, drawFrame } from "./art.js";

const gift = getGift(document.documentElement.dataset.gift);
if (!gift) throw new Error("Set <html data-gift> to a gift number from series-config.json");
applyGiftTheme(gift);
renderHeader(document.getElementById("site-header"));
renderFooter(document.getElementById("site-footer"), gift);

const $ = (id) => document.getElementById(id);
const canvas = $("globe"), wrap = $("globe-wrap"), plaque = $("plaque"), msgInput = $("msg"), countEl = $("count");
const maker = $("maker"), shakeBtn = $("shake-btn"), motionBtn = $("motion-btn"), motionStatus = $("motion-status");
const DEFAULT_MESSAGE = msgInput.value;

// The template skip link is href="#main"; it would replace our #sg1 hash, so handle it here.
document.querySelector(".skip-link")?.addEventListener("click", (e) => { e.preventDefault(); $("main").focus(); });

// ---------- state ----------
const DEFAULT_SCENE = 3; // Santa's sleigh
const state = { message: DEFAULT_MESSAGE, scene: DEFAULT_SCENE, received: false };
const reducedQuery = matchMedia("(prefers-reduced-motion: reduce)");
const accent = () => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || gift.accent;

function applyLink() {
  const d = decode(location.hash);
  if (d) { state.message = d.message; state.scene = d.scene; state.received = true; }
  if (state.received) {
    msgInput.value = state.message;
    document.querySelector(`input[name=scene][value="${state.scene}"]`).checked = true;
    maker.open = false;
    $("maker-summary").textContent = "Make your own globe";
  }
}
function showMessage() {
  plaque.textContent = state.message;
  plaque.hidden = state.message === "";
  const scene = SCENES[state.scene].label.toLowerCase();
  canvas.setAttribute("aria-label", `Snow globe with ${scene}.${state.message ? " Message: " + state.message + "." : ""} Press Enter or Space to shake it.`);
}
function syncHash() {
  history.replaceState(null, "", encode(state.message, state.scene));
}

// ---------- canvas ----------
let ctx, layers, world, dpr = 1;
const ratio = () => Math.min(globalThis.devicePixelRatio || 1, 3);

function rebuild() {
  const cssW = canvas.clientWidth || 300;
  ctx = fitCanvas(canvas, ASPECT);
  dpr = ratio();
  layers = buildLayers(cssW, dpr, SCENES[state.scene].id, accent());
  const n = budget(cssW, reducedQuery.matches);
  if (!world || world.n !== n) { world = createWorld(n); if (reducedQuery.matches) scatter(world); }
  draw();
}
function draw() { if (ctx && layers) drawFrame(ctx, layers, world); }

// ---------- loop: runs only while something moves, the tab is visible and the globe is on screen ----------
let raf = 0, last = 0, onScreen = true, slow = 0, held = false;
const canRun = () => !document.hidden && onScreen && !reducedQuery.matches;
function wake() { if (!raf && canRun()) { last = 0; raf = requestAnimationFrame(frame); } }
function frame(now) {
  raf = 0;
  const raw = last ? (now - last) / 1000 : 1 / 60; last = now;
  if (raw > 0.034) { if (++slow >= 25) { degrade(world); slow = 0; } } else slow = Math.max(0, slow - 1);
  step(world, raw);
  draw();
  if (!isCalm(world) || held) raf = requestAnimationFrame(frame);
}
document.addEventListener("visibilitychange", () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else { draw(); wake(); } });
if ("IntersectionObserver" in window) new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen) wake(); else { cancelAnimationFrame(raf); raf = 0; } }).observe(canvas);

// ---------- shaking ----------
function wobble() {
  if (reducedQuery.matches || !wrap.animate) return;
  wrap.animate([
    { transform: "translateY(0) rotate(0deg)" }, { transform: "translateY(-10px) rotate(-3deg)", offset: 0.2 },
    { transform: "translateY(2px) rotate(2.5deg)", offset: 0.45 }, { transform: "translateY(-4px) rotate(-1.5deg)", offset: 0.7 },
    { transform: "translateY(0) rotate(0deg)" },
  ], { duration: 650, easing: "cubic-bezier(0.34, 1.2, 0.64, 1)" });
}
function doShake(strength = 1) {
  if (reducedQuery.matches) { scatter(world); draw(); return; } // still image, new arrangement
  shake(world, strength); wobble(); wake();
}

// ---------- pointer: drag stirs, tap shakes ----------
let ptr = null;
const toGlobe = (e) => { const r = canvas.getBoundingClientRect(), g = layers.geometry, k = g.w / r.width; return { x: ((e.clientX - r.left) * k - g.cx) / g.R, y: ((e.clientY - r.top) * k - g.cy) / g.R, px: (e.clientX - r.left) * k, py: (e.clientY - r.top) * k }; };
canvas.addEventListener("pointerdown", (e) => {
  canvas.setPointerCapture(e.pointerId);
  const p = toGlobe(e); ptr = { id: e.pointerId, gx: p.x, gy: p.y, t: e.timeStamp, x0: e.clientX, y0: e.clientY, t0: e.timeStamp, travel: 0 };
  held = true; wake();
});
canvas.addEventListener("pointermove", (e) => {
  if (!ptr || e.pointerId !== ptr.id) return;
  const p = toGlobe(e), dt = Math.max(8, e.timeStamp - ptr.t) / 1000;
  ptr.travel = Math.max(ptr.travel, Math.hypot(e.clientX - ptr.x0, e.clientY - ptr.y0));
  if (!reducedQuery.matches) stir(world, p.x, p.y, Math.max(-6, Math.min(6, (p.x - ptr.gx) / dt)), Math.max(-6, Math.min(6, (p.y - ptr.gy) / dt)));
  ptr.gx = p.x; ptr.gy = p.y; ptr.t = e.timeStamp; wake();
});
const endPtr = (e) => {
  if (!ptr || e.pointerId !== ptr.id) return;
  const tap = e.type === "pointerup" && ptr.travel < 10 && e.timeStamp - ptr.t0 < 500;
  ptr = null; held = false;
  if (tap) doShake(1);
};
canvas.addEventListener("pointerup", endPtr);
canvas.addEventListener("pointercancel", endPtr);
canvas.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); doShake(1); } });
shakeBtn.addEventListener("click", () => doShake(1.2));

// ---------- phone shake (enhancement, off until the user turns it on) ----------
let motionOn = false, lastShake = 0;
const onMotion = (ev) => {
  const mag = shakeMagnitude(ev), now = Date.now();
  if (mag >= SHAKE_THRESHOLD && now - lastShake > SHAKE_COOLDOWN_MS) { lastShake = now; doShake(Math.min(2, mag / 14)); }
};
function setMotion(on, msg = "") {
  motionOn = on;
  motionBtn.setAttribute("aria-pressed", String(on));
  motionBtn.textContent = on ? "Phone shake is on" : "Shake with my phone";
  motionStatus.textContent = msg;
  window[on ? "addEventListener" : "removeEventListener"]("devicemotion", onMotion);
}
motionBtn.addEventListener("click", async () => {
  if (motionOn) { setMotion(false, "Phone shake is off."); return; }
  try {
    if (typeof DeviceMotionEvent.requestPermission === "function") { // iOS: must be asked from a tap
      const res = await DeviceMotionEvent.requestPermission();
      if (res !== "granted") { setMotion(false, "Motion access was not allowed. Dragging and tapping still work."); return; }
    }
    setMotion(true, "Phone shake is on. Give your phone a shake.");
  } catch {
    setMotion(false, "Phone shake is not available here. Dragging and tapping still work.");
  }
});
function syncMotionButton() {
  const can = "DeviceMotionEvent" in window && matchMedia("(pointer: coarse)").matches && !reducedQuery.matches;
  motionBtn.hidden = !can;
  if (!can && motionOn) setMotion(false);
}

// ---------- creator form ----------
function readForm() {
  const raw = msgInput.value, over = length(raw.trim()) - MAX_MESSAGE;
  state.message = cleanMessage(raw);
  state.scene = Number(document.querySelector("input[name=scene]:checked").value);
  countEl.textContent = over > 0 ? `${over} too many. The end will be cut off.` : `${length(state.message)} of ${MAX_MESSAGE} characters`;
  countEl.classList.toggle("is-over", over > 0);
}
let lastScene = state.scene;
function onForm() {
  readForm(); showMessage(); syncHash();
  if (state.scene !== lastScene) { lastScene = state.scene; rebuild(); doShake(0.8); }
}
msgInput.addEventListener("input", onForm);
document.querySelectorAll("input[name=scene]").forEach((r) => r.addEventListener("change", onForm));

// Our own listener runs first, so the hash is current before the template share handler reads location.href.
$("share-btn").addEventListener("click", () => { readForm(); syncHash(); });
initShare({ button: $("share-btn"), status: $("share-status"), fallbackInput: $("share-fallback"), title: `${gift.name} | ${config.seriesName}` });

addEventListener("hashchange", () => { state.received = false; applyLink(); lastScene = state.scene; showMessage(); rebuild(); doShake(1); });
reducedQuery.addEventListener("change", () => { syncMotionButton(); world = null; rebuild(); if (!reducedQuery.matches) doShake(1); });
new ResizeObserver(() => { if (canvas.clientWidth && Math.abs(canvas.clientWidth * ratio() - canvas.width) > 1) { rebuild(); wake(); } }).observe(canvas);

// ---------- start ----------
applyLink(); readForm(); lastScene = state.scene; showMessage(); syncMotionButton();
rebuild();
if (!reducedQuery.matches) setTimeout(() => doShake(1), 350); // a hello shake on arrival
