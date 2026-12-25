import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const read = p => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const router = read("src/components/MobileLaunchNavigation.tsx");
const native = read("src/components/PremiumNativeNavigation.tsx");
const nexus = read("src/components/NexusScene.tsx");
const nexusCss = read("src/styles/es25Nexus.css");
const css = read("src/styles/ux10CinematicLaunch.css");
const scenic = read("public/ux09/orbi-command-world.svg");
const main = read("src/main.tsx");

test("UX10-C desktop and Android landscape use ONE native scene regardless of locale", () => {
  assert.doesNotMatch(router,/landscape|language/);
  assert.match(router,/<PremiumNativeNavigation/);
  assert.match(native,/data-ui-composition="native"/);
  assert.match(native,/data-premium-art="world-clean"/);
  assert.match(native,/ux09\/orbi-command-world\.svg/);
  assert.match(native,/ux09\/premium\/welcome\.webp/); // scenic-only crop, never baked UI
  assert.match(css,/background-image:linear-gradient\(to right,transparent 0%/);
  assert.match(css,/var\(--ux10c-hero-art\)/);
  assert.doesNotMatch(scenic,/<text\b/);
  assert.doesNotMatch(native,/orbi-ux09b-hotspot|orbi-ux09b-illustration|premium\/command\.webp/);
  assert.match(main,/ux10CinematicLaunch\.css/);
});

test("UX10-C navigates real HTML bilingual welcome/hub/7 modules, not baked labels",()=>{
  for (const s of ["SISTEMA TÁCTICO DE ENJAMBRE","TACTICAL SWARM COMMAND SYSTEM","El Nexus","The Nexus","ENTRAR","ENTER"]) assert.ok(native.includes(s),s);
  for(const s of ["orbi-mobile-enter","orbi-mobile-menu-main-play","orbi-mobile-menu-main-hangar","orbi-mobile-menu-how_to-info","orbi-mobile-menu-codex-info","orbi-mobile-menu-controls-info","orbi-mobile-menu-settings-info","orbi-mobile-menu-about-info"]) assert.ok(native.includes(s),s);
  assert.match(native,/aria-pressed=\{es\}/);
  assert.match(native,/aria-pressed=\{!es\}/);
  assert.match(native,/onClick=\{onEnter\}/);
  // ES-25C: the seven modules are places of the Nexus now, with the same doors.
  assert.match(native,/go: \(\) => onOpen\(item\.tab, item\.section\)/);
  assert.match(nexus,/data-testid=\{place\.testId\}/);
  assert.match(nexus,/onClick=\{place\.go\}/);
  assert.match(native,/nanoCredits\.toLocaleString\(language\)/);
  assert.match(native,/purifiedEnergy\.toLocaleString\(language\)/);
  assert.match(native,/aria-label=\{es \? "Volver a portada" : "Back to title"\}/);
});

test("UX10-C preserves Campaign, Score Attack, true locked Infinite, and tactics manual",()=>{
  assert.match(native,/orbi-mobile-campaign/);
  assert.match(native,/orbi-mobile-score-attack/);
  assert.match(native,/orbi-mobile-infinite-locked/);
  assert.match(native,/onClick=\{mode\.key === "campaign" \? onPlay : mode\.key === "route" \? onWorldRoute : onScoreAttack\}/);
  assert.match(native,/orbi-mobile-world-route/);
  assert.match(native,/mode\.lock \? \(/);
  assert.match(native,/hasInfiniteRecord/);
  assert.match(native,/orbi-ux09b-formation-manual/);
  assert.match(native,/onOpen\("HOW_TO", "HANGAR"\)/);
  for (const name of ["Guardia Cruzada","Delta Concéntrica","Concentric Delta","Cross Guard"]) assert.ok(native.includes(name));
});

test("UX10-C true full-bleed geometry is responsive and respects reduced motion",()=>{
  assert.match(css,/background-size:cover!important/);
  assert.match(css,/background-position:center center!important/);
  // ES-25C: the Nexus is measured in tests/es25-nexus.test.ts for fifteen windows; here, that it fills this one.
  assert.match(nexusCss,/\.orbi-nexus \{ position: absolute; inset: 0; \}/);
  assert.match(nexusCss,/@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css,/@media \(orientation:landscape\) and \(max-height:520px\)/);
  assert.match(css,/@media \(orientation:landscape\) and \(max-width:760px\)/);
  assert.match(css,/@media \(prefers-reduced-motion:reduce\)/);
  assert.ok(!css.includes("object-fit:fill"),"no stretched screenshot");
});
