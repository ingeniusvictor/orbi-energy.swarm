import type { CacophonyState } from "./bossCacophony";
import type { ReverseState } from "./bossReverse";
import type { Ear, Hollow } from "./nula";
import type { Wild } from "./wild";
import type { LiveEnemyFormationAssignment } from "./liveEnemyFormationDirector";
import type { RailcutterAttack } from "./asteriaRailcutter";
import type { SpanWardenAttack } from "./asteriaSpanWarden";
import type { ShadeGearAttack,M9WelderAttack } from "./ferrumOriginalFoes";
import type {FoundryClawAttack,OxideModulatorAttack} from "./ferrumAdvancedFoes";
import type {ForemanAttack} from "./ferrumForeman";
import type { ThresholdArchonAttack } from "./asteriaThresholdArchon";
import type { OmegaFoundryAttack } from "./ferrumOmegaFoundry";
import type { EmberSkaterAttack } from "./pyraEmberSkater";
import type { SlagSpearAttack } from "./pyraSlagSpear";
import type { LavaDredgerAttack } from "./pyraLavaDredger";
import type { CinderlingAttack } from "./pyraCinderling";
import type { CalderaSeraphAttack } from "./pyraCalderaSeraph";
import type { SolfernaxAttack } from "./pyraSolfernax";
import type { SkySpecterAttack,BeaconPrismAttack,IonSailAttack } from "./asteriaOriginalFoes";
import type { SiegeVolleyTelegraphState } from "./siegeVolleyTelegraph";
import type { EchoState } from "./runEcho";
import type { CartographerState, CorruptState, ThiefState } from "./swarmRaiders";
import type { BlackoutArchitectEngineIdentityTag } from "./blackoutArchitectEngineIdentityLifecycle";

export enum BiomeType {
  SOLAR_PLAINS = "SOLAR_PLAINS",
  DEEP_WATER = "DEEP_WATER",
  CYBER_VOID = "CYBER_VOID",
  ACID_SWAMP = "ACID_SWAMP",
  MAGMA_CHAMBER = "MAGMA_CHAMBER",
  QUANTUM_NEXUS = "QUANTUM_NEXUS"
}

export interface BiomeConfig {
  type: BiomeType;
  name: string;
  description: string;
  bgColor: string;
  gridColor: string;
  particleColor: string;
  enemySpawnRate: number;
  enemySpeedMultiplier: number;
  crystalValueMultiplier: number;
  nebulaColors: string[];
}

export enum FormationType {
  LINE = "LINE",
  CIRCLE = "CIRCLE",
  DELTA = "DELTA",
  SHIELD = "SHIELD",
  V_SHAPE = "V_SHAPE",
  SCATTERED = "SCATTERED"
}

export interface FormationConfig {
  type: FormationType;
  name: string;
  description: string;
  spacing: number;
  shieldMod: number;
  damageMod: number;
  projSpeedMod: number;
  critChanceMod: number;
  speedMod: number;
}

export enum OrbiType {
  FOTON = "FOTON",
  AURA = "AURA",
  PULSE = "PULSE",
  SHIELD = "SHIELD",
  BEAM = "BEAM",
  ECHO = "ECHO",
  SOLAR_GUARDIAN = "SOLAR_GUARDIAN",
  HYDRO_LEVIATHAN = "HYDRO_LEVIATHAN"
}

export type OrbiEnergyId =
  | "FOTON"
  | "HYDRO"
  | "AERO"
  | "TERMO"
  | "MAGNE"
  | "ATON"
  | "KINETRIX"
  | "H2NOVA"
  | "QUANTUM"
  | "GAIA";

export type OrbiAffinity =
  | "solar"
  | "hydro"
  | "wind"
  | "thermal"
  | "magnetic"
  | "nuclear"
  | "kinetic"
  | "hydrogen"
  | "quantum"
  | "gaia";

export type OrbiCombatRole =
  | "beam"
  | "rapid"
  | "pulse"
  | "arc"
  | "shield"
  | "support";

