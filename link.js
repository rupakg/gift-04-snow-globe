// Share link format. Design first, UI second.
//
//   #sg1=<base64url( UTF-8 JSON [1, message, sceneIndex] )>
//
// The whole globe lives in the URL hash, so there is no server and nothing to leak: the
// hash is never sent to a host. The message is public text (anyone with the link can read it);
// it is NOT scrambled. Caps: message 60 characters (by code point), 5 scenes, link under 400 chars.
// A bad or edited link returns null and the page falls back to the default globe.

export const VERSION = 1;
export const PREFIX = "sg1=";
export const MAX_MESSAGE = 60;
export const MAX_HASH = 400;
export const SCENES = [
  { id: "pines", label: "Pine trees" },
  { id: "cottage", label: "Cottage" },
  { id: "snowman", label: "Snowman" },
  { id: "sleigh", label: "Santa's sleigh" },
  { id: "workshop", label: "Elf workshop" },
];

/** Count code points, not UTF-16 units, so an emoji counts as one. */
export const length = (s) => [...s].length;

/** Trim, collapse whitespace, drop control characters, cap at MAX_MESSAGE code points. */
export function cleanMessage(raw) {
  const s = String(raw ?? "").replace(/[\u0000-\u001F\u007F-\u009F]+/g, " ").replace(/\s+/g, " ").trim(); // \s also covers U+2028 and U+2029
  return [...s].slice(0, MAX_MESSAGE).join("");
}

export function toBase64Url(bytes) {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function fromBase64Url(text) {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) throw new Error("bad characters");
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4);
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** Build the hash (with leading #) for a message and scene index. */
export function encode(message, scene = 0) {
  const msg = cleanMessage(message);
  const sc = Number.isInteger(scene) && scene >= 0 && scene < SCENES.length ? scene : 0;
  const bytes = new TextEncoder().encode(JSON.stringify([VERSION, msg, sc]));
  return "#" + PREFIX + toBase64Url(bytes);
}

/** Parse a location hash. Returns { message, scene } or null if it is not a valid globe link. */
export function decode(hash) {
  try {
    const h = String(hash ?? "");
    if (h.length > MAX_HASH || !h.startsWith("#" + PREFIX)) return null;
    const bytes = fromBase64Url(h.slice(1 + PREFIX.length));
    const arr = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (!Array.isArray(arr) || arr.length !== 3 || arr[0] !== VERSION) return null;
    const [, message, scene] = arr;
    if (typeof message !== "string" || !Number.isInteger(scene) || scene < 0 || scene >= SCENES.length) return null;
    if (length(message) > MAX_MESSAGE) return null;
    return { message: cleanMessage(message), scene };
  } catch {
    return null;
  }
}
