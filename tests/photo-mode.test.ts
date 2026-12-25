import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PHOTO_FILTER_PROFILES } from "../src/game/photoMode";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const game = read("src/game/EnergySwarmGame.tsx");
const pause = read("src/components/PauseMenu.tsx");
const css = read("src/styles/index.css");
const lifecycle = read("src/game/lifecyclePolicy.ts");

test("PauseMenu exposes an explicit Photo Mode action", () => {
  assert.match(pause, /onEnterPhotoMode: \(\) => void/);
  assert.match(pause, /id="photo-mode-btn"/);
  assert.match(pause, /onEnterPhotoMode\(\)/);
  assert.match(pause, /MODO FOTO|PHOTO MODE/);
});

test("Photo Mode is independent state layered on top of pause", () => {
  assert.match(game, /const \[isPhotoMode, setIsPhotoMode\] = useState\(false\)/);
  assert.match(game, /const enterPhotoMode = \(\) =>/);
  assert.match(
    game,
    /if \(!isPausedRef\.current\)[\s\S]*setPausedState\(true\)[\s\S]*setIsPhotoMode\(true\)/,
  );
  assert.match(
    game,
    /const exitPhotoMode = \(\) =>[\s\S]*setIsPhotoMode\(false\)[\s\S]*setPausedState\(true\)/,
  );
});

test("F10 enters Photo Mode and F10/Escape returns to pause without resuming", () => {
  assert.match(
    game,
    /if \(isPhotoMode\)[\s\S]*key === "F10"[\s\S]*e\.key === "Escape"[\s\S]*exitPhotoMode\(\)[\s\S]*return/,
  );
  assert.match(
    game,
    /if \(key === "F10"\)[\s\S]*enterPhotoMode\(\)[\s\S]*return/,
  );
});

test("normal pause menu is hidden while clean Photo Mode is active", () => {
  assert.match(
    game,
    /isPlaying && isPaused && !isPhotoMode/,
  );
  assert.match(
    game,
    /onEnterPhotoMode=\{enterPhotoMode\}/,
  );
});

test("Photo Mode hint self-hides and leaves the frame clean", () => {
  assert.match(
    game,
    /const \[photoHintVisible, setPhotoHintVisible\] = useState\(false\)/,
  );
  assert.match(
    game,
    /window\.setTimeout\([\s\S]*setPhotoHintVisible\(false\)[\s\S]*5200/,
  );
  assert.match(
    game,
    /isPhotoMode && photoHintVisible/,
  );
});

test("clean Photo Mode hides DOM chrome but not the battlefield canvas", () => {
  for (const selector of [
    ".orbi-game-hud",
    ".orbi-tactical-rail",
    ".orbi-logistics-deck",
    ".orbi-touch-overlay",
    ".orbi-touch-formation-carousel",
    ".orbi-orientation-hint",
    ".orbi-boss-hud",
    ".orbi-brand-footer",
  ]) {
    assert.ok(
      css.includes(
        '.orbi-game-root[data-photo-mode="true"] ' + selector,
      ),
      'Photo Mode must hide ' + selector,
    );
  }

  assert.match(
    css,
    /grid-template-areas: "battlefield" !important/,
  );
  assert.doesNotMatch(
    css,
    /data-photo-mode="true"[^}]*canvas[^}]*display:\s*none/i,
  );
});

test("root exposes photo mode state to presentation CSS", () => {
  assert.match(
    game,
    /data-photo-mode=\{isPhotoMode \? "true" : "false"\}/,
  );
});

test("new runs and game-over clear stale Photo Mode state", () => {
  const startIndex = game.indexOf("const startGame =");
  const gameOverIndex = game.indexOf("const triggerGameOver =");
  assert.ok(startIndex >= 0);
  assert.ok(gameOverIndex >= 0);

  assert.match(
    game.slice(startIndex, startIndex + 1800),
    /setIsPhotoMode\(false\)/,
  );
  assert.match(
    game.slice(gameOverIndex, gameOverIndex + 700),
    /setIsPhotoMode\(false\)/,
  );
});

test("lifecycle policy never resumes an already paused/photo state on focus changes", () => {
  assert.match(
    lifecycle,
    /if \(context\.isPaused \|\| context\.isModalSuspended\) return false/,
  );
  assert.doesNotMatch(
    lifecycle,
    /WINDOW_FOCUS[^\n]*resume|DOCUMENT_VISIBLE[^\n]*resume/i,
  );
});