export type OrbiAttackSignature =
  | "FOTON_LANCE"
  | "HYDRO_PULSE"
  | "AERO_CRESCENT"
  | "TERMO_BURST"
  | "MAGNE_ARC"
  | "ATON_PARTICLE"
  | "KINETRIX_LANCE"
  | "H2NOVA_CELL"
  | "QUANTUM_PHASE"
  | "GAIA_SYNTHESIS";

export type OrbiAttackShape =
  | "LANCE"
  | "RIPPLE"
  | "CRESCENT"
  | "PLASMA"
  | "ARC"
  | "PARTICLE"
  | "KINETIC"
  | "CELL"
  | "PHASE"
  | "SYNTHESIS";

export interface OrbiMember {
  /** Simulation time when this ORBI can intercept or reflect again. */
  guardReadyAtMs?: number;
  id: string;
  type: OrbiType;
  name: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  color: string;
  size: number;
  shootCooldown: number;
  affinity: OrbiAffinity;
  combatRole: OrbiCombatRole;
  energyId?: OrbiEnergyId;
  /** Special fusion class rank, not the E1–E8 evolutionary level. */
  fusionRank?: number;
  attackSignature?: OrbiAttackSignature;
  personality: string;
  evolutionStage: number;
  level: number;
  xp: number;
  /** EVO8 same-energy cores since last rank; gameplay is capped at E8. */
  matchingCoresAtLevel?: number;
  recoilX?: number;
  recoilY?: number;
  flashTicks?: number;
  distToLeader?: number;
}

export enum EnemyType {
  CRAWLER = "CRAWLER",
  PARASITE = "PARASITE",
  DRONE = "DRONE",
  RAILCUTTER = "RAILCUTTER",
  SKY_SPECTER = "SKY_SPECTER",
  BEACON_PRISM = "BEACON_PRISM",
  ION_SAIL = "ION_SAIL",
  SPAN_WARDEN = "SPAN_WARDEN",
  SHADE_GEAR = "SHADE_GEAR",
  M9_WELDER = "M9_WELDER",
  FOUNDRY_CLAW = "FOUNDRY_CLAW",
  OXIDE_MODULATOR = "OXIDE_MODULATOR",
  FERRITE_FOREMAN = "FERRITE_FOREMAN",
  EMBER_SKATER = "EMBER_SKATER",
  SLAG_SPEAR = "SLAG_SPEAR",
  LAVA_DREDGER = "LAVA_DREDGER",
  CINDERLING = "CINDERLING",
  CALDERA_SERAPH = "CALDERA_SERAPH",
  SPLITTER = "SPLITTER",
  DISRUPTOR = "DISRUPTOR",
  BLACKOUT_ELITE = "BLACKOUT_ELITE",
  RIFT_HUNTER = "RIFT_HUNTER",
  SIEGE_PRISM = "SIEGE_PRISM",
  SWARM_REAVER = "SWARM_REAVER",
  VOID_ANCHOR = "VOID_ANCHOR",
  MINE_WEAVER = "MINE_WEAVER",
  MIRROR_WARDEN = "MIRROR_WARDEN",
  ENERGY_THIEF = "ENERGY_THIEF",
  CORRUPTED_ORBI = "CORRUPTED_ORBI",
  FORMATION_CARTOGRAPHER = "FORMATION_CARTOGRAPHER",
  RUN_ECHO = "RUN_ECHO",
  BOSS_DEVOURER = "BOSS_DEVOURER",
  BOSS_TITAN = "BOSS_TITAN",
  BOSS_WORM = "BOSS_WORM",
  BOSS_ARCHON = "BOSS_ARCHON",
  BOSS_OMEGA = "BOSS_OMEGA",
  BOSS_SOLFERNAX = "BOSS_SOLFERNAX",
  NULA_MURMUR = "NULA_MURMUR",
  NULA_STALKER = "NULA_STALKER",
  NULA_LISTENER = "NULA_LISTENER",
  // ES-29: MAREA and SIMBIA move their own.
  TIDE_PINCER = "TIDE_PINCER",
  TIDE_REMORA = "TIDE_REMORA",
  TIDE_NEST = "TIDE_NEST",
  TIDE_UNDERTOW = "TIDE_UNDERTOW",
  SYMBIA_HEART = "SYMBIA_HEART",
  SYMBIA_MOTHER = "SYMBIA_MOTHER",
  SYMBIA_SPROUT = "SYMBIA_SPROUT",
  SYMBIA_BLIGHT = "SYMBIA_BLIGHT",
  SYMBIA_TIZON = "SYMBIA_TIZON",
  BOSS_REVERSE = "BOSS_REVERSE",
  BOSS_CACOPHONY = "BOSS_CACOPHONY",
  BOSS_ARCHITECT = "BOSS_ARCHITECT"
}

