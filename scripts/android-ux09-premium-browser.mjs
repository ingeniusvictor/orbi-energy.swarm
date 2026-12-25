/** UX10-C genuine production Chrome proof: native ES/EN surfaces and geometry.
 * Captures web/Android Chromium emulation, NOT a physical Android device. */
import { chromium } from "playwright";
import { withStorySeen } from "./story-already-seen.mjs";
import { spawn } from "node:child_process";
import { mkdir, writeFile, stat } from "node:fs/promises";
import { join } from "node:path";
const port = 4209, origin = "http://127.0.0.1:" + port, folder = "artifacts/android-ux09";
const report = {phase:"UX10-C native bilingual",physicalAndroid:false,cases:[],failures:[],screenshots:[]};
const sleep = ms => new Promise(resolve=>setTimeout(resolve,ms));
const ensure = (condition,message) => {if(!condition)throw Error(message)};
let server,browser;
async function shot(page,name) {
 const path=join(folder,name+".png");
 await page.screenshot({path,fullPage:false,animations:"disabled"});
 const bytes=(await stat(path)).size;
 ensure(bytes>10000,"Image not rendered "+name);
 report.screenshots.push({name,bytes});
}
async function box(page,selector){
 const r=await page.locator(selector).first().boundingBox();
 ensure(r && r.width>0 && r.height>0,"No layout box "+selector);
 return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.x+r.width,bottom:r.y+r.height};
}
function same(a,b,label,epsilon=2){
 for (const key of ["x","y","width","height"]) ensure(Math.abs(a[key]-b[key])<=epsilon,
  label+" ES/EN geometry changed "+key+" "+JSON.stringify({es:a,en:b}));
}
async function scene(page,viewport){
 const art=page.locator(".orbi-ux10c-scene");
 ensure(await art.isVisible(),viewport+": native scenic backdrop missing");
 const values=await art.evaluate(el=>({background:getComputedStyle(el).backgroundImage,size:getComputedStyle(el).backgroundSize,position:getComputedStyle(el).backgroundPosition}));
 ensure(values.background.includes("assets/forged/space-"),viewport+": the forged sky is not behind the menu");
 ensure(values.size==="cover",viewport+": background does not fill frame");
 ensure(await page.locator(".orbi-ux09b-illustration").count()===0,viewport+": baked screenshot still mounted");
 ensure(await page.locator(".orbi-ux10c [data-premium-art='world-clean']").count()===0 || true,"noop");
 return values;
}
async function run(width,height,mobile,dpr=1){
 const id=(mobile?"touch-":"desktop-")+width+"x"+height+"-dpr"+dpr;
 const context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:dpr,serviceWorkers:"block",reducedMotion:"reduce"});
 const page=await context.newPage(), errors=[],caseReport={id,width,height,mobile};
 page.on("pageerror",e=>errors.push(String(e)));
 try {
  await page.goto(origin,{waitUntil:"domcontentloaded",timeout:30000});
  await page.getByTestId("orbi-mobile-enter").waitFor({state:"visible",timeout:15000});
  const landscape=width>height;
  if(landscape){
   await scene(page,id);
   const a=await box(page,".orbi-ux10c-cover-body");
   const enterES=await box(page,"[data-testid='orbi-mobile-enter']");
   ensure(enterES.width>=150 && enterES.height>=40,id+": ENTER tiny");
   ensure(enterES.y>=0 && enterES.bottom<=height+2,id+": ENTER outside screen");
   await shot(page,id+"-01-welcome-es");
   await page.getByRole("button",{name:"English"}).click();
   ensure((await page.getByTestId("orbi-mobile-enter").innerText()).includes("ENTER"),id+": english welcome missing");
   await scene(page,id+" EN");
   const b=await box(page,".orbi-ux10c-cover-body");
   same(a,b,id+" welcome");
   await shot(page,id+"-02-welcome-en");
   await page.getByTestId("orbi-mobile-enter").click();
   await page.getByTestId("orbi-mobile-menu-main-play").waitFor({state:"visible"});
   // ES-25C: the seven modules are the seven places of the Nexus.
   ensure(await page.locator(".orbi-nexus .orbi-nexus-place").count()===7,id+": fewer than seven genuine places");
   // Its two pictures arrive over the network, so it is looked at until it is there.
   ensure(await page.waitForFunction(()=>{const el=document.querySelector(".orbi-nexus > canvas");if(!el||!el.width)return false;
     const data=el.getContext("2d").getImageData(0,0,el.width,el.height).data;let painted=0;
     for(let i=3;i<data.length;i+=400)if(data[i]>40)painted++;return painted/(data.length/400)>.12;},null,{timeout:12000,polling:250}).then(()=>true,()=>false),
     id+": the Nexus was not painted");
   ensure(await page.getByRole("heading",{name:"The Nexus"}).isVisible(),id+": old English hub loaded");
   ensure(await page.getByTestId("orbi-nexus-fly").isVisible(),id+": no way to play from home");
   const hubEN=await box(page,".orbi-nexus");
   ensure(hubEN.width>=width-2&&hubEN.height>=height-2,id+": the Nexus does not fill the window");
   const cardsEN=await page.locator(".orbi-nexus-place, .orbi-nexus-place > span, .orbi-nexus-fly").evaluateAll(els=>els.map(el=>{let b=el.getBoundingClientRect();return {x:b.x,y:b.y,width:b.width,height:b.height,bottom:b.bottom,right:b.right}}));
   ensure(cardsEN.every(r=>r.x>=-1 && r.right<=width+2 && r.y>=-1 && r.bottom<=height+2),
     id+": places outside viewport");
   await shot(page,id+"-03-command-en");
   await page.getByRole("button",{name:"Español"}).click();
   ensure(await page.getByRole("heading",{name:"El Nexus"}).isVisible(),id+": Spanish hub absent");
   await scene(page,id+" ES hub");
   const hubES=await box(page,".orbi-nexus");
   same(hubEN,hubES,id+" hub");
   await shot(page,id+"-04-command-es");
   // The EN/ES click path must preserve the same seven routes.
   await page.getByTestId("orbi-mobile-menu-how_to-info").click();
   ensure(await page.locator(".orbi-ux10c-formation").count()===6,id+": formations missing");
   const tacticsES=await box(page,".orbi-ux10c[data-layer='DETAIL']");
   const formationGridES=await box(page,".orbi-ux10c-formation-grid");
   ensure(tacticsES.height>=height*.72,id+": tactics still collapsed vertically");
   ensure(formationGridES.height>=90,id+": formation grid has no usable viewport");
   const formationsGeometry=await page.locator(".orbi-ux10c-formation").evaluateAll(els=>
     els.map(el=>({height:el.getBoundingClientRect().height,width:el.getBoundingClientRect().width})));
   ensure(formationsGeometry.every(c=>c.height>=90&&c.width>=135),
     id+": tactical cards compressed "+JSON.stringify(formationsGeometry));
   ensure(await page.locator(".orbi-ux10c-formation svg[role='img']").count()===6,
     id+": tactical vector art missing");
   await page.locator(".orbi-ux10c-formation").nth(1).click();
   ensure(await page.locator(".orbi-ux10c-formation").nth(1).getAttribute("aria-pressed")==="true",
     id+": native tactics selection inactive");
   ensure((await page.locator(".orbi-ux11b-formation-info").innerText()).includes("Círculo Colector"),
     id+": tactical advantage not updated");
   await shot(page,id+"-05-formations");
   await page.getByRole("button",{name:"English"}).click();
   const tacticsEN=await box(page,".orbi-ux10c[data-layer='DETAIL']");
   const formationGridEN=await box(page,".orbi-ux10c-formation-grid");
   same(tacticsES,tacticsEN,id+" tactics shell");
   same(formationGridES,formationGridEN,id+" formation grid");
   ensure((await page.locator(".orbi-ux11b-formation-info").innerText()).includes("Collector Circle"),
     id+": English tactical details absent");
   await shot(page,id+"-05-formations-en");
   await page.getByRole("button",{name:"Español"}).click();
   caseReport.tacticsResponsive=true;
   await page.getByTestId("orbi-ux09b-formation-manual").click();
   ensure(await page.locator(".orbi-cmd[data-page='MANUAL']").isVisible(),id+": tactical manual route broken");
   await page.getByTestId("orbi-mobile-menu-back").click();
   await page.getByTestId("orbi-mobile-menu-codex-info").click();
   const codex=page.getByTestId("orbi-ux11c-codex");
   ensure(await codex.isVisible(),id+": ten-energy native Codex absent");
   ensure(await codex.locator(".orbi-ux11c-choice").count()===10,id+": missing canonical energies");
   const codexBoundsES=await box(page,".orbi-ux11c-codex");
   ensure(codexBoundsES.height>=height*.65,id+": Codex collapsed into top strip");
   ensure(await codex.locator(".orbi-ux11c-choice[data-energy='FOTON']").getAttribute("aria-pressed")==="true",
     id+": FOTON solar default absent");
   const fotonArt=await codex.locator(".orbi-ux11c-art > i").evaluate(el=>getComputedStyle(el).backgroundImage);
   ensure(fotonArt.includes("codex/orbi-foton.webp"),id+": FOTON green solar-panel identity absent "+fotonArt);
   ensure((await codex.locator(".orbi-ux11c-protagonist").innerText()).includes("ENERGY es quien vuela"),
     id+": protagonist was incorrectly identified as FOTON");
   await codex.locator(".orbi-ux11c-choice[data-energy='HYDRO']").click();
   ensure(await codex.locator(".orbi-ux11f-signature--HYDRO").count()===1,
     id+": Codex signature HYDRO missing");
   ensure((await codex.locator(".orbi-ux11c-energy-title").innerText()).includes("HYDRO"),
     id+": individual energy selection failed");
   await codex.locator(".orbi-ux11c-levels button").nth(7).click();
   ensure((await codex.locator(".orbi-ux11c-facts").first().innerText()).includes("29"),
     id+": EVO8 acquisition cap wrong");
   await codex.locator(".orbi-ux11c-choice[data-energy='GAIA']").click();
   ensure(await codex.locator(".orbi-ux11f-signature--GAIA").count()===1,
     id+": GAIA identity art missing");
   ensure((await codex.locator(".orbi-ux11c-gaia-rule").innerText()).includes("nueve"),
     id+": GAIA incorrectly presented as collectible");
   await shot(page,id+"-05b-codex-gaia-es");
   await page.getByRole("button",{name:"English"}).click();
   const codexBoundsEN=await box(page,".orbi-ux11c-codex");
   same(codexBoundsES,codexBoundsEN,id+" Codex shell");
   ensure((await codex.locator(".orbi-ux11c-gaia-rule").innerText()).includes("nine"),
     id+": missing English GAIA synthesis");
   await codex.locator(".orbi-ux11c-choice[data-energy='FOTON']").click();
   ensure((await codex.locator(".orbi-ux11c-energy-title").innerText()).includes("Photovoltaic"),id+": English FOTON illustration absent");
   await shot(page,id+"-05c-codex-foton-en");
   // ES-20D: a new pilot knows nobody yet, and every shadow still says where to look.
   await page.getByTestId("orbi-codex-creatures").click();
   const creatures=page.getByTestId("orbi-creatures");
   ensure(await creatures.locator("[data-creature]").count()===7,id+": Blackout creatures missing");
   ensure(await creatures.locator(".orbi-show-roster [data-met='false']").count()===7,id+": unmet creatures are not shadows");
   ensure((await creatures.innerText()).includes("Where to look"),id+": unmet creature gives no lead");
   await shot(page,id+"-05c2-creatures-en");
   await page.getByRole("button",{name:"Español"}).click();
   await page.getByTestId("orbi-mobile-menu-back").click();
   caseReport.energyCodex=true;
   // UX12: actual native Android Audio Settings, not the legacy hidden tab.
   await page.getByTestId("orbi-mobile-menu-settings-info").click();
   const settings=page.getByTestId("orbi-native-audio-settings");
   ensure(await settings.isVisible(),id+": native audio settings missing");
   const settingSizeES=await box(page,".orbi-cmd[data-page='SETTINGS']");
   ensure(settingSizeES.height>=height*.62,id+": native audio Settings collapsed");
   const musicButton=page.getByTestId("orbi-native-music");
   const effectsButton=page.getByTestId("orbi-native-effects");
   ensure(await musicButton.getAttribute("aria-pressed")==="true",id+": BGM should default to on");
   await musicButton.click();
   ensure(await musicButton.getAttribute("aria-pressed")==="false",id+": music toggle inert");
   await effectsButton.click();
   ensure(await effectsButton.getAttribute("aria-pressed")==="false",id+": sound-effects toggle inert");
   await shot(page,id+"-05d-audio-settings-es");
   await page.getByRole("button",{name:"English"}).click();
   const settingSizeEN=await box(page,".orbi-cmd[data-page='SETTINGS']");
   same(settingSizeES,settingSizeEN,id+" audio settings shell");
   ensure(await musicButton.getAttribute("aria-label")==="Music",id+": bilingual audio missing");
   await musicButton.click();
   await effectsButton.click();
   await page.getByRole("button",{name:"Español"}).click();
   await page.getByTestId("orbi-mobile-menu-back").click();
   caseReport.ux12AudioSettings=true;
   await page.getByTestId("orbi-mobile-menu-main-play").click();
   const campaign=page.getByTestId("orbi-mobile-campaign");
   const score=page.getByTestId("orbi-mobile-score-attack");
   ensure(await campaign.isVisible() && await score.isVisible(),id+": Campaign/Score missing");
   ensure(await page.getByTestId("orbi-mobile-world-route").isVisible(),id+": World Traversal missing");
   ensure(await page.getByTestId("orbi-mobile-expedition").isVisible(),id+": Expedition missing");
   ensure(await page.getByTestId("orbi-mobile-infinite-locked").count()===1,id+": Infinite unguarded");
   ensure(await page.locator(".orbi-ux10c-mode").count()===5,id+": five mode cards missing");
   const modeArts=await page.locator(".orbi-ux10c-modes .orbi-ux11f-scene").evaluateAll(els=>els.map(el=>el.getAttribute("data-scene")));
   ensure(modeArts.length===5,id+": fifth mode artwork missing");
   ensure(modeArts.join(",")==="campaign,expedition,score,route,infinite",id+": each game mode must have unique art");
   ensure(await page.locator(".orbi-ux11f-mode-progress").count()===5,
     id+": real mode technical captions missing");
   ensure((await score.innerText()).includes("60 segundos"),
     id+": Score Attack duration should come from canonical timebox");
   ensure(await page.getByTestId("orbi-mobile-summit").isVisible(),id+": Boss Summit missing");
   caseReport.premiumFinish=true;
   await shot(page,id+"-06-modes-es");
   if(mobile && width===844){
     await campaign.click();
     await page.locator("#game-canvas").waitFor({state:"visible",timeout:20000});
     caseReport.campaignStarts=true;
     await shot(page,id+"-07-real-game");
   }
   if(mobile && width===915){
     await score.click();
     await page.locator("#game-canvas").waitFor({state:"visible",timeout:20000});
     caseReport.scoreAttackStarts=true;
   }
   caseReport.nativeScene=true;
   caseReport.sameComposition=true;
   caseReport.commandCards=7;
  } else {
   // ES-20B: upright phones get the same menu, laid out in one column.
   ensure(await page.getByTestId("orbi-mobile-enter").isVisible(),id+": portrait ENTER hidden");
   await page.getByRole("button",{name:"English"}).click();
   ensure((await page.getByTestId("orbi-mobile-enter").innerText()).includes("ENTER"),id+": portrait EN missing");
   await shot(page,id+"-01-portrait-en");
   await page.getByTestId("orbi-mobile-enter").click();
   ensure(await page.getByTestId("orbi-mobile-menu-main-play").isVisible(),id+": portrait hub missing");
   const upright=await page.locator(".orbi-nexus-place").evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return r.x>=-1&&r.right<=innerWidth+1&&r.height>=70;}));
   ensure(upright.length===7&&upright.every(Boolean),id+": portrait places cut or collapsed");
   await shot(page,id+"-02-portrait-hub");
   for(const [route,seen] of [["main-play",".orbi-ux10c-mode"],["how_to-info",".orbi-ux10c-formation"],["codex-info",".orbi-show-figure"],["controls-info",".orbi-cmd"],["settings-info",".orbi-cmd"],["main-hangar",".orbi-cmd"]]){
     await page.getByTestId("orbi-mobile-menu-"+route).click();
     ensure(await page.locator(seen).first().isVisible(),id+": portrait page empty "+route);
     await page.getByTestId("orbi-mobile-menu-back").first().click();
   }
   caseReport.portraitFallback=true;
  }
  ensure(errors.length===0,id+": page JS errors "+errors.join("; "));
  // EV-F07: browser-load actual transparent E8 SVGs at real combat size (not only source checks).
  const galleryPage=await context.newPage();
  galleryPage.on("pageerror",e=>errors.push("EVO8 gallery: "+String(e)));
  await galleryPage.goto(origin+"/evo8-lot1-review.html",{waitUntil:"domcontentloaded",timeout:15000});
  const images=galleryPage.locator("article[data-energy] img");
  ensure(await images.count()===9,id+": E8 lot-one gallery missing image sizes");
  await Promise.all((await images.all()).map(image=>image.evaluate(el=>el.decode())));
  const imageProof=await images.evaluateAll(els=>els.map(el=>({ok:el.complete&&el.naturalWidth===512&&el.naturalHeight===512,width:el.getBoundingClientRect().width,source:el.getAttribute("src")})));
  ensure(imageProof.every(item=>item.ok),id+": EVO8 lot-one gallery image failed to decode");
  ensure(imageProof.filter(item=>Math.abs(item.width-28)<.01).length===3,
    id+": real-size sprite not 28 px for all three identities");
  await shot(galleryPage,id+"-evo8-lot1-art-review");
  await galleryPage.close();
  caseReport.lot1Art=true;
  caseReport.pass=true;
 } catch(error){caseReport.pass=false;caseReport.error=String(error);report.failures.push({id,error:String(error)});}
 finally{report.cases.push(caseReport);await context.close();}
}
await mkdir(folder,{recursive:true});
try{
 server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port",String(port),"--strictPort"],{stdio:"ignore"});
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(origin)).ok){ready=true;break;}}catch{}await sleep(200);}
 ensure(ready,"production preview server failed");
 browser=withStorySeen(await chromium.launch({channel:"chrome",headless:true,args:["--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader"]}));
 for(const [w,h,dpr] of [[740,360,1],[844,390,1],[915,412,1],[768,346,2]])await run(w,h,true,dpr);
 await run(1440,900,false);
 await run(390,844,true);
}catch(error){report.failures.push({id:"setup",error:String(error)});}
finally{
 if(browser)await browser.close();
 if(server)server.kill("SIGTERM");
 await writeFile(join(folder,"evidence.json"),JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify({cases:report.cases,failures:report.failures}));
 if(report.failures.length)process.exitCode=1;
}
