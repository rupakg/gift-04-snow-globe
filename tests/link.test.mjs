import test from "node:test";
import assert from "node:assert/strict";
import { encode, decode, cleanMessage, MAX_MESSAGE, MAX_HASH, SCENES, length } from "../link.js";

// Hand-computed vector: JSON [1,"Hi",2] = 5b312c2248 69222c325d -> base64url "WzEsIkhpIiwyXQ"
test("known vector", () => {
  assert.equal(encode("Hi", 2), "#sg1=WzEsIkhpIiwyXQ");
  assert.deepEqual(decode("#sg1=WzEsIkhpIiwyXQ"), { message: "Hi", scene: 2 });
});

test("scenes 3 and 4 (sleigh, workshop) have stable indexes and a known vector", () => {
  assert.equal(SCENES[3].id, "sleigh"); assert.equal(SCENES[4].id, "workshop"); assert.equal(SCENES.length, 5);
  assert.equal(encode("Hi", 4), "#sg1=WzEsIkhpIiw0XQ"); assert.deepEqual(decode("#sg1=WzEsIkhpIiwzXQ"), { message: "Hi", scene: 3 });
});

test("round trip: plain, accents, emoji, CJK, quotes", () => {
  for (const m of ["Happy holidays", "Joyeux Noël, café", "Season's greetings \"friend\"", "雪の夜 ❄️🎄", "", "a"]) {
    for (let s = 0; s < SCENES.length; s++) assert.deepEqual(decode(encode(m, s)), { message: cleanMessage(m), scene: s });
  }
});

test("message is capped at 60 code points and emoji count once", () => {
  const long = "x".repeat(100);
  assert.equal(length(cleanMessage(long)), MAX_MESSAGE);
  const emoji = "❄️".repeat(70); // each is 2 code points (snowflake + variation selector)
  assert.equal(length(cleanMessage(emoji)), MAX_MESSAGE);
  assert.equal(length(cleanMessage("🎄".repeat(80))), MAX_MESSAGE);
});

test("worst case link stays under the hash cap", () => {
  const worst = encode("🎄".repeat(100), 2); // 60 four-byte emoji
  assert.ok(worst.length <= MAX_HASH, `${worst.length} chars`);
  assert.equal(length(decode(worst).message), 60);
});

test("cleaning: control chars, whitespace, newlines", () => {
  assert.equal(cleanMessage("  a\n\nb\t c\u0007d  "), "a b c d");
  assert.equal(cleanMessage(null), "");
});

test("bad links return null", () => {
  const bad = ["", "#", "#sg1=", "#sg2=WzEsIkhpIiwyXQ", "#sg1=!!!", "#sg1=WzEsIkhpIiwyXQ==", "#sg1=WzEsIkhpIiwyXQx", "#advent=1",
    "#sg1=" + "A".repeat(500), null, undefined,
    encode("Hi", 1).replace("#sg1=", "#sg1=Z")];
  for (const b of bad) assert.equal(decode(b), null, String(b));
  // valid base64 but wrong shape: scene 9, version 2, message too long, message a number
  const mk = (arr) => "#sg1=" + Buffer.from(JSON.stringify(arr)).toString("base64url");
  for (const arr of [[1, "Hi", 9], [2, "Hi", 0], [1, 5, 0], [1, "x".repeat(61), 0], [1, "Hi"], [1, "Hi", 1.5], "str", {}]) assert.equal(decode(mk(arr)), null, JSON.stringify(arr));
  assert.equal(decode("#sg1=" + Buffer.from([0xff, 0xfe]).toString("base64url")), null);
});

test("markup in a message is kept as plain text (the UI uses textContent)", () => {
  const m = '<img src=x onerror="alert(1)">';
  assert.equal(decode(encode(m, 0)).message, m);
});

test("bad scene falls back to 0 when encoding", () => {
  assert.equal(decode(encode("x", 7)).scene, 0);
  assert.equal(decode(encode("x", -1)).scene, 0);
});