export type EvolvedEnemyVariantId =
  | "BULWARK_CRAWLER"
  | "PHASE_PARASITE"
  | "LANCE_DRONE"
  | "BROOD_SPLITTER"
  | "NULL_DISRUPTOR"
  | "OVERDRIVE_ELITE";

export type EvolvedEnemySignature =
  | "ARMORED_MOMENTUM"
  | "PHASE_LUNGE"
  | "LANCE_VOLLEY"
  | "BROOD_RELEASE"
  | "NULL_PULSE"
  | "OVERDRIVE_CHARGE";

export type InfiniteBossIdentity =
  | "DEVOURER_ASCENDANT"
  | "NULL_ARCHITECT"
  | "RIFT_MATRIARCH"
  | "SIEGE_CATHEDRAL";

export type BossChassisId = "DEVOURER" | "TITAN_CORE" | "WORM_SEGMENTS" | "ASTERIA_ARCHON" | "FERRUM_OMEGA" | "PYRA_SOLFERNAX" | "REVERSE" | "CACOPHONY";
export type BossEncounterStage = "PRIMARY" | "RAID_ESCALATION";

export interface Enemy {
  /** ES-25A: the ORBI that landed the last blow. */
  hurtBy?: string;
  /** ES-26C: it lowered its weapons and leaves the fight in this same frame. */
  truce?: boolean;
  /** ES-16D: how long a wild gravity well has been holding this body. */
  wellGrip?: { heldMs: number; freeMs: number };
  /** ES-14D visitors: see swarmRaiders.ts. */
  thief?: ThiefState;
  corrupt?: CorruptState;
  cartographer?: CartographerState;
  /** ES-14F: the swarm you lost with, see runEcho.ts. */
  echo?: EchoState;
  /** Last energy that struck this enemy, for energy reactions. */
  reactionMark?: { energyId: OrbiEnergyId; atMs: number };
  reactionReadyAtMs?: number;
  /** ES-16B: pushed or pulled a moment ago, so enemy attacks also hurt it. */
  displacedUntilMs?: number;
  crossfireReadyAtMs?: number;
  crossfireHitAtMs?: number;
  /** ES-16C: burning from the swarm's fire. */
  burnMs?: number;
  burnTickMs?: number;
  /** The Dash that already threw it aside. */
  shovedByDash?: number;
  /** ES-16B: the Rift Hunter announces its dash. */
  lockMs?: number;
  lockAngle?: number;
  id: string;
  type: EnemyType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  health: number;
  maxHealth: number;
  speed: number;
  size: number;
  color: string;
  shootCooldown: number;
  pulseCooldown: number;
  contactDamageCooldown: number;
  isDead: boolean;
  /** ES-14G: pieces this boss has lost, and whether its core already burst. */
  brokenPlates?: number;
  coreBurst?: boolean;
  isBoss: boolean;
  bossPhase?: number;
  flashTicks: number;
  slowTimer?: number;
  isMinion?: boolean;
  chargeTimer?: number;
  milestoneKind?: "MINIBOSS" | "BOSS_REMATCH";
  milestoneId?: string;
  infiniteBossIdentity?: InfiniteBossIdentity;
  /** Unique Architect-only marker, not the legacy Infinite NULL_ARCHITECT identity. */
  architectBossIdentity?: BlackoutArchitectEngineIdentityTag;
  bossChassis?: BossChassisId;
  bossEncounterStage?: BossEncounterStage;
  milestoneSector?: number;
  milestoneMovementSpeedMultiplier?: number;
  milestoneContactDamageMultiplier?: number;
  milestoneDamageMultiplier?: number;
  milestoneAttackRateMultiplier?: number;
  milestoneRewardMultiplier?: number;
  evolvedVariantId?: EvolvedEnemyVariantId;
  evolvedSignature?: EvolvedEnemySignature;
  evolvedContactDamageMultiplier?: number;
  evolvedAttackRateMultiplier?: number;
  evolvedProjectileSpeedMultiplier?: number;
  evolvedRewardMultiplier?: number;
  evolvedSpecialIntensity?: number;
  enemyFormation?: LiveEnemyFormationAssignment;
  /** ES-22A: while it lasts, the plan moves this enemy instead of its own instinct. */
  duoRole?: "HOLDER" | "PARTNER";
  /** ES-23C: pieces it had already lost when it arrived, and the health at which it runs away instead of falling. */
  bornBroken?: number;
  fleesAt?: number;
  /** ES-23B: tied to its food, it does nothing but eat. */
  feeding?: boolean;
  /** Already looked at when it arrived, and whether it came without having eaten. */
  weighed?: boolean;
  hungry?: boolean;
  siegeVolleyTelegraph?: SiegeVolleyTelegraphState;
  /** ASTERIA-only original enemy attack state (never a boss or legacy modifier). */
  railcutterAttack?: RailcutterAttack;
  /** Mundo Nuevo exclusive: independent original visual and attack cycles. */
  skySpecterAttack?: SkySpecterAttack;
  beaconPrismAttack?: BeaconPrismAttack;
  ionSailAttack?: IonSailAttack;
  /** Original ASTERIA elite; canonical combat owns its damage and rewards. */
  spanWardenAttack?: SpanWardenAttack;
  shadeGearAttack?: ShadeGearAttack;
  m9WelderAttack?: M9WelderAttack;
  foundryClawAttack?: FoundryClawAttack;
  oxideModulatorAttack?: OxideModulatorAttack;
  ferriteForemanAttack?: ForemanAttack;
  /** PYRA native heated skid, with deterministic warning window. */
  emberSkaterAttack?: EmberSkaterAttack;
  /** PYRA-02 native fixed-axis obsidian lance attack cycle. */
  slagSpearAttack?: SlagSpearAttack;
  /** PYRA-03: finite, telegraphed heavy charge, heat trail and lateral opening. */
  lavaDredgerAttack?: LavaDredgerAttack;
  /** PYRA-04: locked, telegraphed ember landing and nonrecursive burst. */
  cinderlingAttack?: CinderlingAttack;
  /** PYRA-05: exclusive six-wing manta meteor elite state. */
  calderaSeraphAttack?: CalderaSeraphAttack;
  /** Native Ferrum machine movement cue, valid only while the linked Foreman lives. */
  ferriteCommandSourceId?: string;
  ferriteCommandUntilMs?: number;
  oxideArmorSourceId?: string;
  oxideArmoredUntilMs?: number;
  /** ASTERIA-only boss pattern state, using original boss HP, damage and loot. */
  archonAttack?: ThresholdArchonAttack;
  /** Native FERRUM boss choreography; never mutates common runtime. */
  omegaAttack?: OmegaFoundryAttack;
  /** PYRA final campaign boss; existing boss lifecycle owns all damage. */
  solfernaxAttack?: SolfernaxAttack;
  /** ES-28: whoever has no eyes, and El Gran Oído. */
  ear?: Ear;
  hollow?: Hollow;
  /** ES-29: a body that MAREA or SIMBIA moves. */
  wild?: Wild;
  /** ES-27: the two that only fight in duels. */
  reverse?: ReverseState;
  cacophony?: CacophonyState;
  /** Assembly minions still use the native SHADE_GEAR combat lifecycle. */
  omegaGearSourceId?: string;
}

