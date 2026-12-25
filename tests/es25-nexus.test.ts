import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import test from "node:test";
import { FORGED_ART_FILES } from "../src/game/forgedArt";
import {
  comeHome, createNexus, freshLights, NEXUS_ENERGIES, NEXUS_WAYS, nexusLights, nextLight, parseNexus, type NexusFacts, type PlaceId,
} from "../src/game/nexus";
import { PLACE_LIGHT } from "../src/game/nexusArt";
import { projectNexus } from "../src/game/nexusLayout";
import { EnemyType } from "../src/game/types";
import type { Voyage } from "../src/game/voyage";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const facts = (over: Partial<NexusFacts> = {}): NexusFacts =>
  ({ runs: 0, bestSector: 1, puzzles: 0, findings: 0, plants: 0, devourer: false, summit: false, beaten: {}, book: createNexus(), ...over });
const voyage = { n: 1, back: [], lost: [], bosses: [], traits: [], rescued: [], purified: [], gone: [], missions: 0, outcome: "WON", pacts: [], debt: null } as unknown as Voyage;
const full = (): NexusFacts => {
  const book = createNexus();
  comeHome(book, voyage, NEXUS_ENERGIES.map((energy) => ({ energy, level: 5, trait: "HUNTER" as const, count: 30 })));
  return facts({ book, runs: 9, bestSector: 12, puzzles: 20, findings: 40, plants: 12, devourer: true, summit: true,
    beaten: { [EnemyType.BOSS_ARCHON]: 1, [EnemyType.BOSS_OMEGA]: 1, [EnemyType.BOSS_SOLFERNAX]: 1 } });
};

test("the station starts dark and every light can be lit", () => {
  const dark = nexusLights(facts()), lit = nexusLights(full());
  assert.equal(dark.length, 20);
  assert.equal(new Set(dark.map(({ id }) => id)).size, 20);
  assert.ok(dark.every((light) => !light.lit) && lit.every((light) => light.lit));
  assert.equal(nextLight(dark)?.id, "FLY", "first the reactor, whatever else is closer");
  assert.equal(nextLight(lit), null);
  for (const { name, how } of dark) assert.ok(name.es && name.en && how.es !== how.en && how.es.length < 60);
});

test("the next goal is the place that is closest, and then the lamps", () => {
  assert.equal(nextLight(nexusLights(facts({ runs: 1, bestSector: 4 })))?.id, "HANGAR");
  assert.equal(nextLight(nexusLights(facts({ runs: 1, bestSector: 5, findings: 9 })))?.id, "CODEX");
  const almost = full();
  almost.book.residents = almost.book.residents.slice(0, 8);
  assert.equal(nextLight(nexusLights(almost))?.id, `ORBI/${NEXUS_ENERGIES[8]}`);
});

test("a light is celebrated once", () => {
  const { book } = facts(), lights = nexusLights(facts({ runs: 1, book }));
  assert.deepEqual(freshLights(book, lights).map(({ id }) => id), ["FLY"]);
  book.seen = ["FLY"];
  assert.deepEqual(freshLights(book, lights), []);
});

test("there is one place for each energy, and the better story stays", () => {
  const book = createNexus();
  comeHome(book, voyage, [{ energy: "HYDRO", level: 4, trait: null, count: 0 }]);
  comeHome(book, voyage, [{ energy: "HYDRO", level: 2, trait: "GUARDIAN", count: 7 }, { energy: "GAIA" as never, level: 8, trait: null, count: 0 }]);
  comeHome(book, voyage, [{ energy: "HYDRO", level: 3, trait: null, count: 0 }]);
  assert.deepEqual(book.residents, [{ energy: "HYDRO", level: 4, trait: "GUARDIAN", count: 7, voyages: 3 }]);
  assert.equal(book.voyages, 3);
});

test("a broken save is an empty home, never a crash", () => {
  for (const raw of [null, "", "{", "null", "[]", "7", '{"version":2}', '{"version":1,"residents":7,"last":{"back":1},"spoken":{},"seen":4,"way":"MOON"}']) {
    const book = parseNexus(raw);
    assert.deepEqual(book, createNexus(), String(raw));
  }
  const mixed = parseNexus(JSON.stringify({ version: 1, voyages: 4.9, way: "PYRA", seen: ["FLY", 3],
    residents: [{ energy: "FOTON", level: 99, trait: "KING", count: -4, voyages: 0 }, { energy: "FOTON" }, { energy: "GAIA" }, null] }));
  assert.equal(mixed.voyages, 4);
  assert.equal(mixed.way, "PYRA");
  assert.deepEqual(mixed.seen, ["FLY"]);
  assert.deepEqual(mixed.residents, [{ energy: "FOTON", level: 8, trait: null, count: 0, voyages: 1 }]);
  const whole = full().book;
  assert.deepEqual(parseNexus(JSON.stringify(whole)), whole);
});

