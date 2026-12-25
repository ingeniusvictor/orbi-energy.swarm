import { drawGlow } from "./forgedArt";
import { getOrbiEnergyDefinition } from "./orbiEnergyCanon";
import { writeSwarmNotice } from "./swarmAnatomyArt";
import { WIRE_GROW_MS, type CircuitMember, type CircuitState, type Wire } from "./swarmCircuit";

interface View { left: number; top: number; right: number; bottom: number }

export const CIRCUIT_NOTICE_MS = 7_600;
const toneOf = (member: CircuitMember) =>
  member.energyId ? getOrbiEnergyDefinition(member.energyId).color : "#e2e8f0";

/**
 * The wires, under the ORBI: a filament of plasma that grows from both ends,
 * with sparks that gather as it fills. Full, it burns white and both ends shine.
 */
export const drawCircuit = (
  ctx: CanvasRenderingContext2D, state: CircuitState, members: readonly CircuitMember[],
  pilot: { x: number; y: number }, time: number, lite: boolean,
): void => {
  if (state.wires.length === 0) return;
  ctx.save();
  ctx.lineCap = "round";
  for (const [index, wire] of state.wires.entries()) {
    const a = members.find(({ id }) => id === wire.a), b = members.find(({ id }) => id === wire.b);
    if (!a || !b || !wire.touching) continue;
    const grown = Math.min(1, wire.ageMs / WIRE_GROW_MS), full = wire.charge >= 1;
    // It bows away from ENERGY, and breathes.
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const away = Math.hypot(mx - pilot.x, my - pilot.y) || 1;
    // Seats that almost touch arch further out, so the wire is seen past their bodies.
    const bow = 11 + Math.max(0, 74 - Math.hypot(a.x - b.x, a.y - b.y)) * 0.5 + Math.sin(time * 0.004 + index * 1.9) * 4;
    const cx = mx + ((mx - pilot.x) / away) * bow, cy = my + ((my - pilot.y) / away) * bow;
    const at = (t: number) => {
      const u = 1 - t;
      return { x: u * u * a.x + 2 * u * t * cx + t * t * b.x, y: u * u * a.y + 2 * u * t * cy + t * t * b.y };
    };
    const [toneA, toneB] = [toneOf(a), toneOf(b)];
    // Each half of the curve in the colour of its end.
    const strand = (from: CircuitMember, reach: number, tone: string) => {
      const kx = from.x + (cx - from.x) * reach, ky = from.y + (cy - from.y) * reach;
      const end = at(from === a ? reach : 1 - reach);
      ctx.strokeStyle = tone;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.quadraticCurveTo(kx, ky, end.x, end.y);
      ctx.stroke();
    };
    const passes: [number, number][] = lite ? [[2.6, 0.5 + 0.4 * wire.charge]]
      : [[8, 0.12 + 0.18 * wire.charge], [2.4, 0.46 + 0.45 * wire.charge]];
    for (const [width, alpha] of passes) {
      ctx.lineWidth = width;
      ctx.globalAlpha = alpha;
      strand(a, grown * 0.5, toneA);
      strand(b, grown * 0.5, toneB);
    }
    if (full) {
      ctx.globalAlpha = 0.72 + 0.25 * Math.sin(time * 0.018 + index);
      ctx.lineWidth = 1.2;
      strand(a, 0.5, "#ffffff");
      strand(b, 0.5, "#ffffff");
    }
    ctx.globalAlpha = 1;
    const sparks = lite ? 1 : 1 + Math.floor(wire.charge * 3);
    for (let spark = 0; spark < sparks && grown >= 1; spark += 1) {
      const run = (time * (0.00055 + 0.0005 * wire.charge) + spark / sparks) % 1;
      const forth = at(run), back = at(1 - run);
      drawGlow(ctx, forth.x, forth.y, full ? 9 : 7, toneA, 0.95);
      drawGlow(ctx, back.x, back.y, full ? 9 : 7, toneB, 0.95);
    }
    if (full) for (const end of [a, b]) drawGlow(ctx, end.x, end.y, 21, wire.reaction.color, 0.55);
  }
  ctx.restore();
};

const plain = (name: string) => name.charAt(0) + name.slice(1).toLowerCase();
export const wireName = (wire: Pick<Wire, "reaction">, language: "es" | "en") => plain(wire.reaction.name[language]);

/** Told once, with the first wire that fills. */
export const drawCircuitNotice = (
  ctx: CanvasRenderingContext2D, wire: Pick<Wire, "reaction">, view: View, language: "es" | "en",
  compact: boolean, ageMs: number,
): void => {
  const [one, two] = wire.reaction.pair, name = wireName(wire, language);
  writeSwarmNotice(ctx, view, compact, ageMs, CIRCUIT_NOTICE_MS,
    language === "es" ? `${one} y ${two} están conectados` : `${one} and ${two} are connected`,
    language === "es" ? `${name} en su próximo disparo. Cambia de formación y se conectarán otros`
      : `${name} on their next shot. Change formation and others will connect`,
    wire.reaction.color);
};