export interface Projectile {
  /** Already crossed a gravity well: the boost applies once. */
  slingshot?: boolean;
  /** Enemies this shot can still go through, and the ones it already hit. */
  pierceRemaining?: number;
  pierceHitIds?: string[];
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  color: string;
  size: number;
  fromPlayer: boolean;
  /** ES-25A: the ORBI that fired it, so its deeds are its own. */
  orbiId?: string;
  /** Who fired it: its own shot never becomes crossfire against it. */
  sourceEnemyId?: string;
  /** ES-21B: the energy of the neighbour this shot was wired to. */
  circuitEnergy?: OrbiEnergyId;
  /** ES-16C: an impact of fire or a leap, which never starts another one. */
  secondary?: boolean;
  /** It is already on its target: it does not age before the collision of the frame it was born in. */
  instant?: boolean;
  /** ES-16B: an enemy attack that the pilot turned against another enemy. */
  crossfire?: boolean;
  life: number;
  maxLife: number;
  /** Interceptible PYRA-02 lance remaining travel; only parent can split. */
  slagSpearDistanceRemaining?: number;
  /** Native two-fragment cap, preventing recursive fragmentation. */
  slagSpearFragment?: boolean;
  /** PYRA-05 curved meteor; canonical engine advances the trajectory. */
  seraphMeteorCurveDirection?: -1 | 1;
  seraphMeteorCurveRemainingMs?: number;
  // Engine-owned creation metadata, never a real collision/replay ticket.
  collisionTraceRunEpoch?: number;
  collisionTracePhysicsFrame?: number;
  collisionTraceProjectileOrdinal?: number;
  // Passive, mutable in-memory metadata for already-resolved legacy player hits.
  collisionTraceObservedLegacyHitFrame?: number;
  collisionTraceObservedLegacyHitKind?: "LEGACY_SHIELD_NODE" | "LEGACY_ENEMY";
  /** UX14-B: one-frame beam impact, explicitly bound to one live target ID. */
  convergenceTargetId?: string;
  affinity?: OrbiAffinity;
  energyId?: OrbiEnergyId;
  attackSignature?: OrbiAttackSignature;
  attackShape?: OrbiAttackShape;
  rotation?: number;
  pushMultiplier?: number;
  slowDurationMs?: number;
  splashRadius?: number;
  splashDamageMultiplier?: number;
  magneticPullRadius?: number;
  magneticPullStrength?: number;
  supportShieldRestore?: number;
  isCriticalShot?: boolean;
}

