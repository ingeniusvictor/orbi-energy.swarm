import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import test from "node:test";
import {
  createAdaptiveResolution, getAdaptiveCap, getDisplayDpr, RESOLUTION_STEPS,
  SAMPLE_FRAMES, sampleFrame,
} from "../src/game/adaptiveResolution";
import {
  calmText, isBossAnnouncement, localizeBossText, localizeCombatText, MAX_COMBAT_TEXTS, pushCombatText, type CombatText,
} from "../src/game/combatText";
import { drawGlow, FORGED_ART_FILES, getForgedArt } from "../src/game/forgedArt";
import { drawForgedEnemy, DUEL_ORDER, FORGED_BOSS_ORDER, FORGED_FOE_ORDER } from "../src/game/forgedEnemies";
import { isWild } from "../src/game/livingArt";
import { isBlind } from "../src/game/realmArt";
import { FORGED_ORBI_RADIUS, getForgedOrbiStage } from "../src/game/forgedOrbis";
import { drawForgedEnergy, FORGED_ENERGY_SIZE } from "../src/game/forgedEnergy";
import { FOTON_GAMEPLAY_DRAW_SIZE } from "../src/game/fotonGameplay3DRenderer";
import { drawForgedFerrum, drawForgedPyra, drawForgedSpace, RESTING_VIEW } from "../src/game/forgedWorlds";
import { BiomeType, EnemyType, type Enemy } from "../src/game/types";
import { ORBI_COLLECTIBLE_ENERGY_IDS } from "../src/game/orbiEnergyCanon";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const canvas = read("src/game/EnergySwarmCanvas.tsx");
const ctx = {} as CanvasRenderingContext2D;

const webpSize = (path: string): [number, number] => {
  const b = readFileSync(new URL(`../public/${path}`, import.meta.url));
  assert.equal(b.toString("latin1", 0, 4) + b.toString("latin1", 8, 12), "RIFFWEBP", path);
  const kind = b.toString("latin1", 12, 16);
  if (kind === "VP8X") return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (kind === "VP8 ") return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  const bits = b.readUInt32LE(21);
  return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
};

test("no hostile the engine can spawn is invisible", () => {
  // Five Infinite types used to chase and fire with nothing drawn on screen.
  const forged = new Set<string>([...FORGED_FOE_ORDER, ...FORGED_BOSS_ORDER, ...DUEL_ORDER, ...["NULA_MURMUR", "NULA_STALKER", "NULA_LISTENER"].filter(isBlind),
    ...Object.values(EnemyType).filter(isWild)]);
  // The three ES-14D visitors have their own painter, called before the rest.
  const raiders = new Set<string>(["ENERGY_THIEF", "CORRUPTED_ORBI", "FORMATION_CARTOGRAPHER", "RUN_ECHO"]);
  assert.match(canvas, /if \(drawRaider\(ctx, enemy, time, playerPos\)\)/);
  for (const type of Object.values(EnemyType)) {
    if (type === EnemyType.BOSS_ARCHITECT) continue; // QA-only, drawn by its lab.
    assert.ok(forged.has(type) || raiders.has(type) || canvas.includes(`case EnemyType.${type}:`), type);
  }
  for (const type of ["RIFT_HUNTER", "SWARM_REAVER", "VOID_ANCHOR", "MINE_WEAVER", "MIRROR_WARDEN"]) {
    assert.ok(forged.has(type), type);
  }
  assert.equal(new Set(FORGED_FOE_ORDER).size, FORGED_FOE_ORDER.length);
});

