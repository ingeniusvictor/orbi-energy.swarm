import { figureOf } from "./closeUp";
import { drawGlow, getForgedArt } from "./forgedArt";
import { drawForgedOrbi } from "./forgedOrbis";
import { getEvo8VisualStage } from "./orbiEvolution";
import { drawOrbiFace } from "./orbiFeelings";
import { PACT_MS, PACT_NOTICE_MS, pactCrew, pactOf, type PactHero, type PactId, type PactMember, type PactState } from "./orbiPact";
import { writeSwarmNotice } from "./swarmAnatomyArt";
import type { OrbiMember } from "./types";
import { RELIC_CELL, RELIC_COLUMNS } from "./upgradeRelics";

/** ES-26A — a double star: the body their energies make, and the two of them turning around it. */
interface View { left: number; top: number; right: number; bottom: number }
const TURN = Math.PI * 2;
/** The celestial bodies of the upgrades, seen here at work. */
const BODY: Readonly<Record<PactId, { cell: number; size: number }>> = {
  STAR: { cell: 0, size: 118 }, WORLD: { cell: 1, size: 118 }, COMET: { cell: 2, size: 136 },
  METEOR: { cell: 3, size: 112 }, PULSAR: { cell: 4, size: 146 }, QUASAR: { cell: 9, size: 132 },
};

const drawBody = (ctx: CanvasRenderingContext2D, id: PactId, turn: number, grow: number): void => {
  const art = getForgedArt("relics"), { cell, size } = BODY[id], side = size * grow;
  if (!art) return;
  ctx.save();
  ctx.rotate(turn);
  ctx.drawImage(art, cell % RELIC_COLUMNS * RELIC_CELL, Math.floor(cell / RELIC_COLUMNS) * RELIC_CELL, RELIC_CELL, RELIC_CELL, -side / 2, -side / 2, side, side);
  ctx.restore();
};
const ray = (ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, from: number, to: number, width: number, color: string, alpha: number): void => {
  const x0 = x + Math.cos(angle) * from, y0 = y + Math.sin(angle) * from, x1 = x + Math.cos(angle) * to, y1 = y + Math.sin(angle) * to;
  const light = ctx.createLinearGradient(x0, y0, x1, y1);
  light.addColorStop(0, "#ffffff");
  light.addColorStop(0.18, color);
  light.addColorStop(1, `${color}00`);
  ctx.globalAlpha = alpha * 0.34;
  ctx.strokeStyle = light;
  ctx.lineCap = "round";
  ctx.lineWidth = width * 2.6;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.globalAlpha = alpha;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.globalAlpha = 1;
};

