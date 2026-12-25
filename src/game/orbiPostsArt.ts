import { drawGlow } from "./forgedArt";
import { getCollectibleEnergyDefinition } from "./orbiEnergyCanon";
import { LINE_REACH, POSTS, projectLines, TANK_FULL, type OrbiPost, type PostsState } from "./orbiPosts";
import { writeSwarmNotice } from "./swarmAnatomyArt";
import { drawLawCell, drawNebula } from "./thirdElementArt";

interface Point { x: number; y: number }
interface View { left: number; top: number; right: number; bottom: number }
const TURN = Math.PI * 2;
export const POST_NOTICE_MS = 6_800;
const colorOf = (post: OrbiPost) => getCollectibleEnergyDefinition(post.energy).color;

const arc = (ctx: CanvasRenderingContext2D, at: Point, reach: number, width: number, tone: string, alpha: number, start = 0, sweep = TURN) => {
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = tone;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(at.x, at.y, Math.max(0.5, reach), start, start + sweep);
  ctx.stroke();
  ctx.globalAlpha = 1;
};

/** The station that unfolds around the ORBI that stayed. Each energy has its own machine. */
const drawStation = (ctx: CanvasRenderingContext2D, post: OrbiPost, time: number, lite: boolean) => {
  const color = colorOf(post), open = Math.min(1, post.ageMs / 450), ease = 1 - (1 - open) ** 3, { x, y } = post;
  drawGlow(ctx, x, y, 74 * ease, color, 0.5);
  ctx.save();
  ctx.translate(x, y);
  switch (post.energy) {
    case "FOTON":
      // Four sails that follow no sun: they are the sun.
      for (let sail = 0; sail < 4; sail += 1) {
        ctx.save();
        ctx.rotate(sail * Math.PI / 2 + Math.PI / 4 + Math.sin(time * 0.0007) * 0.12);
        ctx.fillStyle = "#1b3f8f";
        ctx.strokeStyle = "#ffe08a";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.rect(20, -11, 34 * ease, 22);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        for (let cell = 1; cell < 4; cell += 1) { ctx.moveTo(20 + 8.5 * cell * ease, -11); ctx.lineTo(20 + 8.5 * cell * ease, 11); }
        ctx.moveTo(20, 0);
        ctx.lineTo(20 + 34 * ease, 0);
        ctx.globalAlpha = 0.7;
        ctx.stroke();
        ctx.restore();
      }
      break;
    case "HYDRO":
      for (let drop = 0; drop < (lite ? 6 : 12); drop += 1) {
        const run = (time * 0.0007 + drop / 12) % 1, angle = drop * 2.4, far = run * 58 * ease;
        drawGlow(ctx, Math.cos(angle) * far, Math.sin(angle) * far - Math.sin(run * Math.PI) * 26, 13 - run * 5, color, 0.95 - run * 0.6);
      }
      arc(ctx, { x: 0, y: 0 }, 26 + 3 * Math.sin(time * 0.004), 3, "#e0fbff", 0.8 * ease);
      break;
    case "AERO":
      for (let blade = 0; blade < 3; blade += 1) {
        ctx.save();
        ctx.rotate(time * 0.009 + blade * TURN / 3);
        const sail = ctx.createLinearGradient(16, 0, 62, 0);
        sail.addColorStop(0, "#ffffff");
        sail.addColorStop(1, "rgba(148,190,230,0.15)");
        ctx.fillStyle = sail;
        ctx.beginPath();
        ctx.moveTo(15, -3);
        ctx.quadraticCurveTo(38, -15, 62 * ease, -2);
        ctx.quadraticCurveTo(38, 5, 15, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      break;
    case "TERMO":
      drawLawCell(ctx, "rift", 0, 0, 108 * ease, 0);
      break;
    case "MAGNE":
      for (const side of [-1, 1]) {
        for (let field = 0; field < 3; field += 1) {
          const reach = 24 + field * 13 + ((time * 0.012) % 13);
          arc(ctx, { x: side * 6, y: 0 }, reach * ease, 2.6, field === 0 ? "#ffffff" : color, 0.85 - field * 0.25, side > 0 ? -0.9 : Math.PI - 0.9, 1.8);
        }
      }
      break;
    case "ATON": {
      const ready = post.clockMs <= 0;
      for (let orbit = 0; orbit < 3; orbit += 1) {
        ctx.save();
        ctx.rotate(orbit * Math.PI / 3 + time * 0.0004);
        ctx.strokeStyle = color;
        ctx.globalAlpha = ready ? 0.95 : 0.4;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 44 * ease, 16 * ease, 0, 0, TURN);
        ctx.stroke();
        const run = time * 0.005 + orbit * 2;
        ctx.globalAlpha = 1;
        drawGlow(ctx, Math.cos(run) * 44 * ease, Math.sin(run) * 16 * ease, 10, "#ffffff", ready ? 1 : 0.4);
        ctx.restore();
      }
      if (!ready) arc(ctx, { x: 0, y: 0 }, 30, 3.4, color, 0.9, -Math.PI / 2, TURN * Math.max(0, 1 - post.clockMs / 6_500));
      break;
    }
    case "KINETRIX":
      for (let step = 0; step < 4; step += 1) {
        const lit = ((time * 0.004 + step * 0.25) % 1);
        for (let side = 0; side < 4; side += 1) {
          ctx.save();
          ctx.rotate(side * Math.PI / 2);
          ctx.globalAlpha = (1 - lit) * (post.clockMs <= 0 ? 1 : 0.35);
          ctx.strokeStyle = color;
          ctx.lineWidth = 3.4;
          ctx.beginPath();
          ctx.moveTo(20 + lit * 30, -9);
          ctx.lineTo(28 + lit * 30, 0);
          ctx.lineTo(20 + lit * 30, 9);
          ctx.stroke();
          ctx.restore();
        }
      }
      break;
    case "QUANTUM":
      if (!lite) drawNebula(ctx, "spiral", color, 0, 0, 150 * ease, -time * 0.004, 0.85);
      drawLawCell(ctx, "hole", 0, 0, 62 * ease, time * 0.001);
      arc(ctx, { x: 0, y: 0 }, 32 * ease, 3, "#f5d0fe", post.clockMs <= 0 ? 0.95 : 0.35);
      break;
    case "H2NOVA": {
      const full = post.stored / TANK_FULL;
      arc(ctx, { x: 0, y: 0 }, 34 * ease, 3, "#ffffff", 0.8);
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, 32 * ease, Math.PI / 2 - Math.PI * full, Math.PI / 2 + Math.PI * full);
      ctx.fill();
      ctx.globalAlpha = 1;
      for (let mark = 0; mark < TANK_FULL; mark += 1) {
        const angle = -Math.PI / 2 + (mark - 2) * 0.42;
        drawGlow(ctx, Math.cos(angle) * 45, Math.sin(angle) * 45, 11, mark < post.stored ? "#ffffff" : color, mark < post.stored ? 1 : 0.3);
      }
    }
  }
  ctx.restore();
};

