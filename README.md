# Snow Globe (Gift 4)

Shake a snow globe, write one short line, and send it as a link. Part of the "Playing Santa: Gifts Unwrapped" series. Free, MIT licensed, provided as-is.

**Your message lives in the link.** Anyone who has the link can read it. Nothing is sent to or stored on a server, and there are no accounts, ads or tracking.

## Stack

Plain HTML, CSS and ES modules, drawn on a 2D `<canvas>`. No dependencies, no build step, no backend, no third-party scripts, no API keys, system fonts only. The globe (message and scene) is in the URL hash. Nothing is written to `localStorage`.

## Run it

```
python3 -m http.server 9004   # then open http://localhost:9004 (ES modules need http, not file://)
npm test                      # share link format, snow physics, shake detector, footer config (node:test, Node 20+)
npm run lint
npm run build                 # repo check: LICENSE, README, disclaimer, no third-party scripts, key scan
node --experimental-websocket scripts/browser-check.mjs [screenshotDir]   # optional: needs Google Chrome; layout at 320/375/414/768, drag, tap, keyboard, link round trip, reduced motion
```

## How it works

- **Drag** across the glass to stir the snow. **Tap** the globe (or press Enter or Space on it, or use the "Shake the globe" button) to shake it. This is the primary path and works everywhere.
- **Phone shake** is an optional extra. The "Shake with my phone" button shows only on touch devices. On iPhone and iPad it asks for motion access (Safari requires a tap to ask); if you say no, drag and tap still work. Nothing is read until you turn it on, and nothing is sent anywhere.
- **Share link**: `#sg1=<base64url( UTF-8 JSON [1, message, sceneIndex] )>`. Message is at most 60 characters (counted by code point), 3 scenes (pine trees, cottage, snowman), link under 400 characters. A damaged or edited link falls back to the default globe. Messages are shown as plain text only.
- **Particle cap**: at most 160 flakes (110 on screens under 480 px wide, 90 for the still reduced-motion view). If frames run slow the app drops to 50. The animation loop stops entirely when the snow has settled, when the tab is hidden and when the globe is scrolled off screen.
- **Reduced motion** (`prefers-reduced-motion: reduce`): the globe is a still snowy picture. Tap or the button re-scatters the flakes instantly; nothing animates and phone shake is hidden.
- Dragging on the globe does not scroll the page (so the stir works on a phone); scroll from the text or margins.

## Files

`link.js` link format (design comment at the top); `snow.js` physics (pure functions over typed arrays, shared by the browser and the tests); `art.js` canvas art (globe, scenes, base; static layers drawn once); `app.js` UI wiring; `styles.css`; `tests/`; `scripts/browser-check.mjs`.

## Open Graph

`og/og.png` is an original 1200 x 630 image (source `og/og.svg`, rendered with `rsvg-convert`). The OG tags in `index.html` still use the `REPLACE_ME` host; replace it once the Vercel URL exists, then check the preview on the unlisted URL before release.

## Attributions

All art (globe, scenes, base, favicon, OG image) is original and drawn in code. System fonts only. No third-party assets or code.

## Responsive checklist

Built mobile-first on the template base. Checked in headless Chrome at 320, 375, 414 and 768 px (no horizontal scroll, tap targets at least 44 px, canvas sized with devicePixelRatio, capped at 3x). Not yet checked on a real phone (needs author test).

## License

MIT, see `LICENSE`. Hosting: Vercel (`*.vercel.app`).
