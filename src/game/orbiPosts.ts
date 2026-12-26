/**
 * ES-22B — ORBI DE GUARDIA.
 *
 * Holding a point of space leaves one ORBI there, and it unfolds into an
 * installation of its own energy: a panel, a fountain, a reactor. Two of them
 * close enough are joined by a power line. The price is plain: whoever stays is
 * not shooting around ENERGY. Touching it, or the end of the sector, brings it
 * back, so none is ever lost.
 *
 * Simulation only: no DOM and no Math.random. It may move, slow or push the
 * bodies it receives; damage always leaves as an impact or a ground strike.
 */
import { WORLD_HEIGHT, WORLD_WIDTH } from "./constants";
import { findEnergyReaction } from "./energyReactions";
import { isAnatomyEnergy, type AnatomyEnergy } from "./swarmAnatomy";
import type { OrbiEnergyId } from "./types";
import type { GroundStrike } from "./worldLaws";

type Bilingual = Readonly<Record<"es" | "en", string>>;
interface Point { x: number; y: number }

export interface PostSpec { name: Bilingual; does: Bilingual; reach: number }
export const POSTS: Readonly<Record<AnatomyEnergy, PostSpec>> = {
  FOTON: { reach: 230, name: { es: "Panel solar", en: "Solar panel" },
    does: { es: "Lanza un rayo al enemigo más cercano", en: "It fires a ray at the nearest enemy" } },
  HYDRO: { reach: 125, name: { es: "Fuente", en: "Fountain" },
    does: { es: "Frena a los enemigos y te devuelve escudo si te quedas dentro", en: "It slows enemies and gives you shield while you stay inside" } },
  AERO: { reach: 135, name: { es: "Molino", en: "Windmill" },
    does: { es: "Su viento aparta a los enemigos y desvía los disparos", en: "Its wind pushes enemies away and bends the shots" } },
  TERMO: { reach: 100, name: { es: "Géiser", en: "Geyser" },
    does: { es: "Estalla en fuego cada dos segundos y medio", en: "It erupts in fire every two and a half seconds" } },
  MAGNE: { reach: 240, name: { es: "Torre magnética", en: "Magnetic tower" },
    does: { es: "Atrae a los enemigos y te guarda los cristales", en: "It draws the enemies in and keeps the crystals for you" } },
  ATON: { reach: 150, name: { es: "Reactor", en: "Reactor" },
    does: { es: "Explota cuando un enemigo se acerca, y vuelve a cargarse", en: "It blows up when an enemy comes close, and charges again" } },
  KINETRIX: { reach: 58, name: { es: "Resorte", en: "Spring" },
    does: { es: "Recarga tu Dash al pasar y lanza lejos a quien lo pisa", en: "It recharges your Dash as you pass and throws whoever steps on it" } },
  QUANTUM: { reach: 105, name: { es: "Portal", en: "Gate" },
    does: { es: "Manda lejos al enemigo que se acerca", en: "It sends away the enemy that comes close" } },
  H2NOVA: { reach: 210, name: { es: "Depósito", en: "Tank" },
    does: { es: "Guarda la energía de los que caen cerca y te la da como escudo", en: "It stores the energy of whoever falls near and gives it to you as shield" } },
};

export const MAX_POSTS = 4;
export const HOLD_MS = 450;
/** Walking over it before this does not pick it up again. */
export const PICK_AFTER_MS = 1_300;
export const PICK_REACH = 30;
export const LINE_REACH = 290;
export const MAX_LINES = 4;
export const LINE_TICK_MS = 420;
export const TANK_FULL = 5;
export const TANK_SHIELD = 12;

export interface OrbiPost extends Point {
  id: string;
  energy: AnatomyEnergy;
  ageMs: number;
  /** Its own clock: the next ray, eruption or charge. */
  clockMs: number;
  stored: number;
  /** ENERGY has stepped away since it was left: now touching it brings it back. */
  left: boolean;
  /** The last thing it did, for the drawing. */
  act: (Point & { ageMs: number }) | null;
}
export interface PostLine { a: OrbiPost; b: OrbiPost; reacts: boolean; color: string | null }
export interface PostsState { posts: OrbiPost[]; lineMs: number; planted: number }
export const createPosts = (): PostsState => ({ posts: [], lineMs: 0, planted: 0 });

export interface PostMember extends Point { id: string; energyId?: OrbiEnergyId }
export const isPosted = (state: PostsState, id: string): OrbiPost | null => state.posts.find((post) => post.id === id) ?? null;

export type PostAnswer = { kind: "PLANTED"; post: OrbiPost } | { kind: "RETURNED"; post: OrbiPost } | { kind: "FULL" } | { kind: "NOBODY" };