export const drawPactHero = (ctx: CanvasRenderingContext2D, hero: PactHero, time: number, options: { still: boolean; soft: boolean; lite: boolean }): void => {
  const figure = figureOf("orbi");
  const { id, x, y, ageMs, angle, act } = hero, { color, reach } = pactOf(id);
  const born = Math.min(1, ageMs / 520), ease = 1 - (1 - born) ** 3, left = 1 - ageMs / PACT_MS;
  // The last three seconds it breathes: it is about to be two again.
  const farewell = ageMs > PACT_MS - 3_000 && !options.still ? 0.86 + 0.14 * Math.sin(ageMs * 0.014) : 1, strength = options.soft ? 0.6 : 1;
  ctx.save();
  if (id === "STAR" || id === "WORLD") {
    // In low quality the edge alone says how far it reaches.
    if (!options.lite) drawGlow(ctx, x, y, reach * 1.12, color, 0.3 * ease * strength);
    ctx.globalAlpha = 0.34 * ease;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    if (!options.lite) ctx.setLineDash([3, 9]);
    ctx.lineDashOffset = options.still ? 0 : -time * 0.012;
    ctx.beginPath(); ctx.arc(x, y, reach, 0, TURN); ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
  if (id === "PULSAR") for (const side of [0, Math.PI]) ray(ctx, x, y, angle + side, 16, reach * ease, 9, color, 0.86 * strength);
  if (id === "COMET" || id === "METEOR") {
    const long = id === "COMET" ? 9 : 7;
    for (let step = 1; step <= long; step += options.lite ? 2 : 1) {
      const back = step * (id === "COMET" ? 13 : 10), sway = Math.sin(time * 0.012 + step) * step * 0.7;
      drawGlow(ctx, x - Math.cos(angle) * back - Math.sin(angle) * sway, y - Math.sin(angle) * back + Math.cos(angle) * sway, 30 - step * 2.4, color, (0.62 - step * 0.055) * strength);
    }
  }
  if (act) {
    const run = act.ageMs / 460, fade = 1 - run;
    if (id === "QUASAR") {
      ray(ctx, act.x, act.y, act.angle, 14, reach, 15 * fade + 2, color, fade * strength);
      ray(ctx, act.x, act.y, act.angle + Math.PI, 14, reach * 0.3, 9 * fade + 1, color, fade * 0.7 * strength);
    } else {
      ctx.globalAlpha = fade * strength;
      ctx.strokeStyle = color;
      ctx.lineWidth = 7 * fade + 1;
      ctx.beginPath(); ctx.arc(act.x, act.y, reach * (0.25 + run * 0.9), 0, TURN); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  ctx.translate(x, y);
  ctx.scale(farewell, farewell);
  if (!options.lite) drawGlow(ctx, 0, 0, 62 * ease, color, 0.62 * strength);
  drawBody(ctx, id, id === "COMET" ? angle - Math.PI * 0.75 : id === "PULSAR" ? angle + Math.PI / 2 : id === "QUASAR" ? Math.sin(time * 0.0006) * 0.18 : options.still ? 0 : time * 0.0005, ease * figure * 0.72);
  // Its two halves never let go of each other: one always in front, one always behind.
  const spin = options.still ? 0.6 : ageMs * 0.0052, reachOf = 34 * figure * (1.7 - 0.7 * ease);
  for (const [index, member] of hero.crew.entries()) {
    const turn = spin + index * Math.PI, mx = Math.cos(turn) * reachOf, my = Math.sin(turn) * reachOf * 0.62;
    const one = { ...(member as unknown as OrbiMember), x: 0, y: 0, targetX: 0, targetY: 0, flashTicks: 0, evolutionStage: getEvo8VisualStage(member.level) };
    ctx.save();
    ctx.translate(mx, my);
    ctx.scale(figure, figure);
    drawForgedOrbi(ctx, one, index, time, 0);
    drawOrbiFace(ctx, one, { mood: "JOY", open: 1 }, null, index, time);
    ctx.restore();
  }
  // How long they have left, drawn around them: no number to read in the middle of a fight.
  ctx.globalAlpha = 0.95;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.arc(0, 0, 32 * figure, -Math.PI / 2, -Math.PI / 2 + TURN * Math.max(0, left)); ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
};

/** A thread of light between the two who would join, so the button never speaks of strangers. */
export const drawPactOffer = (ctx: CanvasRenderingContext2D, state: PactState, members: readonly PactMember[], time: number, still: boolean, lite: boolean): void => {
  const crew = state.offer ? pactCrew(state.offer, members) : null;
  if (!crew) return;
  const [a, b] = crew, { color } = pactOf(state.offer!), shine = still ? 0.8 : 0.62 + 0.3 * Math.sin(time * 0.005);
  ctx.save();
  ctx.strokeStyle = "#fff1c2";
  ctx.lineWidth = 1.8;
  ctx.globalAlpha = shine * 0.8;
  if (!lite) ctx.setLineDash([2, 7]);
  ctx.lineCap = "round";
  ctx.lineDashOffset = still ? 0 : -time * 0.02;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = color;
  ctx.globalAlpha = shine;
  for (const { x, y } of crew) { ctx.beginPath(); ctx.arc(x, y, 17, 0, TURN); ctx.stroke(); }
  ctx.restore();
};

export const drawPactNotice = (ctx: CanvasRenderingContext2D, state: PactState, view: View, language: "es" | "en", compact: boolean): void => {
  if (!state.notice) return;
  const { name, does, color, pair } = pactOf(state.notice.id);
  writeSwarmNotice(ctx, view, compact, state.notice.ageMs, PACT_NOTICE_MS, `${pair[0]} + ${pair[1]}: ${name[language]}`, does[language], color);
};
