import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { UniverseFacts, UniverseMark, UniversePanel } from "../src/components/UniversePanel";
import { ANOMALIES } from "../src/game/anomalies";
import { FORGED_ART_FILES } from "../src/game/forgedArt";
import { getInfiniteWorld } from "../src/game/infiniteWorldDirector";
import { composeShareText, linkTo } from "../src/game/shareCard";
import { composeStep, degreeToMidi, scoreOf, stepSeconds, tuneScore, WORLD_SCORES } from "../src/game/swarmScore";
import {
  bossIn, codeInAddress, codeOf, COSMIC_LAWS, createJourney, createUniverse, depthIn, loadLandfalls, nativeIn, readCode, saveLandfall, tidyCode, universeAt, universeFromCode, UNIVERSE_SPAN, visitAt, worldIn,
} from "../src/game/universe";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const seeds = Array.from({ length: 1_000 }, (_, index) => Math.imul(index + 1, 2_654_435_761) >>> 2);

test("a thousand codes: each one is always the same universe, and no two are alike", () => {
  const codes = new Set<string>(), whole = new Set<string>();
  for (const seed of seeds) {
    const universe = createUniverse(seed), { code } = universe;
    assert.match(code, /^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/, "nothing that can be mistaken when copied by hand");
    assert.equal(readCode(code), universe.seed);
    assert.deepEqual(universeFromCode(code), universe);
    // However it is typed: small letters, spaces, a missing dash, and letters that look like numbers.
    for (const typed of [code.toLowerCase(), code.replace("-", ""), ` ${code.replace("-", " ")} `, code.replace(/0/g, "o").replace(/1/g, "l")]) assert.deepEqual(universeFromCode(typed), universe);
    codes.add(code);
    whole.add(JSON.stringify([universe.name, universe.law.id, universe.anomaly.id, universe.family, universe.guest, universe.color, universe.sky, universe.song]));
  }
  assert.equal(codes.size, 1_000);
  assert.ok(whole.size > 995, `${whole.size} different ones`);
});

test("a wrong code is only a wrong code", () => {
  let passed = 0;
  for (const seed of seeds) {
    const code = codeOf(seed), at = seed % 9, place = at === 4 ? 5 : at, letter = code[place] === "7" ? "3" : "7";
    if (readCode(code.slice(0, place) + letter + code.slice(place + 1)) !== null) passed += 1;
  }
  assert.ok(passed <= 5, `${passed} of a thousand slips of one letter would have gone unseen`);
  for (const odd of ["", " ", "HOLA", "----", "12345678901234567890".repeat(9), "ñandú-ab", "<script>", "0000-0000 0", null, undefined, 42, {}, [], NaN]) assert.doesNotThrow(() => readCode(odd));
  for (const odd of ["", "HOLA", "<script>", null, undefined, 42, {}]) assert.equal(universeFromCode(odd), null);
  assert.equal(tidyCode("abcd-efgh-jkmn").length, 8);
});

test("every universe is complete, and its rules can live together", () => {
  const count = <T,>(items: readonly T[]) => new Set(items).size, all = seeds.map(createUniverse);
  assert.equal(count(all.map(({ law }) => law.id)), COSMIC_LAWS.length);
  assert.ok(count(all.map(({ anomaly }) => anomaly.id)) >= 8);
  assert.equal(count(all.map(({ family }) => family)), 3);
  assert.equal(count(all.map(({ color }) => color)), 12);
  assert.equal(count(all.map(({ sky }) => sky)), 10);
  const ground = { ASTERIA: "GRAVITY", FERRUM: "CONVEYOR", PYRA: "HEAT" } as Record<string, string>;
  const lawOf = (family: string) => ground[Object.keys(ground).find((name) => family.toUpperCase().includes(name))!];
  for (const universe of all) {
    assert.notEqual(universe.family, universe.guest);
    for (const family of [universe.family, universe.guest]) assert.ok(!(universe.anomaly.avoids as readonly string[]).includes(lawOf(family)), `${universe.code}: ${universe.anomaly.id} in ${family}`);
    assert.ok(universe.name.length >= 4 && universe.name.length <= 14, universe.name);
    assert.doesNotMatch(universe.name, /PUT|MIERD|CACA|CULO|PENE|TETA|NAZI|COJON|PEDO|VERGA|PIJA|FUCK|SHIT|CUNT|ANAL|RAPE/i, universe.name);
    assert.equal(universe.song.scale.length, 7);
    for (const { cell, x, y } of universe.bodies) assert.ok(cell >= 0 && cell < 6 && x > 0 && x < 1 && y > 0 && y < 1, "a world that the sheet has");
    assert.ok(universe.song.bpm >= 90 && universe.song.bpm <= 135);
    assert.ok(existsSync(new URL(`../public/${FORGED_ART_FILES[universe.sky]}`, import.meta.url)));
  }
  for (const law of COSMIC_LAWS) {
    // Each law gives something and takes something: none is only a gift nor only a punishment.
    const gives = law.damage > 1 || law.hurt < 1 || law.dash > 1 || law.bounty > 0 || law.sip > 0 || law.foeHealth < 1 || law.pilotSpeed > 1;
    const takes = law.damage < 1 || law.hurt > 1 || law.foeHealth > 1 || law.foeSpeed > 1;
    assert.ok(gives && takes, law.id);
    assert.ok(law.rule.es.length < 90 && law.rule.en.length < 90, law.rule.es);
  }
});