export interface Resource {
  id: string;
  type: "NANO" | "ENERGY" | "ORBI" | "FUSION_STAR";
  x: number;
  y: number;
  size: number;
  color: string;
  amount: number;
  orbiType?: OrbiType;
  orbiAffinity?: OrbiAffinity;
  orbiCombatRole?: OrbiCombatRole;
  orbiEnergyId?: OrbiEnergyId;
  orbiAttackSignature?: OrbiAttackSignature;
  consumed?: boolean;
  spawnTime?: number;
}

export enum ParticleType {
  RESOURCE_PICKUP,
  ENEMY_HIT,
  ENEMY_DESTROYED,
  PLAYER_DAMAGE,
  SWARM_RECRUIT,
  FORMATION_CHANGE,
  FUSION,
  BIOME_PORTAL,
  BOSS_ENTRY,
  BOSS_DEFEATED
}

export interface Particle {
  id: string;
  type: ParticleType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  rotation?: number;
  rotSpeed?: number;
  drag?: number;
  gravity?: number;
  glow?: boolean;
}

export type WaveModifier =
  | "MULTI_DIRECTIONAL_SPAWN"
  | "PARASITE_SPEED_SURGE"
  | "DRONE_TARGETING_DENSITY"
  | "BLACKOUT_HAZARD_ZONES"
  | "DISRUPTION_INTENSITY"
  | "ELITE_SUPPORT"
  | "CORE_DROP_BOOST"
  | "FINAL_SIEGE";