test("clean Photo Mode does not change gameplay or persistence data", () => {
  const helperStart = game.indexOf("const enterPhotoMode =");
  const helperEnd = game.indexOf("// --- TOGGLE MUTE ---", helperStart);
  const helper = game.slice(helperStart, helperEnd);

  assert.doesNotMatch(
    helper,
    /saveGameStats|scoreRef|shieldRef|enemiesRef|projectilesRef|runtimeProgressionRef/,
  );
});

const photoModeModule = read("src/game/photoMode.ts");
const photoModeOverlay = read("src/components/PhotoModeOverlay.tsx");

test("H11 exposes deterministic cinematic filter state only to presentation", () => {
  assert.match(game, /const \[photoFilterId, setPhotoFilterId\] = useState<PhotoFilterId>/);
  assert.match(game, /data-photo-filter=\{photoFilterId\}/);
  assert.match(game, /cyclePhotoFilter\(current, direction\)/);
  assert.match(game, /setPhotoFilterId\(DEFAULT_PHOTO_FILTER_ID\)/);
  assert.doesNotMatch(
    photoModeModule,
    /enemiesRef|projectilesRef|swarmRef|scoreRef|shieldRef|runtimeProgressionRef|saveGameStats/,
  );
});

test("H11 keyboard controls cycle or reset filters without resuming gameplay", () => {
  assert.match(
    game,
    /if \(isPhotoMode\)[\s\S]*ARROWLEFT[\s\S]*cyclePhotoModeFilter\(-1\)[\s\S]*ARROWRIGHT[\s\S]*cyclePhotoModeFilter\(1\)[\s\S]*key === "0"[\s\S]*resetPhotoModeFilter\(\)/,
  );
  assert.match(
    game,
    /const exitPhotoMode = \(\) =>[\s\S]*setPausedState\(true\)/,
  );
});

test("H11 removes only the paused presentation veil while Photo Mode remains paused", () => {
  assert.match(game, /isPaused=\{isPaused && !isPhotoMode\}/);
  assert.match(
    game,
    /const enterPhotoMode = \(\) =>[\s\S]*setPausedState\(true\)[\s\S]*setIsPhotoMode\(true\)/,
  );
});

test("H11 filter CSS targets only the existing game stage", () => {
  for (const id of ["ORIGINAL", "NEON_NOIR", "SOLAR_FILM", "CYANOTYPE", "MONOCHROME"]) {
    assert.ok(
      css.includes(`data-photo-filter="${id}"] .orbi-game-stage`),
      `missing Photo Mode stage selector for ${id}`,
    );
  }
  assert.doesNotMatch(css, /data-photo-filter=.*(?:enemy|projectile|swarm)/i);
});

test("H11 photo controls are touch and keyboard accessible and can self-hide", () => {
  assert.match(photoModeOverlay, /role="toolbar"/);
  // ES-20D: every lens is one touch away; the first one is no lens at all.
  assert.match(photoModeOverlay, /role="radiogroup"/);
  assert.match(photoModeOverlay, /PHOTO_FILTER_PROFILES\.map/);
  assert.match(photoModeOverlay, /aria-checked=\{profile\.id === activeFilterId\}/);
  assert.match(photoModeOverlay, /photo-save/);
  assert.match(photoModeOverlay, /photo-mode-exit/);
  assert.match(game, /window\.addEventListener\("pointerdown", revealPhotoControls/);
  assert.match(game, /window\.setTimeout\([\s\S]*setPhotoHintVisible\(false\)[\s\S]*5200/);
});

test("ES-20D a photograph carries no words, arrows or radar, and leaves with the light of its lens", () => {
  for (const drawing of ["drawRaiderGuides(ctx", "drawCombatTexts(ctx", "drawHeatGauge(ctx"])
    assert.ok(game.includes(`if (!isPhotoMode) ${drawing}`), drawing);
  assert.match(game, /!bossActiveRef\.current && !isPhotoMode\) \{\s*drawMissionWords\(/);
  assert.match(game, /minimapMode !== "OFF" && !isPhotoMode/);
  assert.match(game, /composePhoto\(canvas, photoFilterId\)/);
  for (const { id, filter, name } of PHOTO_FILTER_PROFILES) {
    assert.ok(name.es && name.en);
    const rule = css.slice(css.indexOf(`data-photo-filter="${id}"] .orbi-game-stage`));
    assert.ok(rule.slice(0, 200).includes(`filter: ${filter};`), id);
  }
});