test("an ordinary run finds the known worlds first, and a universe every ten sectors after them", () => {
  const usual = createJourney("orbi-run-1"), guided = createJourney("orbi-run-1", codeOf(77));
  for (let sector = 11; sector <= 20; sector += 1) {
    assert.equal(universeAt(usual, sector), null, "the first ten are the ones of always");
    assert.equal(universeAt(guided, sector)?.code, codeOf(77));
  }
  assert.equal(getInfiniteWorld(11), getInfiniteWorld(12));
  for (const journey of [usual, guided]) for (let sector = 21; sector <= 70; sector += 1) {
    const here = universeAt(journey, sector)!;
    assert.deepEqual(here, universeAt(journey, sector - (sector - 21) % 10));
    if (depthIn(sector) === 1) assert.notEqual(here.code, universeAt(journey, sector - 1)?.code);
    assert.ok([here.family, here.guest].includes(worldIn(here, sector)));
    assert.equal(visitAt(here, sector), [3, 6, 9].includes(depthIn(sector)) ? here.anomaly.id : null);
    const natives = Array.from({ length: 40 }, (_, ordinal) => nativeIn(here, sector, ordinal));
    assert.equal(natives.filter((one) => one === worldIn(here, sector)).length, 30);
    if (sector % 25 === 0) assert.equal(bossIn(here, sector), null, "the Devourer keeps its sectors");
  }
  assert.notEqual(universeAt(createJourney("orbi-run-2"), 21)?.code, universeAt(usual, 21)?.code);
  assert.equal(createJourney("x", "nonsense").origin, null);
  assert.ok(ANOMALIES.length > 0);
});

test("its song is its own, and everything goes back to normal afterwards", () => {
  const usual = scoreOf("FERRUM"), before = stepSeconds("FERRUM", "BOSS");
  tuneScore(createUniverse(5).song);
  assert.equal(scoreOf("FERRUM").bpm, createUniverse(5).song.bpm);
  assert.equal(scoreOf("FERRUM").kick, usual.kick, "the drums of the world stay");
  for (let step = 0; step < 128; step += 1) for (const { midi } of composeStep("FERRUM", "BOSS", { FOTON: 5, HYDRO: 3, QUANTUM: 2 }, step)) assert.ok(midi > 10 && midi < 120, `${midi}`);
  assert.ok(Number.isFinite(degreeToMidi(scoreOf("PYRA"), 9, 1)));
  tuneScore(null);
  assert.equal(scoreOf("FERRUM"), WORLD_SCORES.FERRUM);
  assert.equal(stepSeconds("FERRUM", "BOSS"), before);
});

test("the places visited are remembered, and rubbish in the memory is ignored", () => {
  const stored = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => stored.set(key, value) };
  assert.deepEqual(loadLandfalls(), []);
  for (let index = 0; index < 20; index += 1) saveLandfall(codeOf(index * 7_919), 2);
  assert.equal(loadLandfalls().length, 12);
  saveLandfall(codeOf(19 * 7_919), 9);
  saveLandfall(codeOf(19 * 7_919), 4);
  assert.deepEqual(loadLandfalls()[0], { code: codeOf(19 * 7_919), depth: 9 });
  for (const bad of ["{", "7", "[null,{\"code\":\"HOLA\",\"depth\":3},{\"code\":7}]"]) { stored.set("orbi_energy_swarm_universes_v1", bad); assert.deepEqual(loadLandfalls(), []); }
});

