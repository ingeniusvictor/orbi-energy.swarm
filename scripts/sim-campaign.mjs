/** ES-14A — plays whole runs of the REAL engine with a bot.
 *
 * Unit contracts prove isolated rules; this proves that a run can be finished
 * and that the player actually grows. The game is built with mode `sim`, which
 * is never deployed, and simulation time is stepped by hand, so a ten-minute
 * campaign takes a few seconds.
 *
 *   npm run sim                                  three worlds + campaign
 *   npm run sim -- --world=ASTERIA --runs=5
 *   npm run sim -- --mode=mortal                 bot can die (difficulty)
 *   npm run sim -- --until=16                    continue into Infinite
 *   npm run sim -- --world=INFINITE --until=21   direct Infinite start
 *   npm run sim -- --world=INFINITE --from=60 --until=61   starts at a later sector
 *   npm run sim -- --anatomy=CORE:HYDRO           seats an energy as soon as it is owned
 *   npm run sim -- --anomaly=HEAVY_LIGHT           that rule in every sector from the second one
 *   npm run sim -- --guards=1                      leaves ORBI on guard around the centre
 *   npm run sim -- --hunt=follow                   EXPEDITION: travels to the worlds where the boss of the trip prowls (avoid: never)
 *   npm run sim -- --food=cut                      flies to the table of the worlds and cuts its threads (default: ignores it)
 *   npm run sim -- --plans=break                   goes for the holder of every plan of two (default: ignores it)
 *   npm run sim -- --signals=1                     the pilot marks a point every three seconds
 *   npm run sim -- --plant=NUCLEAR                 swarm wired as that power plant from its third ORBI
 *   npm run sim -- --plays=1                       seals every pact of two it is offered, and teaches and repeats a play
 *   npm run sim -- --truce=forgive --kin=save      what it does with whoever asks for a truce (finish, ignore) and with its young one (leave)
 *   npm run sim -- --pact=1                        signs the second clause before every boss
 *   npm run sim -- --world=SUMMIT                  the six bosses in a row, borrowing an attack each time
 *   npm run sim -- --world=SUMMIT --duels=play     steps off what El Reverso and La Cacofonía draw, and takes the instruments back (default: ignores it)
 *   npm run sim -- --world=NULA --hush=1           crosses the world of silence without a shot (default: fires at everything)
 *   npm run sim -- --world=NIGHT                   gathers by day, leaves ORBI on guard and stays by the station at night
 *   npm run sim -- --world=MAREA                   breaks the nests at low tide and waits on an island at high tide
 *   npm run sim -- --world=SIMBIA --way=break      breaks every heart (default: leaves an ORBI by each one and defends it)
 *   npm run sim -- --world=UNIVERSE --code=7S50-WH9H --until=22   follows the coordinates of a universe and out of it
 *   npm run sim -- --world=LAB                     plays the stored solution of the twenty puzzles (--only=rail,two)
 *   npm run sim -- --world=EXPEDITION --home=3   five-stop trip; --home goes back at that stop
 *   npm run sim -- --tactical                    bot puts enemies in each other's line
 *   npm run sim -- --hand=1 --view=393x852         a phone in the hand: touch controls and the closer camera
 *   npm run sim -- --view=900x900                 another window shape, painting as it plays
 *
 * Needs Chromium through Playwright: `npm install --no-save playwright`.
 * ORBI_CHROME_PATH can point to an installed Chrome.
 */
import { spawn } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { solveLab } from "./lab-solver.mjs";

const args = Object.fromEntries(process.argv.slice(2).map((raw) => {
  const [key, value = "true"] = raw.replace(/^--/, "").split("=");
  return [key, value];
}));
const CAMPAIGNS = ["CAMPAIGN", "ASTERIA", "FERRUM", "PYRA"];
const WORLDS = [...CAMPAIGNS, "INFINITE", "EXPEDITION", "DAILY", "SUMMIT", "NULA", "NIGHT", "MAREA", "SIMBIA", "UNIVERSE", "LAB"];
const worlds = !args.world || args.world === "ALL"
  ? CAMPAIGNS : args.world.toUpperCase().split(",");
const unknown = worlds.filter((world) => !WORLDS.includes(world));
if (unknown.length) throw new Error(`Unknown world: ${unknown.join(", ")}`);
const runs = Math.max(1, Number(args.runs ?? 3));
const mortal = args.mode === "mortal";
const until = Math.max(worlds.includes("INFINITE") || worlds.includes("UNIVERSE") ? 12 : 10, Number(args.until ?? 10));
const anatomy = (args.anatomy ?? "").split(",").filter(Boolean).map((item) => item.split(":"));
const plant = args.plant ?? "";
const anomaly = (args.anomaly ?? "").toUpperCase();
const signals = args.signals === "1" || args.signals === "true";
const guards = args.guards === "1" || args.guards === "true";
const plans = args.plans === "break" ? "break" : "ignore";
const hunt = ["follow", "avoid"].includes(args.hunt) ? args.hunt : "any";
const food = args.food === "cut" ? "cut" : "ignore";
const plays = args.plays === "1" || args.plays === "true";
const hush = args.hush === "1" || args.hush === "true";
const code = args.code ?? "7S50-WH9H";
const way = args.way === "break" ? "break" : "heal";
const duels = args.duels === "play" ? "play" : "ignore";
const truce = ["forgive", "finish"].includes(args.truce) ? args.truce : "ignore";
const kin = args.kin === "save" ? "save" : "leave";
const pact = args.pact === undefined ? null : Number(args.pact);
const tactical = args.tactical === "true";
const formation = args.formation ?? (tactical ? "DELTA" : "LINE");
const home = Number(args.home ?? 0);
const [viewWidth, viewHeight] = (args.view ?? "1280x720").split("x").map(Number);
const port = Number(args.port ?? 4310);
const maxMinutes = Number(args.minutes ?? (until > 10 ? 60 : 20));

const { chromium } = await import(process.env.ORBI_PLAYWRIGHT ?? "playwright");

/** Replaces the browser clock so frames only advance when the bot asks. */
const CLOCK = () => {
  let queue = [], now = 0, id = 0, manual = false;
  const native = window.requestAnimationFrame.bind(window);
  const nativeNow = performance.now.bind(performance);
  window.requestAnimationFrame = (callback) => {
    if (!manual) return native(callback);
    queue.push(callback);
    return ++id;
  };
  window.__simManual = () => {
    manual = true;
    now = nativeNow() + 1000;
    performance.now = () => now;
  };
  window.__simStep = (frames) => {
    for (let i = 0; i < frames; i += 1) {
      now += 1000 / 60;
      const batch = queue;
      queue = [];
      for (const callback of batch) callback(now);
    }
  };
};

