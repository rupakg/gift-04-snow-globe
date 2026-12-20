// Optional local browser check (not run in CI): drives headless Chrome over the DevTools protocol.
// Usage: node --experimental-websocket scripts/browser-check.mjs [screenshotDir]
// Serves this folder on a temporary port; checks layout at 320/375/414/768, drag and tap, keyboard,
// the share link round trip, tampered and XSS links, the paused loop (calm, hidden tab), the phone-shake
// button, reduced motion, and that every request stays on the same origin.
import http from "node:http";
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { spawn } from "node:child_process";

const CONFIG = JSON.parse(readFileSync("series-config.json", "utf8"));
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const shots = process.argv[2];
if (shots) mkdirSync(shots, { recursive: true });
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
const root = process.cwd();
const server = http.createServer((req, res) => {
  const p = normalize(decodeURIComponent(req.url.split("?")[0])).replace(/^(\.\.[/\\])+/, "");
  const file = join(root, p === "/" ? "index.html" : p);
  if (!file.startsWith(root) || !existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": MIME[extname(file)] || "application/octet-stream" }); res.end(readFileSync(file));
}).listen(0);
const port = server.address().port, BASE = `http://localhost:${port}/`;

const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=9334", "--no-first-run", "--user-data-dir=" + join(process.env.TMPDIR || "/tmp", "sg-chrome-" + Date.now()), "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let tab;
for (let i = 0; i < 50 && !tab; i++) { try { tab = (await (await fetch("http://localhost:9334/json")).json()).find((t) => t.type === "page"); } catch { await sleep(200); } }
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map(); const requests = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } else if (d.method === "Network.requestWillBeSent") requests.push(d.params.request.url); };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails)); return r.result.result.value; };
const open = async (url) => { await send("Page.navigate", { url: "about:blank" }); await sleep(100); await send("Page.navigate", { url }); await sleep(900); };
const size = (w, h = 800, mobile = w < 600) => send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 2, mobile });
const shot = async (name) => { if (!shots) return; await ev("window.scrollTo(0,0)"); await sleep(150); const r = await send("Page.captureScreenshot", { format: "png" }); writeFileSync(join(shots, name + ".png"), Buffer.from(r.result.data, "base64")); };
await send("Page.enable"); await send("Runtime.enable"); await send("Network.enable");
// count requestAnimationFrame calls so we can prove the loop sleeps
await send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__raf = 0; const r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => { window.__raf++; return r(cb); };` });

let fails = 0;
const check = (ok, msg) => { console.log((ok ? "ok   " : "FAIL ") + msg); if (!ok) fails++; };
const NOHSCROLL = `document.documentElement.scrollWidth <= window.innerWidth`;
const SMALLTAPS = `[...document.querySelectorAll("button:not([hidden]), a.btn, summary, input:not([type=radio]):not([hidden]), .tap-row")].filter(e => e.offsetParent && e.getBoundingClientRect().height < 43.5 && e.getBoundingClientRect().height > 0).map(e => e.id || e.className || e.tagName)`;
const PIX = `document.getElementById("globe").toDataURL()`;
const center = async () => ev(`(() => { const r = document.getElementById("globe").getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.4]; })()`);
const mouse = (type, x, y) => send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1 });
const settle = async (maxMs = 20000) => { const t0 = Date.now(); let a = await ev("window.__raf"); while (Date.now() - t0 < maxMs) { await sleep(1500); const b = await ev("window.__raf"); if (b === a) return Date.now() - t0; a = b; } return -1; };

// ---------- layout at four widths ----------
for (const w of [320, 375, 414, 768]) {
  await size(w); await open(BASE);
  check(await ev(NOHSCROLL), `${w}px: no horizontal scroll`);
  check((await ev(SMALLTAPS)).length === 0, `${w}px: tap targets >= 44px ${JSON.stringify(await ev(SMALLTAPS))}`);
  const dims = await ev(`(() => { const c = document.getElementById("globe"); return [c.clientWidth, c.clientHeight, c.width, c.height]; })()`);
  check(dims[0] >= 270 && Math.abs(dims[1] / dims[0] - 1.12) < 0.02 && dims[2] >= dims[0], `${w}px: canvas sized ${JSON.stringify(dims)}`);
  await sleep(1200); await shot(`globe-${w}`);
}

// ---------- shell: footer, badge, hub link ----------
await size(375); await open(BASE);
check(await ev(`document.querySelector(".site-footer").textContent.includes(${JSON.stringify(CONFIG.disclaimer)})`), "footer shows the disclaimer constant");
check(await ev(`!!document.querySelector(".site-footer a[href*='opensource.org']") && document.querySelector(".badge").textContent === "Gift 4" && [...document.querySelectorAll(".site-footer a")].some(a => a.textContent === "All the gifts")`), "footer: MIT link, 'Gift 4' badge, hub link");
check(await ev(`!!document.querySelector(".site-footer a[href='${CONFIG.author.url}']")`), "footer: author credit link");

// ---------- loop: hello shake, then it sleeps when calm ----------
await sleep(500);
const a1 = await ev(PIX); await sleep(500); const a2 = await ev(PIX);
check(a1 !== a2, "snow animates after the hello shake");
await shot("falling-375");
const calmAfter = await settle();
check(calmAfter > 0, `loop goes to sleep when the snow has settled (${calmAfter} ms)`);
const r1 = await ev("window.__raf"); await sleep(1500); check((await ev("window.__raf")) === r1, "no frames requested while calm");
const calmPix = await ev(PIX); await shot("calm-375");

// ---------- tap shakes ----------
let [cx, cy] = await center();
await mouse("mousePressed", cx, cy); await mouse("mouseReleased", cx, cy); await sleep(500);
check((await ev("window.__raf")) > r1, "tap on the globe wakes the loop (shake)");
check((await ev(PIX)) !== calmPix, "tap changes the picture");
await settle();

// ---------- drag stirs, without shaking everything ----------
const r2 = await ev("window.__raf");
await mouse("mousePressed", cx - 60, cy + 90);
for (let i = 1; i <= 10; i++) { await mouse("mouseMoved", cx - 60 + i * 12, cy + 90 - i * 3); await sleep(16); }
await mouse("mouseReleased", cx + 60, cy + 60); await sleep(400);
check((await ev("window.__raf")) > r2, "drag wakes the loop (stir)");
await settle();

// ---------- keyboard ----------
await ev(`document.getElementById("globe").focus()`);
const r3 = await ev("window.__raf");
await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 }); await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
await sleep(300);
check((await ev("window.__raf")) > r3, "Enter on the focused globe shakes it");
check(await ev(`document.activeElement === document.getElementById("globe")`), "globe takes keyboard focus");
check(await ev(`document.getElementById("globe").getAttribute("role") === "button" && document.getElementById("globe").tabIndex === 0`), "globe role=button, tabindex 0");
await settle();
const r4 = await ev("window.__raf");
await ev(`document.getElementById("shake-btn").click()`); await sleep(300);
check((await ev("window.__raf")) > r4, "Shake button shakes the globe");
await settle();

// ---------- hidden tab pauses the loop ----------
await ev(`document.getElementById("shake-btn").click()`); await sleep(300);
await ev(`Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange"))`);
await sleep(200); const h1 = await ev("window.__raf"); await sleep(800);
check((await ev("window.__raf")) === h1, "hidden tab: no frames requested");
await ev(`Object.defineProperty(document, "hidden", { configurable: true, get: () => false }); document.dispatchEvent(new Event("visibilitychange"))`);
await sleep(400); check((await ev("window.__raf")) > h1, "tab visible again: loop resumes");
await settle();