export interface WaveConfig {
  waveNumber: number;
  id: string;
  name: string;
  displayName: string;
  subtitle: string;
  description: string;
  tacticalAdvice: string;
  duration: number;
  enemyBudget: number;
  spawnInterval: number;
  maxConcurrentEnemies: number;
  enemyComposition: EnemyType[];
  eliteChance: number;
  environmentalModifier?: WaveModifier;
  recommendedFormation?: FormationType;
  introColor: string;
  warningLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  resourceMultiplier: number;
  difficultyMultiplier: number;
}

export enum QualityPreset {
  LOW = "LOW",
  MEDIUM = "MEDIUM",
  HIGH = "HIGH",
  ULTRA = "ULTRA"
}

export type RunArchiveOutcome =
  | "DEFEAT"
  | "CAMPAIGN_CLEARED"
  | "RETURNED";

export type RunArchiveAffinity =
  | OrbiAffinity
  | "none";

export type RunArchiveFormation =
  | FormationType
  | "none";

export interface RunArchiveEntry {
  runId: string;
  completedAt: string;
  outcome: RunArchiveOutcome;
  score: number;
  campaignWaveReached: number;
  infiniteSectorReached?: number;
  infiniteWaveReached?: number;
  durationMs: number;
  enemiesDestroyed: number;
  maxSwarmSize: number;
  strongestAffinity: RunArchiveAffinity;
  mostUsedFormation: RunArchiveFormation;
  temporaryBuild: Record<string, number>;
}

export interface GameStats {
  highScore: number;
  scoreAttackBestScore: number;
  bestWave: number;
  bestSwarmSize: number;
  totalRuns: number;
  totalVictories: number;
  totalEnemiesDestroyed: number;
  totalResourcesCollected: number;
  totalNanoCredits: number;
  totalPurifiedEnergy: number;
  bossDefeated: boolean;
  gameMemories: string[];
  audioMuted: boolean;
  musicEnabled?: boolean;
  soundEffectsEnabled?: boolean;
  qualityPreset: QualityPreset;
  tutorialCompleted: boolean;
  screenShakeMode: "FULL" | "REDUCED" | "OFF";
  flashIntensity: "FULL" | "REDUCED";
  coreLabelsMode: "FULL" | "PROXIMITY" | "MINIMAL";
  inputMode: "HYBRID" | "KEYBOARD" | "MOUSE_DRAG" | "CLICK TO MOVE";
  minimapMode: "FULL" | "COMPACT" | "OFF";
  discoveredThreats?: string[];
  bossAttempts?: number;
  bossVictories?: number;
  firstBossVictoryAt?: string;
  fastestBossVictory?: number;
  bestBossRemainingIntegrity?: number;
  preferredBossFormation?: string;
  bossLabelsMode?: "FULL" | "IMPORTANT" | "OFF";
  bossCodexSeenAttacks?: string[];
  bossCodexSeenPhases?: number[];
  bestInfiniteSector: number;
  bestInfiniteWave: number;
  infiniteMinibossesDefeated: number;
  infiniteBossRematchesDefeated: number;
  recentRunArchive: RunArchiveEntry[];
}

export interface DialogueMessage {
  id: string;
  sender: "FOTON" | "COMPANION" | "SYSTEM";
  text: string;
  timestamp: string;
}

export interface BossAttackDefinition {
  id: string;
  displayName: string;
  description: string;
  counterAdvice: string;
  telegraphDuration: number;
  cooldown: number;
  minimumPhase: number;
  weight: number;
  warningColor: string;
  audioCue: string;
}

export interface BossSummonRule {
  phase: number;
  enemyType: EnemyType;
  maxCount: number;
  cooldown: number;
}

export interface BossDefeatDefinition {
  visualDuration: number;
  explosionCount: number;
}

export interface BossDefinition {
  id: string;
  displayName: string;
  subtitle: string;
  maxHealth: number;
  phaseThresholds: number[];
  introDuration: number;
  arenaMode: string;
  attacks: BossAttackDefinition[];
  summonRules: BossSummonRule[];
  defeatSequence: BossDefeatDefinition;
}