test("shipped art exists, matches its atlas grid and stays light", () => {
  let bytes = 0;
  let climb = 0;
  let home = 0;
  let duels = 0;
  let realms = 0;
  for (const [id, file] of Object.entries(FORGED_ART_FILES)) {
    assert.ok(existsSync(new URL(`../public/${file}`, import.meta.url)), file);
    const { size } = statSync(new URL(`../public/${file}`, import.meta.url));
    // ES-24B: the skies of the climb are asked for only by a phone held upright, a world at a time.
    if (id.startsWith("ascent")) climb += size;
    // ES-25C: home is seen before a fight, never during one.
    else if (id.startsWith("nexus") || id.startsWith("world")) home += size;
    // ES-27: the two bosses of the duels come down only when their duel does.
    else if (id === "duels") duels += size;
    // ES-28: a world with rules of its own is asked for only by whoever flies to it.
    else if (id.startsWith("realm")) realms += size;
    else bytes += size;
  }
  assert.ok(duels < 96 * 1024, `${duels} bytes for the duels`);
  assert.ok(realms < 600 * 1024, `${realms} bytes for the realms`);
  assert.ok(climb < 512 * 1024, `${climb} bytes for the climb`);
  assert.ok(home < 420 * 1024, `${home} bytes for the Nexus`);
  // ES-20A: the budget is what a player downloads to fight. It was 2.8 MB of art
  // plus a 2.4 MB model; ENERGY's poses replaced the model, so both count here.
  const engine = read("src/game/EnergySwarmCanvas.tsx");
  const model = /^import \{[^}]*\} from "\.\/fotonGameplay3DRenderer"/m.test(engine)
    ? statSync(new URL("../public/assets/orbi-foton.glb", import.meta.url)).size : 0;
  assert.equal(model, 0, "the live model only comes in as an understudy");
  assert.ok(bytes + model < 3 * 1024 * 1024, `${bytes + model} bytes`);
  assert.deepEqual(webpSize(FORGED_ART_FILES.duels), [512 * DUEL_ORDER.length, 512]);
  assert.deepEqual(webpSize(FORGED_ART_FILES.energy), [256, 256]);
  assert.deepEqual(webpSize(FORGED_ART_FILES.orbis), [800, 1600]);
  assert.deepEqual(webpSize(FORGED_ART_FILES.foes), [1120, 1344]);
  assert.deepEqual(webpSize(FORGED_ART_FILES.laws), [1024, 1056]);
  assert.deepEqual(webpSize(FORGED_ART_FILES.bosses), [2048, 1024]);
  assert.deepEqual(webpSize(FORGED_ART_FILES.pyraLandmarks), [2268, 1008]);
  assert.deepEqual(webpSize(FORGED_ART_FILES.planets), [1440, 960]);
  for (const id of ["ferrumFar", "ferrumMid", "ferrumNear", "pyraFar", "pyraMid", "pyraNear"] as const) {
    const [w, h] = webpSize(FORGED_ART_FILES[id]);
    assert.equal(w / h, 3, id);
  }
  for (const biome of Object.values(BiomeType)) assert.ok(`space_${biome}` in FORGED_ART_FILES, biome);
});

test("without a browser every painter declines, so the vector art remains the fallback", () => {
  assert.equal(getForgedArt("orbis"), null);
  assert.equal(drawGlow(ctx, 0, 0, 10, "#ffffff"), false);
  assert.equal(drawForgedEnemy(ctx, { type: EnemyType.CRAWLER } as Enemy, 0, { x: 0, y: 0 }), false);
  assert.equal(drawForgedFerrum(ctx, 0, 890), false);
  assert.equal(drawForgedPyra(ctx, 0, 890, 0), false);
  assert.equal(drawForgedSpace(ctx, BiomeType.DEEP_WATER, 890, 480, RESTING_VIEW, true, false), false);
});

test("ORBI grow with their stage and stay inside 75% of ENERGY", () => {
  for (let i = 1; i < FORGED_ORBI_RADIUS.length; i += 1) {
    assert.ok(FORGED_ORBI_RADIUS[i] > FORGED_ORBI_RADIUS[i - 1]);
  }
  assert.ok(Math.max(...FORGED_ORBI_RADIUS) <= 14);
  assert.deepEqual([undefined, 1, 2, 3, 4, 9].map(getForgedOrbiStage), [0, 0, 1, 2, 3, 3]);
  const painter = read("src/game/forgedOrbis.ts");
  for (const id of [...ORBI_COLLECTIBLE_ENERGY_IDS, "GAIA"]) assert.match(painter, new RegExp(`\\b${id}: \\d`));
});

const feed = (state: ReturnType<typeof createAdaptiveResolution>, ms: number) => {
  let changed = false;
  for (let i = 0; i < SAMPLE_FRAMES; i += 1) changed = sampleFrame(state, ms) || changed;
  return changed;
};

test("resolution only drops when it helps", () => {
  const smooth = createAdaptiveResolution();
  assert.equal(feed(smooth, 16.7), false);
  assert.equal(getAdaptiveCap(smooth), RESOLUTION_STEPS[0]);

  const slow = createAdaptiveResolution();
  assert.equal(feed(slow, 34), true);
  assert.equal(getAdaptiveCap(slow), RESOLUTION_STEPS[1]);
  assert.equal(feed(slow, 24), true);
  assert.equal(feed(slow, 17), false);
  assert.equal(getAdaptiveCap(slow), RESOLUTION_STEPS[2]);

  // A 30 Hz battery saver: pixels are not the limit, so they come back.
  const capped = createAdaptiveResolution();
  feed(capped, 33.3);
  assert.equal(feed(capped, 33.3), true);
  assert.equal(getAdaptiveCap(capped), RESOLUTION_STEPS[0]);
  assert.equal(feed(capped, 60), false);

  const hidden = createAdaptiveResolution();
  for (let i = 0; i < 500; i += 1) assert.equal(sampleFrame(hidden, 1000), false);
  assert.equal(hidden.count, 0);
});

test("the scene renders at the size it is shown", () => {
  assert.equal(getDisplayDpr(1, 1080, 480), 2.25);
  assert.ok(Math.abs(getDisplayDpr(2.6, 390, 480) - 2.1125) < 1e-9);
  assert.equal(getDisplayDpr(1, 0, 480), 1);
  assert.match(canvas, /getDisplayDpr\(window\.devicePixelRatio, canvas\.clientHeight, logicalHeight\)/);
});

