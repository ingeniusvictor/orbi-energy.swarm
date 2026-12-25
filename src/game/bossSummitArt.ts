import {
  beamAngle, BEAM_REACH, COLLAPSE_BEAT, COLLAPSE_REACH, CRUSH_BEATS, GATE_HALF, gateCentre, LOANS, RING_REACH,
  ROCK_ORBIT, STAR_BEATS, VENT_BEATS, type LoanState,
} from "./bossSummit";
import { drawGlow } from "./forgedArt";
import { drawLawCell, drawNebula } from "./thirdElementArt";

interface Point { x: number; y: number }
const TURN = Math.PI * 2;

const ring = (ctx: CanvasRenderingContext2D, at: Point, radius: number, width: number, tone: string, alpha: number) => {
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.strokeStyle = tone;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(at.x, at.y, Math.max(0.5, radius), 0, TURN);
  ctx.stroke();
  ctx.globalAlpha = 1;
};

/** Something that arrives from far away and lands exactly on its beat. */
const arrival = (age: number, beat: number, fall: number) => {
  const left = beat - age;
  return left > fall || left < -260 ? null : { near: Math.min(1, 1 - left / fall), after: left < 0 ? -left / 260 : -1 };
};

/** What ENERGY took from the last boss, at work in space. */
export const drawLoan = (
  ctx: CanvasRenderingContext2D, loan: LoanState | null, boss: Point | null, time: number, lite: boolean,
): void => {
  if (!loan || loan.ageMs < 0) return;
  const { color, lastsMs } = LOANS[loan.id], age = loan.ageMs, { from } = loan;
  const fade = Math.min(1, age / 160, (lastsMs - age) / 220);
  const target = boss && (loan.id === "archon_tri_beacon" || loan.id === "omega_piston_arms") ? boss : loan.to;
  ctx.save();
  ctx.lineCap = "round";
  switch (loan.id) {
    case "archon_rail_sweep": {
      const angle = beamAngle(loan), end = { x: from.x + Math.cos(angle) * BEAM_REACH, y: from.y + Math.sin(angle) * BEAM_REACH };
      ctx.globalCompositeOperation = "lighter";
      for (const [width, alpha, tone] of [[64, 0.16, color], [34, 0.42, color], [12, 1, "#fffbea"]] as const) {
        ctx.globalAlpha = alpha * fade;
        ctx.strokeStyle = tone;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(from.x + Math.cos(angle) * 34, from.y + Math.sin(angle) * 34);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      for (let bead = 0; bead < (lite ? 4 : 9); bead += 1) {
        const run = ((time * 0.0016 + bead / 9) % 1) * BEAM_REACH;
        drawGlow(ctx, from.x + Math.cos(angle) * run, from.y + Math.sin(angle) * run, 26, color, 0.7 * fade);
      }
      drawGlow(ctx, from.x + Math.cos(angle) * 34, from.y + Math.sin(angle) * 34, 58, color, fade);
      break;
    }
    case "archon_tri_beacon":
      STAR_BEATS.forEach((beat, index) => {
        const star = arrival(age, beat, 520);
        if (!star) return;
        const lean = -Math.PI / 2 + (index - 1) * 0.62;
        if (star.after < 0) {
          const far = (1 - star.near) ** 0.8 * 420;
          const x = target.x + Math.cos(lean) * far, y = target.y + Math.sin(lean) * far;
          for (let tail = lite ? 4 : 8; tail > 0; tail -= 1) {
            drawGlow(ctx, x + Math.cos(lean) * tail * 15, y + Math.sin(lean) * tail * 15, 30 - tail * 2.4, color, 0.6 - tail * 0.06);
          }
          drawGlow(ctx, x, y, 46, "#fffbea", 1);
        } else {
          drawGlow(ctx, target.x, target.y, 150, color, 0.95 * (1 - star.after));
          ring(ctx, target, 30 + star.after * 90, 9 * (1 - star.after) + 1, color, 1 - star.after);
        }
      });
      break;
    case "archon_ring_overload": {
      const open = Math.min(1, age / lastsMs), reach = RING_REACH * open;
      if (!lite) drawNebula(ctx, "front", color, from.x, from.y, reach * 2.5, time * 0.001, 0.5 * (1 - open));
      ring(ctx, from, reach, 22 * (1 - open) + 6, color, 0.5 * (1 - open * 0.6));
      ring(ctx, from, reach, 4, "#ffffff", 0.95 * (1 - open * 0.7));
      break;
    }
    case "omega_piston_arms":
      CRUSH_BEATS.forEach((beat, index) => {
        const rock = arrival(age, beat, 420);
        if (!rock) return;
        const side = index === 0 ? -1 : 1;
        if (rock.after < 0) {
          const far = (1 - rock.near) ** 0.7 * 460, x = target.x + side * (far + 30), y = target.y - far * 0.28;
          for (let tail = lite ? 3 : 7; tail > 0; tail -= 1) {
            drawGlow(ctx, x + side * tail * 20, y - tail * 5.6, 52 - tail * 4, tail < 3 ? "#ffd98a" : "#ff7a1f", 0.6 - tail * 0.06);
          }
          drawLawCell(ctx, "meteor", x, y, 92, side * rock.near * 2);
        } else {
          drawGlow(ctx, target.x, target.y, 170, "#fff1c4", 0.95 * (1 - rock.after));
          ring(ctx, target, 40 + rock.after * 110, 10 * (1 - rock.after) + 1, color, 1 - rock.after);
          for (let shard = 0; shard < (lite ? 3 : 6); shard += 1) {
            const angle = shard * 1.047 + side, far = 30 + rock.after * (90 + shard * 12);
            ctx.globalAlpha = 1 - rock.after;
            drawLawCell(ctx, "meteor", target.x + Math.cos(angle) * far, target.y + Math.sin(angle) * far, 34, angle * 3);
          }
          ctx.globalAlpha = 1;
        }
      });
      break;
    case "omega_gear_assembly":
      ring(ctx, from, ROCK_ORBIT, 20, color, 0.12 * fade);
      for (let rock = 0; rock < 3; rock += 1) {
        const angle = time * 0.0062 + rock * TURN / 3;
        for (let tail = lite ? 2 : 6; tail > 0; tail -= 1) {
          const back = angle - tail * 0.16;
          drawGlow(ctx, from.x + Math.cos(back) * ROCK_ORBIT, from.y + Math.sin(back) * ROCK_ORBIT, 30 - tail * 2.6, color, (0.55 - tail * 0.07) * fade);
        }
        ctx.globalAlpha = fade;
        drawLawCell(ctx, "meteor", from.x + Math.cos(angle) * ROCK_ORBIT, from.y + Math.sin(angle) * ROCK_ORBIT, 50, angle * 2);
        ctx.globalAlpha = 1;
      }
      break;
    case "omega_conveyor_sweep": {
      const far = Math.max(120, boss ? Math.hypot(boss.x - from.x, boss.y - from.y) : 420) * Math.min(1, age / 260);
      const cos = Math.cos(loan.angle), sin = Math.sin(loan.angle);
      for (const side of [-1, 1]) {
        ctx.globalAlpha = 0.55 * fade;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(from.x - sin * 46 * side, from.y + cos * 46 * side);
        ctx.lineTo(from.x + cos * far - sin * 46 * side, from.y + sin * far + cos * 46 * side);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (let streak = 0; streak < (lite ? 7 : 16); streak += 1) {
        const run = ((time * 0.0013 + streak * 0.377) % 1) * far, aside = Math.sin(streak * 5.3) * 36;
        const x = from.x + cos * run - sin * aside, y = from.y + sin * run + cos * aside;
        ctx.globalAlpha = 0.85 * fade;
        drawLawCell(ctx, "streak", x, y, 90, loan.angle);
        ctx.globalAlpha = 1;
        drawGlow(ctx, x, y, 24, color, 0.6 * fade);
      }
      break;
    }
    case "solfernax_molten_vents": {
      ctx.globalAlpha = fade;
      drawLawCell(ctx, "rift", target.x, target.y, 230 * Math.min(1, age / 380), 0);
      ctx.globalAlpha = 1;
      drawGlow(ctx, target.x, target.y, 90, color, 0.5 * fade);
      for (const beat of VENT_BEATS) {
        const flare = arrival(age, beat, 300);
        if (!flare) continue;
        if (flare.after < 0) ring(ctx, target, 120 * (1.5 - flare.near * 0.5), 3, "#ffd98a", flare.near);
        else for (let tongue = 0; tongue < (lite ? 5 : 11); tongue += 1) {
          const angle = tongue * 0.571, far = 22 + tongue * 7;
          drawGlow(ctx, target.x + Math.cos(angle * 3) * far, target.y - flare.after * (70 + tongue * 9) + Math.sin(angle * 4) * 18,
            64 * (1 - flare.after * 0.6), tongue % 3 === 0 ? "#fff1c4" : color, 0.85 * (1 - flare.after));
        }
      }
      break;
    }
    case "solfernax_thermal_gates": {
      const centre = gateCentre(loan), cos = Math.cos(loan.angle), sin = Math.sin(loan.angle);
      const open = Math.min(1, age / 260), tongues = lite ? 9 : 19;
      for (let tongue = 0; tongue < tongues; tongue += 1) {
        const across = (tongue / (tongues - 1) - 0.5) * 2 * GATE_HALF * open;
        const lick = Math.sin(time * 0.012 + tongue * 1.7) * 12;
        const x = centre.x - sin * across + cos * lick, y = centre.y + cos * across + sin * lick;
        drawGlow(ctx, x, y, 44 + Math.sin(time * 0.02 + tongue * 2.4) * 9, tongue % 4 === 0 ? "#ffd98a" : color, 0.72 * fade);
      }
      break;
    }
    case "solfernax_controlled_collapse": {
      if (age < COLLAPSE_BEAT) {
        const near = age / COLLAPSE_BEAT;
        drawNebula(ctx, "spiral", color, target.x, target.y, COLLAPSE_REACH * (3.1 - near * 1.5), -time * 0.006, 0.85 * near);
        ring(ctx, target, COLLAPSE_REACH, 2.5, color, 0.75);
        ring(ctx, target, COLLAPSE_REACH * (1 - near), 5, "#ffffff", 0.35 + near * 0.6);
        for (let dust = 0; dust < (lite ? 5 : 12); dust += 1) {
          const angle = dust * 0.524 + time * 0.003, far = COLLAPSE_REACH * (1 - ((near * 2 + dust * 0.083) % 1));
          drawGlow(ctx, target.x + Math.cos(angle) * far, target.y + Math.sin(angle) * far, 13, color, 0.9);
        }
      } else {
        const after = (age - COLLAPSE_BEAT) / (lastsMs - COLLAPSE_BEAT);
        drawGlow(ctx, target.x, target.y, COLLAPSE_REACH * 1.9, "#ffffff", Math.max(0, 1 - after * 1.3));
        drawGlow(ctx, target.x, target.y, COLLAPSE_REACH * 2.3, color, Math.max(0, 1 - after));
        ring(ctx, target, COLLAPSE_REACH * (0.3 + after), 14 * (1 - after) + 1, color, 1 - after);
      }
    }
  }
  ctx.restore();
};

/** Around ENERGY, how long until it fires again. */
export const drawLoanCharge = (ctx: CanvasRenderingContext2D, loan: LoanState | null, pilot: Point, time: number): void => {
  if (!loan || loan.ageMs >= 0) return;
  const { color, everyMs } = LOANS[loan.id], full = Math.max(0, Math.min(1, 1 - loan.waitMs / everyMs));
  const start = -Math.PI / 2, end = start + TURN * full;
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.arc(pilot.x, pilot.y, 41, start, end);
  ctx.stroke();
  ctx.globalAlpha = 1;
  drawGlow(ctx, pilot.x + Math.cos(end) * 41, pilot.y + Math.sin(end) * 41, 12 + Math.sin(time * 0.01) * 2, color, 1);
  ctx.restore();
};

/** Which attack is on loan, written small in the corner. */
export const drawLoanTag = (
  ctx: CanvasRenderingContext2D, loan: LoanState, name: string, x: number, y: number, compact: boolean,
): void => {
  const size = compact ? 1.22 : 1, { color, everyMs } = LOANS[loan.id];
  const full = loan.ageMs >= 0 ? 1 : Math.max(0, Math.min(1, 1 - loan.waitMs / everyMs));
  ctx.save();
  ctx.textAlign = "left";
  ctx.lineJoin = "round";
  ctx.font = `800 ${12.5 * size}px Inter, system-ui, sans-serif`;
  ctx.strokeStyle = "rgba(3,7,18,0.9)";
  ctx.lineWidth = 4;
  ctx.strokeText(name, x + 22 * size, y);
  ctx.fillStyle = color;
  ctx.fillText(name, x + 22 * size, y);
  const cx = x + 8 * size, cy = y - 4.4 * size;
  ctx.lineWidth = 3 * size;
  ctx.strokeStyle = "rgba(160,176,230,0.35)";
  ctx.beginPath();
  ctx.arc(cx, cy, 6.6 * size, 0, TURN);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, 6.6 * size, -Math.PI / 2, -Math.PI / 2 + TURN * full);
  ctx.stroke();
  ctx.restore();
};