/** Plain steering: dodge, chase energy, stay in range of bosses. */
const BOT = ({ world, formation, mortal, tactical = false, anatomy = [], plant = "", signals = false, anomaly = "", plans = "ignore", guards = false, food = "ignore", plays = false, truce = "ignore", kin = "leave", duels = "ignore", hush = false, way = "heal", code = "7S50-WH9H" }) => {
  const sim = () => window.__ORBI_SIM__;
  window.__ORBI_SIM_SKIP_RENDER__ = true;
  window.__simManual();
  ({
    CAMPAIGN: sim().startCampaignGame,
    ASTERIA: sim().startWorldRouteGame,
    FERRUM: sim().startFerrumWorldRouteGame,
    PYRA: sim().startPyraWorldRouteGame,
    INFINITE: sim().startInfiniteGame,
    EXPEDITION: sim().startExpeditionGame,
    DAILY: sim().startDailyGame,
    SUMMIT: sim().startSummitGame,
    NULA: () => sim().startRealmGame("NULA"),
    NIGHT: () => sim().startRealmGame("NIGHT"),
    MAREA: () => sim().startRealmGame("MAREA"),
    SIMBIA: () => sim().startRealmGame("SIMBIA"),
    UNIVERSE: () => sim().startUniverseGame(code),
  })[world]();
  const log = { sectors: [], enemies: {}, seen: new Set(), sector: 0, bossOut: false,
    minShield: {} };
  window.__simLog = log;
  window.__simPlay = (decisions) => {
    const game = sim();
    for (let n = 0; n < decisions; n += 1) {
      if (!game.loopActiveRef.current || game.isPausedRef.current ||
          game.isUpgradeSelectionOpenRef.current || game.readsExpeditionMap()) return;
      const player = game.playerPosRef.current;
      // A pilot answers a Cartographer by changing formation.
      log.formation ??= formation;
      for (const enemy of game.enemiesRef.current) {
        if (enemy.cartographer?.phase === "MIRROR" &&
            enemy.cartographer.copied === log.formation) {
          log.formation = log.formation === "LINE" ? "CIRCLE" : "LINE";
        }
      }
      const dance = game.danceRef?.current;
      if (!plays || !dance || (!dance.run && !(log.teach > 0 && log.teach < 3))) game.activeFormationRef.current = log.formation;
      if (plays && dance) {
        const now = game.timeElapsedRef.current, hero = game.pactRef.current.hero, face = ({ id, level, xp, affinity, energyId }) => JSON.stringify([id, level, xp, affinity, energyId]);
        if (!hero && log.halves) {
          // Whoever comes back has to be who left; what waited for them only comes afterwards.
          log.returned = (log.returned ?? 0) + log.halves.filter((one) => game.swarmRef.current.some((member) => member.id === JSON.parse(one)[0])).length;
          log.halves = null;
        }
        if (hero && !log.halves) log.halves = hero.crew.map(face);
        if (hero && hero.crew.map(face).join() !== log.halves.join()) log.changed = true;
        if (game.handlePact()) (log.pacts ??= []).push(game.pactRef.current.hero.id);
        // The first time by hand, and from then on by heart.
        if (!log.teach && now > 15_000 && game.waveActiveRef.current && !dance.play) { log.teach = 1; log.teachMs = now; game.triggerFormationChange("CIRCLE"); }
        else if (log.teach === 1 && now - log.teachMs > 1_700) { log.teach = 2; game.triggerFormationChange("SHIELD"); }
        else if (log.teach === 2 && now - log.teachMs > 2_100 && game.handleDashActivation()) log.teach = 3;
        else if (dance.play && game.waveActiveRef.current && game.handlePlay()) log.danced = (log.danced ?? 0) + 1;
      }
      for (const [place, energy] of anatomy) {
        if (game.anatomyRef.current.places[place] !== energy &&
            game.swarmRef.current.some((member) => member.energyId === energy)) {
          game.seatEnergy(game.anatomyRef.current, place, energy);
        }
      }
      if (plant && game.plantRef.current.id !== plant && game.swarmRef.current.length >= 3) {
        // The trio is a given here: what is measured is the plant, not the luck.
        const trio = game.powerPlants.find(({ id }) => id === plant).trio;
        trio.forEach((energy, index) => {
          if (!game.swarmRef.current.some((member) => member.energyId === energy)) game.swarmRef.current[index].energyId = energy;
        });
        game.lightPlant(plant);
      }
      // Every sector from the second one runs under the same anomaly.
      if (anomaly && game.waveActiveRef.current && !game.bossActiveRef.current && game.currentWaveRef.current >= 2 &&
          (game.anomalyRef.current.id !== anomaly || game.anomalyRef.current.sector !== game.currentWaveRef.current)) {
        game.startAnomaly(anomaly, game.currentWaveRef.current);
        log.anomalies = (log.anomalies ?? 0) + 1;
      }
      // Four stay on guard in a square around the centre, and are renewed as they return.
      if (guards && !game.realmRef?.current && game.postsRef.current.posts.length < 4 && game.timeElapsedRef.current - (log.guardMs ?? 0) > 2_500) {
        log.guardMs = game.timeElapsedRef.current;
        const [x, y] = [[660, 380], [900, 380], [900, 600], [660, 600]].find(([px, py]) =>
          !game.postsRef.current.posts.some((post) => Math.hypot(post.x - px, post.y - py) < 60)) ?? [780, 480];
        game.holdAt(x, y);
      }
      // Every three seconds a point is marked: foe, star or crystals in turn.
      if (signals && game.timeElapsedRef.current - (log.signalMs ?? 0) > 3_000) {
        log.signalMs = game.timeElapsedRef.current;
        log.signals = (log.signals ?? 0) + 1;
        const goal = game.missionRef.current && game.projectMissionGoal(game.missionRef.current, player.x, player.y);
        const foe = game.enemiesRef.current.find((enemy) => !enemy.isDead);
        const aim = [foe, goal, game.resourcesRef.current[0], { x: player.x + 130, y: player.y }][log.signals % 4];
        if (aim) game.sendSignal(aim.x, aim.y);
      }
      // How long the boss stood: the only fight without a spawn limit.
      if (game.bossActiveRef.current && game.bossRef.current && !game.bossRef.current.isDead && !game.huntRef?.current) {
        const { archonAttack, omegaAttack, solfernaxAttack, bossChassis } = game.bossRef.current;
        const phased = archonAttack ?? omegaAttack ?? solfernaxAttack;
        const used = phased ? phased.stage === "ACTIVE" && `${bossChassis}:${phased.phase}` : game.bossCurrentAttackRef.current;
        if (used) (log.bossAttacks ??= {})[used] = (log.bossAttacks[used] ?? 0) + 1;
        if (game.bossContractRef.current) log.pact = { ...game.bossContractRef.current };
        log.bossFrom ??= game.timeElapsedRef.current;
        log.bossSeconds = Math.round((game.timeElapsedRef.current - log.bossFrom) / 100) / 10;
      }
      if (!mortal) game.invincibilityTimerRef.current = 500;
      let ax = (800 - player.x) * 0.0016, ay = (480 - player.y) * 0.0016;
      const push = (x, y, radius, power) => {
        const dx = player.x - x, dy = player.y - y, d = Math.hypot(dx, dy) || 1;
        if (d >= radius) return;
        const weight = (1 - d / radius) * power;
        ax += (dx / d) * weight;
        ay += (dy / d) * weight;
      };
      for (const enemy of game.enemiesRef.current) {
        if (enemy.isDead) continue;
        if (!log.seen.has(enemy.id)) {
          log.seen.add(enemy.id);
          const bucket = (log.enemies[game.currentWaveRef.current] ??= {});
          bucket[enemy.type] = (bucket[enemy.type] ?? 0) + 1;
        }
        if (enemy.isBoss) {
          const dx = player.x - enemy.x, dy = player.y - enemy.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d > 210) { ax -= (dx / d) * 2.2; ay -= (dy / d) * 2.2; }
          push(enemy.x, enemy.y, 170, 3);
          // Bosses enter from above; only leaving AFTER arriving is a defect.
          const { width, height } = game.arena();
          const inside = enemy.x >= 0 && enemy.x <= width && enemy.y >= 0 && enemy.y <= height;
          const settled = enemy.y >= 60 && enemy.y <= 900 && inside;
          if (settled) log.bossArrived = enemy.id;
          else if (!inside && log.bossArrived === enemy.id && !(game.huntRef?.current?.fleeMs >= 0)) {
            const by = Math.max(-enemy.x, enemy.x - width, -enemy.y, enemy.y - height);
            log.bossOut ||= { type: enemy.type, by: 0, frames: 0, x: 0, y: 0 };
            log.bossOut.frames += 1;
            if (by > log.bossOut.by) Object.assign(log.bossOut, {
              by: Math.round(by), x: Math.round(enemy.x), y: Math.round(enemy.y),
            });
          }
        } else if (enemy.corrupt?.phase === "KNEEL" || enemy.thief?.captive) {
          // Help the kneeling ORBI and run after the thief.
          const dx = enemy.x - player.x, dy = enemy.y - player.y, d = Math.hypot(dx, dy) || 1;
          if (d > 60) { ax += (dx / d) * 2.4; ay += (dy / d) * 2.4; }
        } else push(enemy.x, enemy.y, 120, 3);
      }
      for (const shot of game.projectilesRef.current) {
        if (!shot.fromPlayer && shot.life > 0) push(shot.x, shot.y, 90, 3);
      }
      const gas = 960 - (game.spaceRef?.current.count[0] ?? 960);
      if (game.waveActiveRef.current || game.bossActiveRef.current) {
        log.gasSum = (log.gasSum ?? 0) + gas; log.gasLooks = (log.gasLooks ?? 0) + 1; log.gasPeak = Math.max(log.gasPeak ?? 0, gas);
      }
      const table = game.foodRef?.current;
      if (food === "cut" && table?.phase === "OPEN") {
        const guest = table.guests.find(({ state }) => state === "EATING");
        const at = guest ? { x: (table.x + guest.x) / 2, y: (table.y + guest.y) / 2 } : table, dx = at.x - player.x, dy = at.y - player.y, d = Math.hypot(dx, dy) || 1;
        if (d > 24) { ax += (dx / d) * 4.6; ay += (dy / d) * 4.6; }
        if (guest && d < 120) game.handleDashActivation();
      }
      const debt = game.debtRef?.current;
      if (debt && (debt.phase === "PLEA" && truce !== "ignore" || debt.phase === "KIN" && kin === "save")) {
        const dx = debt.x - player.x, dy = debt.y - player.y, d = Math.hypot(dx, dy) || 1;
        if (d > 20) { ax += (dx / d) * 5.4; ay += (dy / d) * 5.4; }
        if (truce === "finish" && debt.phase === "PLEA" && d < 110) game.handleDashActivation();
      }
      if (debt?.phase === "KIN" && kin === "leave" || debt?.phase === "PLEA" && truce === "ignore") push(debt.x, debt.y, 170, 7);
      if (debt && log.debt?.at(-1) !== debt.phase && debt.phase !== "NONE") (log.debt ??= []).push(debt.phase), (log.debtAt ??= []).push(game.currentWaveRef.current);
      const plan = game.duoRef.current.plan, shield = game.shieldRef.current;
      if (plan) {
        log.planHurt = (log.planHurt ?? 0) + Math.max(0, (log.planShield ?? shield) - shield);
        log.planShield = shield;
        if (plans === "break") {
          const { holder } = plan, dx = holder.x - player.x, dy = holder.y - player.y, d = Math.hypot(dx, dy) || 1;
          if (d > 70) { ax += (dx / d) * 4.4; ay += (dy / d) * 4.4; }
          if (d < 130) game.handleDashActivation();
          if (log.planCalled !== plan) { log.planCalled = plan; game.sendSignal(holder.x, holder.y); }
        }
      } else log.planShield = undefined;
      const rival = game.bossActiveRef.current && game.bossIntroTimeRef.current === null ? game.bossRef.current : null, orchestra = rival?.cacophony;
      if (rival?.reverse || orchestra) {
        const told = (log.told ??= {}), key = orchestra ? "CACOPHONY" : "REVERSE";
        const one = (told[key] ??= { hurt: 0, open: 0, frames: 0, took: 0 });
        one.hurt += Math.max(0, (log.duelShield ?? shield) - shield);
        log.duelShield = shield;
        one.frames += 1;
        if (orchestra ? orchestra.exposedMs > 0 : rival.reverse.stage === "DAZZLED") one.open += 1;
        if (orchestra) one.took = Math.max(one.took, orchestra.recovered);
        else one.uses = rival.reverse.energies.join("+");
        if (duels === "play") {
          const held = orchestra?.stolen.filter((item) => !item.free && item.flyMs <= 0)
            .sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y))[0];
          if (held) {
            const dx = held.x - player.x, dy = held.y - player.y, d = Math.hypot(dx, dy) || 1;
            ax += (dx / d) * 4.4; ay += (dy / d) * 4.4;
          }
          for (const { shape, inMs } of (orchestra ?? rival.reverse).blows) {
            if (inMs > 700 || inMs < -200) continue;
            if (shape.kind === "DISC") push(shape.x, shape.y, shape.reach + 46, 9);
            else {
              const dx = player.x - shape.x, dy = player.y - shape.y, d = Math.hypot(dx, dy) || 1;
              const ring = shape.kind === "RING", off = ring ? d - shape.reach : dy * Math.cos(shape.angle) - dx * Math.sin(shape.angle);
              const along = ring ? 1 : dx * Math.cos(shape.angle) + dy * Math.sin(shape.angle);
              if (along < 0 || Math.abs(off) > shape.half + 34) continue;
              const way = (off >= 0 ? 1 : -1) * 7 * (1 - Math.abs(off) / (shape.half + 60));
              ax += (ring ? dx / d : -Math.sin(shape.angle)) * way;
              ay += (ring ? dy / d : Math.cos(shape.angle)) * way;
            }
          }
        }
      } else log.duelShield = undefined;
      const realm = game.realmRef?.current;
      if (realm?.id === "NULA") {
        const nula = realm.nula, foes = game.enemiesRef.current, { width, height } = game.arena();
        const told = (log.told ??= { heard: 0, touches: 0, songs: 0, quiet: 0, stages: [] });
        if (hush && !nula.hushed && nula.stage > 0) game.handlePact();
        if (nula.stage !== log.nulaStage) { log.nulaStage = nula.stage; told.stages.push(Math.round(game.timeElapsedRef.current / 1000)); }
        told.heard = nula.heard; told.quiet = nula.silent;
        if (shield < (log.nulaShield ?? shield)) told.touches += 1;
        log.nulaShield = shield;
        ax = 0; ay = 0;
        const voice = nula.voices.filter(({ free }) => !free).sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y))[0];
        const great = foes.find(({ hollow, isDead }) => hollow && !isDead);
        let goal = voice ?? (nula.gate.open ? nula.gate : null);
        if (great) {
          const bell = nula.gongs.filter(({ broken }) => !broken).sort((a, b) => Math.hypot(b.x - great.x, b.y - great.y) - Math.hypot(a.x - great.x, a.y - great.y))[0];
          if (bell && great.hollow.mind === "WANDER" && !nula.singer && nula.singMs <= 0) { game.holdAt(bell.x, bell.y); told.songs += 1; }
          const dx = player.x - great.x, dy = player.y - great.y, d = Math.hypot(dx, dy) || 1;
          goal = { x: Math.max(120, Math.min(width - 120, great.x + dx / d * 330)), y: Math.max(120, Math.min(height - 120, great.y + dy / d * 330)) };
          if (["AIM", "RUSH"].includes(great.hollow.mind)) {
            const side = Math.sign(dx * Math.sin(great.hollow.angle) - dy * Math.cos(great.hollow.angle)) || 1;
            ax += Math.sin(great.hollow.angle) * side * 6; ay -= Math.cos(great.hollow.angle) * side * 6;
          }
        } else if (goal && voice) {
          const guard = foes.find(({ ear, x, y }) => ear && ear.mind !== "HUNT" && Math.hypot(x - goal.x, y - goal.y) < 130);
          if (guard && Math.hypot(goal.x - player.x, goal.y - player.y) < 330 && !nula.singer && nula.singMs <= 0) { game.holdAt(goal.x + (goal.x > width / 2 ? -330 : 330), goal.y); told.songs += 1; }
        }
        if (goal) { const dx = goal.x - player.x, dy = goal.y - player.y, d = Math.hypot(dx, dy) || 1; if (d > 12) { ax += dx / d * 3; ay += dy / d * 3; } }
        for (const foe of foes) if (!foe.isDead) push(foe.x, foe.y, foe.size + 74, 8);
        // Nobody insists forever against a wall of sleepers.
        if (Math.floor(nula.ageMs / 2_500) !== log.nulaTurn) {
          log.nulaTurn = Math.floor(nula.ageMs / 2_500);
          log.nulaDetour = !great && Math.hypot(player.x - (log.nulaX ?? 0), player.y - (log.nulaY ?? 0)) < 36 ? nula.ageMs + 900 : 0;
          log.nulaX = player.x; log.nulaY = player.y; log.nulaAngle = Math.random() * 6.28;
        }
        if (nula.ageMs < log.nulaDetour) { ax = Math.cos(log.nulaAngle) * 5; ay = Math.sin(log.nulaAngle) * 5; }
      } else if (realm?.id === "NIGHT") {
        const night = realm.night, { core } = night, told = (log.told ??= { low: 100, charge: [], swarm: [], posts: 0 });
        told.low = Math.min(told.low, Math.round(core.integrity));
        if (night.phase === "NIGHT" && told.charge.length < night.night) { told.charge.push(Math.round(night.charge)); told.swarm.push(game.swarmRef.current.length); }
        const posts = game.postsRef.current.posts;
        if (guards && night.phase !== "DAWN" && night.ageMs - (log.guardMs ?? -9e9) > 2_500 && posts.length < 6 && game.swarmRef.current.length - posts.length > 5 && night.leftMs < 26_000) {
          log.guardMs = night.ageMs;
          const angle = posts.length * Math.PI / 3 + 0.5;
          game.holdAt(core.x + Math.cos(angle) * 190, core.y + Math.sin(angle) * 190);
          told.posts = Math.max(told.posts, posts.length);
        }
        if (night.phase === "NIGHT" || night.phase === "DUSK") {
          const angle = night.ageMs * 0.0006, dx = core.x + Math.cos(angle) * 170 - player.x, dy = core.y + Math.sin(angle) * 170 - player.y, d = Math.hypot(dx, dy) || 1;
          ax = ax * 0.55 + dx / d * 2.4; ay = ay * 0.55 + dy / d * 2.4;
        }
      }
      if (realm?.id === "MAREA" || realm?.id === "SIMBIA") {
        const foes = game.enemiesRef.current.filter(({ isDead }) => !isDead), { width, height } = game.arena(), told = (log.told ??= { hurt: 0, low: 100, at: [] });
        const from = (at) => Math.hypot(at.x - player.x, at.y - player.y), near = (list) => [...list].sort((a, b) => from(a) - from(b))[0];
        if (shield < (log.realmShield ?? shield) - 1) told.hurt += 1;
        log.realmShield = shield; told.low = Math.min(told.low, Math.round(shield));
        const seconds = Math.round(game.timeElapsedRef.current / 1000), step = realm.id === "MAREA" ? realm.tide.stage : realm.symbia.healed + realm.symbia.broken;
        if (step !== log.realmStep) { log.realmStep = step; told.at.push(seconds); }
        let goal = null, stay = 0;
        ax *= 0.8; ay *= 0.8;
        if (realm.id === "MAREA") {
          const { tide } = realm, wet = tide.phase === "HIGH" && tide.leftMs > 1_500 || tide.phase === "RISING" && tide.leftMs < 2_800;
          const island = [...tide.islands].sort((a, b) => from(a) - a.r - from(b) + b.r)[0], boss = foes.find(({ type }) => type === "TIDE_UNDERTOW");
          const nests = tide.nests.filter(({ broken }) => !broken), nest = near(nests.filter(({ up }) => up)) ?? near(nests), wreck = near(tide.wrecks.filter(({ open }) => !open));
          if (wet) goal = island;
          else if (boss) { goal = boss.wild.mind === "GROUND" ? boss : island; stay = goal === boss ? 235 : 0; }
          else if (wreck && from(wreck) < 330) goal = wreck;
          else if (nest) { goal = nest; stay = 150; }
          for (const vent of tide.vents) if (vent.stage !== "IDLE") push(vent.x, vent.y, 110, 12);
          for (const blast of tide.blasts) push(blast.x, blast.y, blast.r + 50, 14);
        } else {
          const { symbia } = realm, sick = symbia.hearts.filter(({ open, state }) => open && state === "SICK"), heart = sick.find(({ guarded }) => guarded) ?? near(sick);
          const king = foes.find(({ type }) => type === "SYMBIA_TIZON");
          if (heart) {
            goal = heart; stay = way === "heal" ? 175 : 150;
            if (way === "heal" && !heart.guarded && from(heart) < 290 && symbia.ageMs - (log.plantMs ?? -9e9) > 900) { log.plantMs = symbia.ageMs; game.holdAt(heart.x + 64, heart.y + 44); }
            if (heart.mother && king && way === "heal" && heart.guarded) { goal = king; stay = 215; }
          }
          for (const blast of symbia.blasts) push(blast.x, blast.y, blast.r + 50, 14);
        }
        for (const foe of foes) if (foe.wild && !foe.wild.harmless) {
          push(foe.x, foe.y, foe.size + 78, 9);
          if (foe.wild.mind !== "AIM") continue;
          const dx = player.x - foe.x, dy = player.y - foe.y, off = dy * Math.cos(foe.wild.angle) - dx * Math.sin(foe.wild.angle), along = dx * Math.cos(foe.wild.angle) + dy * Math.sin(foe.wild.angle);
          if (along > 0 && along < foe.wild.length + 60 && Math.abs(off) < foe.size + 60) { const side = off >= 0 ? 1 : -1; ax -= Math.sin(foe.wild.angle) * side * 9; ay += Math.cos(foe.wild.angle) * side * 9; }
        }
        if (goal) { const dx = goal.x - player.x, dy = goal.y - player.y, d = Math.hypot(dx, dy) || 1; if (d > stay + 14) { ax += dx / d * 3.4; ay += dy / d * 3.4; } else if (d < stay - 30) { ax -= dx / d * 2; ay -= dy / d * 2; } }
        if (player.x < 60) ax += 4; if (player.x > width - 60) ax -= 4; if (player.y < 60) ay += 4; if (player.y > height - 60) ay -= 4;
      }
      if (tactical) {
        // Whoever is about to strike should have a comrade in the way.
        const aim = game.collectOmens().filter((omen) => !omen.active)
          .sort((a, b) => b.progress - a.progress)[0];
        const shield = aim && game.enemiesRef.current
          .filter((enemy) => !enemy.isDead && !enemy.isBoss && enemy.id !== aim.sourceId)
          .sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y))[0];
        if (shield && Math.hypot(shield.x - player.x, shield.y - player.y) < 330) {
          const lx = shield.x - aim.x, ly = shield.y - aim.y, l = Math.hypot(lx, ly) || 1;
          const dx = shield.x + lx / l * 105 - player.x, dy = shield.y + ly / l * 105 - player.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d > 14) { ax += (dx / d) * 2; ay += (dy / d) * 2; }
          if (Math.hypot(shield.x - player.x, shield.y - player.y) < 90) game.handleDashActivation();
        }
      }
      // World laws: step off announced presses and vents, vent heat in time.
      const law = game.worldLawRef.current;
      for (const zone of [...law.presses, ...law.vents]) {
        if (zone.phase === "WARN") push(zone.x, zone.y, 130, 3.4);
      }
      if (law.heat > 86) game.handleDashActivation();
      let best = null, bestDistance = Infinity;
      for (const item of game.resourcesRef.current) {
        if (item.consumed) continue;
        const d = Math.hypot(item.x - player.x, item.y - player.y) *
          (item.type === "ORBI" ? 0.45 : 1);
        if (d < bestDistance) { bestDistance = d; best = item; }
      }
      if (best) {
        const dx = best.x - player.x, dy = best.y - player.y, d = Math.hypot(dx, dy) || 1;
        ax += (dx / d) * 1.1;
        ay += (dy / d) * 1.1;
      }
      // The sector's mission: go where it asks, and Dash through cages.
      const mission = game.missionRef.current;
      const goal = mission && game.waveActiveRef.current
        ? game.projectMissionGoal(mission, player.x, player.y) : null;
      if (goal) {
        const dx = goal.x - player.x, dy = goal.y - player.y, d = Math.hypot(dx, dy) || 1;
        const rest = { SPARKS: 12, CAGES: 30, HAUL: 24, REACTOR: 120 }[mission.kind] ?? 60;
        if (d > rest) { ax += (dx / d) * 2.1; ay += (dy / d) * 2.1; }
        if (mission.kind === "CAGES" && d < 120) game.handleDashActivation();
        if (mission.kind === "SPARKS" && d < 170) game.handleDashActivation();
      }
      // Tame the law of the world when it is on the way.
      const tame = game.waveActiveRef.current
        ? game.projectTamingGoal(law, player.x, player.y) : null;
      if (tame) {
        const dx = tame.x - player.x, dy = tame.y - player.y, d = Math.hypot(dx, dy) || 1;
        const rest = law.law === "GRAVITY" ? 95 : 24;
        const weight = goal ? (d < 260 ? 1.3 : 0) : 1.7;
        if (d > rest) { ax += (dx / d) * weight; ay += (dy / d) * weight; }
      }
      if (mission) (log.missions ??= {})[mission.key] = `${mission.kind}:${mission.outcome}`;
      // Between sectors, take a different gate each time.
      const gates = game.portalsRef.current.portals;
      if (gates.length > 0) {
        const gate = gates[(game.currentWaveRef.current + log.seen.size) % gates.length];
        log.gate ??= {};
        const goal = log.gate[game.currentWaveRef.current] ??= gate.kind;
        const target = gates.find((item) => item.kind === goal) ?? gate;
        const dx = target.x - player.x, dy = target.y - player.y, d = Math.hypot(dx, dy) || 1;
        ax = (dx / d) * 3; ay = (dy / d) * 3;
      }
      const keys = game.keysPressedRef.current;
      keys.D = ax > 0.25; keys.A = ax < -0.25;
      keys.S = ay > 0.25; keys.W = ay < -0.25;
      const sectorNow = game.currentWaveRef.current;
      log.minShield[sectorNow] = Math.round(Math.min(
        log.minShield[sectorNow] ?? Infinity, game.shieldRef.current));
      if (game.currentWaveRef.current !== log.sector) {
        log.sector = game.currentWaveRef.current;
        const swarm = game.swarmRef.current;
        log.sectors.push({
          sector: log.sector,
          seconds: Math.round(game.timeElapsedRef.current / 1000),
          swarm: swarm.length,
          maxLevel: Math.max(0, ...swarm.map((member) => member.level)),
          upgrades: Object.values(game.activeRunUpgradesRef.current)
            .reduce((sum, stacks) => sum + stacks, 0),
          shield: Math.round(game.shieldRef.current),
        });
      }
      window.__simStep(3);
    }
  };
};

