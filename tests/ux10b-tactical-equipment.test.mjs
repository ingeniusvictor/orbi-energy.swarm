import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const read = file => readFileSync(new URL("../"+file,import.meta.url),"utf8");
const game = read("src/game/EnergySwarmGame.tsx");
const companion = read("src/components/CompanionPanel.tsx");
const formations = read("src/components/FormationDiagram.tsx");
const tactics = read("src/components/command/BattleTactics.tsx");
const settings = read("src/components/command/SettingsPanel.tsx");
const styles = read("src/styles/ux10PremiumOverlays.css");
const premium = read("src/styles/es20Command.css");
const chromium = read("scripts/web-ux01-browser-evidence.mjs");

test("UX10-B team displays EVO8 gameplay capacity, not obsolete 24/36/48/60 upgrades",()=>{
 assert.match(game,/doctrineCapacity=\{getSwarmDoctrineCapacity\(swarmDoctrineRef.current\)\}/);
 assert.match(companion,/doctrineCapacity: number/);
 assert.match(companion,/const capacityLimit = doctrineCapacity/);
 assert.doesNotMatch(companion,/coreLevel\s*>=\s*3\s*\?\s*60/);
 assert.match(companion,/\{swarm.length\} \/ \{capacityLimit\}/);
 assert.match(game,/getSwarmDoctrineCapacity as|Evo8SwarmCapacity as getSwarmDoctrineCapacity/);
});

test("UX10-B six tactical formations retain functional buttons and canonical language",()=>{
 for(const [id,spanish,english] of [
  ["LINE","Línea de Asalto","Assault Line"],
  ["CIRCLE","Círculo Colector","Collector Circle"],
  ["DELTA","Delta Convergente","Convergent Delta"],
  ["SHIELD","Escudo Protector","Protective Shield"],
  ["V_SHAPE","Guardia Cruzada","Cross Guard"],
  ["SCATTERED","Delta Concéntrica","Concentric Delta"]]){
   assert.ok(formations.includes("FormationType."+id),id);
   assert.ok(formations.includes(spanish),spanish);
   assert.ok(formations.includes(english),english);
 }
 assert.match(tactics,/aria-pressed=\{active === type\} onClick=\{\(\) => onFormation\(type\)\}/);
 assert.match(game,/onFormation=\{triggerFormationChange\}/);
 // ES-20B: radar and picture quality are settings, in the menu and in the pause.
 for(const setting of ["minimapMode","qualityPreset"]) assert.ok(settings.includes(setting),setting);
});

test("UX10-B equipment preserves existing tabs, controls and live follower roster",()=>{
 for(const t of ["SWARM","CIV","LOG","RELICS"]) assert.ok(companion.includes('"'+t+'"'),t);
 assert.match(companion,/onClick=\{\(\) => clickTab\("SWARM"\)\}/);
 assert.match(companion,/data-swarm-roster-list/);
 assert.match(companion,/\{swarm.map\(\(member, idx\) =>/);
 assert.match(companion,/onBuyUpgrade\(/);
 assert.match(premium,/orbi-companion-panel/);
 assert.match(premium,/orbi-companion-tabs/);
});

test("UX10-B browser measures symmetric Estado/Tactica/Equipo and captures each",()=>{
 assert.match(chromium,/const estadoBounds=/);
 assert.match(chromium,/const tacticalBounds=/);
 assert.match(chromium,/const equipmentBounds=/);
 assert.match(chromium,/Tactica diverges from Estado frame/);
 assert.match(chromium,/Equipo diverges from Estado frame/);
 assert.match(chromium,/shot\(page,name\+"-tactica"\)/);
 assert.match(chromium,/shot\(page,name\+"-equipo"\)/);
 assert.match(styles,/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
});
