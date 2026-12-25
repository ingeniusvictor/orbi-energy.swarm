import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { describeThreatIntel, describeWaveIntro } from "../src/game/briefingText";
import { EnemyType } from "../src/game/types";
import { WAVES } from "../src/game/waveDirector";
import { setActiveLanguage } from "../src/i18n";

const game = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");

test("every sector card speaks the pilot's language", () => {
  for (const wave of WAVES) {
    setActiveLanguage("es");
    const es = describeWaveIntro(wave, "es");
    setActiveLanguage("en");
    const en = describeWaveIntro(wave, "en");
    for (const field of ["title", "subtitle", "advice", "level", "formation"] as const) {
      assert.ok(es[field] && en[field], `${wave.waveNumber} ${field}`);
      assert.doesNotMatch(es[field] + en[field], /undefined|waves\.|formations\.|FOTON/i);
      assert.notEqual(es[field], en[field], `${wave.waveNumber} ${field}`);
    }
    assert.equal(es.modifier === null, wave.environmentalModifier === undefined);
    assert.doesNotMatch(es.modifier ?? "", /_/);
  }
  setActiveLanguage("es");
});

test("world bosses replace the Campaign card in both languages", () => {
  for (const displayName of ["Threshold Archon", "Omega Foundry", "Solfernax"]) {
    const boss = { ...WAVES[9], displayName };
    assert.match(describeWaveIntro(boss, "es").subtitle, /^(ASTERIA|FERRUM|PYRA) \/\/ /);
    assert.equal(describeWaveIntro(boss, "en").title, displayName);
    assert.ok(game.includes(`displayName: "${displayName}"`) || game.includes(`displayName:"${displayName}"`));
  }
});

test("the enemy file exists in both languages for every enemy that opens it", () => {
  const listed = game.match(/const targetThreats = \[([^\]]+)\]/)?.[1] ?? "";
  const types = [...listed.matchAll(/EnemyType\.(\w+)/g)].map((match) => match[1] as keyof typeof EnemyType);
  assert.ok(types.length >= 4);
  const names = new Set<string>();
  for (const type of types) {
    const es = describeThreatIntel(EnemyType[type], "es");
    const en = describeThreatIntel(EnemyType[type], "en");
    names.add(es.name);
    for (const field of ["name", "description", "telegraph", "counter"] as const) {
      assert.notEqual(es[field], en[field], `${type} ${field}`);
    }
  }
  assert.equal(names.size, types.length);
});

test("neither card prints raw engine text any more", () => {
  assert.doesNotMatch(game, /\{waveIntroConfig\.(displayName|subtitle|tacticalAdvice|warningLevel|recommendedFormation)\}/);
  assert.doesNotMatch(game, /TELEGRIFO/);
});