const outDir = await mkdtemp(join(tmpdir(), "orbi-sim-"));
const vite = "node_modules/vite/bin/vite.js";
const run = (argv) => new Promise((resolve, reject) => {
  const child = spawn(process.execPath, argv, { stdio: ["ignore", "ignore", "inherit"] });
  child.on("exit", (code) => code === 0 ? resolve() : reject(new Error(`exit ${code}`)));
});

let server, browser;
const results = [];
try {
  await run([vite, "build", "--mode", "sim", "--outDir", outDir, "--emptyOutDir", "--logLevel", "error"]);
  server = spawn(process.execPath, [vite, "preview", "--outDir", outDir, "--host",
    "127.0.0.1", "--port", String(port), "--strictPort"], { stdio: "ignore" });
  const url = `http://127.0.0.1:${port}/`;
  for (let i = 0; i < 100; i += 1) {
    try { if ((await fetch(url)).ok) break; } catch { /* starting */ }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.ORBI_CHROME_PATH || undefined,
    args: ["--no-sandbox", "--mute-audio", "--use-gl=angle",
      "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  for (const world of worlds) for (let index = 0; index < runs; index += 1) {
    const context = await browser.newContext({
      viewport: { width: viewWidth, height: viewHeight }, serviceWorkers: "block",
      ...(args.hand ? { isMobile: true, hasTouch: true } : {}) });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(String(error)));
    await page.addInitScript(CLOCK);
    if (args.echo) {
      await page.addInitScript(() => localStorage.setItem("orbi_energy_swarm_echo_v1",
        JSON.stringify({ version: 1, formation: "CIRCLE", sector: 6, score: 9000,
          orbs: ["FOTON", "HYDRO", "AERO", "TERMO", "MAGNE", "ATON", "KINETRIX", "H2NOVA"]
            .map((energyId, index) => ({ energyId, level: 5 - (index >> 1) })) })));
    }
    if (world === "INFINITE") {
      await page.addInitScript(() => localStorage.setItem("orbi_energy_swarm_stats_v2",
        JSON.stringify({ bestInfiniteSector: 11, bestInfiniteWave: 1 })));
    }
    await page.goto(url, { waitUntil: "load" });
    await page.waitForFunction(() => window.__ORBI_SIM__);
    await page.waitForTimeout(300);
    if (world === "LAB") {
      const puzzles = await solveLab(page, { only: args.only, onSolved: ({ id, solved, ms, tally }) => console.log(
        `LAB       #${index + 1} ${id.padEnd(10)} ${solved ? "solved" : "NOT SOLVED"} ${(ms / 1000).toFixed(1)}s ${solved ? "" : JSON.stringify(tally)}`) });
      results.push({ world, run: index + 1, outcome: puzzles.every(({ solved }) => solved) ? "victory" : "unsolved", errors, puzzles });
      if (errors.length) console.log(errors.slice(0, 3));
      await context.close();
      continue;
    }
    await page.evaluate(BOT, { world, formation, mortal, tactical, anatomy, plant, signals, anomaly, plans, guards, food, plays, truce, kin, duels, hush, way, code });
    await page.waitForTimeout(120);
    if ((world === "INFINITE" || world === "UNIVERSE") && Number(args.from) > 11) await page.evaluate((sector) => window.__ORBI_SIM__.jumpInfinite(sector), Number(args.from));
    let outcome = "timeout", stall = null, stallSector = 0, stallFrom = 0;
    for (;;) {
      await page.evaluate((paint) => {
        window.__simPlay(40);
        if (!paint) return;
        // Drawing is skipped for speed; this catches a scene that cannot be drawn.
        window.__ORBI_SIM_SKIP_RENDER__ = false;
        window.__simPlay(1);
        window.__ORBI_SIM_SKIP_RENDER__ = true;
      }, Boolean(args.view));
      // Yield to React so state-driven screens (upgrades, results) can mount.
      await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 0)));
      const state = await page.evaluate(({ home, pact, hunt }) => {
        const game = window.__ORBI_SIM__;
        // At the map: go home when asked to, otherwise any road that is open.
        if (game.readsExpeditionMap() && !game.isUpgradeSelectionOpenRef.current && !game.isGameOver) {
          const trip = game.expeditionRef.current, stop = trip.path.length;
          if (home && stop >= home) game.returnFromExpedition();
          else {
            // A world the Devourer swallowed is no road; sometimes the pilot pays to keep one.
            if (stop > 0 && Math.random() < 0.4) game.defendFromMap();
            const here = (stop ? trip.map[stop - 1][trip.path[stop - 1]].links : trip.map[0].map((_, lane) => lane))
              .filter((lane) => !trip.eaten.includes(trip.map[stop][lane]));
            const wanted = here.filter((lane) => game.prowlsAt(trip, trip.map[stop][lane]) === (hunt === "follow"));
            const roads = hunt === "any" || wanted.length === 0 ? here : wanted;
            const node = trip.map[stop][roads[Math.floor(Math.random() * roads.length)]];
            game.travelTo(node.lane);
            (window.__simLog.stops ??= []).push(`${node.world.split("_")[0]}:${node.route}:${node.mission}`);
          }
        }
        if (game.activeThreatIntel) game.setActiveThreatIntel(null);
        const climb = game.summitRef.current;
        if (climb?.offers.length > 0) {
          const pick = Math.floor(Math.random() * climb.offers.length), log = window.__simLog;
          const fought = game.timeElapsedRef.current;
          (log.duels ??= []).push(`${climb.duels[climb.duel].boss.split("_")[0]}:${Math.round((fought - (log.duelFrom ?? 0)) / 1000)}s`);
          log.duelFrom = fought;
          (log.loans ??= []).push(climb.offers[pick].id);
          game.takeLoan(pick);
        } else if (game.contractOfferRef.current) game.signBossContract(pact);
        else if (game.isUpgradeSelectionOpenRef.current) game.selectUpgradeByIndex(0);
        if (game.isPausedRef.current && !game.isGameOver) game.setPausedState(false);
        if (game.combatResonanceRef.current.resonance >= 100) game.handleOverdriveActivation();
        return {
          over: game.isGameOver, victory: game.victory,
          sector: game.currentWaveRef.current + (game.summitRef.current?.duel ?? 0) / 10,
          infinite: game.runtimeProgressionRef.current.mode === "INFINITE",
          minutes: game.timeElapsedRef.current / 60000,
          boss: game.bossActiveRef.current,
          trip: game.expeditionRef.current?.outcome,
        };
      }, { home, pact, hunt });
      // A sector that does not end is a defect no total would show: say what was left.
      if (state.sector !== stallSector) { stallSector = state.sector; stallFrom = state.minutes; }
      if (!stall && state.minutes - stallFrom > 4 && !state.boss) {
        stall = await page.evaluate(() => {
          const game = window.__ORBI_SIM__, near = game.playerPosRef.current;
          return { sector: game.currentWaveRef.current, player: [Math.round(near.x), Math.round(near.y)],
            waveActive: game.waveActiveRef.current, mission: game.missionRef.current?.kind,
            enemies: game.enemiesRef.current.map((enemy) => ({ type: enemy.type,
              at: [Math.round(enemy.x), Math.round(enemy.y)], health: Math.round(enemy.health),
              phase: enemy.corrupt?.phase ?? enemy.thief?.phase ?? enemy.cartographer?.phase })) };
        });
      }
      if (state.over) { outcome = state.victory ? "victory"
        : state.trip === "RETURNED" ? "returned" : `death@${state.sector}`; break; }
      if (state.infinite && state.sector > until) { outcome = "victory"; break; }
      if (state.minutes > maxMinutes) break;
    }
    const summary = await page.evaluate(() => {
      const game = window.__ORBI_SIM__, log = window.__simLog, swarm = game.swarmRef.current;
      return {
        seconds: Math.round(game.timeElapsedRef.current / 1000),
        kills: game.runEnemiesDestroyedRef.current,
        swarm: swarm.length,
        maxLevel: Math.max(0, ...swarm.map((member) => member.level)),
        upgrades: { ...game.activeRunUpgradesRef.current },
        raiders: { ...game.raiderTallyRef.current },
        lawsTamed: game.lawsTamedRef.current,
        crossfire: { ...game.crossfireTallyRef.current },
        anatomy: { ...game.anatomyRef.current.places }, bossSeconds: log.bossSeconds,
        plant: game.plantRef.current.id, plantSeconds: Math.round(game.plantRef.current.litMs / 1000),
        plantActs: game.plantRef.current.acts,
        anomalies: window.__simLog.anomalies ?? 0,
        signals: game.signalRef?.current.given ?? 0,
        guards: game.postsRef?.current.planted ?? 0,
        space: game.spaceRef ? { mixes: { ...game.spaceNamedRef.current }, cells: Math.round((log.gasSum ?? 0) / Math.max(1, log.gasLooks ?? 1)), peak: log.gasPeak ?? 0 } : null,
        food: game.foodTallyRef?.current.open ? { ...game.foodTallyRef.current } : null,
        duo: game.duoRef?.current.given ? { given: game.duoRef.current.given, broken: game.duoRef.current.broken,
          finished: game.duoRef.current.finished, hurt: Math.round(log.planHurt ?? 0) } : null,
        realm: game.realmRef?.current && { steps: game.realmRef.current.id === "NULA" ? `${game.realmRef.current.nula.stage}/4` : game.realmRef.current.id === "MAREA" ? `${game.realmRef.current.tide.stage}/4 nests:${game.realmRef.current.tide.broken} tides:${game.realmRef.current.tide.tides} wrecks:${game.realmRef.current.tide.opened}` : game.realmRef.current.id === "SIMBIA" ? `healed:${game.realmRef.current.symbia.healed} broken:${game.realmRef.current.symbia.broken}` : `${game.realmRef.current.night.night}/3 ${game.realmRef.current.night.outcome}`, told: log.told },
        climb: game.summitRef?.current && { beaten: game.summitRef.current.beaten, duels: log.duels, told: log.told, loans: log.loans,
          total: Math.round(game.timeElapsedRef.current / 1000), shield: Math.round(game.shieldRef.current) },
        circuit: game.circuitRef?.current.fired ?? 0,
        memory: game.memoryRef ? {
          traits: game.voyageRef.current.traits.map(({ energy, trait }) => `${energy}/${trait}`),
          top: ["KILL", "BLOCK", "REACTION", "SIGNAL", "POST", "BOSS", "BRINK", "SECTOR"].map((deed) => `${deed}:${[...game.memoryRef.current.byId.values()]
            .map(({ deeds }) => Math.floor(deeds[deed] ?? 0)).sort((a, b) => b - a).slice(0, 4).join("/")}`),
          talks: JSON.parse(localStorage.getItem("orbi_energy_swarm_nexus_v1") ?? "null")?.last ?? null,
        } : null,
        plays: game.danceRef ? { pacts: log.pacts ?? [], returned: log.returned ?? 0, changed: Boolean(log.changed), danced: log.danced ?? 0, done: game.danceRef.current.done } : null,
        debt: log.debt ? log.debt.map((phase, index) => `${phase}@${log.debtAt[index]}`) : null, debtEnd: game.debtRef?.current.outcome ?? null,
        chains: game.thirdRef?.current.done ?? 0, chainKinds: game.thirdFoundRef?.current.size ?? 0,
        bossAttacks: log.bossAttacks, pact: log.pact,
        missions: log.missions, stops: log.stops,
        safe: game.expeditionRef.current?.secured,
        eaten: game.expeditionRef.current?.eaten.length,
        hunt: game.expeditionRef.current ? { ...game.expeditionRef.current.quarry,
          met: game.expeditionRef.current.met.map(({ stop, ageMs, before }) => `${stop}:${before}@${Math.round(ageMs / 1000)}s`) } : null,
        routes: log.gate ?? {},
        bossLeftArena: log.bossOut, minShield: log.minShield, sectors: log.sectors, enemies: log.enemies,
      };
    });
    results.push({ world, run: index + 1, outcome, errors, stall, ...summary });
    console.log(`${world.padEnd(9)} #${index + 1} ${outcome.padEnd(10)} ` +
      `${summary.seconds}s kills=${summary.kills} swarm=${summary.swarm} ` +
      `maxLevel=E${summary.maxLevel} raiders=${Object.values(summary.raiders).join("/")} ` +
      `${Object.values(summary.anatomy).join("/")} tamed=${summary.lawsTamed} boss=${summary.bossSeconds}s crossfire=${summary.crossfire.hits}/${summary.crossfire.kills} missions=${Object.values(summary.missions ?? {}).filter((m) => m.endsWith("DONE")).length}/${Object.keys(summary.missions ?? {}).length}` +
      `${summary.pact ? ` pact=-${summary.pact.veto}+${summary.pact.boost} used=${Object.keys(summary.bossAttacks ?? {})}` : ""}` +
      `${summary.anomalies ? ` anomalies=${summary.anomalies}` : ""}` +
      `${summary.signals ? ` signals=${summary.signals}` : ""}` +
      `${summary.guards ? ` guards=${summary.guards}` : ""}` +
      `${summary.space ? ` space=${summary.space.cells}/${summary.space.peak} ${Object.entries(summary.space.mixes).map(([id, times]) => `${id.toLowerCase().slice(0, 5)}:${times}`).join(",")}` : ""}` +
      `${summary.hunt ? ` hunt=${summary.hunt.name}:${summary.hunt.world.split("_")[0]} broken=${summary.hunt.broken} met=${summary.hunt.met.join(",") || "none"}` : ""}` +
      `${summary.food ? ` food=${summary.food.open}:cut${summary.food.cut}/fed${summary.food.fed}/thin${summary.food.thin}` : ""}` +
      `${summary.duo ? ` plans=${summary.duo.given}/${summary.duo.broken}/${summary.duo.finished} hurt=${summary.duo.hurt}` : ""}` +
      `${summary.realm ? ` realm=${summary.realm.steps} ${JSON.stringify(summary.realm.told ?? {})}` : ""}` +
      `${summary.climb ? ` climb=${summary.climb.beaten}/6 ${summary.climb.duels ?? ""} ${JSON.stringify(summary.climb.told ?? {})} loans=${summary.climb.loans ?? "none"} shield=${summary.climb.shield}` : ""}` +
      `${summary.circuit ? ` circuit=${summary.circuit}` : ""}` +
      `${summary.memory ? ` traits=${summary.memory.traits.length}[${summary.memory.traits.join(" ")}] ${summary.memory.top.join(" ")}` : ""}` +
      `${summary.plays?.pacts.length ? ` pacts=${summary.plays.pacts.join("+")} back=${summary.plays.returned}${summary.plays.changed ? " CHANGED" : ""}` : ""}` +
      `${summary.plays?.danced ? ` plays=${summary.plays.done}/${summary.plays.danced}` : ""}` +
      `${summary.debt ? ` debt=${summary.debt.join(">")}:${summary.debtEnd}` : ""}` +
      `${summary.chains ? ` chains=${summary.chains}/${summary.chainKinds}` : ""}` +
      `${summary.plantSeconds ? ` plant=${summary.plant}:${summary.plantSeconds}s/${summary.plantActs}` : ""}` +
      `${summary.bossLeftArena ? ` BOSS-LEFT-ARENA ${JSON.stringify(summary.bossLeftArena)}` : ""}` +
      `${stall ? ` STALLED ${JSON.stringify(stall)}` : ""}` +
      `${errors.length ? ` errors=${errors.length}` : ""}`);
    await context.close();
  }
} finally {
  await browser?.close();
  server?.kill("SIGTERM");
  await rm(outDir, { recursive: true, force: true });
}

if (args.out) {
  await mkdir(dirname(args.out), { recursive: true });
  await writeFile(args.out, `${JSON.stringify(results, null, 2)}\n`);
}
const broken = results.filter((result) => result.errors.length || result.plays?.changed || result.bossLeftArena || result.stall ||
  ((!mortal || result.world === "LAB") && result.outcome !== "victory"));
console.log(`SIM: ${broken.length ? "FAIL" : "PASS"} — ${results.length - broken.length}/${results.length} runs healthy`);
if (broken.length) process.exitCode = 1;