/** The hand that is still holding: a ring that closes where the ORBI will stay. */
export const drawHold = (ctx: CanvasRenderingContext2D, at: Point, ratio: number, posts: PostsState): void => {
  ctx.save();
  ctx.lineCap = "round";
  arc(ctx, at, 34, 4, "rgba(255,255,255,0.35)", 1);
  arc(ctx, at, 34, 5, "#ffd166", 1, -Math.PI / 2, TURN * Math.min(1, ratio));
  drawGlow(ctx, at.x, at.y, 26 + ratio * 26, "#ffd166", 0.55);
  // Before letting go, it shows who it would be joined to.
  ctx.setLineDash([4, 9]);
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.75;
  for (const post of posts.posts) {
    if (Math.hypot(post.x - at.x, post.y - at.y) > LINE_REACH) continue;
    ctx.beginPath();
    ctx.moveTo(at.x, at.y);
    ctx.lineTo(post.x, post.y);
    ctx.stroke();
  }
  ctx.restore();
};

export const drawPosts = (
  ctx: CanvasRenderingContext2D, state: PostsState, pilot: Point, time: number, lite: boolean,
): void => {
  if (state.posts.length === 0) return;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [index, { a, b, reacts, color }] of projectLines(state).entries()) {
    const tones = [colorOf(a), colorOf(b)], dx = b.x - a.x, dy = b.y - a.y, long = Math.hypot(dx, dy) || 1;
    const steps = Math.max(5, Math.round(long / 26)), beam = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    beam.addColorStop(0, tones[0]);
    if (color) beam.addColorStop(0.5, color);
    beam.addColorStop(1, tones[1]);
    for (const [width, alpha, tone] of [[reacts ? 15 : 10, 0.26, beam], [reacts ? 5 : 3.4, 0.95, beam], [1.5, 0.95, "#ffffff"]] as const) {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = tone;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      for (let step = 1; step < steps; step += 1) {
        const t = step / steps, aside = Math.sin(t * 19 + time * 0.021 + index) * Math.sin(t * Math.PI) * (reacts ? 11 : 6);
        ctx.lineTo(a.x + dx * t - dy / long * aside, a.y + dy * t + dx / long * aside);
      }
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (let bead = 0; bead < (lite ? 1 : 3); bead += 1) {
      const t = (time * 0.0009 + bead / 3) % 1;
      drawGlow(ctx, a.x + dx * t, a.y + dy * t, 17, color ?? tones[0], 0.95);
    }
  }
  for (const post of state.posts) {
    const color = colorOf(post), { reach } = POSTS[post.energy], ready = Math.min(1, post.ageMs / 450);
    // How far it reaches, only while it matters: just unfolded, or with ENERGY around.
    const near = Math.max(0, 1 - Math.hypot(pilot.x - post.x, pilot.y - post.y) / 260), fresh = Math.max(0, 1 - post.ageMs / 2_600);
    if (Math.max(near, fresh) > 0.05) {
      ctx.setLineDash([3, 10]);
      arc(ctx, post, reach * ready, 1.8, color, 0.5 * Math.max(near, fresh));
      ctx.setLineDash([]);
    }
    if (post.act) {
      const age = Math.min(1, post.act.ageMs / 420);
      if (post.energy === "FOTON" || post.energy === "QUANTUM") {
        for (const [width, tone] of [[9 * (1 - age) + 1, color], [2.6, "#ffffff"]] as const) {
          ctx.globalAlpha = 1 - age;
          ctx.strokeStyle = tone;
          ctx.lineWidth = width;
          ctx.beginPath();
          ctx.moveTo(post.x, post.y);
          ctx.lineTo(post.act.x, post.act.y);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        drawGlow(ctx, post.act.x, post.act.y, 48 * (1 - age) + 8, color, 1 - age);
      } else {
        arc(ctx, post, reach * (0.3 + age * 0.75), 9 * (1 - age) + 1, color, 1 - age);
        drawGlow(ctx, post.x, post.y, reach * 1.1, color, 0.7 * (1 - age));
      }
    }
    drawStation(ctx, post, time, lite);
  }
  ctx.restore();
};

/** Told once, when there is already a crew to spare. */
export const drawPostNotice = (
  ctx: CanvasRenderingContext2D, view: View, language: "es" | "en", compact: boolean, touch: boolean, ageMs: number,
): void => writeSwarmNotice(ctx, view, compact, ageMs, POST_NOTICE_MS,
  language === "es" ? "Deja un ORBI de guardia" : "Leave an ORBI on guard",
  touch
    ? language === "es" ? "Mantén el dedo en el espacio. Dos cercanos forman una línea eléctrica" : "Hold your finger in space. Two close together form a power line"
    : language === "es" ? "Mantén el clic derecho, o pulsa T. Dos cercanos forman una línea eléctrica" : "Hold the right button, or press T. Two close together form a power line",
  "#ffd166");