/** Holding an installation calls it back; holding empty space leaves the nearest ORBI, a new kind first. */
export const holdPoint = (state: PostsState, x: number, y: number, members: readonly PostMember[], limit = MAX_POSTS): PostAnswer => {
  const there = state.posts.find((post) => Math.hypot(post.x - x, post.y - y) < 44);
  if (there) {
    state.posts = state.posts.filter((post) => post !== there);
    return { kind: "RETURNED", post: there };
  }
  if (state.posts.length >= limit) return { kind: "FULL" };
  const kinds = new Set(state.posts.map(({ energy }) => energy));
  const gap = (member: PostMember) => Math.hypot(member.x - x, member.y - y);
  const [chosen] = members.filter((member) => isAnatomyEnergy(member.energyId) && !isPosted(state, member.id))
    .sort((a, b) => Number(kinds.has(a.energyId as AnatomyEnergy)) - Number(kinds.has(b.energyId as AnatomyEnergy)) || gap(a) - gap(b));
  // Somebody always stays with ENERGY.
  if (!chosen || members.length - state.posts.length < 3) return { kind: "NOBODY" };
  const post: OrbiPost = {
    id: chosen.id, energy: chosen.energyId as AnatomyEnergy, ageMs: 0, clockMs: 500, stored: 0, left: false, act: null,
    x: Math.max(40, Math.min(WORLD_WIDTH - 40, x)), y: Math.max(40, Math.min(WORLD_HEIGHT - 40, y)),
  };
  state.posts.push(post);
  state.planted += 1;
  return { kind: "PLANTED", post };
};
/** Those near a point come back to the swarm: what they were left for is done. */
export const recallNear = (state: PostsState, at: { x: number; y: number }, reach: number): OrbiPost[] => {
  const back = state.posts.filter((post) => Math.hypot(post.x - at.x, post.y - at.y) < reach);
  if (back.length > 0) state.posts = state.posts.filter((post) => !back.includes(post));
  return back;
};
export const recallPosts = (state: PostsState): OrbiPost[] => {
  const back = state.posts;
  state.posts = [];
  return back;
};

/** The closest pairs are joined first. A pair that reacts makes a stronger line. */
export const projectLines = (state: PostsState): PostLine[] => {
  const lines: (PostLine & { gap: number })[] = [];
  for (const [index, a] of state.posts.entries()) {
    for (const b of state.posts.slice(index + 1)) {
      const gap = Math.hypot(a.x - b.x, a.y - b.y);
      if (gap > LINE_REACH || a.ageMs < 600 || b.ageMs < 600) continue;
      const reaction = findEnergyReaction(a.energy, b.energy);
      lines.push({ a, b, gap, reacts: reaction !== null, color: reaction?.color ?? null });
    }
  }
  return lines.sort((one, two) => one.gap - two.gap).slice(0, MAX_LINES);
};

export interface PostFoe extends Point { id: string; size: number; maxHealth: number; isDead: boolean; isBoss: boolean; slowTimer?: number }
export interface PostShot extends Point { vx: number; vy: number; fromPlayer: boolean; life: number }
export interface PostsInput<F extends PostFoe> {
  deltaMs: number;
  pilot: Point;
  /** ORBI that still follow: a post whose ORBI is gone disappears with it. */
  members: readonly PostMember[];
  foes: readonly F[];
  shots: readonly PostShot[];
  items: readonly Point[];
  /** Where enemies fell in this step. */
  fallen: readonly Point[];
}
export interface PostsStep<F> {
  impacts: { foe: F; damage: number; post: OrbiPost | null }[];
  strikes: GroundStrike[];
  shield: number;
  dash: boolean;
  back: OrbiPost[];
}

const blow = (at: Point, reach: number, damage: number, healthShare: number): GroundStrike =>
  ({ kind: "ANATOMY", x: at.x, y: at.y, halfWidth: reach, halfHeight: reach, damage, healthShare, playerDamage: 0 });
const share = (foe: PostFoe, floor: number, part: number) => floor + (foe.isBoss ? 0 : foe.maxHealth * part);