const WINDOWS = [[393, 852], [360, 640], [320, 568], [412, 915], [430, 932], [820, 1180], [844, 390], [667, 375], [568, 320], [915, 412], [1180, 820], [1024, 768], [1440, 900], [1920, 1080], [2560, 1080]] as const;
/** The part of the drawing that is the place itself, and that a finger looks for. */
const body = (id: PlaceId, { x, y, size }: { x: number; y: number; size: number }) => {
  const w = size * (id === "FLY" ? .50 : .80), h = size * (id === "FLY" ? .74 : .80);
  return { left: x - w / 2, right: x + w / 2, top: y - h / 2, bottom: y + h / 2, w, h };
};
test("every place fits in the window, is easy to touch, and never sits on another one", () => {
  for (const [width, height] of WINDOWS) {
    const { places, stage, orbit } = projectNexus(width, height), at = `${width}x${height}`;
    const list = (Object.keys(places) as PlaceId[]).map((id) => ({ id, ...body(id, places[id]) }));
    for (const { id, left, right, top, bottom, w, h } of list) {
      assert.ok(left >= -width * .02 && right <= width * 1.02 && top >= -2 && bottom <= height, `${id} out at ${at}`);
      assert.ok(w >= 44 && h >= 44, `${id} is ${Math.round(w)}x${Math.round(h)} at ${at}`);
    }
    for (const a of list) for (const b of list) if (a.id < b.id) {
      const over = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
      assert.ok(over <= Math.min(a.w * a.h, b.w * b.h) * .24, `${a.id} over ${b.id} at ${at}`);
      // The centre of each one always answers for itself.
      assert.ok(!(a.left < places[b.id].x && places[b.id].x < a.right && a.top < places[b.id].y && places[b.id].y < a.bottom), `${a.id} covers ${b.id} at ${at}`);
    }
    // The words begin under whoever speaks, and nobody floats off the screen.
    assert.ok(stage.energy.y + stage.energy.size * .35 < height - (width < height ? 90 : 52), `ENERGY over the button at ${at}`);
    assert.ok(orbit.x - orbit.rx >= 0 && orbit.x + orbit.rx <= width, at);
    assert.deepEqual(projectNexus(width, height), projectNexus(width, height));
  }
});

test("playing again takes two touches: enter and fly", () => {
  const start = read("src/components/StartScreen.tsx"), menu = read("src/components/PremiumNativeNavigation.tsx"), scene = read("src/components/NexusScene.tsx");
  assert.match(scene, /data-testid="orbi-nexus-fly" onClick=\{\(\) => onFly\(book\.way\)\}/);
  assert.match(menu, /onFly\(way === "INFINITE" && !hasInfiniteRecord \? "CAMPAIGN" : way\)/, "never into a locked door");
  assert.match(start, /entered \? "HUB" : "WELCOME"/, "coming back from a run is coming home");
  for (const way of NEXUS_WAYS) assert.match(start, new RegExp(`\\b${way}: onStart`), way);
  // Every mode goes through the same door, so the Nexus always remembers the last one.
  assert.equal(start.match(/=> fly\("/g)?.length, NEXUS_WAYS.length);
});

test("the seven places keep their doors and say what they are without colour", () => {
  const menu = read("src/components/PremiumNativeNavigation.tsx"), scene = read("src/components/NexusScene.tsx");
  for (const place of Object.keys(PLACE_LIGHT)) assert.match(menu, new RegExp(`place: "${place}"`), place);
  assert.match(scene, /aria-label=\{`\$\{place\.name\}\. \$\{place\.hint\}/);
  assert.match(scene, /es \? "Apagado" : "Dark"/);
  assert.match(scene, /width: spot\.size \* \(heart \? \.50 : \.80\), height: spot\.size \* \(heart \? \.74 : \.80\)/, "the same boxes this file measures");
  assert.match(scene, /prefers-reduced-motion: reduce/);
  assert.match(scene, /FRAME_MS = 1000 \/ 30/);
  assert.match(scene, /document\.hidden/);
});

test("home is light: two pictures, asked for when the game opens", () => {
  let bytes = 0;
  for (const id of ["nexusOff", "nexusOn"] as const) {
    const url = new URL(`../public/${FORGED_ART_FILES[id]}`, import.meta.url);
    assert.ok(existsSync(url));
    bytes += statSync(url).size;
  }
  assert.ok(bytes < 400 * 1024, `${bytes}`);
  assert.match(read("src/components/StartScreen.tsx"), /prewarmNexus\(\)/);
  assert.match(read("src/game/EnergySwarmGame.tsx"), /clearBestiary\(\);\s*clearNexus\(\);/, "starting from scratch turns it off");
});