test("a link brings a friend to the same place", () => {
  const code = codeOf(123_456), link = linkTo(code);
  assert.equal(codeInAddress(new URL(link).search), code);
  assert.equal(codeInAddress("?u=nothing"), null);
  assert.equal(codeInAddress("?ferrum=1"), null);
  assert.equal(codeInAddress("%%%"), null);
  const run = { victory: false, newRecord: false, score: 4_200, sector: 23, worldName: "X", formation: "LINE", formationName: "", missions: 0, backdrop: [], swarm: [], universe: { name: "VELORA", code } } as never;
  assert.match(composeShareText(run, "es"), new RegExp(`VELORA.*sector 23.*${code}`));
  assert.match(composeShareText(run, "en"), new RegExp(`VELORA.*sector 23.*${code}`));
});

test("the panel speaks both languages, and says no with words and not only with colour", () => {
  const code = codeOf(4_242), universe = universeFromCode(code)!;
  for (const language of ["es", "en"] as const) {
    const es = language === "es", panel = (invited: string | null) => renderToStaticMarkup(createElement(UniversePanel, { language, invited, onFly: () => {}, onClose: () => {} }));
    const html = panel(code);
    assert.match(html, new RegExp(`value="${code}"`));
    assert.match(html, new RegExp(universe.name));
    assert.match(html, es ? /Coordenadas de universo/ : /Universe coordinates/);
    const bad = panel(`${code.slice(0, 8)}${code[8] === "7" ? "3" : "7"}`);
    assert.match(bad, es ? /Ningún universo tiene ese código/ : /No universe has that code/);
    assert.match(bad, /aria-invalid="true"/);
    assert.match(bad, /data-testid="orbi-universe-fly" disabled=""/);
    assert.match(renderToStaticMarkup(createElement(UniverseFacts, { universe, language })), new RegExp(universe.law.name[language]));
    assert.match(renderToStaticMarkup(createElement(UniverseMark, { name: universe.name, code, language })), es ? /Copiar enlace/ : /Copy link/);
  }
});

test("an invited newcomer flies at once, under the right sky and with one voice at a time", () => {
  const engine = read("src/game/EnergySwarmGame.tsx"), start = engine.slice(engine.indexOf("const beginDirectInfiniteRun"), engine.indexOf("// --- WORLDS WITH RULES OF THEIR OWN"));
  // The opening of the Campaign would hold the first sector of a universe; it is not marked as seen.
  assert.match(start, /firstNightRef\.current = null;/);
  assert.doesNotMatch(start, /rememberFirstNight/);
  assert.match(engine, /!isPhotoMode && realmBannerMsRef\.current <= 0\) \{\s*drawLawTamingHint\(/);
  assert.match(read("src/components/UniversePanel.tsx"), /prewarmForgedArt\(\[sky\.sky, "planets"\]\)/);
});

test("the keys act on what is true now: the powers on the screen, the searches left and the sound", () => {
  const engine = read("src/game/EnergySwarmGame.tsx"), from = engine.indexOf("// --- KEY LISTENER LISTENERS ---");
  const listens = engine.slice(from, engine.indexOf("]);", from));
  assert.match(listens, /selectUpgradeByIndex\(0\)/);
  const watched = listens.slice(listens.lastIndexOf("}, ["));
  for (const name of ["upgradeChoices", "rerollsRemaining", "audioMuted", "stats.qualityPreset"]) assert.ok(watched.includes(name), `the listener goes stale without ${name}`);
});

test("the engine bends each thing in one place, and nothing outside the Infinite", () => {
  const engine = read("src/game/EnergySwarmGame.tsx");
  assert.match(engine, /const universeNow = \(\): Universe \| null => runtimeProgressionRef\.current\.mode === "INFINITE" \? journeyRef\.current\?\.universe \?\? null : null;/);
  assert.match(engine, /if \(readCode\(code\) === null\) return;/, "a bad code never starts a run");
  assert.equal(engine.match(/universeNow\(\)\?\.law\.damage/g)?.length, 1);
  assert.equal(engine.match(/universeNow\(\)\?\.law\.hurt/g)?.length, 1);
  assert.match(engine, /journeyRef\.current = null;\s*tuneScore\(null\);/, "every run begins with the usual rules and the usual song");
  assert.doesNotMatch(read("src/game/universe.ts").replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ""), /Math\.random|document\.|fetch\(/);
  assert.equal(UNIVERSE_SPAN, 10);
});