export const stepPosts = <F extends PostFoe>(state: PostsState, input: PostsInput<F>): PostsStep<F> => {
  const step: PostsStep<F> = { impacts: [], strikes: [], shield: 0, dash: false, back: [] };
  const { deltaMs, pilot } = input, frames = deltaMs / (1_000 / 60);
  if (state.posts.length === 0) return step;
  const foes = input.foes.filter(({ isDead }) => !isDead);
  const away = (foe: Point, from: Point, pace: number) => {
    const gap = Math.hypot(foe.x - from.x, foe.y - from.y) || 1;
    foe.x += (foe.x - from.x) / gap * pace * frames;
    foe.y += (foe.y - from.y) / gap * pace * frames;
  };
  state.posts = state.posts.filter((post) => {
    if (!input.members.some(({ id }) => id === post.id)) return false;
    post.ageMs += deltaMs;
    const gap = Math.hypot(pilot.x - post.x, pilot.y - post.y);
    if (gap > PICK_REACH + 24) post.left = true;
    if (post.left && post.ageMs > PICK_AFTER_MS && gap < PICK_REACH) { step.back.push(post); return false; }
    return true;
  });
  for (const post of state.posts) {
    if (post.act && (post.act.ageMs += deltaMs) > 420) post.act = null;
    if (post.ageMs < 450) continue;
    post.clockMs -= deltaMs;
    const { reach } = POSTS[post.energy];
    const near = foes.filter((foe) => Math.hypot(foe.x - post.x, foe.y - post.y) < reach + foe.size)
      .sort((a, b) => Math.hypot(a.x - post.x, a.y - post.y) - Math.hypot(b.x - post.x, b.y - post.y));
    const close = near.filter(({ isBoss }) => !isBoss), [first] = near;
    const did = (at: Point, everyMs: number) => { post.act = { x: at.x, y: at.y, ageMs: 0 }; post.clockMs = everyMs; };
    const holds = Math.hypot(pilot.x - post.x, pilot.y - post.y) < reach;
    switch (post.energy) {
      case "FOTON":
        if (post.clockMs <= 0 && first) { step.impacts.push({ foe: first, damage: share(first, 14, 0.11), post }); did(first, 720); }
        break;
      case "HYDRO":
        for (const foe of near) foe.slowTimer = Math.max(foe.slowTimer ?? 0, 260);
        if (holds) step.shield += 1.4 * deltaMs / 1_000;
        break;
      case "AERO":
        for (const foe of close) away(foe, post, 2.1);
        for (const shot of input.shots) {
          if (shot.fromPlayer || shot.life <= 0) continue;
          const dx = shot.x - post.x, dy = shot.y - post.y, far = Math.hypot(dx, dy) || 1;
          if (far > reach) continue;
          // It bends them outwards and around, without changing how fast they fly.
          const pace = Math.hypot(shot.vx, shot.vy), bend = 0.09 * frames;
          const vx = shot.vx + (dx - dy * 0.6) / far * pace * bend, vy = shot.vy + (dy + dx * 0.6) / far * pace * bend, now = Math.hypot(vx, vy) || 1;
          shot.vx = vx / now * pace;
          shot.vy = vy / now * pace;
        }
        break;
      case "TERMO":
        if (post.clockMs <= 0) { step.strikes.push(blow(post, reach, 16, 0.2)); did(post, 2_500); }
        break;
      case "MAGNE":
        for (const foe of close) if (Math.hypot(foe.x - post.x, foe.y - post.y) > 46) away(foe, post, -1.15);
        for (const item of input.items) {
          const far = Math.hypot(item.x - post.x, item.y - post.y);
          if (far < reach && far > 26) away(item, post, -Math.min(5, far));
        }
        break;
      case "ATON":
        if (post.clockMs <= 0 && first && Math.hypot(first.x - post.x, first.y - post.y) < 82 + first.size) {
          step.strikes.push(blow(post, reach, 40, 0.5));
          did(post, 6_500);
        }
        break;
      case "KINETRIX":
        for (const foe of close) { away(foe, post, 150 / Math.max(frames, 0.01)); did(foe, post.clockMs); }
        if (post.clockMs <= 0 && holds && post.left) { step.dash = true; did(post, 5_000); }
        break;
      case "QUANTUM":
        if (post.clockMs <= 0 && close[0]) {
          const [foe] = close, angle = Math.atan2(foe.y - pilot.y, foe.x - pilot.x);
          foe.x = Math.max(30, Math.min(WORLD_WIDTH - 30, foe.x + Math.cos(angle) * 330));
          foe.y = Math.max(30, Math.min(WORLD_HEIGHT - 30, foe.y + Math.sin(angle) * 330));
          foe.slowTimer = Math.max(foe.slowTimer ?? 0, 1_200);
          did(foe, 2_400);
        }
        break;
      case "H2NOVA":
        post.stored += input.fallen.filter((at) => Math.hypot(at.x - post.x, at.y - post.y) < reach).length;
        if (post.stored >= TANK_FULL) { post.stored -= TANK_FULL; step.shield += TANK_SHIELD; did(pilot, 0); }
    }
  }
  state.lineMs += deltaMs;
  if (state.lineMs >= LINE_TICK_MS) {
    state.lineMs = 0;
    for (const { a, b, reacts } of projectLines(state)) {
      const dx = b.x - a.x, dy = b.y - a.y, long = Math.max(1, dx * dx + dy * dy);
      for (const foe of foes) {
        const t = Math.max(0, Math.min(1, ((foe.x - a.x) * dx + (foe.y - a.y) * dy) / long));
        if (Math.hypot(foe.x - a.x - dx * t, foe.y - a.y - dy * t) > foe.size + 12) continue;
        step.impacts.push({ foe, damage: share(foe, 9, 0.1) * (reacts ? 1.6 : 1), post: null });
      }
    }
  }
  return step;
};

const SEEN_KEY = "orbi_energy_swarm_posts_v1";
export const knowsPosts = (): boolean => { try { return localStorage.getItem(SEEN_KEY) === "1"; } catch { return true; } };
export const learnPosts = (): void => { try { localStorage.setItem(SEEN_KEY, "1"); } catch { /* it will be told again */ } };
