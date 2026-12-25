export const CANVAS_WIDTH = 800;
export const CANVAS_HEIGHT = 480; // Keep a flexible 5:3 responsive aspect ratio
/**
 * ES-24B: the arena has one shape for a screen lying down and the same one
 * standing up for a phone held upright. Same area, same rules, same enemies:
 * only which side is the long one. Every reader sees the current shape.
 */
export let WORLD_WIDTH = 1600;
export let WORLD_HEIGHT = 960;
const ARENA_LONG = WORLD_WIDTH;
const ARENA_SHORT = WORLD_HEIGHT;

export const WORLD_BOUNDS = {
  minX: 8,
  minY: 8,
  maxX: WORLD_WIDTH - 8,
  maxY: WORLD_HEIGHT - 8,
};

export const isTallWorld = (): boolean => WORLD_HEIGHT > WORLD_WIDTH;
/** Stands the arena up or lays it down. True when it really changed. */
export const shapeWorld = (tall: boolean): boolean => {
  if (isTallWorld() === tall) return false;
  WORLD_WIDTH = tall ? ARENA_SHORT : ARENA_LONG;
  WORLD_HEIGHT = tall ? ARENA_LONG : ARENA_SHORT;
  WORLD_BOUNDS.maxX = WORLD_WIDTH - 8;
  WORLD_BOUNDS.maxY = WORLD_HEIGHT - 8;
  return true;
};
/** A place chosen for the arena lying down, wherever the arena is now. */
export const standing = (x: number, y: number): readonly [number, number] => isTallWorld() ? [y, x] : [x, y];

export const MAX_SWARM_MEMBERS = 30;
export const MAX_ENEMIES = 80;
export const MAX_PROJECTILES = 120;
export const MAX_PARTICLES: Record<string, number> = {
  LOW: 100,
  MEDIUM: 300,
  HIGH: 800
};
export const MAX_RESOURCES = 60;

export const PLAYER_BASE_SPEED = 2.8;
export const PLAYER_HIT_COOLDOWN = 1000; // Invincibility frame in ms
export const SHIELD_MAX = 100;

export const UPGRADES = [
  { id: "hydrogen_deflector", name: "Hydrogen Deflector", cost: 15, desc: "+15% Max Shield & +20% Shield Regen Rate", level: 0 },
  { id: "quantum_core", name: "Quantum Core", cost: 25, desc: "Command propulsion +10% and improved follower response per level; swarm capacity is earned through veterancy (10→20→30)", level: 0 },
  { id: "fusion_resonator", name: "Fusion Resonator", cost: 40, desc: "Increases Fusion energy generation by +40%", level: 0 },
  { id: "nano_catalyst", name: "Nano Catalyst", cost: 20, desc: "Swarms harvest resources from +30% longer distance", level: 0 },
  { id: "mitosis_relic", name: "Mitosis Relic", cost: 60, desc: "Critical shoots have a 10% chance to duplicate bullet", level: 0 }
];

export const UPGRADE_REWARD_WAVES = [2, 4, 6, 8];

