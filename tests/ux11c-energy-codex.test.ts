import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { EnergyCodex, EnergyCodexArtwork, shotEffects } from "../src/components/EnergyCodex";
import { ORBI_ENERGY_CANON, ORBI_COLLECTIBLE_ENERGY_IDS, ORBI_GAIA_REQUIRED_FOLLOWER_IDS, ORBI_PROTAGONIST_ID } from "../src/game/orbiEnergyCanon";
import { getOrbiAttackProfile } from "../src/game/orbiAttackProfiles";
import { acquisitionsForLevel, getEvo8VisualStage, getEvo8WingCount } from "../src/game/orbiEvolution";
import { getGaiaLevelForCompletedCycles } from "../src/game/gaiaEvolution";

test("UX11-C ten canonical energy records exclude neutral protagonist ENERGY",()=>{
  assert.equal(ORBI_PROTAGONIST_ID,"ENERGY");
  assert.equal(ORBI_ENERGY_CANON.length,10);
  assert.equal(new Set(ORBI_ENERGY_CANON.map(e=>e.id)).size,10);
  assert.equal(ORBI_COLLECTIBLE_ENERGY_IDS.length,9);
  assert.equal(ORBI_GAIA_REQUIRED_FOLLOWER_IDS.length,9);
  const gaia=ORBI_ENERGY_CANON.find(e=>e.id==="GAIA")!;
  assert.equal(gaia.collectibleFollower,false);
  assert.equal(gaia.gaiaPrerequisite,false);
  assert.ok(ORBI_GAIA_REQUIRED_FOLLOWER_IDS.includes("FOTON"));
  assert.equal(getGaiaLevelForCompletedCycles(29),8);
});
test("UX11-C artwork is the modelled ORBI of each energy, one body per evolution",()=>{
  const foton=ORBI_ENERGY_CANON.find(e=>e.id==="FOTON")!;
  assert.equal(foton.color,"#7cff56");
  const art=(id:(typeof ORBI_ENERGY_CANON)[number]["id"],level:number)=>renderToStaticMarkup(createElement(EnergyCodexArtwork,{id,color:"#fff",level,language:"es"}));
  for(const {id} of ORBI_ENERGY_CANON){
    assert.match(art(id,1),new RegExp(`forged/codex/orbi-${id.toLowerCase()}\\.webp`));
    assert.ok(readFileSync(new URL(`../public/assets/forged/codex/orbi-${id.toLowerCase()}.webp`,import.meta.url)).length<140_000,id);
  }
  assert.match(art("FOTON",1),/background-position:0% 0/);
  assert.match(art("FOTON",8),/background-position:100% 0/);
  assert.equal((art("GAIA",8).match(/r="5"/g)??[]).length,9);
});
test("ES-20B what a shot does is read from the numbers the battle uses",()=>{
  const effects=(id:string)=>shotEffects(getOrbiAttackProfile(ORBI_ENERGY_CANON.find(e=>e.id===id)!.attackSignature)).map(({es})=>es);
  assert.deepEqual(effects("HYDRO"),["Frena 3 s"]);
  assert.ok(effects("AERO").includes("Empuja fuerte"));
  assert.ok(effects("TERMO").includes("Alcanza a varios"));
  assert.ok(effects("MAGNE").includes("Atrae"));
  assert.ok(effects("H2NOVA").includes("Devuelve escudo"));
  assert.ok(effects("QUANTUM").includes("Deja un eco"));
  assert.deepEqual(effects("FOTON"),[]);
});
test("UX11-C attack profiles and EVO8 levels bind directly to the live contracts",()=>{
  for(const definition of ORBI_ENERGY_CANON) {
    const profile=getOrbiAttackProfile(definition.attackSignature);
    assert.equal(profile.energyId,definition.id);
    assert.ok(profile.cooldownFrames>0);
    assert.ok(profile.damageMultiplier>0);
  }
  assert.equal(acquisitionsForLevel(8),29);
  assert.equal(getEvo8VisualStage(1),1);
  assert.equal(getEvo8VisualStage(3),2);
  assert.equal(getEvo8VisualStage(5),3);
  assert.equal(getEvo8VisualStage(8),4);
  assert.equal(getEvo8WingCount(8),6);
  const html=renderToStaticMarkup(createElement(EnergyCodex,{language:"en",onOpenLegacy:()=>{}}));
  assert.match(html,/ENERGY is the one who flies\. FOTON is one of its ORBI/);
  assert.match(html,/green solar panel/);
  assert.match(html,/role="group"/);
});