test("battlefield messages speak one language and never pile up", () => {
  assert.equal(localizeCombatText("CRITICAL", "es"), "Crítico");
  assert.equal(localizeCombatText("CRITICAL", "en"), "Critical");
  assert.equal(localizeCombatText("WARNING: GRAVITY WELL", "es"), "Pozo de gravedad");
  assert.equal(localizeCombatText("WARNING: GRAVITY WELL", "en"), "Gravity well");
  assert.equal(localizeCombatText("HUNTER WAVE INCOMING", "es"), "Oleada cazadora en camino");
  assert.equal(localizeCombatText("GAIA SYNC 3/9", "es"), "GAIA: 3 de 9");
  assert.equal(localizeCombatText("NUCLEO EXPUESTO", "en"), "Core open: strike");
  assert.equal(localizeCombatText("TERMO CORE · 2/3", "es"), "TERMO 2/3");
  assert.equal(localizeCombatText("CORE TERMO · SIN SLOT", "en"), "TERMO: no room");
  assert.equal(localizeCombatText("MAGNE-8 E2", "es"), "MAGNE sube al nivel 2");
  assert.equal(localizeCombatText("RECRUITED: HYDRO-3 · ENERGÍA HIDROELÉCTRICA", "en"), "HYDRO joins you");
  assert.equal(localizeCombatText("ACQUIRED: INTEGRIDAD DE ENERGY", "es"), "Integridad de ENERGY");
  assert.equal(localizeCombatText("⚠ BLACKOUT WARDEN INBOUND", "en"), "Blackout Warden is coming");
  assert.equal(calmText("+1 MEJORA"), "+1 mejora");
  assert.equal(localizeCombatText("⚠ SIEGE CATHEDRAL INBOUND", "es"), "Se acerca: Catedral de Asedio");
  assert.equal(localizeCombatText("NULL ARCHITECT COLLAPSED", "es"), "Arquitecto Nulo ha caído");
  assert.equal(calmText("SE LLEVAN A MAGNE-8"), "Se llevan a MAGNE");
  assert.equal(calmText("Vela iónica"), "Vela iónica");
  assert.equal(localizeBossText("Threshold Archon", "es"), "Arconte del Umbral");
  assert.equal(localizeBossText("Threshold Archon", "en"), "Threshold Archon");

  assert.ok(isBossAnnouncement("WARNING: GRAVITY WELL") && isBossAnnouncement("PISTON ARMS") && !isBossAnnouncement("PIEZA ARRANCADA"));
  // The panel already says "Núcleo abierto: golpea"; over the boss it was written twice, one line on the other.
  assert.ok(isBossAnnouncement("NUCLEO EXPUESTO") && isBossAnnouncement("REACTOR EXPUESTO"));

  const texts: CombatText[] = [];
  for (let i = 0; i < 20; i += 1) pushCombatText(texts, "BLOQUEO", 100 + i, 100, "#fff");
  assert.equal(texts.length, 1);
  pushCombatText(texts, "CRÍTICO", 100, 100, "#fff");
  assert.ok(Math.abs(texts[0].y - texts[1].y) >= 12);
  assert.equal(texts[0].x, texts[1].x, "one tidy column");
  for (let i = 0; i < 40; i += 1) pushCombatText(texts, `T${i}`, i * 200, 0, "#fff");
  assert.equal(texts.length, MAX_COMBAT_TEXTS);
});

test("messages the engine writes in English have a Spanish form", () => {
  const engine = read("src/game/EnergySwarmGame.tsx");
  const spanish = /[ÁÉÍÓÚÑ]|EXPUEST|CARGA|AVISO|RUTAS|ATERRIZAJE|METEORITOS|MOVIMIENTO|SECTOR DESPEJADO|RESPIRADEROS|COMPUERTAS|ANUNCIADO|SIN SLOT|MUTACI/;
  const missing: string[] = [];
  for (const [, text] of engine.matchAll(/addFloatingText\(\s*"([A-Z][^"]{3,})"/g)) {
    if (!spanish.test(text) && localizeCombatText(text, "es") === text) missing.push(text);
  }
  assert.deepEqual(missing, []);
});

test("ENERGY keeps its own body while the GLB loads or without WebGL", () => {
  // Without WebGL the leader used to be an abstract circle for the whole run.
  const leader = canvas.slice(canvas.indexOf("export function drawFoton("), canvas.indexOf("Draws active swarm members."));
  const glb = leader.indexOf("if (glbFrame)");
  const forged = leader.indexOf("drawForgedEnergy(ctx");
  const vector = leader.indexOf("drawFotonTacticalAvatar(ctx");
  assert.ok(glb >= 0 && forged > glb && vector > forged, "GLB, then its render, then the vector avatar");
  assert.equal(drawForgedEnergy(ctx, {
    x: 0, y: 0, time: 0, shieldRatio: 1, damageHighlightStrength: 0, movementBankRadians: 0,
  }), false, "outside a browser the vector avatar still draws");
  assert.ok(Math.abs(FORGED_ENERGY_SIZE - FOTON_GAMEPLAY_DRAW_SIZE) <= 3);
});
