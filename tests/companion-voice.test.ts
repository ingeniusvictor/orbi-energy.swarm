import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { COMPANION } from "../src/game/companionVoice";
import { mutantName } from "../src/game/combatText";
import { EnemyType } from "../src/game/types";
import { getActiveLanguage, setActiveLanguage } from "../src/i18n";

const SPOKEN: readonly (() => string)[] = [
  COMPANION.ready, COMPANION.start, COMPANION.upgraded, COMPANION.noUpgrades, () => COMPANION.formation("X"), COMPANION.installed,
  () => COMPANION.slower("LOW"), COMPANION.hit, COMPANION.gaiaNeedsRoom, COMPANION.gaiaAwake, () => COMPANION.gaiaLevel(3), () => COMPANION.gaiaStores(2, 29),
  () => COMPANION.moreRoom("HYDRO", 20), () => COMPANION.grew("HYDRO", 3, true), () => COMPANION.joined("HYDRO"), () => COMPANION.freed("HYDRO"),
  () => COMPANION.fused("HYDRO"), COMPANION.won, COMPANION.lost, COMPANION.onwards, () => COMPANION.infinite(11, 1, 4), () => COMPANION.nextInfinite(12, 1, 4),
  () => COMPANION.nextSector(3), () => COMPANION.bossNear("PYRA"), () => COMPANION.bossNear("FERRUM"), () => COMPANION.bossNear("ASTERIA"), () => COMPANION.bossNear(null),
  COMPANION.warden, () => COMPANION.bossReturns("Rift Worm"), () => COMPANION.raid("Rift Worm", 6), () => COMPANION.bossEnters("SOLFERNAX"),
  () => COMPANION.bossEnters("ARCHON"), () => COMPANION.bossEnters("OMEGA"), () => COMPANION.bossEnters("DEVOURER"), () => COMPANION.fight("Rift Worm"),
  () => COMPANION.guardsUp("DEVOURER"), () => COMPANION.guardsUp("WORM_SEGMENTS"), () => COMPANION.guardsUp("TITAN_CORE"), () => COMPANION.guardDown("DEVOURER"),
  () => COMPANION.coreOpen("DEVOURER"), COMPANION.hunters, () => COMPANION.bossAttack("Gravity Well"), () => COMPANION.firstDown("Rift Worm"),
  () => COMPANION.bossDown("Rift Worm"), () => COMPANION.bossFalls(EnemyType.BOSS_ARCHON, false), () => COMPANION.bossFalls(EnemyType.BOSS_DEVOURER, true), COMPANION.fresh,
];

test("LUX-8 speaks both languages, briefly and without shouting", () => {
  const before = getActiveLanguage();
  const said = (language: "es" | "en") => { setActiveLanguage(language); return SPOKEN.map((line) => line()); };
  const es = said("es"), en = said("en");
  setActiveLanguage(before);
  es.forEach((line, index) => {
    assert.notEqual(line, en[index], line);
    for (const text of [line, en[index]]) {
      assert.ok(text.length <= 105, text);
      assert.doesNotMatch(text, /\/\/|\b(?!LUX|ENERGY|ORBI|GAIA|HYDRO|ASTERIA|FERRUM|PYRA)[A-ZÁÉÍÓÚÑ]{4,}\b/, text);
    }
  });
});

test("the engine writes no line of its own for the companion", () => {
  const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
  for (const [call] of engine.matchAll(/postDialogue\("COMPANION",[^;]{0,60}/g))
    assert.match(call, /COMPANION\.|say\(|language === "es"|kind === /, call);
});

test("mutants carry a readable name", () => {
  assert.equal(mutantName("LANCE_DRONE", "es"), "Dron lancero");
  assert.equal(mutantName("NEW_KIND", "en"), "New kind");
});
