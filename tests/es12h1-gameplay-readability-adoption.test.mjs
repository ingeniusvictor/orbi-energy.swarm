import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const game = readFileSync(
  new URL("../src/game/EnergySwarmGame.tsx", import.meta.url),
  "utf8",
);
const pursuit = readFileSync(
  new URL("../src/game/bossPursuit.ts", import.meta.url),
  "utf8",
);
const companion = readFileSync(
  new URL("../src/components/CompanionPanel.tsx", import.meta.url),
  "utf8",
);
const tactics = readFileSync(
  new URL("../src/components/command/BattleTactics.tsx", import.meta.url),
  "utf8",
);
const halo = readFileSync(
  new URL("../src/game/fotonDysonHalo.ts", import.meta.url),
  "utf8",
);

test("all Devourer phases use the bounded pursuit projection outside charge", () => {
  assert.match(game, /import \{ projectBossPursuit \} from "\.\/bossPursuit"/);
  assert.match(game, /const pursuit = projectBossPursuit\(\{/);
  assert.match(game, /phase: boss\.bossPhase \|\| 1/);
  assert.doesNotMatch(game, /const centerY = 160;/);
  assert.doesNotMatch(game, /const centerY = 150;/);
  assert.doesNotMatch(pursuit, /for\s*\(|\.filter\(|\.map\(|\.forEach\(/);
});

test("formation cooldown decays on the existing frame delta instead of locking forever", () => {
  assert.match(
    game,
    /formationCooldownRef\.current = Math\.max\(\s*0,\s*formationCooldownRef\.current - delta,?\s*\)/,
  );
  assert.doesNotMatch(game, /setTimeout\([^)]*formationCooldownRef/);
});

test("desktop formation controls explicitly advertise and expose interactivity", () => {
  // ES-20B: they live in the Tactics panel, each with its key.
  assert.match(tactics, /type="button" aria-pressed=\{active === type\} onClick=\{\(\) => onFormation\(type\)\}/);
  assert.match(tactics, /<kbd>\{index \+ 1\}<\/kbd>/);
  assert.match(game, /<BattleTactics language=\{language\} active=\{activeFormation\} onFormation=\{triggerFormationChange\}/);
});

test("swarm roster uses one scroll surface and a taller responsive cockpit panel", () => {
  assert.match(companion, /lg:h-\[min\(82dvh,820px\)\]/);
  assert.match(companion, /data-swarm-roster-list/);
  assert.doesNotMatch(
    companion,
    /space-y-1\.5 max-h-\[300px\] lg:max-h-\[400px\] overflow-y-auto pr-0\.5/,
  );
});

test("Dyson halo owns three explicit true-plane normals", () => {
  assert.match(halo, /planeNormal: \[0\.8660254, 0, 0\.5\]/);
  assert.match(halo, /planeNormal: \[-0\.4330127, 0\.75, 0\.5\]/);
  assert.match(halo, /planeNormal: \[-0\.4330127, -0\.75, 0\.5\]/);
});