// ---------- message and share link ----------
await open(BASE);
await ev(`(() => { const m = document.getElementById("msg"); m.value = "Warm wishes, Ana \\u2744\\uFE0F"; m.dispatchEvent(new Event("input", { bubbles: true })); document.querySelector("input[name=scene][value='1']").click(); })()`);
const hash = await ev("location.hash");
check(/^#sg1=/.test(hash), `hash updates as you type (${hash})`);
check(await ev(`document.getElementById("plaque").textContent === "Warm wishes, Ana \\u2744\\uFE0F"`), "plaque shows the message");
await ev(`(() => { const m = document.getElementById("msg"); m.value = "x".repeat(75); m.dispatchEvent(new Event("input", { bubbles: true })); })()`);
check(await ev(`document.getElementById("plaque").textContent.length === 60 && document.getElementById("count").classList.contains("is-over")`), "over-long message is cut to 60 and flagged");
await ev(`(() => { const m = document.getElementById("msg"); m.value = "Warm wishes, Ana"; m.dispatchEvent(new Event("input", { bubbles: true })); })()`);
const link = BASE + (await ev("location.hash"));
await ev(`document.getElementById("share-btn").click()`); await sleep(400);
check(await ev(`!document.getElementById("share-fallback").hidden ? document.getElementById("share-fallback").value.includes("#sg1=") : true`), "share: copy fallback carries the #sg1 link");
await open(link);
check(await ev(`document.getElementById("plaque").textContent === "Warm wishes, Ana" && document.querySelector("input[name=scene]:checked").value === "1"`), "receiver: message and scene restored from the link");
check(await ev(`document.getElementById("maker").open === false`), "receiver: maker form collapsed");
await sleep(1200); await shot("receiver-375");
// skip link must not drop the hash
await ev(`document.querySelector(".skip-link").click()`); await sleep(200);
check(await ev(`location.hash.startsWith("#sg1=")`), "skip link keeps the globe link");

// ---------- tampered and XSS links ----------
await open(BASE + "#sg1=WzEsIkhpIiwyXQxx");
check(await ev(`document.getElementById("plaque").textContent === "Wishing you a calm, bright season"`), "tampered link falls back to the default globe");
const xss = '<img src=x onerror="window.__x=1">';
await open(BASE); await ev(`(() => { const m = document.getElementById("msg"); m.value = ${JSON.stringify(xss)}; m.dispatchEvent(new Event("input", { bubbles: true })); })()`);
const xl = BASE + (await ev("location.hash")); await open(xl); await sleep(300);
check(await ev(`document.getElementById("plaque").textContent === ${JSON.stringify(xss)} && !document.querySelector("#plaque img") && window.__x === undefined`), "markup in a message stays plain text");

// ---------- phone shake button (touch emulation) ----------
await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await size(390, 800, true); await open(BASE);
check(await ev(`!document.getElementById("motion-btn").hidden`), "touch device: phone-shake button shown");
await settle();
await ev(`document.getElementById("motion-btn").click()`); await sleep(300);
check(await ev(`document.getElementById("motion-btn").getAttribute("aria-pressed") === "true"`), "phone-shake turns on (no iOS prompt in Chrome)");
const m0 = await ev("window.__raf");
await ev(`(() => { const e = new Event("devicemotion"); e.acceleration = { x: 20, y: 5, z: 0 }; window.dispatchEvent(e); })()`); await sleep(300);
check((await ev("window.__raf")) > m0, "a strong devicemotion event shakes the globe");
await settle();
const m1 = await ev("window.__raf");
await ev(`(() => { const e = new Event("devicemotion"); e.acceleration = { x: 1, y: 1, z: 1 }; window.dispatchEvent(e); })()`); await sleep(300);
check((await ev("window.__raf")) === m1, "a gentle movement does not shake it");
await ev(`document.getElementById("motion-btn").click()`);
check(await ev(`document.getElementById("motion-btn").getAttribute("aria-pressed") === "false"`), "phone-shake can be turned off");
await send("Emulation.setTouchEmulationEnabled", { enabled: false });

// ---------- iOS-style permission: denied then granted ----------
await send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__perm = "denied"; if (window.DeviceMotionEvent) DeviceMotionEvent.requestPermission = () => Promise.resolve(window.__perm);` });
await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await size(390, 800, true); await open(BASE);
await ev(`document.getElementById("motion-btn").click()`); await sleep(300);
check(await ev(`document.getElementById("motion-btn").getAttribute("aria-pressed") === "false" && /not allowed/.test(document.getElementById("motion-status").textContent)`), "iOS-style permission denied: explains, drag and tap still work");
await ev(`window.__perm = "granted"; document.getElementById("motion-btn").click()`); await sleep(300);
check(await ev(`document.getElementById("motion-btn").getAttribute("aria-pressed") === "true"`), "iOS-style permission granted: phone shake on");
await send("Emulation.setTouchEmulationEnabled", { enabled: false });

// ---------- reduced motion ----------
await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
await size(375); await open(BASE);
await sleep(1500);
const rr = await ev("window.__raf");
const p1 = await ev(PIX); await sleep(1200);
check((await ev(PIX)) === p1 && (await ev("window.__raf")) === rr, "reduced motion: still picture, no frame loop");
check(await ev(`document.getAnimations().filter(a => a.playState === "running").length === 0`), "reduced motion: 0 running CSS/WAAPI animations");
[cx, cy] = await center();
await mouse("mousePressed", cx, cy); await mouse("mouseReleased", cx, cy); await sleep(400);
check((await ev(PIX)) !== p1 && (await ev("window.__raf")) === rr && (await ev(`document.getAnimations().length`)) === 0, "reduced motion: tap re-scatters the snow instantly, nothing animates");
check(await ev(`document.getElementById("motion-btn").hidden`), "reduced motion: phone-shake button hidden");
await shot("reduced-375");
await send("Emulation.setEmulatedMedia", { features: [] });

// ---------- same-origin only ----------
const foreign = requests.filter((u) => !u.startsWith(BASE) && !u.startsWith("about:") && !u.startsWith("data:"));
check(foreign.length === 0, `all requests stay on this origin ${JSON.stringify(foreign)}`);

console.log(fails ? `${fails} check(s) FAILED` : "all browser checks passed");
chrome.kill(); server.close(); process.exit(fails ? 1 : 0);
