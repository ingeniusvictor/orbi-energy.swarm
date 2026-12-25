import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const html = readFileSync(
  new URL("../index.html", import.meta.url),
  "utf8",
);

test("web document carries ORBI beta branding", () => {
  assert.match(
    html,
    /<title>ORBI Energy Swarm — Beta<\/title>/,
  );
  assert.doesNotMatch(html, /My Google AI Studio App/);
});

test("web document exposes product description and dark theme hint", () => {
  assert.match(html, /name="description"/);
  assert.match(html, /ORBI Energy Swarm/);
  assert.match(
    html,
    /name="theme-color" content="#020617"/,
  );
});

test("a shared link shows the game, and the picture it names exists", () => {
  const image = html.match(/property="og:image" content="https:\/\/[^/"]+\/([^"]+)"/);
  assert.ok(image, "og:image must be a whole address");
  const picture = readFileSync(new URL(`../public/${image[1]}`, import.meta.url));
  assert.ok(picture.length > 20_000 && picture.length < 300_000);
  assert.match(html, /property="og:title"/);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
});

test("something of the game is on screen before its code arrives", () => {
  assert.match(html, /<div id="root"><div id="orbi-dawn">/);
  assert.match(html, /<noscript>/);
  assert.match(html, /prefers-reduced-motion/);
});
