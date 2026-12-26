import { getFormationBrief } from "../components/FormationDiagram";
import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";

import { 
  BiomeType, OrbiType, EnemyType, FormationType, ParticleType, 
  OrbiMember, Enemy, Projectile, Resource, Particle, GameStats, 
  DialogueMessage, QualityPreset, WaveConfig, type RunArchiveEntry,
  type OrbiAffinity, type OrbiCombatRole, type OrbiEnergyId, type BossEncounterStage, type BossChassisId
} from "./types";
import { projectWorldEnemyDeathAccent } from "./worldEnemyMotion";

import { createAscent, driftLoot, driftWorldLaw, flightLine, lookAhead, fromAhead, sectorClimb, stepAscent, type AscentGoal } from "./ascent";
import { drawAscentSky, drawClimbGauge, type AscentPlace } from "./ascentSky";
import { radarReach, radarSize } from "./hudClearance";
import { HAND_MIN_ZOOM, HUD_STRIP, projectFigures, readSafeTop, setFigures } from "./closeUp";
import { projectBackdropFrame, projectPanoramicCanvasViewport } from "./panoramicCanvasViewport";
import { cameraReach, clampTo, noticeFloor, pickSpawnSide, TALL_AIR, TALL_THUMBS, TALL_TOP } from "./tallView";
import { createRouteCursor, projectRouteDistance } from "./worldRouteCore";
import {
  createRailcutterAttack, selectAsteriaRailcutterSpawn,
  shouldSpawnAsteriaRailcutter, stepAsteriaRailcutter,
} from "./asteriaRailcutter";
import {
  createSkySpecterAttack,createBeaconPrismAttack,createIonSailAttack,
  resolveAsteriaNewFoe,selectAsteriaNewFoeSpawn,
  stepSkySpecter,stepBeaconPrism,stepIonSail,
  ION_SAIL_TRAIL_DAMAGE,ION_SAIL_TRAIL_LIFE_MS,
} from "./asteriaOriginalFoes";
import {createSpanWardenAttack,shouldSpawnSpanWarden,selectSpanWardenSpawn,
  stepSpanWarden,resolveSpanWardenHit,SPAN_WARDEN_PROJECTILE_SPREAD} from "./asteriaSpanWarden";
import {ASTERIA_WORLD_CHOICE,FERRUM_WORLD_ID,PYRA_WORLD_ID,drawFerrumWorld,ferrumSceneAt,isAsteria,isFerrum,isPyra,type PlayableWorld} from "./ferrumWorld";
import {drawPyraWorld,pyraSceneAt} from "./pyraWorld";
import {PYRA_LANDMARK_IDENTITIES} from "./pyraWorldLandmarks";
import {resolveSolfernaxEncounter,createSolfernaxAttack,getSolfernaxPhase,
 stepSolfernax,solfernaxAttackContact,solfernaxDamageMultiplier,
 SOLFERNAX_ATTACK_NAMES} from "./pyraSolfernax";
import {createCalderaSeraphAttack,shouldSpawnCalderaSeraph,
 selectCalderaSeraphSpawn,stepCalderaSeraph,projectCalderaMeteorVolley,
 advanceCalderaMeteor,calderaSeraphDamageMultiplier,
 SERAPH_METEOR_COUNT,SERAPH_METEOR_DAMAGE,SERAPH_METEOR_LIFE_MS,SERAPH_CURVE_MS
} from "./pyraCalderaSeraph";
import {shouldSpawnCinderling,selectCinderlingSpawn,createCinderlingAttack,
 stepCinderling,projectCinderlingBurst,cinderlingDamageMultiplier,
 CINDERLING_BURST_LIMIT,CINDERLING_CINDER_DAMAGE,CINDERLING_CINDER_LIFE_MS
} from "./pyraCinderling";
import {shouldSpawnLavaDredger,selectLavaDredgerSpawn,createLavaDredgerAttack,
 stepLavaDredger,dredgerChargeContact,dredgerDamageMultiplier,
 DREDGER_TRAIL_LIFE_MS,DREDGER_TRAIL_DAMAGE,DREDGER_CONTACT_DAMAGE} from "./pyraLavaDredger";
import {shouldSpawnSlagSpear,selectSlagSpearSpawn,createSlagSpearAttack,
  stepSlagSpear,projectSlagFragments,interceptSlagLance,
  SLAG_LANCE_SPEED,SLAG_LANCE_DISTANCE,SLAG_LANCE_DAMAGE,
  SLAG_LANCE_LIFE_MS,SLAG_FRAGMENT_DAMAGE,SLAG_FRAGMENT_LIFE_MS} from "./pyraSlagSpear";
import {shouldSpawnEmberSkater,selectEmberSkaterSpawn,createEmberSkaterAttack,
  stepEmberSkater,EMBER_PATCH_LIFE_MS,EMBER_PATCH_DAMAGE,EMBER_PATCH_RADIUS} from "./pyraEmberSkater";
import {resolveFerrumFoe,selectFerrumFoeSpawn,createShadeGearAttack,createM9WelderAttack,stepShadeGear,stepM9Welder,M9_WELDER_PROJECTILE_SPEED} from "./ferrumOriginalFoes";
import {createFoundryClawAttack,createOxideModulatorAttack,
  stepFoundryClaw,stepOxideModulator,projectFoundryTetherPull,
  oxideArmorDamageMultiplier,shouldArmorOxideAlly,
  OXIDE_ARMOR_DURATION_MS} from "./ferrumAdvancedFoes";
import {createForemanAttack,shouldSpawnForeman,selectForemanSpawn,stepForeman,foremanSectorHit,foremanDamageMultiplier,selectForemanCommandTargets,FOREMAN_COMMAND_LINK_MS,FOREMAN_COMMAND_MOVE_SCALE} from "./ferrumForeman";
import {resolveOmegaFoundryEncounter,createOmegaFoundryAttack,
  getOmegaFoundryPhase,stepOmegaFoundry,omegaAttackContact,omegaGearSlots,
  omegaFoundryDamageMultiplier,OMEGA_ATTACK_NAMES} from "./ferrumOmegaFoundry";
import {resolveAsteriaArchonEncounter,createThresholdArchonAttack,
  stepThresholdArchon,getThresholdArchonPhase,thresholdArchonDamageMultiplier,
  ARCHON_ATTACK_NAMES} from "./asteriaThresholdArchon";
import { stepRouteClock, ROUTE_QA_SPEED_UNITS_PER_SECOND } from "./worldRouteClock";
import { drawWorldRouteQaScene } from "./worldRoutePreviewRenderer";
import {
  drawAsteriaPremiumWorld,
  getAsteriaPremiumScene,
  isAsteriaPremiumArriving,
  preloadAsteriaPremiumWorld,
} from "./asteriaPremiumRenderer";
import { projectImmersiveBattlefieldMode } from "./immersiveBattlefieldPolicy";
import { nonNegativeAnimationFrameDelta } from "./animationFrameDelta";
import { 
  CANVAS_HEIGHT, WORLD_WIDTH, WORLD_HEIGHT, isTallWorld, shapeWorld, MAX_ENEMIES, 
  MAX_PROJECTILES, MAX_RESOURCES, PLAYER_BASE_SPEED, 
  PLAYER_HIT_COOLDOWN, SHIELD_MAX, WORLD_BOUNDS, UPGRADE_REWARD_WAVES
} from "./constants";

import { 
  loadGameStats, saveGameStats, resetGameStats, DEFAULT_STATS 
} from "./storage";

import { FORMATIONS, calculateSwarmOffset } from "./formations";
import { getBiomeConfig, BIOME_ROTATION } from "./biomes";
import { getQualityConfig } from "./quality";
import { compactArrayInPlace } from "./arrayCompaction";
import { nextBlackoutArchitectCollisionTraceOrdinal } from "./blackoutArchitectCollisionTraceOrdinal";
import { observeBlackoutArchitectLegacyPlayerHit } from "./blackoutArchitectLegacyHitObservation";
import {
  revokeBlackoutArchitectDormantEncounter,
  type BlackoutArchitectDormantEncounterSlot,
} from "./blackoutArchitectDormantEncounterRevocation";
import {
  createBlackoutArchitectEngineIdentityLifecycleOwner,
  type BlackoutArchitectEngineIdentityGuard,
} from "./blackoutArchitectEngineIdentityLifecycle";
import { createBlackoutArchitectDevQaBoss } from "./blackoutArchitectDevQaBossFactory";
import {
  createBlackoutArchitectDevQaCardinalGeometry,
  type BlackoutArchitectDevQaCardinalGeometry,
} from "./blackoutArchitectDevQaCardinalGeometry";
import { resolveBlackoutArchitectDevQaCardinalImpact } from "./blackoutArchitectDevQaCardinalImpact";
import { resolveBlackoutArchitectDevQaCoreImpact } from "./blackoutArchitectDevQaCoreImpact";
import { stepBlackoutArchitectDevQaFotonMovement } from "./blackoutArchitectDevQaFotonMovement";
import {
  createBlackoutArchitectDevQaGridLockState,
  stepBlackoutArchitectDevQaGridLock,
  BLACKOUT_ARCHITECT_DEV_QA_GRID_LOCK_CONFIG,
  type BlackoutArchitectDevQaGridLockState,
} from "./blackoutArchitectDevQaGridLockAttack";
import {
  createBlackoutArchitectDevQaVectorTideState,
  stepBlackoutArchitectDevQaVectorTide,
  BLACKOUT_ARCHITECT_DEV_QA_VECTOR_TIDE_CONFIG,
  type BlackoutArchitectDevQaVectorTideState,
} from "./blackoutArchitectDevQaVectorTideAttack";
import {
  createBlackoutArchitectDevQaSectorWallState,
  stepBlackoutArchitectDevQaSectorWall,
  BLACKOUT_ARCHITECT_DEV_QA_SECTOR_WALL_CONFIG,
  type BlackoutArchitectDevQaSectorWallState,
} from "./blackoutArchitectDevQaSectorWallAttack";
import {
  createBlackoutArchitectDevQaPatternDirector,
  stepBlackoutArchitectDevQaPatternDirector,
  type ArchitectQaDirectorPattern,
  type ArchitectQaDirectorAttackObservation,
  type BlackoutArchitectDevQaPatternDirectorState,
} from "./blackoutArchitectDevQaPatternDirector";
import { projectBlackoutArchitectDevQaBattleHud } from "./blackoutArchitectDevQaBattleHud";
import { projectBlackoutArchitectDevQaTouchAccess } from "./blackoutArchitectDevQaTouchAccess";
import {
  countActiveEvolvedEnemies,
  countLivingEnemies,
  countLivingStandardEnemies,
  countMinionsOfType,
} from "./enemyCounts";
import {
  ENEMY_SPATIAL_CELL_SIZE,
  buildSpatialIndex,
  findAllCollidingSpatialItems,
  findFirstCollidingSpatialItem,
  findNearestSpatialItem,
  insertSpatialIndexEntry,
  relocateSpatialIndexEntry,
  type SpatialIndex,
} from "./spatialIndex";
import {
  triggerExplosion,
  updateParticle,
  drawParticle,
  pushParticleWithinBudget,
} from "./particleSystem";
import { backgroundRenderer } from "./backgroundRenderer";
import { getWaveConfig, INTER_WAVE_DURATION, BOSS_WAVE_NUMBER, BLACKOUT_DEVOURER_CANON } from "./waveDirector";
import {
  advanceInfiniteRuntimeState,
  createCampaignRuntimeState,
  createInfiniteRuntimeState,
  getRuntimeSector,
  getRuntimeWaveNumber,
  type RuntimeProgressionState,
} from "./runtimeProgressionRouter";
import {
  isRuntimeWaveComplete,
  shouldTickRuntimeTimer,
} from "./runtimeCompletionPolicy";
import {
  createRuntimeProjectionBundleCache,
  getCachedRuntimeProjectionBundle,
  type RuntimeProjectionBundleCache,
} from "./runtimeProjectionBundleCache";
import {
  resolveScoreAttackLiveEngineActivation,
  resolveScoreAttackLiveRuntimeProjection,
  resolveScoreAttackLiveTerminalApplication,
  type ScoreAttackLiveEngineActivation,
  type ScoreAttackLiveEngineStartMode,
} from "./scoreAttackLiveEngineLifecycle";
import { resolveEvolvedEnemySpawn } from "./runtimeEnemyEvolution";
import { resolveRuntimeTacticalEnemySpawn } from "./runtimeTacticalEnemyAdoption";
import { createEnemySignatureBehaviorCache } from "./enemySignatureBehaviorCache";
import {
  getReducedVisibilityOverlayProfile,
  getResourceFieldProfile,
} from "./runtimeEnvironmentalFields";
import {
  getEclipseEnemyMovementMultiplier,
  getEclipseSolarCooldownRecoveryMultiplier,
} from "./runtimeEclipse";
import {
  createElectricalStormRuntimeState,
  getElectricalStormConfig,
  stepElectricalStormRuntime,
} from "./runtimeElectricalStorm";
import type { InfiniteMilestoneEncounterProfile } from "./runtimeMilestoneEncounter";
import {
  getInfiniteBossAttackWeight,
  getInfiniteBossFamilyProfile,
} from "./infiniteBossFamily";
import {
  getBossChassisAttackWeight,
  getBossChassisProfile,
  isAnchoredWorldBoss,
  BOSS_CEILING,
  BOSS_FEROCITY,
  BOSS_RESILIENCE,
} from "./bossChassis";
import {
  createWormSegmentChain,
  stepWormSegmentChainInPlace,
} from "./wormSegmentPhysics";
import { resolveBossRematchDefeatAction } from "./infiniteRaidEscalation";
import {
  createRuntimeMinibossGateState,
  markRuntimeMinibossSpawned,
  requestRuntimeMinibossSpawn,
  stepRuntimeMinibossGate,
  syncRuntimeMinibossGate,
} from "./runtimeMinibossGate";
import {
  createRuntimeBossRematchGateState,
  isRuntimeBossRematchResolved,
  markRuntimeBossRematchDefeated,
  markRuntimeBossRematchSpawned,
  requestRuntimeBossRematch,
  stepRuntimeBossRematchGate,
  syncRuntimeBossRematchGate,
} from "./runtimeBossRematchGate";
import {
  createFrameHealthState,
  resetFrameHealthState,
  stepFrameHealthMonitor,
  type FrameHealthState,
} from "./frameHealthMonitor";
import {
  applyCampaignVictoryCheckpoint,
  applyFinalRunCommit,
  applyInfiniteMilestoneRecord,
  applyInfiniteProgressRecord,
  createRunCommitLedger,
  type CampaignVictoryCheckpointInput,
  type RunCommitLedger,
} from "./runPersistence";
import { beginInfiniteAfterCampaignVictory } from "./campaignInfiniteHandoff";
import { advanceInfiniteSession, createInfiniteSession } from "./infiniteSession";
import { NEUTRAL_INFINITE_RUN_CONTEXT } from "./infinitePlanBuilder";
import { UpgradeDefinition, generateUpgradeChoices } from "./upgrades";
import { projectCommandUpgradeEffects, projectShotUpgradeEffects } from "./runUpgradeEffects";
import { HARVEST_PULL_RADIUS, HARVEST_PULL_SPEED, isWildCoreGuaranteed } from "./recruitmentPity";
import { getEvo8CombatScale, getWildCoreDensity } from "./evo8CombatScale";
import {
  FORMATION_VERBS, GUARD_COOLDOWN_MS, REPEL_DAMAGE, REPEL_FORCE, REPEL_INTERVAL_MS,
  REPEL_RADIUS, PERFECT_SHIFT_GRACE_MS, PERFECT_SHIFT_RESONANCE,
  isPerfectShift, projectFormationShotEffects,
} from "./formationEffects";
import { projectBiomeEffects } from "./biomeEffects";
import {
  OVERLOAD_DURATION_MS, OVERLOAD_POWER, REACTION_ENEMY_COOLDOWN_MS,
  REACTION_FIELD_COOLDOWN_MS, resolveEnergyReaction, type EnergyReactionId,
} from "./energyReactions";
import {
  bossOfWorld, INFINITE_WORLD_NAMES, getInfiniteNativeWorld, getInfiniteWorld, getNativeTypeCap,
  grantsInfiniteUpgrade, selectInfiniteWorldBoss,
} from "./infiniteWorldDirector";
import { drawAsteriaAtmosphere, drawForgedSpace, drawQuietStars, forgedSkyId, prewarmWorldArt, type BackdropView } from "./forgedWorlds";
import { BattleTactics } from "../components/command/BattleTactics";
import { useGamepad } from "../components/useGamepad";
import { HyperJump } from "../components/HyperJump";
import { cycleFormation } from "./formationCycle";
import { FoePortrait, foePortraitTone } from "../components/command/FoePortrait";
import { drawGlow, prewarmForgedArt } from "./forgedArt";
import { setSoftGlow } from "./softGlow";
import { COMPANION } from "./companionVoice";
import { COMBAT_FONT, drawCombatTexts, isBossAnnouncement, localizeBossText, localizeCombatText, pushCombatText } from "./combatText";
import { describeThreatIntel, describeWaveIntro } from "./briefingText";
import { drawGaiaMoment, GAIA_MOMENT_MS, GAIA_TIME_SCALE } from "./gaiaMoment";
import { pulseHaptic, type HapticCue } from "./haptics";
import {
  createEcho, createEchoRecord, ECHO_REEL_DAMAGE, echoOrbPosition, echoSectorFor, loadEchoRecord,
  saveEchoRecord, shedEchoOrbs, stepEcho, type EchoRecord,
} from "./runEcho";
import {
  ARMOR_HEALTH, closedPortals, drawSectorPortals, HORDE_INTERVAL_MS, keepPortalsInView, openPortals, opensPortals,
  PORTAL_OFFERS, stepPortals, SWIFT_DASH_RECOVERY, SWIFT_SPEED, type GateKind, gateOffer,
} from "./sectorPortals";
import type { ShareRun } from "./shareCard";
import {
  CORE_BURST_MS, createBossBreakState, drawBossChunks, stepBossBreakage,
} from "./bossBreakage";
import { getBossHeading, paintForgedBossBody } from "./forgedEnemies";
import {
  createFirstNight, drawFirstNightShade, drawFirstNightWords, FIRST_NIGHT_LIGHTS, hasSeenFirstNight,
  holdsFirstSector, placeFirstLights, projectNewcomerDamage, rememberFirstNight,
  stepFirstNight, type FirstNightState,
} from "./firstNight";
import {
  closeMission, createMission, holdsSectorOpen, huntsReactor, MISSIONS_PER_UPGRADE, planMission,
  MISSION_TEXT, projectMissionGoal, projectMissionProgress, REACTOR_RADIUS, stepMission, type MissionState,
} from "./sectorMissions";
import {
  chooseNode, closesStop, createExpedition, defendWorld, doomedNode, EXPEDITION_STOPS, hungerHealth, missionOfSector, prowlsAt, quarryWaits, settleExpedition,
  stopOfSector, unloadStop, type ExpeditionState,
} from "./expedition";
import { ExpeditionMap } from "../components/ExpeditionMap";
import { drawRelicFall } from "./relicFallArt";
import {
  createThirdElement, leaveCloud, stepThirdElement, THIRD_ELEMENTS, type ThirdElementId,
} from "./thirdElement";
import {
  chargeAll, createCircuit, knowsCircuit, learnCircuit, stepCircuit, syncCircuit, takeCharge, type Wire,
} from "./swarmCircuit";
import {
  beatSummitBoss, borrowAttack, choosesLoan, createSummit, loanDamage, LOANS, saveSummitRun, stepLoan, SUMMIT_HEALTH,
  type SummitRecord, type SummitState,
} from "./bossSummit";
import { SummitClimb } from "../components/SummitClimb";
import {
  LAB_CENTRE, LAB_PUZZLES, LAB_SECTOR, LAB_SHIELD_FLOOR, labPlace, noteLab, openLab, saveLab, settleFoes, visitorsOf,
  type LabFoe, type LabState,
} from "./orbiLab";
import { LabHud } from "../components/LabHud";
import { LabMap } from "../components/LabMap";
import {
  createMeeting, fellQuarry, FLEE_MS, fleesAt, HUNT_MS, keepWounds, loadHunt, MEETING_POWER, PIECE_CARGO, quarryHealth, quarryPace, quarryPower,
  stepMeeting, type Meeting,
} from "./theHunt";
import {
  createFoodChain, endFeast, FOODS, GUESTS, hungerOf, isFeasting, knowsFood, learnFood, openFoodChain, seatGuest, servesFood, stepFoodChain,
  weighEnemies, type FoodEvent,
} from "./foodChain";
import { drawFoodChain, drawFoodNotice, FOOD_NOTICE_MS, type FoodNotice } from "./foodChainArt";
import {
  CHARGED_HIT, COOLING, createLivingSpace, dragShots, floodSpace, gasAt, knowsSpace, learnSpace, quenchFire, stepLivingSpace, touchSpace, visibleCells,
  type Gas, type SpaceMixId,
} from "./livingSpace";
import { drawLivingSpace, drawSpaceNotice, SPACE_NOTICE_MS } from "./livingSpaceArt";
import {
  createPosts, HOLD_MS, holdPoint, isPosted, MAX_POSTS, knowsPosts, learnPosts, POSTS, recallNear, recallPosts, stepPosts, type OrbiPost,
} from "./orbiPosts";
import { drawHold, drawPostNotice, drawPosts, POST_NOTICE_MS } from "./orbiPostsArt";
import {
  createDuo, DUO_FIRST_SECTOR, DUO_ORDER, type DuoPlanId, DUO_PLANS, knowsDuo, learnDuo, projectDuoOmens, ramHolder, stepDuo,
} from "./duoPlans";
import { drawDuo, drawDuoNotice, DUO_NOTICE_MS } from "./duoPlanArt";
import {
  burstCargo, CARGO, CARGO_MERCY, cargoPace, cargoPower, createCargoHold, stepCargo, tellCargo, type CargoKind,
} from "./liveCargo";
import { drawCargo, drawCargoNotice } from "./liveCargoArt";
import { drawLoan, drawLoanCharge, drawLoanTag } from "./bossSummitArt";
import { birthOf, DUEL_PHASES, duelBlows, duelDamage, isDuelBoss, stepDuelBoss, type DuelBossId } from "./duelBosses";
import { drawBlows, drawOrchestra, drawReflections } from "./duelBossArt";
import {
  createRealm, isHushed, realmOmens, realmPosts, realmPrize, REALMS, realmShade, realmSteps, realmWon, saveRealmRun, type RealmId, type RealmRecord, type RealmRun,
} from "./realm";
import { createSymbia, HEARTS, solved, stepSymbia, symbiaEnding, type SymbiaState } from "./symbia";
import { enterTideStage, isSwimming, seaPull, stepTide, TIDE_STAGES, type TideState } from "./tide";
import type { WildBirth } from "./wild";
import {
  bossIn, createJourney, CROSSING_CREDITS, depthIn, nativeIn, readCode, saveLandfall, universeAt, UNIVERSE_SPAN, visitAt, worldIn, type Journey, type Universe,
} from "./universe";
import { drawUniverseSky, gradeUniverse } from "./universeArt";
import { tuneScore } from "./swarmScore";
const COMMON_LAW = { foeHealth: 1, foeSpeed: 1, foeSize: 1 };
import { drawRealmDark, drawRealmGround, drawRealmSigns, drawRealmSky } from "./realmArt";
import {
  CRASH_SHARE, enterNulaStage, hearShot, hollowDamage, NULA_STAGES, sing, stepNula, type NulaBirth, type NulaState,
} from "./nula";
import { gather, NIGHT_POSTS, NIGHTS, stepNight } from "./centralNight";
import { HushButton, RealmHud } from "../components/RealmHud";
import { isMute } from "./bossCacophony";
import { blowOmens } from "./bossShapes";
import { CIRCUIT_NOTICE_MS, drawCircuit, drawCircuitNotice } from "./swarmCircuitArt";
import { drawThirdElement, drawThirdNotice, THIRD_NOTICE_MS, type ThirdNotice } from "./thirdElementArt";
import { clearLogbook, loadLogbook, noteFinding, type Finding, type FindingId } from "./logbook";
import { beatCreature, clearBestiary, createCreatureWatch, keepCreatures, lookForCreatures } from "./bestiary";
import { drawTrail, type TrailPoint } from "./logbookArt";
import {
  createDailyUniverse, dailyOffer, dailyRuleAt, dayKey, saveDailyRun, type DailyRecord, type DailyUniverse,
} from "./dailyUniverse";
import type { InfiniteMutator } from "./infiniteSectorDirector";
import {
  ANOMALY_CORES, ANOMALY_CREDITS, ANOMALY_UPGRADES, ANOMALY_BY_ID, anomalyClock, anomalyFireRate, anomalyHeals,
  createAnomaly, HARVEST_HEAL, lastBreath, offerAnomaly, stepAnomaly, type AnomalyId,
} from "./anomalies";
import { drawAnomaly, drawAnomalyNotice, drawAnomalyTag, ANOMALY_NOTICE_MS } from "./anomalyArt";
import {
  CALLINGS, createSignal, giveSignal, HELPER_SHARE, SIGNAL_FOLLOW, SIGNAL_MAX_STEP, signalPost, stepSignal,
  knowsSignal, rememberSignal,
} from "./swarmSignal";
import { drawSignal, drawSignalNotice, SIGNAL_NOTICE_MS } from "./swarmSignalArt";
import { drawMission, drawMissionCue, drawMissionGuide, drawMissionNight, drawMissionWords } from "./missionArt";
import { createSwarmFeelings, feelAlone, feelTogether } from "./orbiFeelings";
import { drawRaiderGuides } from "./raiderArt";
import {
  cartographerDamageMultiplier, CORRUPT_PURIFY_RANGE, createCartographer, createCorrupt,
  createThief, kneelCorrupt, planRaiderVisits, projectHolograms, purifiedLevel,
  stepCartographer, stepCorrupt, stepThief, THIEF_MIN_SWARM,
  type RaiderKind, type RaiderVisit,
} from "./swarmRaiders";
import {
  canCatchCrossfire, CROSSFIRE_COOLDOWN_MS, CROSSFIRE_RESONANCE, CROSSFIRE_SCORE, displace,
  DISPLACING_PUSH, isDisplaced, projectCrossfireDamage, projectDashShove,
} from "./crossfire";
import {
  absorbHaloBlow, burstCoreKill, createAnatomy, landCoreHit, nextSeatEnergy, seatEnergy,
  shapeCoreShot, stepAnatomy, syncAnatomy, type AnatomyPlace,
} from "./swarmAnatomy";
import { drawAnatomy, drawAnatomyNotice, NOTICE_MS, writeSwarmNotice, type AnatomyNotice } from "./swarmAnatomyArt";
import {
  buildablePlants, createPlant, POWER_PLANTS, plantOnBlow, plantOnHit, plantOnKill, plantOnSpareShield,
  stepPlant, wirePlant, type PlantId,
} from "./powerPlants";
import { breathPilotGain, createBreath, earnBreath, releaseBreath, stepBreath } from "./breath";
import { drawBreath } from "./breathArt";
import { BreathButton } from "../components/BreathButton";
import { PactButton } from "../components/PactButton";
import { breakPact, createPact, isPacted, learnPact, offerPact, pactCrew, pactOf, sealPact, stepPact, type PactHero, type PactId } from "./orbiPact";
import { drawPactHero, drawPactNotice, drawPactOffer } from "./orbiPactArt";
import {
  canPerform, clearPlay, createChoreography, loadPlay, noteDash, noteFormation, performPlay, savePlay, stepPlay, stopPlay, type PlayConditions,
} from "./choreography";
import {
  createDebt, DEBT_NOTICE_MS, DEBT_WORDS, finishDebt, mayPlead, plead, settleDebt, stepDebt, type DebtEvent,
} from "./theDebt";
import { drawCollector, drawDebt } from "./theDebtArt";
import { BossContract as BossContractScreen } from "../components/BossContract";
import {
  chooseBossAttack, CONTRACT_CREDITS, CONTRACT_SCORE, contractDamage, contractPattern,
  nameOfAttack, offerClauses, PHASED_ATTACKS, type BossContract, type ContractClause,
} from "./bossContract";
import { drawPlant, drawPlantNotice, PLANT_NOTICE_MS, type PlantNotice } from "./powerPlantArt";
import { drawDisplacedMarks, drawOmens } from "./omenArt";
import { isInsideOmen, isRushing, projectBossOmens, projectEnemyOmens, rankOmens, RIFT_LOCK_MS, type Omen } from "./omens";
import { LAW_AFFINITY, projectTamingGoal } from "./lawTaming";
import { drawLawTaming, drawLawTamingHint, TAMED_GOLD } from "./lawTamingArt";
import { drawHeatGauge, drawWorldLawFloor, drawWorldLawOverlay } from "./worldLawArt";
import {
  createWorldLaw, findSlingshotWell, HEAT_BURN_DAMAGE, isInsideStrike,
  projectHeatDamage, projectHeatDashRecovery, projectLawDrift, projectWorldLaw, stepWellGrip,
  SLINGSHOT_DAMAGE, SLINGSHOT_SPEED, stepWorldLaw, WORLD_LAW_TEXT,
  type GroundStrike,
} from "./worldLaws";
import { drawOverloadMeter, drawShockwaves, pushShockwave, stepShockwaves, type Shockwave } from "./impactFx";

import { 
  playShootSound, playEnemyShootSound, playDamageSound, playEnemyExplodeSound, 
  playRecruitSound, playCrystalSound, playBiomeChangeSound, playClickSound, 
  playPauseSound, playUnpauseSound, playGameOverSound, playVictorySound, 
  musicBeatInMs, setLiteMusic, setMusicEnsemble, setMusicWorld,
  setMuteState, setMusicEnabled, setSoundEffectsEnabled, initAudio, startBgm, stopBgm,
  playDroneChargeSound, playDisruptorChargeSound, playEliteChargeSound,
  playDisruptorPulseSound, playHeavyImpactSound, playShieldDeflectSound,
  playCriticalHitSound,
  playBossArrivalSound, playBossPhaseTransitionSound, playBossChargeSound,
  playBossShardsSound, playBossPulseSound, playOverdriveActivationSound, playPropulsionDashSound, playOrbiConvergenceSound,
  playEnergyReactionSound, playEnergyOverloadSound, playThirdElementSound
} from "./audio";

import { 
  EnergySwarmCanvas, drawFoton, drawSwarmRoster, drawResources, 
  drawEnemiesList, drawProjectilesList, drawWormSegmentChain
} from "./EnergySwarmCanvas";
import { projectFlashAccessibility } from "./flashAccessibility";
import { projectBossPursuit } from "./bossPursuit";
import {
  DEFAULT_PHOTO_FILTER_ID,
  cyclePhotoFilter,
  type PhotoFilterId,
} from "./photoMode";
import { composePhoto } from "./photoPicture";
import { saveImage, shareImage } from "./shareImage";
import {
  decayFrameTicks,
  projectFrameDamping,
  projectFrameProbability,
  stepCadenceAccumulator,
} from "./runtimeCadence";

import { StartScreen } from "../components/StartScreen";
import { getActiveLanguage, useGameTranslation } from "../i18n";
import { GameHud } from "../components/GameHud";
import { PauseMenu } from "../components/PauseMenu";
import { ResultScreen } from "../components/ResultScreen";
import { CompanionPanel } from "../components/CompanionPanel";
import {
  anyWith, BRAVE_PACE, BRAVE_SHIELD, BRINK_SHIELD, createSwarmMemory, GUARDIAN_REST_MS, hasTrait, HUNTER_WOUND,
  deedsOf, heroesOf, readyGuardian, remember, TAUGHT_LEVEL, threatens, TRAIT_NOTICE_MS, traitOf, TRAITS, traitNoticeText,
  type OrbiDeed, type TraitNotice,
} from "./orbiMemory";
import { closeVoyage, createVoyageLog, voyageClock, type Homecomer, type VoyageLog } from "./voyage";
import { clearNexus, comeHome, loadNexus, saveNexus } from "./nexus";
import { UpgradeSelector } from "../components/UpgradeSelector";
import { MobileTouchOverlay } from "../components/MobileTouchOverlay";
import { createEnergyThrusterPose, projectEnergyThrusterPose, drawEnergyThrusterJets, drawEnergyDashStreaks } from "./energyThrusters";
import { WebPhotoReturn } from "../components/WebPhotoReturn";
import { MobileFormationCarousel } from "../components/MobileFormationCarousel";
import { OrientationHint } from "../components/OrientationHint";
import { useViewportComposition } from "../components/useViewportComposition";
import { BossHudOverlay } from "../components/BossHudOverlay";
import { PhotoModeOverlay } from "../components/PhotoModeOverlay";
import { shouldPauseForLifecycle, shouldResetFrameClock, type LifecycleSignal } from "./lifecyclePolicy";
import {
  createPerformanceDiagnosticsState,
  stepPerformanceDiagnostics,
  type PerformanceDiagnosticsSnapshot,
  type PerformanceDiagnosticsState,
} from "./performanceDiagnostics";
import PerformanceDiagnosticsOverlay from "../components/PerformanceDiagnosticsOverlay";
import { createTouchDirectionState, getTouchMovementVector } from "./touchControls";
import { projectAnalogMotion, type AnalogVector } from "./analogJoystick";
import { activatePropulsionDash, createPropulsionDashState, projectPropulsionDash, stepPropulsionDash, DASH_PLAYER_RADIUS } from "./propulsionDash";
import {
  activateConvergence, cancelConvergence, capConvergenceBossDamage,
  convergenceHitDamage, createConvergenceState, finishConvergence,
  isConvergenceChanneling, projectConvergence, selectConvergenceTargets,
} from "./orbiConvergence";
import { drawOrbiConvergence } from "./orbiConvergenceRenderer";
import {
  FOTON_THREAT_REFRESH_MS,
  projectFotonThreatDirection,
  selectFotonThreat,
} from "./fotonThreatTracking";
import {
  createShuffledCollectibleEnergyCycle,
  ORBI_COLLECTIBLE_ENERGY_IDS,
  getCollectibleEnergyDefinition,
  getOrbiEnergyByAffinity,
  getOrbiEnergyDefinition,
} from "./orbiEnergyCanon";
import {
  getFallbackAttackSignatureForAffinity,
  getOrbiAttackProfile,
} from "./orbiAttackProfiles";
import {
  applyAffinityFusion,
  consumeAffinityFusionEnergy,
  resolveAffinityFusion,
} from "./affinityFusionDirector";
import {
  GAIA_REQUIRED_ENERGY_COUNT,
  createGaiaEvolutionState,
  getGaiaCombatScale,
  getGaiaProgressCount,
  registerGaiaEnergy,
} from "./gaiaEvolution";
// EVO8 activation: keep local call-site names for the existing gameplay path
// while replacing the unreachable legacy level-10 capacity threshold.
import {
  createEvo8SwarmDoctrine as createSwarmDoctrineState,
  getEvo8SwarmCapacity as getSwarmDoctrineCapacity,
  promoteEvo8Founder as registerSwarmDoctrineLevel,
  registerEvo8Founder as registerSwarmDoctrineMember,
  shouldRecruitEnergyCopy,
} from "./evo8SwarmDoctrine";
import {
  applyMatchingEnergyCore,
  getEvo8VisualStage,
  acquisitionsForLevel,
  type OrbiEvolutionLevel,
} from "./orbiEvolution";
import {
  applyCombatResonanceDamageBreak,
  createCombatResonanceState,
  expireCombatChain,
  projectCombatResonance,
  registerCombatResonanceDefeat,
} from "./combatResonance";
import {
  activateCombatOverdrive,
  advanceCombatOverdrive,
  createCombatOverdriveState,
  projectCombatOverdrive,
} from "./combatOverdrive";
import { projectCombatOverdriveEffects } from "./combatOverdriveEffects";
import { projectCombatOverdrivePresentation } from "./combatOverdrivePresentation";
import {
  createLiveEnemyFormationDirectorState,
  projectLiveEnemyFormationMotion,
  requestLiveEnemyFormationSpawn,
} from "./liveEnemyFormationDirector";
import {
  resolveLiveCommandLinkBreakIntent,
  shouldDetachCommandLinkMember,
  type LiveCommandLinkBreakIntent,
} from "./liveCommandLinkBreakApplication";
import {
  projectLiveCommandLinkPulseTarget,
  resolveLiveCommandLinkPulseIntent,
  type LiveCommandLinkPulseIntent,
} from "./liveCommandLinkPulseApplication";
import {
  LIVE_SIEGE_VOLLEY_FIRE_RANGE,
  acknowledgeLiveSiegeVolleyShot,
  stepLiveSiegeVolley,
} from "./liveSiegeVolleyIntegration";
import {
  drawCombatOverdriveFieldOverlay,
  drawCombatOverdriveSwarmHalo,
} from "./combatOverdrivePresentationRenderer";
import {
  PERFORMANCE_EVIDENCE_TARGET_SAMPLES,
  appendPerformanceEvidenceSample,
  buildPerformanceEvidenceCapture,
  createPerformanceEvidenceRecorderState,
  downloadPerformanceEvidence,
  getBrowserPerformanceEvidenceMetadata,
  startPerformanceEvidenceRecording,
  type PerformanceEvidenceRecorderStatus,
} from "./performanceEvidenceRecorder";

type InfiniteBossRematchProfile = Extract<
  InfiniteMilestoneEncounterProfile,
  { kind: "BOSS_REMATCH" }
>;

/** Matching cores granted to each energy in a direct Infinite run (reaches E3). */
const DIRECT_INFINITE_CORES = 3;
const DIRECT_INFINITE_UPGRADES = 3;
/** ES-28: who flies with ENERGY into a world with rules of its own. */
const REALM_CREW: readonly OrbiEnergyId[] = ["FOTON", "HYDRO", "AERO", "TERMO", "MAGNE"];
const BLIND_BODIES = {
  NULA_MURMUR: { health: 74, size: 15, color: "#7ff3e6" }, NULA_STALKER: { health: 190, size: 20, color: "#a9dcd6" }, NULA_LISTENER: { health: 3_400, size: 64, color: "#7ff3e6" },
} as const;
/** ES-29: the bodies that MAREA and SIMBIA move by themselves. */
const WILD_BODIES = {
  TIDE_PINCER: { health: 96, size: 17, color: "#ff8a6d" }, TIDE_REMORA: { health: 62, size: 15, color: "#63d2ff" }, TIDE_NEST: { health: 320, size: 30, color: "#bfe4ff" },
  TIDE_UNDERTOW: { health: 6_600, size: 62, color: "#5fd6ff" }, SYMBIA_HEART: { health: 620, size: 34, color: "#b46bff" }, SYMBIA_MOTHER: { health: 2_600, size: 58, color: "#b46bff" },
  SYMBIA_SPROUT: { health: 70, size: 14, color: "#ff6b6b" }, SYMBIA_BLIGHT: { health: 84, size: 16, color: "#c7ff52" }, SYMBIA_TIZON: { health: 3_400, size: 50, color: "#c7ff52" },
} as const;
const TIDE_SEAS = [
  { name: { es: "La primera orilla", en: "The first shore" }, text: REALMS.MAREA.rule },
  { name: { es: "El jardín de coral", en: "The coral garden" }, text: { es: "Hay nidos más hondos: solo salen cuando el mar se va del todo.", en: "Some nests are deeper: they only show when the sea is all gone." } },
  { name: { es: "Los huesos del mar", en: "The bones of the sea" }, text: { es: "Con cada marea llegan más. En medio de una isla ninguna rémora te alcanza.", en: "More come with every tide. In the middle of an island no remora can reach you." } },
  { name: { es: "La Resaca", en: "The Undertow" }, text: { es: "Con la marea alta cruza de lado a lado. Espera a que el mar la deje varada.", en: "At high tide it crosses from side to side. Wait until the sea leaves it aground." } },
] as const;
const NULA_SECTORS = [
  { name: { es: "La orilla sin eco", en: "The shore without echo" }, text: REALMS.NULA.rule },
  { name: { es: "El coro dormido", en: "The sleeping choir" }, text: { es: "Hay quien duerme alrededor de las voces. Un ruido los despierta.", en: "Some sleep around the voices. A sound wakes them." } },
  { name: { es: "Donde todo escucha", en: "Where everything listens" }, text: { es: "Los acechadores siguen un sonido hasta el final. Llévalos a otra parte.", en: "The stalkers follow a sound to its end. Lead them somewhere else." } },
  { name: { es: "El Gran Oído", en: "The Great Ear" }, text: { es: "Se comió todas las voces de este mundo. Corre hacia el último ruido, y no ve las campanas.", en: "It ate every voice of this world. It runs at the last sound, and it cannot see the bells." } },
] as const;

/** ES-21C: what a climb to the Summit starts with, and what each rest repairs. */
const SUMMIT_UPGRADES = 2;
const SUMMIT_REPAIR = 35;
const STRAGGLER_GRACE_MS = 6000;

/** ES-18C: a pact on the table, and the boss that waits behind it. */
interface ContractOffer {
  chassis: BossChassisId;
  rematchProfile: InfiniteBossRematchProfile | null;
  bossName: string;
  color: string;
  clauses: ContractClause[];
}

export const EnergySwarmGame: React.FC = () => {
  const { language, t: translate } = useGameTranslation();
  // UX15-C1 is an opt-in live combat background pilot ONLY, not infinite
  // physics or a new game mode. No query => byte-for-byte legacy draw path.
  const asteriaLiveQaRequested = typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("ux15-world") === "asteria";
  // UX15-C2A: independent launcher identity. Existing campaign wave/loot rules
  // are reused for this beta mode, but visual world identity is owned by run.
  // It does not derive from a sector/wave value or the upgrade-selection UI.
  const viewportProfile = useViewportComposition();
  const {
    web: immersiveWebLandscape,
    immersive: immersiveLandscapeMode,
  } = projectImmersiveBattlefieldMode(viewportProfile);
  const [browserFullscreen, setBrowserFullscreen] = useState(false);
  const [browserFullscreenAvailable, setBrowserFullscreenAvailable] = useState(false);
  useEffect(() => {
    const sync = () => {
      setBrowserFullscreen(Boolean(document.fullscreenElement));
      setBrowserFullscreenAvailable(Boolean(document.fullscreenEnabled));
    };
    sync();
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  const toggleBrowserFullscreen = useCallback(() => {
    if (!document.fullscreenEnabled) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void document.documentElement.requestFullscreen().catch(() => {});
    }
  }, []);
  // Camera, Canvas and pointer projection must always use the same geometry.
  const panoramicViewport = projectPanoramicCanvasViewport({
    width: viewportProfile.width,
    height: viewportProfile.height,
    immersive: immersiveLandscapeMode,
    inHand: viewportProfile.touchControlsRecommended,
  });
  const tallView = panoramicViewport.height > panoramicViewport.width;
  // ES-24A: the indicators float over the fight. Nothing important is written under them.
  const safeTop = useMemo(readSafeTop, [viewportProfile.width, viewportProfile.height]);
  const hudTop = immersiveLandscapeMode
    ? (HUD_STRIP + safeTop) * panoramicViewport.height / Math.max(1, viewportProfile.height) : 0;
  // Words grow on a phone in the hand. A tablet already shows them large.
  const smallScreen = viewportProfile.touchControlsRecommended &&
    viewportProfile.height / panoramicViewport.height < 0.86;

  // --- REACT VIEWPORT GAME STATES (Low-frequency updates) ---
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [pauseAsksRestart, setPauseAsksRestart] = useState(false);
  /** ES-20E: one more every time ENERGY arrives somewhere new. */
  const [jumps, setJumps] = useState(0);
  const [isPhotoMode, setIsPhotoMode] = useState(false);
  const [photoHintVisible, setPhotoHintVisible] = useState(false);
  const [photoSaved, setPhotoSaved] = useState<"YES" | "NO" | null>(null);
  const [photoFilterId, setPhotoFilterId] = useState<PhotoFilterId>(
    DEFAULT_PHOTO_FILTER_ID,
  );
  const [performanceDiagnosticsEnabled, setPerformanceDiagnosticsEnabled] =
    useState(false);
  const [
    performanceDiagnosticsSnapshot,
    setPerformanceDiagnosticsSnapshot,
  ] = useState<PerformanceDiagnosticsSnapshot | null>(null);
  const [performanceEvidenceStatus, setPerformanceEvidenceStatus] =
    useState<PerformanceEvidenceRecorderStatus>("IDLE");
  const [performanceEvidenceSamples, setPerformanceEvidenceSamples] =
    useState(0);
  const [isGameOver, setIsGameOver] = useState(false);
  // Diagnostic visibility exists only in development; not a public boss mode.
  const [architectQaVisible, setArchitectQaVisible] = useState(false);
  const [, refreshArchitectQaTouchControls] = useState(0);
  const [architectQaDefeatVisible, setArchitectQaDefeatVisible] = useState(false);
  const [architectQaLossVisible, setArchitectQaLossVisible] = useState(false);
  const [victory, setVictory] = useState(false);
  const [presentationMode, setPresentationMode] =
    useState<ScoreAttackLiveEngineStartMode>("CAMPAIGN");
  const [worldRouteSelected, setWorldRouteSelected] = useState(false);

  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [runStory, setRunStory] = useState<ShareRun | null>(null);
  const [echoSector, setEchoSector] = useState<number | null>(null);
  const [shield, setShield] = useState(100);
  const [nanoCredits, setNanoCredits] = useState(0);
  const [swarmSize, setSwarmSize] = useState(1);
  const [currentWave, setCurrentWave] = useState(1);
  const [waveName, setWaveName] = useState("PREPARATION SIGNAL");
  const [isWaveBreak, setIsWaveBreak] = useState(true);
  const [waveBreakTimeLeft, setWaveBreakTimeLeft] = useState(8);
  const [activeBiome, setActiveBiome] = useState<BiomeType>(BiomeType.SOLAR_PLAINS);
  const [activeFormation, setActiveFormation] = useState<FormationType>(FormationType.LINE);
  const [audioMuted, setAudioMuted] = useState(false);
  const [combatResonanceView, setCombatResonanceView] = useState(() => {
    const initialState = createCombatResonanceState();
    return {
      chain: initialState.chain,
      resonance: initialState.resonance,
      ...projectCombatResonance(initialState),
    };
  });
  const [combatOverdriveView, setCombatOverdriveView] = useState(() =>
    projectCombatOverdrive(createCombatOverdriveState(), 0, false),
  );
  const [dashView, setDashView] = useState(() =>
    projectPropulsionDash(createPropulsionDashState(), 0),
  );
  const [convergenceView, setConvergenceView] = useState(() =>
    projectConvergence(createConvergenceState(), 0, "CAMPAIGN:1", 0, 0, false, false, false),
  );

  // Stats persisting
  const [stats, setStats] = useState<GameStats>({ ...DEFAULT_STATS });
  const [upgradesLevel, setUpgradesLevel] = useState<Record<string, number>>({
    hydrogen_deflector: 0,
    quantum_core: 0,
    fusion_resonator: 0,
    nano_catalyst: 0,
    mitosis_relic: 0
  });

  // LUX-8 Dialogue Feed
  const [dialogueLog, setDialogueLog] = useState<DialogueMessage[]>([]);

  // Laptop Cockpit & Threat Intel states
  const [isLeftPanelCollapsed, setIsLeftPanelCollapsed] = useState(false);
  const [isRightPanelCollapsed, setIsRightPanelCollapsed] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<"closed" | "estado" | "tactica" | "equipo">("closed");
  // Opening a tactical drawer suspends the simulation without opening PauseMenu.
  // If a future caller opens it while already paused, closing preserves that pause.
  const mobilePanelWasPausedRef = useRef(false);
  const [activeThreatIntel, setActiveThreatIntel] = useState<EnemyType | null>(null);

  // Mid-run upgrades states
  const [activeRunUpgrades, setActiveRunUpgrades] = useState<Record<string, number>>({});
  const [isUpgradeSelectionOpen, setIsUpgradeSelectionOpen] = useState(false);
  const [upgradeChoices, setUpgradeChoices] = useState<UpgradeDefinition[]>([]);
  const [rerollsRemaining, setRerollsRemaining] = useState(1);
  const [wasRerollUsed, setWasRerollUsed] = useState(false);
  const [waveIntroConfig, setWaveIntroConfig] = useState<WaveConfig | null>(null);
  const waveIntroText = waveIntroConfig ? describeWaveIntro(waveIntroConfig, language) : null;
  const threatIntelText = activeThreatIntel ? describeThreatIntel(activeThreatIntel, language) : null;

  // Boss HUD React states
  const [bossHp, setBossHp] = useState(1500);
  const [bossMaxHp, setBossMaxHp] = useState(1500);
  const [bossPhase, setBossPhase] = useState(1);
  const [bossAttackName, setBossAttackName] = useState<string | null>(null);
  const [bossNextAttackName, setBossNextAttackName] = useState<string | null>(null);
  const [bossShieldNodes, setBossShieldNodes] = useState<number>(0);
  const [isCoreExposed, setIsCoreExposed] = useState(false);
  const [bossIntroTime, setBossIntroTime] = useState<number | null>(null);
  const [bossTransitionName, setBossTransitionName] = useState<string | null>(null);


  // --- HIGH-FREQUENCY GAME ENGINE REF BUFFERS (Avoid re-renders) ---
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loopActiveRef = useRef(false);
  const liveGameLoopRef = useRef<(timestamp: number) => void>(() => {});
  const suspendedFrameRenderedRef = useRef(false);
  const lastTimeRef = useRef(0);
  const timeElapsedRef = useRef(0);
  const asteriaLiveCursorRef = useRef(createRouteCursor("asteria-campaign-qa"));
  const worldRouteRunActiveRef = useRef(false);
  const worldRouteThemeRef = useRef<PlayableWorld>(ASTERIA_WORLD_CHOICE);
  /** ES-16D: the trip in course; every other mode leaves it empty. */
  const expeditionRef = useRef<ExpeditionState | null>(null);
  const [, refreshExpedition] = useState(0);
  /** ES-22C: the laboratory, if ENERGY is in it. It earns nothing and nobody falls there. */
  const labRef = useRef<LabState | null>(null);
  const [, refreshLab] = useState(0);
  const [labMapOpen, setLabMapOpen] = useState(false);
  const [trophies, setTrophies] = useState(0);
  const [huntSeconds, setHuntSeconds] = useState<number | null>(null);
  /** Where the pilot was, and what the free space held, to come back to the map as it was left. */
  const labLastRef = useRef<{ at: number | "FREE" | null; free: Pick<LabState, "crew" | "visitors"> }>({
    at: null, free: { crew: ["FOTON", "HYDRO", "TERMO"], visitors: "STILL" },
  });
  /** ES-28: the world with rules of its own being played, if this run is one. */
  const realmRef = useRef<RealmRun | null>(null);
  const realmGatheredRef = useRef(0);
  const [realmBanner, setRealmBanner] = useState<{ over: string; title: string; text: string; color: string } | null>(null);
  const realmBannerMsRef = useRef(0);
  const [, refreshRealm] = useState(0);
  const nulaHintsRef = useRef(new Set<string>());
  const nightHintsRef = useRef(new Set<string>());
  /** ES-29: what MAREA and SIMBIA have already explained, and where somebody fell since the last step. */
  const realmHintsRef = useRef(new Set<string>());
  /** ES-30: which universe this part of the Infinite is, and whose coordinates brought the run here. */
  const journeyRef = useRef<Journey | null>(null);
  const coordinatesRef = useRef<string | null>(null);
  const universeNow = (): Universe | null => runtimeProgressionRef.current.mode === "INFINITE" ? journeyRef.current?.universe ?? null : null;
  const realmFallenRef = useRef<{ x: number; y: number }[]>([]);
  const [realmRecord, setRealmRecord] = useState<RealmRecord | null>(null);
  /** ES-21C: the climb being fought, if this run is the Summit. */
  const summitRef = useRef<SummitState | null>(null);
  const [summitRecord, setSummitRecord] = useState<SummitRecord | null>(null);
  const duelName = (climb: SummitState) => language === "es"
    ? `Duelo ${climb.duel + 1} de ${climb.duels.length}` : `Duel ${climb.duel + 1} of ${climb.duels.length}`;
  const duelRival = (climb: SummitState) =>
    localizeBossText(getBossChassisProfile(climb.duels[climb.duel].boss).displayName, language);
  const readsExpeditionMap = () => expeditionRef.current?.choosing === true &&
    expeditionRef.current.outcome === "TRAVELLING";
  const introLawId = projectWorldLaw(worldRouteRunActiveRef.current, worldRouteThemeRef.current);
  const waveIntroLaw = introLawId === "NONE" ? null : WORLD_LAW_TEXT[introLawId];
  const introMissionKind = !waveIntroConfig ? null
    : expeditionRef.current ? missionOfSector(expeditionRef.current, currentWave)
    : planMission(!worldRouteRunActiveRef.current ? "CAMPAIGN"
    : isFerrum(true, worldRouteThemeRef.current) ? "FERRUM"
    : isPyra(true, worldRouteThemeRef.current) ? "PYRA" : "ASTERIA", currentWave, false);
  const waveIntroMission = introMissionKind ? MISSION_TEXT[introMissionKind] : null;
  const performanceDiagnosticsEnabledRef = useRef(false);
  const performanceDiagnosticsStateRef =
    useRef<PerformanceDiagnosticsState>(
      createPerformanceDiagnosticsState(),
    );
  const performanceEvidenceRecorderRef = useRef(
    createPerformanceEvidenceRecorderState(),
  );
  const isPausedRef = useRef(false);
  const touchDirectionsRef = useRef(createTouchDirectionState());
  const analogJoystickRef = useRef<AnalogVector>({ x: 0, y: 0 });

  const setPausedState = useCallback((nextPaused: boolean) => {
    isPausedRef.current = nextPaused;
    if (nextPaused) {
      touchDirectionsRef.current = createTouchDirectionState();
      analogJoystickRef.current = { x: 0, y: 0 };
    }
    setIsPaused(nextPaused);
  }, []);

  const playerPosRef = useRef({ x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 });
  const pointerRef = useRef({ x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 });
  const playerFlashRef = useRef(0);
  const invincibilityTimerRef = useRef(0);
  const shieldRef = useRef(100);
  const scoreRef = useRef(0);
  const nanoCreditsRef = useRef(0);
  const fusionEnergyRef = useRef(0);
  const combatResonanceRef = useRef(createCombatResonanceState());
  const combatOverdriveRef = useRef(createCombatOverdriveState());
  const propulsionDashRef = useRef(createPropulsionDashState());
  const convergenceRef = useRef(createConvergenceState());
  const lastDashDirectionRef = useRef<AnalogVector>({ x: 0, y: -1 });
  const energyThrusterPoseRef = useRef(createEnergyThrusterPose());

  const keysPressedRef = useRef<Record<string, boolean>>({});
  const activeFormationRef = useRef<FormationType>(FormationType.LINE);

  // Entity Lists
  const swarmRef = useRef<OrbiMember[]>([]);
  const enemiesRef = useRef<Enemy[]>([]);
  const projectilesRef = useRef<Projectile[]>([]);
  // Run/frame/shot metadata only; not authenticated collision evidence.
  const collisionTraceRunEpochRef = useRef<number | null>(0);
  const collisionTracePhysicsFrameRef = useRef<number | null>(0);
  const collisionTracePlayerShotRef = useRef<number | null>(0);
  const dropsWithoutCoreRef = useRef(0);
  const resourcesRef = useRef<Resource[]>([]);
  const particlesRef = useRef<Particle[]>([]);

  // Wave Manager states inside refs
  const currentWaveRef = useRef(1);
  const runtimeProgressionRef = useRef<RuntimeProgressionState>(
    createCampaignRuntimeState(1),
  );
  const scoreAttackActivationRef =
    useRef<ScoreAttackLiveEngineActivation | null>(null);
  const waveActiveRef = useRef(false);
  const waveBudgetSpawnedRef = useRef(0);
  const waveTimeRemainingRef = useRef(0);
  const spawnTimerRef = useRef(0);
  const waveBreakTimerRef = useRef(0);
  const enemyFormationDirectorRef = useRef(
    createLiveEnemyFormationDirectorState(),
  );
  const pendingCommandLinkBreakRef =
    useRef<LiveCommandLinkBreakIntent | null>(null);
  const pendingCommandLinkPulseRef =
    useRef<LiveCommandLinkPulseIntent | null>(null);

  // Boss Refs
  const bossActiveRef = useRef(false);
  const bossRef = useRef<Enemy | null>(null);
  // Inert, null-only Architect slot: never minted or hit-tested in B2B2A.
  const architectEncounterSlotRef = useRef<BlackoutArchitectDormantEncounterSlot>(null);
  // B2B2B2B2A: engine-private run epoch and ref guard, cold-only.
  // No genuine Architect admission is invoked until a future QA-only spawn.
  const architectEngineIdentityOwnerRef =
    useRef<ReturnType<typeof createBlackoutArchitectEngineIdentityLifecycleOwner> | null>(null);
  if (architectEngineIdentityOwnerRef.current === null) {
    architectEngineIdentityOwnerRef.current = createBlackoutArchitectEngineIdentityLifecycleOwner();
  }
  const architectQaBossRef = useRef<Enemy | null>(null);
  const architectQaGuardRef = useRef<Readonly<BlackoutArchitectEngineIdentityGuard> | null>(null);
  // Independent four-cardinal QA objects: never aliases of shieldNodesRef.
  const architectQaCardinalsRef = useRef<Readonly<BlackoutArchitectDevQaCardinalGeometry> | null>(null);
  // Exactly one developer QA projectile, held in the existing projectilesRef array.
  const architectQaShotRef = useRef<Projectile | null>(null);
  // C14: authentic DEV-only pointer kind observation, never used for damage.
  const architectQaLastPointerTypeRef = useRef<"touch" | "mouse" | "pen" | null>(null);
  // Only DEV QA owns this snapshot; restore camera upon every QA teardown.
  const architectQaCameraRestoreRef = useRef<{cameraX:number;cameraY:number} | null>(null);
  const architectQaGridLockRef = useRef<BlackoutArchitectDevQaGridLockState | null>(null);
  const architectQaVectorTideRef = useRef<BlackoutArchitectDevQaVectorTideState | null>(null);
  const architectQaSectorWallRef = useRef<BlackoutArchitectDevQaSectorWallState | null>(null);
  const architectQaDirectorRef = useRef<BlackoutArchitectDevQaPatternDirectorState | null>(null);
  const activeBossRematchProfileRef = useRef<InfiniteBossRematchProfile | null>(null);

  // High-frequency boss states
  const bossIntroTimeRef = useRef<number | null>(null); // introduction remaining time
  const bossAttackTimerRef = useRef<number>(200); // initial delay before first attack
  const bossCurrentAttackRef = useRef<string | null>(null); // active/charging attack ID
  const bossNextAttackRef = useRef<string | null>(null);
  const bossAttackTelegraphRef = useRef<number>(0); // charging ticker
  const bossAttackDurationRef = useRef<number>(0); // active action ticker
  const bossAttackAngleRef = useRef<number>(0); // sweep/rotation angle
  const bossAttackTargetPosRef = useRef<{ x: number, y: number }>({ x: 0, y: 0 }); // coordinates for wells/beams
  const bossLastAttacksRef = useRef<string[]>([]); // prevent consecutive repeating of attacks
  const shieldNodesRef = useRef<{ id: string; x: number; y: number; vx: number; vy: number; health: number; maxHealth: number; angle: number; flashTicks: number; motion: "ORBITAL" | "ANCHORED" | "SERPENTINE"; radiusX: number; radiusY: number; angularVelocityPerFrame: number; collisionRadius: number }[]>([]);
  const coreExposedTimerRef = useRef<number>(0); // exposed window countdown
  const phaseTransitionTimerRef = useRef<number>(0); // transition immunity freeze timer
  const bossSummonTimersRef = useRef<Record<string, number>>({}); // cooldowns of summons
  const bossHunterWaveCooldownRef = useRef<number>(8000);
  const bossHunterWaveTelegraphRef = useRef<number>(0);
  const gravityWellPulseTimerRef = useRef<number>(0); // timing for gravity well pull
  const shownThreatIntelsRef = useRef<string[]>([]); // prevents repeating full screen threat intel popups for boss attacks

  // Boss Defeat sequence
  const bossDefeatedSequenceActiveRef = useRef(false);
  const bossDefeatedSequenceTimerRef = useRef(0);

  // Boss encounter telemetry additions
  const bossDamageDealtRef = useRef<number>(0);
  const bossShieldNodesDestroyedRef = useRef<number>(0);
  const bossDamageTakenRef = useRef<number>(0);
  const bossMaxPhaseReachedRef = useRef<number>(1);
  const bossSessionStartTimeRef = useRef<number>(0);
  const bossSessionEndTimeRef = useRef<number>(0);

  // Track attacks hit by type
  const bossAttacksHitByTypeRef = useRef<Record<string, number>>({
    devourer_beam: 0,
    gravity_well: 0,
    orbital_shards: 0,
    blackout_sweep: 0,
    singularity_pulse: 0,
    rotating_eclipse_lanes: 0,
    devourer_charge: 0,
    contact_damage: 0
  });

  const runStartTimeRef = useRef<number>(0);
  const runEndTimeRef = useRef<number>(0);
  const runEnemiesDestroyedRef = useRef<number>(0);
  const runResourcesCollectedRef = useRef<number>(0);
  const runNanoCreditsEarnedRef = useRef<number>(0);
  const runMaxSwarmSizeRef = useRef<number>(1);
  const runOrbiAcquiredRef = useRef<number>(0);
  const runCommitLedgerRef = useRef<RunCommitLedger>(createRunCommitLedger());
  const frameHealthRef = useRef<FrameHealthState>(createFrameHealthState());
  const frameHealthRecommendationShownRef = useRef<QualityPreset | null>(null);
  const collisionEnemyIndexRef =
    useRef<SpatialIndex<Enemy> | null>(null);
  const fotonThreatAccumulatorMsRef = useRef(0);
  const fotonThreatTargetRef = useRef<Enemy | null>(null);
  const fotonThreatDirectionRef = useRef({ x: 0, y: 0 });
  const enemySignatureBehaviorCacheRef = useRef(
    createEnemySignatureBehaviorCache(),
  );
  const bossAttacksSeenThisRunRef = useRef<string[]>([]);

  const updateRunMaxSwarmSize = () => {
    runMaxSwarmSizeRef.current = Math.max(
      runMaxSwarmSizeRef.current,
      swarmRef.current.length + 1,
    );
  };


  // Cosmetic / screen effects
  const screenShakeRef = useRef(0);
  const cameraOffsetRef = useRef({ x: 0, y: 0 });

  // Expanded 1600x960 Battlefield Camera State
  const cameraStateRef = useRef({
    cameraX: WORLD_WIDTH / 2 - 400,
    cameraY: WORLD_HEIGHT / 2 - 240,
    targetX: WORLD_WIDTH / 2 - 400,
    targetY: WORLD_HEIGHT / 2 - 240,
    zoom: 1.0,
    targetZoom: 1.0,
    viewportWidth: 800,
    viewportHeight: 480,
    shakeX: 0,
    shakeY: 0,
    lookAheadX: 0,
    lookAheadY: 0
  });

  // Stats Ref to access stats synchronously in high-frequency engine
  const statsRef = useRef<GameStats | null>(null);

  const pushVfxParticle = (particle: Particle) =>
    pushParticleWithinBudget(
      particlesRef.current,
      getQualityConfig(
        statsRef.current?.qualityPreset ??
          stats.qualityPreset,
      ).maxParticles,
      particle,
    );

  // Input Arbitration Refs
  const isMouseDownRef = useRef(false);
  const mouseDownPosRef = useRef({ x: 0, y: 0, time: 0 });
  const lastInputTypeRef = useRef<"KEYBOARD" | "TOUCH_PAD" | "MOUSE_DRAG" | "CLICK_TO_MOVE" | "NONE">("NONE");
  const clickToMoveTargetRef = useRef<{ x: number; y: number } | null>(null);

  // Patch 0B.4 - Combat Readability Refs
  const hitStopTimerRef = useRef(0);
  const hitStopCooldownTimerRef = useRef(0);
  const disruptTimerRef = useRef(0);
  const disruptRecoveryRef = useRef(1.0);
  const floatingTextsRef = useRef<Array<{ id: string; text: string; x: number; y: number; color: string; life: number; maxLife: number; vy: number }>>([]);

  const addFloatingText = (text: string, x: number, y: number, color: string) => {
    if (bossActiveRef.current && statsRef.current?.bossLabelsMode !== "OFF" && isBossAnnouncement(text)) return;
    const said = localizeCombatText(text, language);
    const pilot = playerPosRef.current;
    // ES-20C: what concerns ENERGY rises over its swarm instead of covering its faces.
    const overSwarm = said.length > 9 && x === pilot.x && swarmRef.current.length > 3;
    pushCombatText(floatingTextsRef.current, said, x, overSwarm ? Math.min(y, pilot.y - 78) : y, color);
  };

  // Historical 10-frame @ 60 Hz HUD cadence, now time-based for 60/90/120 Hz parity.
  const reactUpdateAccumulatorMsRef = useRef(0);

  // Mid-run upgrades refs
  const activeRunUpgradesRef = useRef<Record<string, number>>({});
  const isUpgradeSelectionOpenRef = useRef(false);
  const formationUseCountsRef = useRef<Record<string, number>>({});
  const hazardZonesRef = useRef<Array<{ x: number, y: number, r: number }>>([]);
  const formationCooldownRef = useRef(0);
  const electricalStormStateRef = useRef(
    createElectricalStormRuntimeState(),
  );
  const minibossGateRef = useRef(
    createRuntimeMinibossGateState(),
  );
  const bossRematchGateRef = useRef(
    createRuntimeBossRematchGateState(),
  );

  const runtimeProjectionBundleCacheRef =
    useRef<RuntimeProjectionBundleCache>(
      createRuntimeProjectionBundleCache(),
    );

  const getCurrentRuntimeProjection = () =>
    resolveScoreAttackLiveRuntimeProjection(
      scoreAttackActivationRef.current,
      runtimeProgressionRef.current,
    ) ??
    getCachedRuntimeProjectionBundle(
      runtimeProjectionBundleCacheRef.current,
      runtimeProgressionRef.current,
      swarmRef.current.length,
    );

  const getCurrentRuntimeDescriptor = () =>
    getCurrentRuntimeProjection().descriptor;

  const getCurrentCombatPressure = () =>
    getCurrentRuntimeProjection().combatPressure;

  const getCurrentMutatorEffects = () =>
    getCurrentRuntimeProjection().mutatorEffects;

  const isActiveBossRematch = () =>
    bossRef.current?.milestoneKind === "BOSS_REMATCH";

  const setUpgradeSelectionOpen = (open: boolean) => {
    setIsUpgradeSelectionOpen(open);
    isUpgradeSelectionOpenRef.current = open;
  };

  const updateActiveRunUpgrades = (nextValue: Record<string, number>) => {
    setActiveRunUpgrades(nextValue);
    activeRunUpgradesRef.current = nextValue;
  };

  const selectUpgrade = (card: UpgradeDefinition) => {
    const currentStacks = activeRunUpgradesRef.current[card.id] || 0;
    if (currentStacks >= card.maxStacks) return;

    const nextUpgrades = { ...activeRunUpgradesRef.current, [card.id]: currentStacks + 1 };
    updateActiveRunUpgrades(nextUpgrades);

    playClickSound();
    playBiomeChangeSound();

    triggerExplosion(
      particlesRef.current,
      getQualityConfig(stats.qualityPreset).maxParticles,
      ParticleType.FORMATION_CHANGE,
      playerPosRef.current.x,
      playerPosRef.current.y,
      "#fbbf24", // gold glow
      35
    );

    relicFallRef.current = { id: card.id, category: card.category, startedMs: timeElapsedRef.current };
    addFloatingText(`ACQUIRED: ${translate(`upgrades.items.${card.id}.name`).toUpperCase()}`, playerPosRef.current.x, playerPosRef.current.y - 40, "#38bdf8");

    if (card.id === "foton_integrity") {
      const currentShieldMax = SHIELD_MAX + (upgradesLevel.hydrogen_deflector || 0) * 15 + (currentStacks + 1) * 30;
      shieldRef.current = Math.min(currentShieldMax, shieldRef.current + 50);
      setShield(shieldRef.current);
    }

    postDialogue("COMPANION", COMPANION.upgraded());
    setUpgradeSelectionOpen(false);
    if (pendingUpgradePicksRef.current > 0) {
      pendingUpgradePicksRef.current -= 1;
      triggerUpgradeSelection();
    }
  };

  const selectUpgradeByIndex = (index: number) => {
    if (upgradeChoices[index]) {
      selectUpgrade(upgradeChoices[index]);
    }
  };

  const handleReroll = () => {
    if (rerollsRemaining <= 0) return;
    setRerollsRemaining((prev) => prev - 1);
    setWasRerollUsed(true);
    playClickSound();

    let hasSolar = false;
    let hasHydro = false;
    let hasWind = false;
    let hasThermal = false;

    swarmRef.current.forEach((m) => {
      if (m.affinity === "solar") hasSolar = true;
      else if (m.affinity === "hydro") hasHydro = true;
      else if (m.affinity === "wind") hasWind = true;
      else if (m.affinity === "thermal") hasThermal = true;
    });

    const choices = offerOfTheDay(true) ?? generateUpgradeChoices(
      activeRunUpgradesRef.current,
      hasSolar,
      hasHydro,
      hasWind,
      hasThermal
    );
    setUpgradeChoices(choices);
  };

  /** ES-19E: in the universe of the day everybody is offered the same. */
  const offerOfTheDay = (again: boolean): UpgradeDefinition[] | null => {
    const day = dailyRef.current;
    if (!day) return null;
    const count = dailyDrawRef.current;
    if (again) count.reroll += 1;
    else { count.draw += 1; count.reroll = 0; }
    return dailyOffer(day, count.draw, count.reroll, activeRunUpgradesRef.current);
  };

  const triggerUpgradeSelection = () => {
    let hasSolar = false;
    let hasHydro = false;
    let hasWind = false;
    let hasThermal = false;

    swarmRef.current.forEach((m) => {
      if (m.affinity === "solar") hasSolar = true;
      else if (m.affinity === "hydro") hasHydro = true;
      else if (m.affinity === "wind") hasWind = true;
      else if (m.affinity === "thermal") hasThermal = true;
    });

    const choices = offerOfTheDay(false) ?? generateUpgradeChoices(
      activeRunUpgradesRef.current,
      hasSolar,
      hasHydro,
      hasWind,
      hasThermal
    );

    if (choices.length === 0) {
      postDialogue("COMPANION", COMPANION.noUpgrades());
      setUpgradeChoices([]);
      setUpgradeSelectionOpen(false);
      return;
    }

    setUpgradeChoices(choices);
    setUpgradeSelectionOpen(true);
  };

  const getStrongestAffinity = (): RunArchiveEntry["strongestAffinity"] => {
    const counts: Record<OrbiAffinity, number> = {
      solar: 0,
      hydro: 0,
      wind: 0,
      thermal: 0,
      magnetic: 0,
      nuclear: 0,
      kinetic: 0,
      hydrogen: 0,
      quantum: 0,
      gaia: 0,
    };

    swarmRef.current.forEach((member) => {
      counts[member.affinity] += 1;
    });

    const upgrades = activeRunUpgradesRef.current;
    if (upgrades.solar_overcharge) {
      counts.solar += upgrades.solar_overcharge * 5;
    }
    if (upgrades.hydro_regenesis) {
      counts.hydro += upgrades.hydro_regenesis * 5;
    }
    if (upgrades.wind_acceleration) {
      counts.wind += upgrades.wind_acceleration * 5;
    }
    if (upgrades.thermal_expansion) {
      counts.thermal += upgrades.thermal_expansion * 5;
    }
    let best: RunArchiveEntry["strongestAffinity"] = "none";
    let max = 0;
    for (const [affinity, value] of Object.entries(counts)) {
      if (value > max) {
        max = value;
        best =
          affinity as RunArchiveEntry["strongestAffinity"];
      }
    }
    return best;
  };

  // --- COMPANION LUX-8 DIALOGUES WRITING ---
  const postDialogue = useCallback((sender: "FOTON" | "COMPANION" | "SYSTEM", text: string) => {
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const msg: DialogueMessage = {
      id: Math.random().toString(),
      sender,
      text,
      timestamp
    };
    setDialogueLog((prev) => {
      const next = [...prev, msg];
      if (next.length > 50) next.shift(); // Limit logs buffer size
      return next;
    });
  }, []);

  // --- BOOTING / STORAGE LIFE ACTIONS ---
  useEffect(() => {
    const loaded = loadGameStats();
    setStats(loaded);
    setHighScore(loaded.highScore);
    setAudioMuted(loaded.audioMuted);
    // Restore independent mixer preferences; never auto-play before user gesture.
    setMusicEnabled(loaded.musicEnabled !== false);
    setSoundEffectsEnabled(loaded.soundEffectsEnabled !== false);
    setMuteState(loaded.audioMuted);

    // Load level states
    const levels: Record<string, number> = {};
    loaded.gameMemories.forEach((mem) => {
      const spl = mem.split(":");
      if (spl.length === 2) {
        levels[spl[0]] = parseInt(spl[1], 10) || 0;
      }
    });
    setUpgradesLevel({
      hydrogen_deflector: levels.hydrogen_deflector || 0,
      quantum_core: levels.quantum_core || 0,
      fusion_resonator: levels.fusion_resonator || 0,
      nano_catalyst: levels.nano_catalyst || 0,
      mitosis_relic: levels.mitosis_relic || 0
    });

    // Companion greets player
    postDialogue("COMPANION", COMPANION.ready());
  }, [postDialogue]);

  // --- SYNC STATS STATE TO REF AND PERSISTENCE HELPER ---
  useEffect(() => {
    statsRef.current = stats;
  }, [stats]);

  useEffect(() => {
    const quality = getQualityConfig(stats.qualityPreset);
    backgroundRenderer.resizeStars(quality.maxStars);
  }, [stats.qualityPreset]);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  const updateStatsAndSave = (nextStats: GameStats) => {
    setStats(nextStats);
    statsRef.current = nextStats;
    saveGameStats(nextStats);
  };

  const persistInfiniteReach = (
    sector: number,
    waveNumber: number,
  ) => {
    const fresh = loadGameStats();
    const nextStats = applyInfiniteProgressRecord(
      fresh,
      { sector, waveNumber },
    );
    updateStatsAndSave(nextStats);
  };

  const persistInfiniteMilestoneDefeat = (
    enemy: Enemy,
  ) => {
    if (
      !enemy.milestoneKind ||
      !enemy.milestoneId
    ) {
      return;
    }

    const fresh = loadGameStats();
    const transition = applyInfiniteMilestoneRecord(
      fresh,
      {
        eventId: enemy.milestoneId,
        kind: enemy.milestoneKind,
      },
      runCommitLedgerRef.current,
    );

    runCommitLedgerRef.current = transition.ledger;
    updateStatsAndSave(transition.stats);
  };

  // --- SAVE CURRENT PROGRESSION HELPER ---
  const getCampaignVictoryCheckpointInput = (
    currentScore: number,
  ): CampaignVictoryCheckpointInput => {
    updateRunMaxSwarmSize();
    const bestSwarmSize = runMaxSwarmSizeRef.current;
    const bestWaveReached = currentWaveRef.current;
    const memories = Object.entries(upgradesLevel).map(
      ([k, v]) => `${k}:${v}`,
    );
    const isBossFightAttempted =
      bossSessionStartTimeRef.current > 0;
    const bossFightDurationMs =
      isBossFightAttempted &&
      bossSessionEndTimeRef.current >
        bossSessionStartTimeRef.current
        ? bossSessionEndTimeRef.current -
          bossSessionStartTimeRef.current
        : 0;
    const playerMaxShield =
      SHIELD_MAX +
      (upgradesLevel.hydrogen_deflector || 0) * 15;
    const remainingIntegrityPercent = Math.round(
      (shieldRef.current / playerMaxShield) * 100,
    );

    return {
      currentScore,
      bestWaveReached,
      bestSwarmSize,
      nanoCreditsBalance: nanoCreditsRef.current,
      gameMemories: memories,
      bossFightDurationMs,
      remainingIntegrityPercent,
      preferredBossFormation: getFormationMostUsed(),
      bossCodexSeenPhases: Array.from(
        { length: bossMaxPhaseReachedRef.current },
        (_, i) => i + 1,
      ),
      bossCodexSeenAttacks: bossAttacksSeenThisRunRef.current,
      firstVictoryAt: new Date().toISOString(),
    };
  };

  const commitStats = (
    isVictory: boolean,
    currentScore: number,
  ) => {
    const fresh = loadGameStats();
    updateRunMaxSwarmSize();
    const bestSwarmSize = runMaxSwarmSizeRef.current;
    const bestWaveReached = lastSectorFought();
    const memories = Object.entries(upgradesLevel).map(
      ([k, v]) => `${k}:${v}`,
    );

    let workingStats = fresh;
    let workingLedger = runCommitLedgerRef.current;

    if (isVictory) {
      const checkpoint = applyCampaignVictoryCheckpoint(
        workingStats,
        getCampaignVictoryCheckpointInput(currentScore),
        workingLedger,
      );

      workingStats = checkpoint.stats;
      workingLedger = checkpoint.ledger;
    }

    const infiniteSectorReached =
      runtimeProgressionRef.current.mode === "INFINITE"
        ? getRuntimeSector(runtimeProgressionRef.current)
        : undefined;
    const infiniteWaveReached =
      runtimeProgressionRef.current.mode === "INFINITE"
        ? getRuntimeWaveNumber(runtimeProgressionRef.current)
        : undefined;
    const completedAtMs =
      runEndTimeRef.current > 0
        ? runEndTimeRef.current
        : Date.now();
    const runArchiveEntry: RunArchiveEntry = {
      runId: `orbi-run-${runStartTimeRef.current}`,
      completedAt: new Date(completedAtMs).toISOString(),
      outcome: workingLedger.campaignVictoryCommitted
        ? "CAMPAIGN_CLEARED"
        : expeditionRef.current?.outcome === "RETURNED" || summitRef.current?.outcome === "TOP"
          ? "RETURNED"
          : "DEFEAT",
      score: currentScore,
      campaignWaveReached: Math.min(
        bestWaveReached,
        BOSS_WAVE_NUMBER,
      ),
      durationMs: Math.max(
        0,
        completedAtMs - runStartTimeRef.current,
      ),
      enemiesDestroyed: runEnemiesDestroyedRef.current,
      maxSwarmSize: bestSwarmSize,
      strongestAffinity: getStrongestAffinity(),
      mostUsedFormation: getFormationMostUsed(),
      temporaryBuild: {
        ...activeRunUpgradesRef.current,
      },
      ...(infiniteSectorReached !== undefined &&
      infiniteWaveReached !== undefined
        ? {
            infiniteSectorReached,
            infiniteWaveReached,
          }
        : {}),
    };

    const finalCommit = applyFinalRunCommit(
      workingStats,
      {
        currentScore,
        bestWaveReached,
        bestSwarmSize,
        nanoCreditsBalance: nanoCreditsRef.current,
        gameMemories: memories,
        enemiesDestroyed: runEnemiesDestroyedRef.current,
        resourcesCollected: runResourcesCollectedRef.current,
        infiniteSectorReached,
        infiniteWaveReached,
        runArchiveEntry,
      },
      workingLedger,
    );

    runCommitLedgerRef.current = finalCommit.ledger;
    updateStatsAndSave(finalCommit.stats);
    setHighScore(finalCommit.stats.highScore);
  };

  // C2 cold-path QA-only cleanup, kept OUTSIDE the certified J2 activation seam.
  const clearArchitectQaShot = () => {
    const qaShot = architectQaShotRef.current;
    architectQaShotRef.current = null;
    if (qaShot !== null) {
      const qaShotIndex = projectilesRef.current.indexOf(qaShot);
      if (qaShotIndex >= 0) projectilesRef.current.splice(qaShotIndex, 1);
    }
  };

  const getConvergenceWaveKey = () => {
    const runtime = runtimeProgressionRef.current;
    return runtime.mode === "INFINITE"
      ? `INFINITE:${getRuntimeSector(runtime)}:${getRuntimeWaveNumber(runtime)}`
      : `CAMPAIGN:${currentWaveRef.current}:${summitRef.current?.duel ?? 0}`;
  };

  // UX14-B: real target scan only on activation; no target, no cost.
  const handleConvergenceActivation = () => {
    if (!isPlaying || isGameOver || isPausedRef.current || isPhotoMode ||
        isUpgradeSelectionOpenRef.current || bossIntroTimeRef.current !== null ||
        phaseTransitionTimerRef.current > 0 ||
        bossDefeatedSequenceActiveRef.current || architectQaBossRef.current !== null ||
        (!waveActiveRef.current && !bossActiveRef.current)) return false;
    const aim = selectConvergenceTargets(playerPosRef.current, enemiesRef.current);
    const nowMs = timeElapsedRef.current;
    const next = activateConvergence(convergenceRef.current, {
      nowMs, waveKey: getConvergenceWaveKey(), orbiCount: swarmRef.current.length,
      resonance: combatResonanceRef.current.resonance,
      overdriveActive: projectCombatOverdrive(combatOverdriveRef.current, nowMs, true).active,
      gameplayActive: true, targetAvailable: Boolean(aim?.targets.length),
    });
    if (!next) return false;
    convergenceRef.current = next;
    combatResonanceRef.current = { ...combatResonanceRef.current, resonance: 0 };
    setConvergenceView(projectConvergence(next, nowMs, getConvergenceWaveKey(),
      swarmRef.current.length, 0, false, true, true));
    playOrbiConvergenceSound("CHARGE");
    return true;
  };

  // Dash's original physics is untouched; do not stack it over channeling.
  const handleDashActivation = () => {
    if (isConvergenceChanneling(convergenceRef.current)) return false;
    if (!isPlaying || isGameOver || isPausedRef.current || isPhotoMode ||
        isUpgradeSelectionOpenRef.current || bossIntroTimeRef.current !== null ||
        bossDefeatedSequenceActiveRef.current ||
        architectQaBossRef.current !== null) return false;

    const keys = keysPressedRef.current;
    const keyboard = {
      x: Number(Boolean(keys.D || keys.ARROWRIGHT)) - Number(Boolean(keys.A || keys.ARROWLEFT)),
      y: Number(Boolean(keys.S || keys.ARROWDOWN)) - Number(Boolean(keys.W || keys.ARROWUP)),
    };
    const analog = projectAnalogMotion(analogJoystickRef.current);
    const touch = getTouchMovementVector(touchDirectionsRef.current);
    const direction = keyboard.x || keyboard.y ? keyboard
      : analog.x || analog.y ? analog
      : touch.x || touch.y ? touch
      : lastDashDirectionRef.current;

    const resolution = activatePropulsionDash(
      propulsionDashRef.current, timeElapsedRef.current, direction,
    );
    if (!resolution.activated) return false;
    propulsionDashRef.current = resolution.state;
    setDashView(projectPropulsionDash(resolution.state, timeElapsedRef.current));
    playPropulsionDashSound();
    learnFromDash();
    return true;
  };

  // --- CHOREOGRAPHY (ES-26B) ---
  const tellPlay = (title: string, text: string, color: string) => { playNoticeRef.current = { title, text, color, ageMs: 0 }; };
  /** Formation, change and Dash in one gesture: the swarm keeps the play and its rhythm. */
  const learnFromDash = () => {
    const dance = danceRef.current;
    if (dancingRef.current) return;
    stopPlay(dance);
    const first = dance.play === null, play = noteDash(dance, timeElapsedRef.current);
    if (!play || labRef.current) return;
    savePlay(play);
    const steps = `${getFormationBrief(play.first, language).name}, ${getFormationBrief(play.second, language).name}, Dash`;
    tellPlay(first ? say("Tu enjambre aprendió tu jugada", "Your swarm learned your play") : say("Jugada nueva", "New play"),
      viewportProfile.touchControlsRecommended ? steps : `${steps} (C)`, "#ffd166");
    playCrystalSound();
  };
  const playConditions = (): PlayConditions => {
    const dash = projectPropulsionDash(propulsionDashRef.current, timeElapsedRef.current);
    return { changeInMs: formationCooldownRef.current, changeCooldownMs: formationPause(), dashInMs: dash.canActivate ? 0 : dash.active ? 9e9 : dash.cooldownRemainingMs };
  };
  const handlePlay = () => {
    if (!isPlaying || isGameOver || isPausedRef.current || isPhotoMode || isUpgradeSelectionOpenRef.current ||
        isConvergenceChanneling(convergenceRef.current) || !performPlay(danceRef.current, playConditions())) return false;
    playClickSound();
    return true;
  };
  const updatePlay = (delta: number) => {
    const dance = danceRef.current;
    const notice = playNoticeRef.current;
    if (notice && (notice.ageMs += delta) > DEBT_NOTICE_MS) playNoticeRef.current = null;
    for (const order of stepPlay(dance, delta)) {
      dancingRef.current = true;
      const { x, y } = playerPosRef.current;
      if (order.kind === "FORM") {
        if (activeFormationRef.current !== order.formation) triggerFormationChange(order.formation);
      } else if (handleDashActivation()) {
        // It ends together: every ORBI fires at once.
        for (const member of swarmRef.current) member.shootCooldown = 0;
        pushShockwave(shockwavesRef.current, x, y, "#ffd166", 150, 520, 8);
        touch("GAIN");
      }
      dancingRef.current = false;
    }
    const known = dance.play !== null, ready = canPerform(dance, playConditions()), step = dance.run ? dance.run.next : -1;
    setDanceView((now) => now.known === known && now.ready === ready && now.step === step ? now : { known, ready, step });
  };

  // --- A PACT OF TWO (ES-26A) ---
  const resetPlays = () => {
    pactRef.current = createPact<OrbiMember>();
    danceRef.current = createChoreography(labRef.current ? null : loadPlay());
    debtRef.current = createDebt();
    debtorRef.current = null;
    collectorRef.current = null;
    debtFightMsRef.current = 0;
    playNoticeRef.current = null;
  };
  /** Whoever is on guard, answering a signal or is GAIA has other things to do. */
  const freeToPact = () => swarmRef.current.filter(({ id, energyId }) =>
    energyId !== "GAIA" && !isPosted(postsRef.current, id) && !signalRef.current.crew.includes(id));
  /** They come back being who they were, and only then receive what arrived for them. */
  const reunite = (hero: PactHero<OrbiMember>) => {
    hero.crew.forEach((member, side) => joinSwarm(member, hero.x + (side ? 14 : -14), hero.y));
    const { waiting } = pactRef.current;
    pactRef.current.waiting = [];
    for (const { energy, density } of waiting) addSwarmMember(undefined, undefined, energy, density);
    pushShockwave(shockwavesRef.current, hero.x, hero.y, pactOf(hero.id).color, 120, 520, 7);
    playRecruitSound();
  };
  const endPact = () => { const hero = breakPact(pactRef.current); if (hero) reunite(hero); };
  const handlePact = () => {
    // ES-28A: in NULA two voices together would be heard everywhere; the same button hushes the swarm.
    if (realmRef.current?.id === "NULA") return toggleHush(realmRef.current.nula);
    if (!isPlaying || isGameOver || isPausedRef.current || isPhotoMode || isUpgradeSelectionOpenRef.current || labRef.current ||
        isConvergenceChanneling(convergenceRef.current)) return false;
    const hero = sealPact(pactRef.current, freeToPact(), playerPosRef.current);
    if (!hero) return false;
    const { color, pair } = pactOf(hero.id);
    swarmRef.current = swarmRef.current.filter((member) => !hero.crew.includes(member));
    voyageRef.current.pacts.push([pair[0], pair[1]]);
    learnPact();
    note(`PACTS/${hero.id}`);
    pushShockwave(shockwavesRef.current, hero.x, hero.y, color, 170, 640, 10);
    playEnergyOverloadSound();
    touch("TRIUMPH");
    return true;
  };
  const updatePact = (delta: number) => {
    const state = pactRef.current, fighting = waveActiveRef.current || bossActiveRef.current, pilot = playerPosRef.current;
    if (state.hero && (!fighting || bossDefeatedSequenceActiveRef.current)) endPact();
    const step = stepPact(state, { deltaMs: delta, pilot, foes: enemiesRef.current, shots: projectilesRef.current });
    if (state.hero) {
      const { color } = pactOf(state.hero.id);
      for (const { foe, damage } of step.impacts) pushSwarmImpact("pact", foe, damage, color);
      groundStrikesRef.current.push(...step.strikes);
      if (step.strikes.length > 0) playHeavyImpactSound();
      for (const { x, y } of step.burned) pushShockwave(shockwavesRef.current, x, y, color, 22, 220, 3);
      if (step.shield > 0) restoreShield(step.shield);
    }
    if (step.done) reunite(step.done);
    const members = labRef.current || realmRef.current?.id === "NULA" || firstNightRef.current || isConvergenceChanneling(convergenceRef.current) ? [] : freeToPact();
    const offer = offerPact(state, members, {
      sector: currentWaveRef.current, fighting: fighting && !bossDefeatedSequenceActiveRef.current, boss: bossActiveRef.current,
      foes: enemiesRef.current.length, shots: projectilesRef.current.reduce((sum, shot) => sum + Number(!shot.fromPlayer), 0),
      shieldShare: shieldRef.current / (SHIELD_MAX + (upgradesLevel.hydrogen_deflector || 0) * 15 + (activeRunUpgradesRef.current.foton_integrity || 0) * 30),
    }, delta), crew = offer ? pactCrew(offer, members) : null;
    const [one, two] = crew ? [crew[0].level, crew[1].level] : [1, 1];
    setPactView((now) => now.offer === offer && now.levels[0] === one && now.levels[1] === two ? now : { offer, levels: [one, two] });
  };

  // --- THE DEBT (ES-26C) ---
  /** The last sector in which something can still happen before the end of this run. */
  const lastFight = () => runtimeProgressionRef.current.mode === "INFINITE" ? 9e9 : expeditionRef.current ? 4 : BOSS_WAVE_NUMBER - 1;
  /** An elite about to fall may lower its weapons instead. True when it does. */
  const asksTruce = (enemy: Enemy): boolean => {
    if (enemy.truce) { enemy.health = 1; return true; }
    if (enemy.health > 0 || enemy.isBoss || enemy.echo || enemy.cartographer || enemy.thief || enemy.fleesAt !== undefined ||
        enemy.milestoneKind || enemy === collectorRef.current || !isCombatResonanceElite(enemy) || !waveActiveRef.current ||
        labRef.current || summitRef.current || realmRef.current || firstNightRef.current || scoreAttackActivationRef.current !== null ||
        !mayPlead(debtRef.current, currentWaveRef.current, lastFight())) return false;
    enemy.health = 1;
    enemy.truce = true;
    debtorRef.current = enemy;
    plead(debtRef.current, enemy, currentWaveRef.current);
    tellDebt("PLEA");
    playShieldDeflectSound();
    pushShockwave(shockwavesRef.current, enemy.x, enemy.y, "#f4f8ff", 130, 620, 8);
    return true;
  };
  const tellDebt = (event: "PLEA" | DebtEvent) => {
    const { title, text } = DEBT_WORDS[event];
    tellPlay(title[language], text[language], event === "TRAITOR" || event === "LOST" ? "#f0b8ff" : event === "ALLY" || event === "FAREWELL" || event === "SAVED" ? "#ffd166" : "#f4f8ff");
  };
  const updateDebt = (delta: number, fromX: number, fromY: number, dashing: boolean) => {
    const debt = debtRef.current, foe = debtorRef.current, pilot = playerPosRef.current;
    debtFightMsRef.current = waveActiveRef.current || bossActiveRef.current ? debtFightMsRef.current + delta : 0;
    if (!foe) return;
    if (debt.phase === "PLEA") {
      // Whoever pleads is not an enemy: nobody aims at it and nobody collides with it.
      if (foe.truce && enemiesRef.current.includes(foe)) enemiesRef.current = enemiesRef.current.filter((enemy) => enemy !== foe);
      const dx = pilot.x - fromX, dy = pilot.y - fromY, long = dx * dx + dy * dy;
      const along = long > 0 ? Math.max(0, Math.min(1, ((debt.x - fromX) * dx + (debt.y - fromY) * dy) / long)) : 1;
      if (dashing && Math.hypot(fromX + dx * along - debt.x, fromY + dy * along - debt.y) < foe.size + 26) {
        finishDebt(debt);
        foe.truce = false;
        foe.x = debt.x;
        foe.y = debt.y;
        enemiesRef.current.push(foe);
        pushSwarmImpact("debt", foe, foe.maxHealth * 4, "#f4f8ff");
        debtorRef.current = null;
        playNoticeRef.current = null;
        return;
      }
    }
    if (debt.phase === "TRAITOR") {
      const collector = collectorRef.current;
      if (!collector) {
        const before = enemiesRef.current.length;
        if (debt.type) spawnEnemy(debt.type);
        const arrived = enemiesRef.current[before];
        if (!arrived) return;
        arrived.maxHealth *= 1.7;
        arrived.health = arrived.maxHealth;
        arrived.speed *= 1.12;
        collectorRef.current = arrived;
      } else if (collector.isDead || !enemiesRef.current.includes(collector)) {
        settleDebt(debt);
        collectorRef.current = null;
        debtorRef.current = null;
        scoreRef.current += 400;
      }
      return;
    }
    const { event, impact } = stepDebt(debt, {
      deltaMs: delta, sector: currentWaveRef.current, fightMs: debtFightMsRef.current, boss: bossActiveRef.current, pilot, foes: enemiesRef.current,
    });
    if (impact) pushSwarmImpact("ally", impact.foe, impact.damage, "#ffd166");
    if (!event) return;
    tellDebt(event);
    const color = event === "LOST" || event === "TRAITOR" ? "#c084fc" : event === "ALLY" || event === "SAVED" ? "#ffd166" : "#f4f8ff";
    if (event === "FORGIVEN" || event === "SAVED") { playRecruitSound(); touch("GAIN"); scoreRef.current += event === "SAVED" ? 300 : 150; }
    else if (event === "TRAITOR" || event === "KIN") playEliteChargeSound();
    else if (event === "LOST") { playDamageSound(); touch("LOSS"); }
    else if (event === "ALLY") { playVictorySound(); touch("TRIUMPH"); voyageRef.current.debt = "PAID"; }
    if (event === "TRAITOR") voyageRef.current.debt = "BETRAYED";
    if (event === "FAREWELL") { for (let gift = 0; gift < 4; gift += 1) spawnResource(debt.x + (gift - 1.5) * 26, debt.y, "ENERGY"); scoreRef.current += 500; }
    if (event === "FAREWELL" || event === "FLED") debtorRef.current = null;
    pushShockwave(shockwavesRef.current, debt.x, debt.y, color, 140, 640, 8);
  };

  const handleBreath = () => {
    if (!isPlaying || isGameOver || isPausedRef.current || isPhotoMode ||
        isUpgradeSelectionOpenRef.current || !releaseBreath(breathRef.current)) return false;
    setBreathCharges(breathRef.current.charges);
    labNote("BREATH");
    playBiomeChangeSound();
    touch("GAIN");
    return true;
  };

  const handleOverdriveActivation = () => {
    if (isConvergenceChanneling(convergenceRef.current)) return false;
    if (
      !isPlaying ||
      isGameOver ||
      isPausedRef.current ||
      isPhotoMode ||
      isUpgradeSelectionOpenRef.current
    ) {
      return false;
    }

    const nowMs = timeElapsedRef.current;
    combatOverdriveRef.current = advanceCombatOverdrive(
      combatOverdriveRef.current,
      nowMs,
    );
    const resonanceProjection = projectCombatResonance(
      combatResonanceRef.current,
    );
    const preActivationProjection = projectCombatOverdrive(
      combatOverdriveRef.current,
      nowMs,
      resonanceProjection.overdriveReady,
    );

    if (!preActivationProjection.canActivate) {
      setCombatOverdriveView(preActivationProjection);
      return false;
    }

    const resolution = activateCombatOverdrive(
      combatOverdriveRef.current,
      {
        occurredAtMs: nowMs,
        overdriveReady: resonanceProjection.overdriveReady,
      },
    );
    combatOverdriveRef.current = resolution.state;
    setCombatOverdriveView(resolution.projection);

    if (!resolution.activated || !resolution.consumeResonance) {
      return false;
    }

    // Successful explicit activation is already a user gesture (keyboard/HUD).
    playOverdriveActivationSound();

    combatResonanceRef.current = {
      ...combatResonanceRef.current,
      resonance: 0,
    };
    const consumedResonanceProjection = projectCombatResonance(
      combatResonanceRef.current,
    );
    setCombatResonanceView({
      chain: combatResonanceRef.current.chain,
      resonance: combatResonanceRef.current.resonance,
      ...consumedResonanceProjection,
    });
    return true;
  };

  /**
   * DEV-only controlled QA: a real game-owned entity/ref and identity guard,
   * but the entire simulation is frozen and no combat is authorized.
   */
  const clearArchitectQaDiagnostic = () => {
    setArchitectQaDefeatVisible(false);
    setArchitectQaLossVisible(false);
    architectQaGridLockRef.current = null;
    architectQaVectorTideRef.current = null;
    architectQaSectorWallRef.current = null;
    architectQaDirectorRef.current = null;
    const cameraRestore = architectQaCameraRestoreRef.current;
    architectQaCameraRestoreRef.current = null;
    if (cameraRestore !== null) {
      cameraStateRef.current.cameraX = cameraRestore.cameraX;
      cameraStateRef.current.cameraY = cameraRestore.cameraY;
    }
    // Keep J2 Overdrive handler contract isolated from projectile collection work.
    clearArchitectQaShot();
    architectQaLastPointerTypeRef.current = null;
    // Release cardinal geometry even after any partial QA installation.
    architectQaCardinalsRef.current = null;
    const qaBoss = architectQaBossRef.current;
    if (qaBoss === null) return;
    architectEngineIdentityOwnerRef.current?.revoke();
    if (bossRef.current === qaBoss) bossRef.current = null;
    if (enemiesRef.current[enemiesRef.current.length - 1] === qaBoss) {
      enemiesRef.current.pop();
    }
    architectQaBossRef.current = null;
    architectQaGuardRef.current = null;
    setArchitectQaVisible(false);
  };

  const toggleArchitectQaDiagnostic = () => {
    if (!import.meta.env.DEV) return;
    if (architectQaBossRef.current !== null) {
      clearArchitectQaDiagnostic();
      return;
    }
    // Positive manual consent and isolated break-only engine ownership.
    if (!isPlaying || isGameOver || isPhotoMode || isPausedRef.current ||
        isUpgradeSelectionOpenRef.current || scoreAttackActivationRef.current !== null ||
        runtimeProgressionRef.current.mode !== "CAMPAIGN" ||
        waveActiveRef.current || bossActiveRef.current ||
        bossRef.current !== null || enemiesRef.current.length !== 0 ||
        bossDefeatedSequenceActiveRef.current) return;

    const candidate = createBlackoutArchitectDevQaBoss(true);
    if (candidate === null || enemiesRef.current.length >= MAX_ENEMIES) return;
    // Genuine refs are installed BEFORE attempting owner admission.
    enemiesRef.current.push(candidate);
    bossRef.current = candidate;
    const guard = architectEngineIdentityOwnerRef.current?.admitInstalledBoss(
      candidate, bossRef.current, enemiesRef.current,
    ) ?? null;
    const valid = guard !== null &&
      architectEngineIdentityOwnerRef.current?.isCurrent(
        guard, candidate, bossRef.current, enemiesRef.current,
      ) === true;
    if (!valid) {
      architectEngineIdentityOwnerRef.current?.revoke();
      if (bossRef.current === candidate) bossRef.current = null;
      if (enemiesRef.current[enemiesRef.current.length - 1] === candidate) {
        enemiesRef.current.pop();
      }
      return;
    }
    architectQaBossRef.current = candidate;
    architectQaGuardRef.current = guard;
    // Only the actual boss reference and current private guard can own circles.
    // Any invalid/out-of-bounds placement rolls back the entire QA installation.
    const cardinalGeometry = createBlackoutArchitectDevQaCardinalGeometry(
      architectEngineIdentityOwnerRef.current,
      guard,
      candidate,
      bossRef.current,
      enemiesRef.current,
      true,
    );
    if (cardinalGeometry === null) {
      clearArchitectQaDiagnostic();
      return;
    }
    architectQaCardinalsRef.current = cardinalGeometry;
    // C5 owns a genuine DEV-only attack against real FOTON, not global shield.
    const initialGridLock = createBlackoutArchitectDevQaGridLockState(
      architectEngineIdentityOwnerRef.current,
      guard,
      candidate,
      bossRef.current,
      enemiesRef.current,
      true,
    );
    if (initialGridLock === null) {
      clearArchitectQaDiagnostic();
      return;
    }
    architectQaGridLockRef.current = initialGridLock;
    architectQaDirectorRef.current = null;
    architectQaCameraRestoreRef.current = {
      cameraX: cameraStateRef.current.cameraX,
      cameraY: cameraStateRef.current.cameraY,
    };
    setArchitectQaVisible(true);
  };

  // C6: explicit DEV-only mutually exclusive QA attack selection.
  // F8 never affects normal game modes and creates no global projectiles.
  const toggleArchitectQaAttackSelection = () => {
    if (architectQaDirectorRef.current !== null) return; // C8 forbids F8 hull reset while auto-directing.
    if (!import.meta.env.DEV || architectQaBossRef.current === null ||
        architectQaGuardRef.current === null || architectQaCardinalsRef.current === null) return;
    const boss = architectQaBossRef.current;
    const guard = architectQaGuardRef.current;
    const owner = architectEngineIdentityOwnerRef.current;
    if (owner?.isCurrent(guard,boss,bossRef.current,enemiesRef.current) !== true) {
      clearArchitectQaDiagnostic();
      return;
    }
    if (architectQaGridLockRef.current !== null) {
      const tide = createBlackoutArchitectDevQaVectorTideState(
        owner,guard,boss,bossRef.current,enemiesRef.current,true,
      );
      if (tide === null) return;
      architectQaGridLockRef.current = null;
      architectQaVectorTideRef.current = tide;
    } else if (architectQaVectorTideRef.current !== null) {
      const wall = createBlackoutArchitectDevQaSectorWallState(
        owner,guard,boss,bossRef.current,enemiesRef.current,true,
      );
      if (wall === null) return;
      architectQaVectorTideRef.current = null;
      architectQaSectorWallRef.current = wall;
    } else if (architectQaSectorWallRef.current !== null) {
      const grid = createBlackoutArchitectDevQaGridLockState(
        owner,guard,boss,bossRef.current,enemiesRef.current,true,
      );
      if (grid === null) return;
      architectQaSectorWallRef.current = null;
      architectQaGridLockRef.current = grid;
    }
    // C11: render the newly selected real DEV QA pattern without changing physics.
    refreshArchitectQaTouchControls(v => v + 1);
  };


  // C8: independent real physical attack director; F7 is a DEV-only opt-in.
  // Turning it on inherits the genuine current attack hull; F8 cannot reset it.
  const toggleArchitectQaPatternDirector = () => {
    if (!import.meta.env.DEV || !architectQaBossRef.current ||
        !architectQaGuardRef.current || !architectQaCardinalsRef.current) return;
    if (architectQaDirectorRef.current !== null) {
      architectQaDirectorRef.current = null;
      refreshArchitectQaTouchControls(v => v + 1);
      return;
    }
    const grid = architectQaGridLockRef.current;
    const tide = architectQaVectorTideRef.current;
    const wall = architectQaSectorWallRef.current;
    if (Number(grid !== null)+Number(tide !== null)+Number(wall !== null)!==1) {
      clearArchitectQaDiagnostic();return;
    }
    const selected:ArchitectQaDirectorPattern=grid?"GRID_LOCK":tide?"VECTOR_TIDE":"SECTOR_WALL";
    const current=grid??tide??wall;
    if (!current) return;
    const director=createBlackoutArchitectDevQaPatternDirector(
      architectEngineIdentityOwnerRef.current,
      architectQaGuardRef.current,architectQaCardinalsRef.current,
      architectQaBossRef.current,bossRef.current,enemiesRef.current,
      selected,current.cycle,current.qaHullHealth,true,
    );
    if (director===null) return;
    architectQaDirectorRef.current=director;
    refreshArchitectQaTouchControls(v => v + 1);
  };

  // --- KEY LISTENER LISTENERS ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isPlaying) {
        // Enter on a button belongs to that button; anywhere else it means "play".
        if (e.key === "Enter" && !(e.target instanceof Element && e.target.closest("button, a, input, select, summary, [role='radio']"))) {
          startCampaignGame();
        }
        return;
      }

      // UX01: Escape closes the mobile Estado drawer; it must not also pause
      // an active game. The ordinary Escape-to-pause behavior is preserved.
      if (e.key === "Escape" && immersiveLandscapeMode && mobilePanel !== "closed" && !isPhotoMode) {
        e.preventDefault();
        changeImmersivePanel("closed");
        return;
      }

      // Manual triple-modifier diagnostic ONLY in the unbundled Vite dev app.
      if (import.meta.env.DEV && e.ctrlKey && e.altKey && e.shiftKey && e.code === "F9") {
        e.preventDefault();
        toggleArchitectQaDiagnostic();
        return;
      }

      // Space to skip boss intro
      if (e.key === " " && bossIntroTimeRef.current !== null) {
        e.preventDefault();
        skipBossIntro();
        return;
      }

      // Prevent scroll on gaming keys
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " ", "1", "2", "3", "4", "5", "6"].includes(e.key)) {
        e.preventDefault();
      }

      const key = e.key.toUpperCase();

      if (import.meta.env.DEV && e.ctrlKey && e.altKey && e.shiftKey &&
          e.code === "F7") {
        e.preventDefault();
        toggleArchitectQaPatternDirector();
        return;
      }

      if (import.meta.env.DEV && e.ctrlKey && e.altKey && e.shiftKey &&
          e.code === "F8") {
        e.preventDefault();
        toggleArchitectQaAttackSelection();
        return;
      }

      if (key === "F3") {
        e.preventDefault();
        togglePerformanceDiagnostics();
        return;
      }

      if (key === "F4") {
        e.preventDefault();
        handlePerformanceEvidenceHotkey();
        return;
      }

      if (isPhotoMode) {
        if (key === "F10" || e.key === "Escape") {
          e.preventDefault();
          exitPhotoMode();
          return;
        }
        if (key === "ARROWLEFT") {
          e.preventDefault();
          cyclePhotoModeFilter(-1);
          return;
        }
        if (key === "ARROWRIGHT") {
          e.preventDefault();
          cyclePhotoModeFilter(1);
          return;
        }
        if (key === "0") {
          e.preventDefault();
          resetPhotoModeFilter();
          return;
        }
        return;
      }

      if (key === "F10") {
        e.preventDefault();
        enterPhotoMode();
        return;
      }

      // The map answers its own keys.
      if (readsExpeditionMap()) return;

      if (choosesLoan(summitRef.current)) {
        if (["1", "2", "3"].includes(key)) takeLoan(Number(key) - 1);
        return;
      }

      if (contractOfferRef.current) {
        if (["1", "2", "3"].includes(key)) signBossContract(Number(key) - 1);
        else if (e.key === "Escape") signBossContract(null);
        return; // Tab and Enter keep working on the seals.
      }

      if (isUpgradeSelectionOpenRef.current) {
        e.preventDefault();
        if (key === "1") {
          selectUpgradeByIndex(0);
        } else if (key === "2") {
          selectUpgradeByIndex(1);
        } else if (key === "3") {
          selectUpgradeByIndex(2);
        } else if (key === "R") {
          handleReroll();
        }
        return; // BLOCK ALL OTHER INPUTS
      }

      if (key === "O") {
        e.preventDefault();
        handleOverdriveActivation();
        return;
      }
      if (key === "E") {
        e.preventDefault();
        if (!e.repeat) handleDashActivation();
        return;
      }
      if (key === "F") {
        e.preventDefault();
        if (!e.repeat) handleBreath();
        return;
      }
      if (key === "T") {
        e.preventDefault();
        if (!e.repeat) holdAt(playerPosRef.current.x, playerPosRef.current.y);
        return;
      }
      if (key === "G") {
        e.preventDefault();
        if (!e.repeat) sendSignalFromKeyboard();
        return;
      }
      if (key === "C") {
        e.preventDefault();
        if (!e.repeat) handlePlay();
        return;
      }
      if (key === "V") {
        e.preventDefault();
        if (!e.repeat) handlePact();
        return;
      }
      if (key === "Q") {
        e.preventDefault();
        if (!e.repeat) handleConvergenceActivation();
        return;
      }

      keysPressedRef.current[key] = true;

      const movementKeys = ["W", "A", "S", "D", "ARROWUP", "ARROWDOWN", "ARROWLEFT", "ARROWRIGHT"];
      if (movementKeys.includes(key)) {
        lastInputTypeRef.current = "KEYBOARD";
        clickToMoveTargetRef.current = null;
      }

      // Handle Hotkeys
      if (key === "P" || e.key === "Escape") {
        if (mobilePanel !== "closed") changeImmersivePanel("closed");
        else togglePause();
      } else if (key === "M") {
        toggleMute();
      } else if (key === "R") {
        // Next to the Dash key: it asks before throwing a run away.
        if (isGameOver) rebootGame();
        else {
          setPauseAsksRestart(true);
          if (!isPausedRef.current) togglePause();
        }
      } else if (["1", "2", "3", "4", "5", "6"].includes(key)) {
        const idx = parseInt(key, 10);
        const forms = [
          FormationType.LINE,
          FormationType.CIRCLE,
          FormationType.DELTA,
          FormationType.SHIELD,
          FormationType.V_SHAPE,
          FormationType.SCATTERED
        ];
        const nextForm = forms[idx - 1];
        if (nextForm) {
          triggerFormationChange(nextForm);
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toUpperCase();
      keysPressedRef.current[key] = false;
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
    // The keys act on what is true now: the powers on the screen, the searches left and whether it sounds.
  }, [isPlaying, isPaused, isPhotoMode, isGameOver, upgradesLevel, presentationMode, immersiveLandscapeMode, mobilePanel, upgradeChoices, rerollsRemaining, audioMuted, stats.qualityPreset]);

  // --- ANDROID / WEB APP LIFECYCLE SAFETY ---
  useEffect(() => {
    const resetTransientInput = () => {
      keysPressedRef.current = {};
      touchDirectionsRef.current = createTouchDirectionState();
      isMouseDownRef.current = false;
      mouseDownPosRef.current = { x: 0, y: 0, time: 0 };
      lastInputTypeRef.current = "NONE";
      clickToMoveTargetRef.current = null;
      pointerRef.current = {
        x: playerPosRef.current.x,
        y: playerPosRef.current.y,
      };
    };

    const applyLifecycleSignal = (signal: LifecycleSignal) => {
      resetTransientInput();

      if (shouldResetFrameClock(signal)) {
        lastTimeRef.current = performance.now();
        frameHealthRef.current = resetFrameHealthState(
          frameHealthRef.current,
        );
      }

      const shouldPause = shouldPauseForLifecycle(
        {
          isPlaying,
          isPaused: isPausedRef.current,
          isGameOver,
          isModalSuspended: isUpgradeSelectionOpenRef.current || readsExpeditionMap(),
        },
        signal,
      );

      if (shouldPause) {
        setPausedState(true);
        stopBgm();
      }
    };

    const handleWindowBlur = () => applyLifecycleSignal("WINDOW_BLUR");
    const handleWindowFocus = () => applyLifecycleSignal("WINDOW_FOCUS");
    const handleVisibilityChange = () => {
      applyLifecycleSignal(
        document.visibilityState === "hidden"
          ? "DOCUMENT_HIDDEN"
          : "DOCUMENT_VISIBLE",
      );
    };
    const handleOrientationChange = () =>
      applyLifecycleSignal("ORIENTATION_CHANGE");

    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("focus", handleWindowFocus);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.screen.orientation?.addEventListener("change", handleOrientationChange);

    return () => {
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("focus", handleWindowFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.screen.orientation?.removeEventListener("change", handleOrientationChange);
    };
  }, [isPlaying, isGameOver, setPausedState]);

  /** ES-20B: the menu and the pause change the same settings the same way. */
  const changeSettings = (change: Partial<GameStats>) => {
    updateStatsAndSave({ ...(statsRef.current ?? stats), ...change });
  };

  // --- TRIGGER FORMATION MODIFIER SCRIPT ---
  /** The cooldown of a change, with what this run has added to it. */
  const formationPause = () => {
    const baseCooldown = 1500; // 1.5s
    const syncStacks = activeRunUpgradesRef.current.formation_synchronizer || 0;
    return Math.max(500, baseCooldown * (1 - 0.40 * syncStacks));
  };
  const triggerFormationChange = (nextForm: FormationType) => {
    if (formationCooldownRef.current > 0) {
      addFloatingText("COOLDOWN ACTIVE", playerPosRef.current.x, playerPosRef.current.y - 25, "#f43f5e");
      return;
    }

    if (activeFormationRef.current !== nextForm) {
      lastFormationChangeMsRef.current = timeElapsedRef.current;
      // ES-26B: what the hand does, the swarm remembers; and the hand always comes before the memory.
      if (!dancingRef.current) { stopPlay(danceRef.current); noteFormation(danceRef.current, nextForm, timeElapsedRef.current); }
    }
    activeFormationRef.current = nextForm;
    setActiveFormation(nextForm);
    playClickSound();
    
    formationCooldownRef.current = formationPause();

    // Spawn gorgeous visual rings
    triggerExplosion(
      particlesRef.current,
      getQualityConfig(stats.qualityPreset).maxParticles,
      ParticleType.FORMATION_CHANGE,
      playerPosRef.current.x,
      playerPosRef.current.y,
      "#06b6d4",
      15
    );

    // Floating text feedback (Section 5)
    addFloatingText(`FORMATION: ${getFormationBrief(nextForm, language).name.toUpperCase()}`, playerPosRef.current.x, playerPosRef.current.y - 25, "#c084fc");

    postDialogue("COMPANION", COMPANION.formation(getFormationBrief(nextForm, language).name));
  };

  // --- GAME START TRIGGER ---
  const togglePerformanceDiagnostics = () => {
    const next = !performanceDiagnosticsEnabledRef.current;
    if (
      !next &&
      performanceEvidenceRecorderRef.current.status === "RECORDING"
    ) {
      postDialogue(
        "SYSTEM",
        "EVIDENCE REC activa: F4 detiene/exporta antes de cerrar F3.",
      );
      return;
    }
    performanceDiagnosticsEnabledRef.current = next;
    performanceDiagnosticsStateRef.current =
      createPerformanceDiagnosticsState();
    setPerformanceDiagnosticsSnapshot(null);
    setPerformanceDiagnosticsEnabled(next);
  };

  const resetPerformanceEvidenceRecorder = () => {
    performanceEvidenceRecorderRef.current =
      createPerformanceEvidenceRecorderState();
    setPerformanceEvidenceStatus("IDLE");
    setPerformanceEvidenceSamples(0);
  };

  const handlePerformanceEvidenceHotkey = () => {
    const recorder = performanceEvidenceRecorderRef.current;

    if (recorder.status === "IDLE") {
      if (!performanceDiagnosticsEnabledRef.current) {
        performanceDiagnosticsEnabledRef.current = true;
        performanceDiagnosticsStateRef.current =
          createPerformanceDiagnosticsState();
        setPerformanceDiagnosticsSnapshot(null);
        setPerformanceDiagnosticsEnabled(true);
      }

      performanceEvidenceRecorderRef.current =
        startPerformanceEvidenceRecording(Date.now());
      setPerformanceEvidenceStatus("RECORDING");
      setPerformanceEvidenceSamples(0);
      postDialogue(
        "SYSTEM",
        `EVIDENCE REC iniciada · ${PERFORMANCE_EVIDENCE_TARGET_SAMPLES} snapshots / 15 s.`,
      );
      return;
    }

    const capture = buildPerformanceEvidenceCapture(
      recorder,
      Date.now(),
      getBrowserPerformanceEvidenceMetadata(),
    );

    if (capture) {
      const downloaded = downloadPerformanceEvidence(capture);
      postDialogue(
        "SYSTEM",
        downloaded
          ? capture.complete
            ? "EVIDENCE COMPLETE exportada."
            : "EVIDENCE PARTIAL exportada."
          : "EVIDENCE preparada, pero el navegador bloqueó la descarga.",
      );
    } else {
      postDialogue("SYSTEM", "EVIDENCE REC cancelada sin muestras.");
    }

    resetPerformanceEvidenceRecorder();
  };

  const startGame = () => {
    const requestedScoreAttackActivation =
      scoreAttackActivationRef.current;
    initAudio();
    setIsPlaying(true);
    setJumps((count) => count + 1);
    setIsPhotoMode(false);
    setPhotoHintVisible(false);
    setPausedState(false);
    setRunStory(null);
    setEchoSector(null);
    setIsGameOver(false);
    setVictory(false);

    // Initial run start and telemetry setups
    runStartTimeRef.current = Date.now();
    runEndTimeRef.current = 0;
    runCommitLedgerRef.current = createRunCommitLedger();
    architectEncounterSlotRef.current = revokeBlackoutArchitectDormantEncounter();
    clearArchitectQaDiagnostic();
    architectEngineIdentityOwnerRef.current?.beginRun();
    collisionTraceRunEpochRef.current = nextBlackoutArchitectCollisionTraceOrdinal(
      collisionTraceRunEpochRef.current,
    );
    collisionTracePhysicsFrameRef.current = 0;
    collisionTracePlayerShotRef.current = 0;
    frameHealthRef.current = createFrameHealthState();
    suspendedFrameRenderedRef.current = false;
    frameHealthRecommendationShownRef.current = null;
    fotonThreatAccumulatorMsRef.current = 0;
    fotonThreatTargetRef.current = null;
    fotonThreatDirectionRef.current = { x: 0, y: 0 };
    performanceDiagnosticsStateRef.current =
      createPerformanceDiagnosticsState();
    setPerformanceDiagnosticsSnapshot(null);
    performanceEvidenceRecorderRef.current =
      createPerformanceEvidenceRecorderState();
    setPerformanceEvidenceStatus("IDLE");
    setPerformanceEvidenceSamples(0);
    runtimeProjectionBundleCacheRef.current =
      createRuntimeProjectionBundleCache();
    runMaxSwarmSizeRef.current = 1;
    runOrbiAcquiredRef.current = 0;
    reactUpdateAccumulatorMsRef.current = 0;
    bossDamageDealtRef.current = 0;
    bossShieldNodesDestroyedRef.current = 0;
    bossDamageTakenRef.current = 0;
    bossMaxPhaseReachedRef.current = 1;
    bossSessionStartTimeRef.current = 0;
    bossSessionEndTimeRef.current = 0;
    bossDefeatedSequenceActiveRef.current = false;
    bossDefeatedSequenceTimerRef.current = 0;
    bossAttacksSeenThisRunRef.current = [];
    bossAttacksHitByTypeRef.current = {
      devourer_beam: 0,
      gravity_well: 0,
      orbital_shards: 0,
      blackout_sweep: 0,
      singularity_pulse: 0,
      rotating_eclipse_lanes: 0,
      devourer_charge: 0,
      contact_damage: 0
    };

    // UX15-C1: restarting a campaign restarts only visual scenery, never
    // the actual wave budget, combat timers, physical coordinates or loot.
    asteriaLiveCursorRef.current = createRouteCursor("asteria-campaign-qa");
    if(worldRouteThemeRef.current===FERRUM_WORLD_ID)
      asteriaLiveCursorRef.current = createRouteCursor("ferrum-world-02");
    if(worldRouteThemeRef.current===PYRA_WORLD_ID)
      asteriaLiveCursorRef.current = createRouteCursor("pyra-world-03");
    // Initial cleanups
    // ES-24B: held upright, the arena stands up. The laboratory never does: its pieces have a place.
    shapeWorld(tallView && !labRef.current);
    ascentRef.current = createAscent();
    cameraFreshRef.current = true;
    playerPosRef.current = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT * (isTallWorld() ? 0.62 : 0.5) };
    pointerRef.current = { ...playerPosRef.current };
    touchDirectionsRef.current = createTouchDirectionState();
    shieldRef.current = SHIELD_MAX + (upgradesLevel.hydrogen_deflector || 0) * 15;
    scoreRef.current = 0;
    fusionEnergyRef.current = 0;
    const resetResonanceState = createCombatResonanceState();
    combatResonanceRef.current = resetResonanceState;
    setCombatResonanceView({
      chain: resetResonanceState.chain,
      resonance: resetResonanceState.resonance,
      ...projectCombatResonance(resetResonanceState),
    });
    const resetOverdriveState = createCombatOverdriveState();
    combatOverdriveRef.current = resetOverdriveState;
    setCombatOverdriveView(
      projectCombatOverdrive(resetOverdriveState, 0, false),
    );
    propulsionDashRef.current = createPropulsionDashState();
    convergenceRef.current = createConvergenceState();
    setConvergenceView(projectConvergence(convergenceRef.current, 0, "CAMPAIGN:1",
      0, 0, false, false, false));
    lastDashDirectionRef.current = { x: 0, y: -1 };
    energyThrusterPoseRef.current = createEnergyThrusterPose();
    setDashView(projectPropulsionDash(propulsionDashRef.current, 0));
    playerFlashRef.current = 0;
    invincibilityTimerRef.current = 0;

    swarmRef.current = [];
    enemiesRef.current = [];
    projectilesRef.current = [];
    resourcesRef.current = [];
    dropsWithoutCoreRef.current = 0;
    particlesRef.current = [];
    recruitBagRef.current = [];
    gaiaEvolutionRef.current = createGaiaEvolutionState();
    gaiaMemberRef.current = null;
    swarmDoctrineRef.current = createSwarmDoctrineState();
    lastFormationChangeMsRef.current = null;
    reactionFieldReadyAtMsRef.current = 0;
    overloadUntilMsRef.current = 0;
    repelReadyAtMsRef.current = 0;
    slowMotionMsRef.current = 0;
    shockwavesRef.current = [];
    discoveredReactionsRef.current = new Set();
    worldLawRef.current = createWorldLaw("NONE", 1);
    lawsTamedRef.current = 0;
    crossfireTallyRef.current = { hits: 0, kills: 0 };
    anatomyRef.current = createAnatomy();
    anatomyNoticesRef.current = [];
    plantRef.current = createPlant();
    thirdRef.current = createThirdElement();
    circuitRef.current = createCircuit();
    circuitNoticeRef.current = null;
    cargoHoldRef.current = createCargoHold();
    duoRef.current = createDuo();
    postsRef.current = createPosts();
    fallenRef.current = [];
    holdRef.current = null;
    postNoticeMsRef.current = 0;
    spaceRef.current = createLivingSpace();
    spaceNamedRef.current = {};
    spaceNoticeMsRef.current = 0;
    foodRef.current = createFoodChain();
    foodNoticeRef.current = null;
    huntRef.current = null;
    setHuntSeconds(null);
    foodTallyRef.current = { open: 0, cut: 0, fed: 0, thin: 0 };
    duoNoticeMsRef.current = 0;
    signalRef.current = createSignal();
    logbookRef.current = loadLogbook();
    runFindingsRef.current = [];
    creaturesRef.current = createCreatureWatch();
    trailPointsRef.current = [];
    anomalyRef.current = createAnomaly();
    anomalySeedRef.current = Math.floor(Math.random() * 12);
    signalHintMsRef.current = -1;
    thirdNoticeRef.current = null;
    thirdFoundRef.current = new Set();
    thirdHintsRef.current = 0;
    breathRef.current = createBreath();
    bossContractRef.current = null;
    closeContractOffer();
    setBreathCharges(0);
    plantNoticesRef.current = [];
    plantsToldRef.current = new Set();
    setAnatomyPlaces(anatomyRef.current.places);
    groundStrikesRef.current = [];
    gaiaMomentMsRef.current = 0;
    // The universe of the day is the same for all: nobody brings an old swarm to it.
    echoRecordRef.current = scoreAttackActivationRef.current || dailyRef.current ? null : loadEchoRecord();
    portalsRef.current = closedPortals();
    bossBreakRef.current = createBossBreakState();
    missionRef.current = null;
    missionTallyRef.current = 0;
    feelingsRef.current = createSwarmFeelings();
    memoryRef.current = createSwarmMemory();
    traitNoticesRef.current = [];
    voyageRef.current = createVoyageLog();
    resetPlays();
    blamedRef.current = null;
    missionHitRef.current = false;
    missionOvertimeMsRef.current = 0;
    routeRef.current = null;
    raiderPlanRef.current = { sector: 0, clockMs: 0, visits: [] };
    stolenOrbiRef.current = [];
    raiderTallyRef.current = { stolen: 0, rescued: 0, escaped: 0, purified: 0, mapsBroken: 0, echoes: 0 };

    if (requestedScoreAttackActivation) {
      runtimeProgressionRef.current =
        requestedScoreAttackActivation.runtimeProgression;
      currentWaveRef.current = getRuntimeSector(
        requestedScoreAttackActivation.runtimeProgression,
      );
      setCurrentWave(currentWaveRef.current);
    } else {
      // PYRA-07A: compile-time CI-only mode selects the native wave-ten
      // descriptor; regular Vercel production is compiled with MODE=production.
      // Not a spawner, HP override, award or public debug shortcut.
      const pyraCiBossEntry = import.meta.env.MODE === "pyra-e2e" &&
        worldRouteRunActiveRef.current &&
        worldRouteThemeRef.current === PYRA_WORLD_ID &&
        new URLSearchParams(window.location.search).get("pyra-e2e-boss") === "1";
      // Keep the canonical new-run initialization verbatim for all normal
      // gameplay paths and existing release contracts.
      currentWaveRef.current = 1;
      runtimeProgressionRef.current = createCampaignRuntimeState(1);
      if (pyraCiBossEntry) {
        currentWaveRef.current = BOSS_WAVE_NUMBER;
        runtimeProgressionRef.current =
          createCampaignRuntimeState(BOSS_WAVE_NUMBER);
        setCurrentWave(BOSS_WAVE_NUMBER);
      }
    }
    waveActiveRef.current = false;
    enemyFormationDirectorRef.current =
      createLiveEnemyFormationDirectorState();
    pendingCommandLinkBreakRef.current = null;
    pendingCommandLinkPulseRef.current = null;
    waveBreakTimerRef.current = 2500; // 2.5 seconds visual preparation break

    // Reset mid-run upgrades
    updateActiveRunUpgrades({});
    relicFallRef.current = null;
    setUpgradeSelectionOpen(false);
    setRerollsRemaining(1);
    setWasRerollUsed(false);
    setWaveIntroConfig(null);
    formationUseCountsRef.current = {};
    hazardZonesRef.current = [];
    formationCooldownRef.current = 0;
    electricalStormStateRef.current =
      createElectricalStormRuntimeState();
    minibossGateRef.current =
      createRuntimeMinibossGateState();
    bossRematchGateRef.current =
      createRuntimeBossRematchGateState();
    activeBossRematchProfileRef.current = null;
    bossActiveRef.current = false;
    bossRef.current = null;

    // Reset boss states and refs
    setBossHp(BLACKOUT_DEVOURER_CANON.maxHealth);
    setBossMaxHp(BLACKOUT_DEVOURER_CANON.maxHealth);
    setBossPhase(1);
    bossNextAttackRef.current = null;
    setBossNextAttackName(null);
    setBossAttackName(null);
    bossNextAttackRef.current = null;
    setBossNextAttackName(null);
    setBossShieldNodes(0);
    setIsCoreExposed(false);
    setBossIntroTime(null);
    setBossTransitionName(null);

    bossIntroTimeRef.current = null;
    bossAttackTimerRef.current = 200;
    bossCurrentAttackRef.current = null;
    bossAttackTelegraphRef.current = 0;
    bossAttackDurationRef.current = 0;
    bossAttackAngleRef.current = 0;
    bossAttackTargetPosRef.current = { x: 0, y: 0 };
    bossLastAttacksRef.current = [];
    shieldNodesRef.current = [];
    coreExposedTimerRef.current = 0;
    phaseTransitionTimerRef.current = 0;
    bossSummonTimersRef.current = {};
    bossHunterWaveCooldownRef.current = 8000;
    bossHunterWaveTelegraphRef.current = 0;
    gravityWellPulseTimerRef.current = 0;
    shownThreatIntelsRef.current = [];

    // Load persistent Nano credit balance
    const freshStats = loadGameStats();
    setNanoCredits(freshStats.totalNanoCredits);
    nanoCreditsRef.current = freshStats.totalNanoCredits;

    // Recruits initial Orbi member
    addSwarmMember();
    // ES-14H: everyone's first Campaign begins in the dark, once.
    firstNightRef.current = null;
    if (!scoreAttackActivationRef.current && !worldRouteRunActiveRef.current &&
        runtimeProgressionRef.current.mode === "CAMPAIGN" &&
        !hasSeenFirstNight()) {
      firstNightRef.current = createFirstNight(swarmRef.current.length);
      floatingTextsRef.current = [];
    }
    // PYRA-07A-2: E2E-only late-campaign fixture. Replay ordinary ORBI
    // acquisitions through the original doctrine/EVO8/GAIA engine.
    // Does not fabricate shots, damage, boss HP, rewards or timing.
    if (import.meta.env.MODE === "pyra-e2e" &&
        worldRouteRunActiveRef.current &&
        worldRouteThemeRef.current === PYRA_WORLD_ID &&
        new URLSearchParams(window.location.search).get("pyra-e2e-boss") === "1" &&
        new URLSearchParams(window.location.search).get("pyra-e2e-victory") === "1") {
      for (const energyId of ORBI_COLLECTIBLE_ENERGY_IDS) {
        addSwarmMember(undefined, undefined, energyId);
        for (let n=0;n<5;n++) addSwarmMember(undefined, undefined, energyId);
      }
      // Legal in-bounds FOTON encounter position, normal collision/AI.
      playerPosRef.current = {x:800,y:340};
      pointerRef.current = {x:800,y:340};
    }

    // Reset run-local telemetry without mutating persistent React profile state.
    runEnemiesDestroyedRef.current = 0;
    runResourcesCollectedRef.current = 0;
    runNanoCreditsEarnedRef.current = 0;

    setIsWaveBreak(true);
    setWaveBreakTimeLeft(Math.ceil(2500 / 1000));
    setWaveName("PREPARATION PROTOCOL");

    pendingUpgradePicksRef.current = 0;
    if (directInfiniteStartRef.current) beginDirectInfiniteRun();
    else if (summitRef.current) beginSummitRun();
    else if (realmRef.current) beginRealmRun(realmRef.current);

    setActiveBiome(BiomeType.SOLAR_PLAINS);
    activeFormationRef.current = FormationType.LINE;
    setActiveFormation(FormationType.LINE);

    postDialogue("COMPANION", COMPANION.start());

    setLiteMusic((statsRef.current?.qualityPreset ?? stats.qualityPreset) === "LOW");
    syncSwarmMusic(true);
    startBgm("EXPLORATION");

    if (labRef.current) enterLab(labRef.current);
    loopActiveRef.current = true;
    lastTimeRef.current = performance.now();
    requestAnimationFrame(gameLoop);
    if (pendingUpgradePicksRef.current > 0) {
      pendingUpgradePicksRef.current -= 1;
      triggerUpgradeSelection();
    }
  };

  const startGameWithMode = (
    mode: ScoreAttackLiveEngineStartMode,
    worldRoute: boolean = worldRouteRunActiveRef.current || (mode === "CAMPAIGN" && asteriaLiveQaRequested),
    expedition = false, daily = false, summit = false, lab: LabState | null = null, realm: RealmId | null = null,
  ) => {
    const activation = resolveScoreAttackLiveEngineActivation(mode);
    if (mode === "SCORE_ATTACK" && !activation) return false;
    // A stable run-owned identity survives upgrade cards, wave transitions,
    // Estado, pause, restart and eventual campaign→Infinite handoff.
    worldRouteRunActiveRef.current = mode === "CAMPAIGN" && worldRoute;
    if (mode !== "CAMPAIGN") directInfiniteStartRef.current = false;
    runOriginRef.current = {
      route: worldRouteRunActiveRef.current, theme: worldRouteThemeRef.current, expedition, daily, summit, realm };
    journeyRef.current = null;
    tuneScore(null);
    dailyRef.current = daily ? createDailyUniverse(dayKey(new Date())) : null;
    dailyDrawRef.current = { draw: 0, reroll: 0 };
    setDailyResult(null);
    expeditionRef.current = expedition
      // Today's universe is the same for everyone, so nobody brings an old wound to it.
      ? dailyRef.current ? createExpedition(dailyRef.current.seed)
        : createExpedition(Math.floor(Math.random() * 4_294_967_296), loadHunt().quarry, loadHunt().trophies.map(({ name }) => name)) : null;
    labRef.current = lab;
    realmRef.current = realm ? createRealm(realm, Math.floor(Math.random() * 4_294_967_296), { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 }) : null;
    setRealmBanner(null);
    if (realm) prewarmForgedArt([REALMS[realm].sky, ...(realm === "MAREA" ? ["realmSea", "realmTide"] as const : realm === "SIMBIA" ? ["realmSymbia"] as const : ["realmThings", realm === "NULA" ? "realmFoes" : "planets"] as const)]);
    summitRef.current = summit ? createSummit(Math.floor(Math.random() * 4_294_967_296)) : null;
    if (summitRef.current) prewarmForgedArt(["duels"]);
    if (summitRef.current) worldRouteThemeRef.current = summitRef.current.duels[0].world ?? worldRouteThemeRef.current;
    if(isAsteria(worldRouteRunActiveRef.current,worldRouteThemeRef.current)) preloadAsteriaPremiumWorld();
    prewarmWorldArt(worldRouteRunActiveRef.current,worldRouteThemeRef.current,tallView);
    setWorldRouteSelected(worldRouteRunActiveRef.current);
    scoreAttackActivationRef.current = activation;
    setPresentationMode(mode);
    startGame();
    return true;
  };

  const exitToMenu = () => {
    if (!labRef.current) keepCreatures(creaturesRef.current);
    stopBgm();
    setIsPhotoMode(false);
    setPhotoHintVisible(false);
    setIsPlaying(false);
    setPresentationMode("CAMPAIGN");
    worldRouteRunActiveRef.current = false;
    setWorldRouteSelected(false);
    expeditionRef.current = null;
    summitRef.current = null;
    labRef.current = null;
    realmRef.current = null;
    setRealmBanner(null);
    dailyRef.current = null;
    setPausedState(false);
  };

  /** Same mode and world the player originally chose. */
  const restartRun = () => {
    worldRouteRunActiveRef.current = runOriginRef.current.route;
    worldRouteThemeRef.current = runOriginRef.current.theme;
    if (labRef.current) {
      enterLab(labRef.current);
      if (isPausedRef.current) togglePause();
    } else if (runOriginRef.current.daily) startDailyGame();
    else if (runOriginRef.current.summit) startSummitGame();
    else if (runOriginRef.current.realm) startRealmGame(runOriginRef.current.realm);
    else if (runOriginRef.current.expedition) startExpeditionGame();
    else void startGameWithMode(presentationMode);
  };

  const startInfiniteGame = () => {
    if ((statsRef.current ?? stats).bestInfiniteSector < 11) return;
    coordinatesRef.current = null;
    directInfiniteStartRef.current = true;
    void startGameWithMode("CAMPAIGN", false);
  };
  /** ES-30: straight to the universe of a code. Whoever is invited does not need to have beaten the Campaign. */
  const startUniverseGame = (code: string) => {
    if (readCode(code) === null) return;
    coordinatesRef.current = code;
    directInfiniteStartRef.current = true;
    void startGameWithMode("CAMPAIGN", false);
  };

  const startCampaignGame = () => {
    directInfiniteStartRef.current = false;
    // Historical QA link continues to open the route even when Campaign
    // was selected explicitly; ordinary / launches only legacy Campaign.
    void startGameWithMode("CAMPAIGN");
  };
  const startWorldRouteGame = () => {
    directInfiniteStartRef.current = false;
    worldRouteThemeRef.current=ASTERIA_WORLD_CHOICE;
    void startGameWithMode("CAMPAIGN", true);
  };
  const startExpeditionGame = () => {
    directInfiniteStartRef.current = false;
    void startGameWithMode("CAMPAIGN", true, true);
  };
  const startDailyGame = () => {
    directInfiniteStartRef.current = false;
    void startGameWithMode("CAMPAIGN", true, true, true);
  };
  const startSummitGame = () => {
    directInfiniteStartRef.current = false;
    void startGameWithMode("CAMPAIGN", true, false, false, true);
  };
  const startFerrumWorldRouteGame = () => {
    directInfiniteStartRef.current = false;
    worldRouteThemeRef.current=FERRUM_WORLD_ID;
    void startGameWithMode("CAMPAIGN", true);
  };
  const startPyraWorldRouteGame = () => {
    directInfiniteStartRef.current = false;
    worldRouteThemeRef.current=PYRA_WORLD_ID;
    void startGameWithMode("CAMPAIGN", true);
  };

  // --- REBOOT GAME ON LOSS ---
  const rebootGame = () => {
    playClickSound();
    restartRun();
  };

  // --- TOGGLE PAUSE ---
  const togglePause = () => {
    if (!isPlaying || isGameOver || readsExpeditionMap()) return;
    
    if (isPausedRef.current) {
      playUnpauseSound();
      setPauseAsksRestart(false);
      setPausedState(false);
      lastTimeRef.current = performance.now();
      // Resume background music based on current combat tension
      if (bossActiveRef.current) {
        startBgm("BOSS");
      } else if (currentWaveRef.current >= 5) {
        startBgm("HIGH_INTENSITY");
      } else {
        startBgm("EXPLORATION");
      }
    } else {
      playPauseSound();
      setPausedState(true);
      stopBgm();
    }
  };

  // UX10: all immersive drawers share a REAL pause authority; never let
  // an open tactical/status/equipment panel advance enemies or projectiles.
  const changeImmersivePanel = (panel: "closed" | "estado" | "tactica" | "equipo") => {
    if (panel !== "closed") {
      if (mobilePanel === "closed") {
        mobilePanelWasPausedRef.current = isPausedRef.current;
        if (!isPausedRef.current) togglePause();
      }
      if (panel === "tactica") setIsLeftPanelCollapsed(false);
      if (panel === "equipo") setIsRightPanelCollapsed(false);
      setMobilePanel(panel);
      return;
    }
    setMobilePanel("closed");
    if (!mobilePanelWasPausedRef.current && isPausedRef.current) togglePause();
    mobilePanelWasPausedRef.current = false;
  };

  const cyclePhotoModeFilter = (direction: -1 | 1) => {
    setPhotoFilterId((current) => cyclePhotoFilter(current, direction));
    setPhotoHintVisible(true);
  };

  const pickPhotoFilter = (id: PhotoFilterId) => {
    playClickSound();
    setPhotoFilterId(id);
  };

  /** ES-20D: the picture leaves the game, with the light of its lens and a small signature. */
  const savePhoto = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    playClickSound();
    const picture = composePhoto(canvas, photoFilterId);
    const touch = viewportProfile.touchControlsRecommended;
    const outcome = await (touch ? shareImage(picture, "ORBI Energy Swarm", window.location.href) : saveImage(picture))
      .catch(() => "UNAVAILABLE" as const);
    setPhotoSaved(outcome === "SHARED" || outcome === "SAVED" ? "YES" : outcome === "UNAVAILABLE" ? "NO" : null);
    setPhotoHintVisible(true);
  };

  const resetPhotoModeFilter = () => {
    setPhotoFilterId(DEFAULT_PHOTO_FILTER_ID);
    setPhotoHintVisible(true);
  };

  const enterPhotoMode = () => {
    if (!isPlaying || isGameOver || isUpgradeSelectionOpenRef.current) return;

    if (!isPausedRef.current) {
      playPauseSound();
      setPausedState(true);
      stopBgm();
    }

    setPhotoFilterId(DEFAULT_PHOTO_FILTER_ID);
    setPhotoSaved(null);
    setIsPhotoMode(true);
    setPhotoHintVisible(true);
  };

  const exitPhotoMode = () => {
    setIsPhotoMode(false);
    setPhotoHintVisible(false);
    setPausedState(true);
    lastTimeRef.current = performance.now();
  };

  useEffect(() => {
    if (!isPhotoMode || !photoHintVisible) return;

    const timeout = window.setTimeout(() => {
      setPhotoHintVisible(false);
    }, 5200);

    return () => window.clearTimeout(timeout);
  }, [isPhotoMode, photoHintVisible, photoFilterId, photoSaved]);

  // The battle stands still: one more look at it, with or without its signs.
  useEffect(() => {
    if (isPlaying && isPausedRef.current) renderCanvasScene();
  }, [isPhotoMode]);

  useEffect(() => {
    if (!isPhotoMode) return;

    const revealPhotoControls = () => setPhotoHintVisible(true);
    window.addEventListener("pointerdown", revealPhotoControls, { passive: true });
    window.addEventListener("pointermove", revealPhotoControls, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", revealPhotoControls);
      window.removeEventListener("pointermove", revealPhotoControls);
    };
  }, [isPhotoMode]);

  // --- TOGGLE MUTE ---
  const resumeBackgroundMusic = () => {
    if(!isPlaying || audioMuted) return;
    startBgm(bossActiveRef.current ? "BOSS" : waveActiveRef.current ? "HIGH_INTENSITY" : "EXPLORATION");
  };
  const toggleMute = () => {
    const next = !audioMuted;
    setAudioMuted(next);
    setMuteState(next);
    updateStatsAndSave({ ...(statsRef.current ?? stats), audioMuted: next });
    if (!next) {
      startBgm(bossActiveRef.current ? "BOSS" : waveActiveRef.current ? "HIGH_INTENSITY" : "EXPLORATION");
      if(!isPlaying) stopBgm();
    }
    playClickSound();
  };
  const toggleMusic = () => {
    const enabled = statsRef.current?.musicEnabled === false;
    setMusicEnabled(enabled);
    updateStatsAndSave({ ...(statsRef.current ?? stats), musicEnabled: enabled });
    if(enabled && !audioMuted) resumeBackgroundMusic();
  };
  const toggleEffects = () => {
    const enabled = statsRef.current?.soundEffectsEnabled === false;
    setSoundEffectsEnabled(enabled);
    updateStatsAndSave({ ...(statsRef.current ?? stats), soundEffectsEnabled: enabled });
  };

  // --- CANONICAL ORBI ENERGY RECRUITMENT CYCLE ---
  // ENERGY is the neutral player core. Every shuffled cycle now contains
  // nine collectible energies including photovoltaic FOTON; GAIA is synthesis-only.
  const recruitBagRef = useRef<OrbiEnergyId[]>([]);
  const gaiaEvolutionRef = useRef(createGaiaEvolutionState());
  const gaiaMemberRef = useRef<OrbiMember | null>(null);
  const swarmDoctrineRef = useRef(createSwarmDoctrineState());
  // ES-14B combat state. Simulation-time stamps, reset on every run.
  const lastFormationChangeMsRef = useRef<number | null>(null);
  const reactionFieldReadyAtMsRef = useRef(0);
  const overloadUntilMsRef = useRef(0);
  const repelReadyAtMsRef = useRef(0);
  const slowMotionMsRef = useRef(0);
  const shockwavesRef = useRef<Shockwave[]>([]);
  const discoveredReactionsRef = useRef<Set<EnergyReactionId>>(new Set());
  const worldLawRef = useRef(createWorldLaw("NONE", 1));
  const groundStrikesRef = useRef<GroundStrike[]>([]);
  const crossfireTallyRef = useRef({ hits: 0, kills: 0 });
  /** ES-16C: who sits in the Heart, the Halo and the Trail. */
  const anatomyRef = useRef(createAnatomy());
  const anatomyNoticesRef = useRef<AnatomyNotice[]>([]);
  /** ES-25A: what every ORBI has done, and who that made it. */
  const memoryRef = useRef(createSwarmMemory());
  const [homecoming, setHomecoming] = useState<readonly Homecomer[]>([]);
  const traitNoticesRef = useRef<TraitNotice[]>([]);
  /** ES-25B: the facts of this voyage, for whoever asks about it at home. */
  const voyageRef = useRef<VoyageLog>(createVoyageLog());
  /** Who is about to hurt ENERGY, when it is known for sure. */
  const blamedRef = useRef<EnemyType | null>(null);
  /** ES-18A: the power plant the three places form, if any. */
  const plantRef = useRef(createPlant());
  const thirdRef = useRef(createThirdElement());
  /** ES-21B: who is wired to whom, as the formation seats them. */
  const circuitRef = useRef(createCircuit());
  /** ES-22B: the ORBI that stayed on guard, and the finger that is still deciding. */
  const postsRef = useRef(createPosts());
  const fallenRef = useRef<{ x: number; y: number }[]>([]);
  const holdRef = useRef<{ clientX: number; clientY: number; heldMs: number } | null>(null);
  const postNoticeMsRef = useRef(0);
  /** ES-23A: what space remembers of the fight, how often each meeting was named, and its one explanation. */
  const spaceRef = useRef(createLivingSpace());
  const spaceNamedRef = useRef<Partial<Record<SpaceMixId, number>>>({});
  const spaceNoticeMsRef = useRef(0);
  /** ES-23B: what the enemies of this world are eating, and how the next wave arrives. */
  const foodRef = useRef(createFoodChain());
  const foodNoticeRef = useRef<FoodNotice | null>(null);
  /** ES-24B: how far the battle has climbed, held upright. */
  /** A new run is seen from its place at once: the view never slides in from the last one. */
  const cameraFreshRef = useRef(true);
  const ascentRef = useRef(createAscent());
  /** The whole clock of the sector being fought, to know how much of it is left. */
  const waveDurationRef = useRef(0);
  /** ES-23C: the meeting with the boss of the expedition, while it lasts. */
  const huntRef = useRef<Meeting | null>(null);
  const foodTallyRef = useRef({ open: 0, cut: 0, fed: 0, thin: 0 });
  /** ES-22A: what two enemies agreed on. */
  const duoRef = useRef(createDuo());
  const duoNoticeMsRef = useRef(0);
  /** ES-21D: what the fragments on the pilot's back are doing. */
  const cargoHoldRef = useRef(createCargoHold());
  const circuitNoticeRef = useRef<{ wire: Wire; ageMs: number } | null>(null);
  const signalRef = useRef(createSignal());
  const anomalyRef = useRef(createAnomaly());
  /** Where the round of anomalies starts in this run. */
  const anomalySeedRef = useRef(0);
  const signalHintMsRef = useRef(-1);
  const harvestingRef = useRef(false);
  const signalHelpersRef = useRef<{ x: number; y: number }[]>([]);
  const thirdNoticeRef = useRef<ThirdNotice | null>(null);
  const thirdFoundRef = useRef<Set<ThirdElementId>>(new Set());
  const thirdHintsRef = useRef(0);
  /** ES-18B: slow time earned with Perfect Shifts. */
  const breathRef = useRef(createBreath());
  const [breathCharges, setBreathCharges] = useState(0);
  // ES-26: a pact of two, a learned play, and somebody who owes.
  const pactRef = useRef(createPact<OrbiMember>());
  const [pactView, setPactView] = useState<{ offer: PactId | null; levels: readonly [number, number] }>({ offer: null, levels: [1, 1] });
  const danceRef = useRef(createChoreography(loadPlay()));
  const dancingRef = useRef(false);
  const [danceView, setDanceView] = useState({ known: danceRef.current.play !== null, ready: false, step: -1 });
  const debtRef = useRef(createDebt());
  const debtorRef = useRef<Enemy | null>(null);
  const collectorRef = useRef<Enemy | null>(null);
  const debtFightMsRef = useRef(0);
  const playNoticeRef = useRef<{ title: string; text: string; color: string; ageMs: number } | null>(null);
  /** ES-18C: what was agreed before the boss now in the arena. */
  const bossContractRef = useRef<BossContract | null>(null);
  const contractOfferRef = useRef<ContractOffer | null>(null);
  const [contractOffer, setContractOffer] = useState<ContractOffer | null>(null);
  const plantNoticesRef = useRef<PlantNotice[]>([]);
  const plantsToldRef = useRef(new Set<PlantId>());
  const pilotMovingRef = useRef(false);
  const [anatomyPlaces, setAnatomyPlaces] = useState(anatomyRef.current.places);
  /** Laws tamed in this run: the hint beside each object stops after the first. */
  const lawsTamedRef = useRef(0);
  /** ES-17C: last drawing failure, so the console hears it once. */
  const paintFailureRef = useRef("");
  /** ES-17B: the body just chosen, while it falls into ENERGY. */
  const relicFallRef = useRef<{ id: string; category: UpgradeDefinition["category"]; startedMs: number } | null>(null);
  const raiderPlanRef = useRef<{ sector: number; clockMs: number; visits: RaiderVisit[] }>({
    sector: 0, clockMs: 0, visits: [] });
  const gaiaMomentMsRef = useRef(0);
  const echoRecordRef = useRef<EchoRecord | null>(null);
  const portalsRef = useRef(closedPortals());
  const bossBreakRef = useRef(createBossBreakState());
  const firstNightRef = useRef<FirstNightState | null>(null);
  // ES-15A: what this sector asks for, and how many the run has delivered.
  const missionRef = useRef<MissionState | null>(null);
  const missionTallyRef = useRef(0);
  const feelingsRef = useRef(createSwarmFeelings());
  const missionHitRef = useRef(false);
  const missionOvertimeMsRef = useRef(0);
  /** The route flown for one sector: its threat now, its reward when cleared. */
  const routeRef = useRef<{ kind: GateKind; sector: number; hordeMs: number } | null>(null);
  const musicSignatureRef = useRef("");
  const raiderTallyRef = useRef({ stolen: 0, rescued: 0, escaped: 0, purified: 0, mapsBroken: 0, echoes: 0 });
  /** ORBI a thief got away with: they come back corrupted next sector. */
  const stolenOrbiRef = useRef<OrbiMember[]>([]);
  // Direct Infinite start, kept across restarts until another mode is chosen.
  const directInfiniteStartRef = useRef(false);
  const pendingUpgradePicksRef = useRef(0);
  const stragglerMsRef = useRef(0);
  /** World the run was started in; Infinite travel must not leak into restarts. */
  const runOriginRef = useRef<{ route: boolean; theme: PlayableWorld; expedition: boolean; daily?: boolean; summit?: boolean; realm?: RealmId | null }>({
    route: false, theme: ASTERIA_WORLD_CHOICE, expedition: false });
  /** ES-19E: today's universe while it is being played, and what has been offered in it. */
  const dailyRef = useRef<DailyUniverse | null>(null);
  /** ES-19F: what the pilot has found in all its runs, and in this one. */
  const logbookRef = useRef(loadLogbook());
  const runFindingsRef = useRef<Finding[]>([]);
  /** ES-20D: creatures met so far and how many of each have been beaten. */
  const creaturesRef = useRef(createCreatureWatch());
  const trailPointsRef = useRef<TrailPoint[]>([]);
  const dailyDrawRef = useRef({ draw: 0, reroll: 0 });
  const [dailyResult, setDailyResult] = useState<(DailyRecord & { improved: boolean }) | null>(null);
  const personalities = ["Curious", "Bold", "Cynical", "Joyful", "Silent", "Anxious", "Enthusiastic", "Calm", "Fiery", "Stoic"];

  const getNextEnergyIdFromBag = (): OrbiEnergyId => {
    if (recruitBagRef.current.length === 0) {
      recruitBagRef.current = createShuffledCollectibleEnergyCycle();
    }
    return recruitBagRef.current.pop()!;
  };

  // --- GAIA NINE-ENERGY SYNTHESIS PROGRESSION ---
  const trackGaiaEnergyAcquisition = (energyId: OrbiEnergyId) => {
    if (labRef.current) return;
    const previousGaiaLevel = gaiaEvolutionRef.current.gaiaLevel;
    const update = registerGaiaEnergy(
      gaiaEvolutionRef.current,
      energyId,
    );
    gaiaEvolutionRef.current = update.state;

    if (!update.accepted || update.duplicate) return;

    if (!update.cycleCompleted) {
      addFloatingText(
        `GAIA SYNC ${update.progressCount}/${update.requiredCount}`,
        playerPosRef.current.x,
        playerPosRef.current.y - 42,
        "#bef264",
      );
      return;
    }

    const gaiaDefinition = getOrbiEnergyDefinition("GAIA");
    const gaiaScale = getGaiaCombatScale(update.state.gaiaLevel);
    const existingGaia = gaiaMemberRef.current;
    let gaiaMember: OrbiMember;
    let isNewGaia = false;

    if (
      !existingGaia ||
      !swarmRef.current.includes(existingGaia)
    ) {
      if (
        swarmRef.current.length >=
        getSwarmDoctrineCapacity(swarmDoctrineRef.current)
      ) {
        postDialogue("COMPANION", COMPANION.gaiaNeedsRoom());
        return;
      }
      isNewGaia = true;
      gaiaMember = {
        id: "gaia_synthesis_" + Math.random().toString(),
        type: OrbiType.SHIELD,
        name: "GAIA",
        x: playerPosRef.current.x,
        y: playerPosRef.current.y - 24,
        targetX: playerPosRef.current.x,
        targetY: playerPosRef.current.y,
        color: gaiaDefinition.color,
        size: gaiaScale.size,
        shootCooldown: 54 * gaiaScale.cooldownMultiplier,
        affinity: gaiaDefinition.affinity,
        combatRole: gaiaDefinition.combatRole,
        energyId: gaiaDefinition.id,
        attackSignature: gaiaDefinition.attackSignature,
        personality: "SYNTHESIS",
        evolutionStage: gaiaScale.evolutionStage,
        level: update.state.gaiaLevel,
        xp: update.state.completedCycles * update.requiredCount,
      };
      gaiaMemberRef.current = gaiaMember;
      swarmRef.current.push(gaiaMember);
      swarmDoctrineRef.current = registerSwarmDoctrineMember(
        swarmDoctrineRef.current,
        gaiaMember.id,
        gaiaMember.level,
      );
      runOrbiAcquiredRef.current += 1;
      updateRunMaxSwarmSize();
    } else {
      gaiaMember = existingGaia;
      gaiaMember.level = update.state.gaiaLevel;
      swarmDoctrineRef.current = registerSwarmDoctrineLevel(
        swarmDoctrineRef.current,
        gaiaMember.id,
        gaiaMember.level,
      );
      gaiaMember.evolutionStage = gaiaScale.evolutionStage;
      gaiaMember.size = gaiaScale.size;
      gaiaMember.shootCooldown = Math.min(
        gaiaMember.shootCooldown,
        54 * gaiaScale.cooldownMultiplier,
      );
      gaiaMember.xp =
        update.state.completedCycles * update.requiredCount;
    }

    playRecruitSound();
    screenShakeRef.current = isNewGaia ? 18 : 12;
    if (isNewGaia) {
      gaiaMomentMsRef.current = GAIA_MOMENT_MS;
      touch("TRIUMPH");
    }
    triggerExplosion(
      particlesRef.current,
      getQualityConfig(stats.qualityPreset).maxParticles,
      ParticleType.FUSION,
      gaiaMember.x,
      gaiaMember.y,
      gaiaDefinition.color,
      isNewGaia ? 32 : 22,
      isNewGaia ? 4.2 : 3.2,
    );
    addFloatingText(
      isNewGaia
        ? "GAIA SYNTHESIS COMPLETE"
        : update.state.gaiaLevel > previousGaiaLevel
          ? `GAIA ASCENSION · E${update.state.gaiaLevel}`
          : `GAIA ESSENCE · ${update.state.completedCycles}/29`,
      playerPosRef.current.x,
      playerPosRef.current.y - 52,
      gaiaDefinition.color,
    );
    postDialogue("COMPANION", isNewGaia ? COMPANION.gaiaAwake()
        : update.state.gaiaLevel > previousGaiaLevel ? COMPANION.gaiaLevel(update.state.gaiaLevel)
        : COMPANION.gaiaStores(update.state.completedCycles, 29));
  };

  // --- ADD ORBI FOLLOWER TO ACTIVE SWARM ---
  const addSwarmMember = (
    predefinedAffinity?: OrbiAffinity,
    predefinedCombatRole?: OrbiCombatRole,
    predefinedEnergyId?: OrbiEnergyId,
    coreDensity: number = 1,
  ) => {
    const energyDefinition = predefinedEnergyId
      ? getCollectibleEnergyDefinition(predefinedEnergyId)
      : predefinedAffinity
        ? getOrbiEnergyByAffinity(predefinedAffinity)
        : getCollectibleEnergyDefinition(getNextEnergyIdFromBag());
    const affinity = energyDefinition.affinity;
    const combatRole = predefinedCombatRole || energyDefinition.combatRole;

    // ES-26A: whoever is half of a double star receives it on coming back.
    if (isPacted(pactRef.current, energyDefinition.id)) {
      pactRef.current.waiting.push({ energy: energyDefinition.id, density: coreDensity });
      addFloatingText(language === "es" ? `Guardado para ${energyDefinition.displayName}` : `Kept for ${energyDefinition.displayName}`,
        playerPosRef.current.x, playerPosRef.current.y - 24, energyDefinition.color);
      return;
    }

    // Acquisition drives GAIA progress even when normal capacity later
    // consolidates the newly acquired energy into an existing follower.
    trackGaiaEnergyAcquisition(energyDefinition.id);

    // H4 doctrine: every autonomous follower consumes a slot. Until GAIA
    // awakens, one slot remains reserved so synthesis can never create an
    // eleventh follower behind the capacity gate.
    const doctrineCapacity = getSwarmDoctrineCapacity(swarmDoctrineRef.current);
    const capacityLimit = Math.max(
      0,
      doctrineCapacity - (gaiaMemberRef.current ? 0 : 1),
    );
    const regularSwarmCount = swarmRef.current.length + (pactRef.current.hero ? 2 : 0);

    // EVO8: an acquisition always strengthens a matching energy first. In
    // particular, a full roster cannot lend HYDRO XP to an AERO member.
    // Prefer the most advanced living instance to preserve founder promotion
    // credits and finish its 29-acquisition path before recruiting duplicates.
    const matchingFollowers = swarmRef.current
      .filter((member) =>
        member.energyId === energyDefinition.id &&
        member.level < 8 &&
        member.type !== OrbiType.HYDRO_LEVIATHAN &&
        member.type !== OrbiType.SOLAR_GUARDIAN
      )
      .sort((a, b) =>
        b.level - a.level ||
        (b.matchingCoresAtLevel ?? 0) - (a.matchingCoresAtLevel ?? 0)
      );
    const energyBodies = swarmRef.current.filter((member) =>
      member.energyId === energyDefinition.id);
    const recruitCopy = shouldRecruitEnergyCopy({
      copies: energyBodies.length,
      topLevel: Math.max(0, ...energyBodies.map((member) => member.level)),
      freeSlots: capacityLimit - regularSwarmCount,
    });
    const targetOrbi = recruitCopy ? undefined : matchingFollowers[0];
    if (targetOrbi) {
      const oldLevel = targetOrbi.level;
      const oldStage = getEvo8VisualStage(oldLevel);
      let update = applyMatchingEnergyCore({
        energyId: energyDefinition.id,
        level: Math.max(1, Math.min(8, oldLevel)) as OrbiEvolutionLevel,
        matchingCoresAtLevel: targetOrbi.matchingCoresAtLevel ?? 0,
      }, energyDefinition.id);
      // Dense cores (later sectors) are several genuine acquisitions at once.
      for (let extra = 1; extra < coreDensity && !update.capped; extra += 1) {
        const next = applyMatchingEnergyCore(update.progress, energyDefinition.id);
        update = { ...next, levelUp: next.levelUp || update.levelUp };
      }

      targetOrbi.level = update.progress.level;
      targetOrbi.matchingCoresAtLevel = update.progress.matchingCoresAtLevel;
      targetOrbi.xp = acquisitionsForLevel(targetOrbi.level) - 1 +
        targetOrbi.matchingCoresAtLevel;
      targetOrbi.evolutionStage = getEvo8VisualStage(targetOrbi.level);
      if (update.levelUp) feelAlone(feelingsRef.current, targetOrbi.id, "JOY", timeElapsedRef.current, 1_700);
      // Physical hitboxes remain as before; visual radius is independently
      // capped to ENERGY in the Canvas renderer, even for E8 and fusions.
      targetOrbi.size = Math.min(10.5, 5 + (targetOrbi.evolutionStage - 1) * 1.5 +
        (targetOrbi.level - 1) * 0.15);
      targetOrbi.shootCooldown = Math.max(20,
        80 - (targetOrbi.evolutionStage - 1) * 12 -
        (targetOrbi.level - 1) * 1.5);

      const capacityBefore = getSwarmDoctrineCapacity(swarmDoctrineRef.current);
      if (update.levelUp) {
        swarmDoctrineRef.current = registerSwarmDoctrineLevel(
          swarmDoctrineRef.current, targetOrbi.id, targetOrbi.level,
        );
      }
      const capacityAfter = getSwarmDoctrineCapacity(swarmDoctrineRef.current);
      if (capacityAfter > capacityBefore) {
        postDialogue("COMPANION", COMPANION.moreRoom(energyDefinition.displayName, capacityAfter));
      }

      addFloatingText(
        `${energyDefinition.displayName} CORE · ${targetOrbi.level === 8 ? "E8/MÁX" : `${targetOrbi.matchingCoresAtLevel}/${targetOrbi.level}`}`,
        playerPosRef.current.x, playerPosRef.current.y - 24,
        targetOrbi.color,
      );
      if (update.levelUp) {
        const evolved = getEvo8VisualStage(targetOrbi.level) > oldStage;
        addFloatingText(
          `${targetOrbi.name} E${targetOrbi.level}${evolved ? " · EVOLUCIÓN" : ""}`,
          playerPosRef.current.x, playerPosRef.current.y - 38,
          targetOrbi.color,
        );
        postDialogue("COMPANION", COMPANION.grew(energyDefinition.displayName, targetOrbi.level, evolved));
      }
      playRecruitSound();
      screenShakeRef.current = update.levelUp ? 14 : 5;
      triggerExplosion(
        particlesRef.current,
        getQualityConfig(stats.qualityPreset).maxParticles,
        ParticleType.FUSION,
        targetOrbi.x, targetOrbi.y, targetOrbi.color,
        update.levelUp ? 18 : 9,
      );
      return;
    }

    if (regularSwarmCount >= capacityLimit) {
      // No candidate of this same energy is eligible. E8 extras never yield
      // E9 or XP to another affinity; GAIA's synthesis cycle was already
      // registered above. Keep the resource score, but no follower mutation.
      addFloatingText(
        `CORE ${energyDefinition.displayName} · SIN SLOT`,
        playerPosRef.current.x, playerPosRef.current.y - 25,
        energyDefinition.color,
      );
      return;
    }

    const baseName = energyDefinition.displayName + "-" + (swarmRef.current.length + 1);
    const color = energyDefinition.color;

    const personality = personalities[Math.floor(Math.random() * personalities.length)];

    const member: OrbiMember = {
      id: Math.random().toString(),
      type: OrbiType.BEAM, // preserved as fallback
      name: baseName,
      x: playerPosRef.current.x + (Math.random() * 40 - 20),
      y: playerPosRef.current.y + (Math.random() * 40 - 20),
      targetX: playerPosRef.current.x,
      targetY: playerPosRef.current.y,
      color,
      size: 5 + Math.random() * 2,
      shootCooldown: 60 + Math.random() * 40,
      affinity,
      combatRole,
      energyId: energyDefinition.id,
      attackSignature: energyDefinition.attackSignature,
      personality,
      evolutionStage: 1,
      level: 1,
      xp: 0,
      matchingCoresAtLevel: 0,
    };

    if (anyWith(memoryRef.current, "VETERAN")) {
      member.level = TAUGHT_LEVEL;
      member.evolutionStage = getEvo8VisualStage(TAUGHT_LEVEL);
      member.xp = acquisitionsForLevel(TAUGHT_LEVEL) - 1;
    }
    swarmRef.current.push(member);
    feelAlone(feelingsRef.current, member.id, "JOY", timeElapsedRef.current, 1_900);
    swarmDoctrineRef.current = registerSwarmDoctrineMember(
      swarmDoctrineRef.current,
      member.id,
      member.level,
    );
    runOrbiAcquiredRef.current += 1;
    updateRunMaxSwarmSize();
    playRecruitSound();

    // Floating notification for recruitment
    addFloatingText("RECRUITED: " + member.name + " · " + energyDefinition.energyLabel.toUpperCase(), playerPosRef.current.x, playerPosRef.current.y - 25, member.color);

    // Heavy screen shake and massive physical feedback
    screenShakeRef.current = 15;

    // Sparkles of the exact affinity color
    triggerExplosion(
      particlesRef.current,
      getQualityConfig(stats.qualityPreset).maxParticles,
      ParticleType.SWARM_RECRUIT,
      playerPosRef.current.x,
      playerPosRef.current.y,
      color,
      25,
      3.5
    );

    postDialogue("COMPANION", COMPANION.joined(energyDefinition.displayName));

    // A full meter may have been waiting for this exact third compatible source.
    tryTriggerAffinityFusion();
  };

  // --- SYSTEM SHOP UPGRADES ---
  const handleBuyUpgrade = (upgradeId: string) => {
    const costTable: Record<string, number> = {
      hydrogen_deflector: 15,
      quantum_core: 25,
      fusion_resonator: 40,
      nano_catalyst: 20,
      mitosis_relic: 60
    };

    const currentLevel = upgradesLevel[upgradeId] || 0;
    const baseCost = costTable[upgradeId] || 15;
    const actualCost = Math.round(baseCost * (1 + currentLevel * 0.5));

    if (nanoCreditsRef.current >= actualCost) {
      nanoCreditsRef.current -= actualCost;
      setNanoCredits(nanoCreditsRef.current);

      const nextLevels = {
        ...upgradesLevel,
        [upgradeId]: currentLevel + 1
      };
      setUpgradesLevel(nextLevels);

      // Save to disk
      const fresh = loadGameStats();
      const memories = Object.entries(nextLevels).map(([k, v]) => `${k}:${v}`);
      const updated: GameStats = {
        ...fresh,
        totalNanoCredits: nanoCreditsRef.current,
        gameMemories: memories
      };
      saveGameStats(updated);
      setStats(updated);

      // Apply immediate buffs
      if (upgradeId === "hydrogen_deflector") {
        shieldRef.current = Math.min(
          SHIELD_MAX + nextLevels.hydrogen_deflector * 15,
          shieldRef.current + 15
        );
      }

      triggerExplosion(
        particlesRef.current,
        getQualityConfig(stats.qualityPreset).maxParticles,
        ParticleType.FORMATION_CHANGE,
        playerPosRef.current.x,
        playerPosRef.current.y,
        "#fbbf24",
        15
      );

      postDialogue("COMPANION", COMPANION.installed());
    }
  };

  // --- CORE GAME OVER TRIGGER ---
  const triggerGameOver = (won: boolean) => {
    architectEncounterSlotRef.current = revokeBlackoutArchitectDormantEncounter();
    clearArchitectQaDiagnostic();
    architectEngineIdentityOwnerRef.current?.invalidateRun();
    const scoreAttackAttemptActive =
      scoreAttackActivationRef.current !== null;
    loopActiveRef.current = false;
    endPact();
    keepCreatures(creaturesRef.current);
    setIsPhotoMode(false);
    setPhotoHintVisible(false);
    setIsGameOver(true);
    setVictory(won);
    stopBgm();
    const trip = expeditionRef.current;
    if (trip) {
      bankCargo(settleExpedition(trip, won ? "COMPLETE" : "LOST"));
      if (won && !dailyRef.current) setTrophies(fellQuarry(trip.quarry, dayKey(new Date())).trophies.length);
    }
    const cameHome = trip?.outcome === "RETURNED";
    const realm = realmRef.current;
    if (realm) setRealmRecord(saveRealmRun(realm, won, timeElapsedRef.current));
    const climb = summitRef.current;
    if (climb) {
      if (!won) climb.outcome = "FALLEN";
      setSummitRecord(saveSummitRun(climb, timeElapsedRef.current));
    }

    runEndTimeRef.current = Date.now();
    if (bossActiveRef.current && bossSessionEndTimeRef.current === 0) {
      bossSessionEndTimeRef.current = Date.now();
    }

    if (cameHome) {
      playVictorySound();
      postDialogue("COMPANION", say("De vuelta en casa, con toda la carga.", "Back home with the whole cargo."));
    } else if (won) {
      playVictorySound();
      postDialogue("COMPANION", climb ? COMPANION.summitTop() : realm ? COMPANION.realmWon(realm.id) : trip ? COMPANION.huntWon(trip.quarry.name) : COMPANION.won());
    } else {
      playGameOverSound();
      postDialogue("COMPANION", COMPANION.lost());
    }

    if (scoreAttackAttemptActive) {
      scoreAttackActivationRef.current = null;
      return;
    }

    setScore(scoreRef.current);
    if (dailyRef.current) {
      const { record, improved } = saveDailyRun(dailyRef.current.key, scoreRef.current);
      setDailyResult({ ...record, improved });
    }
    setRunStory(composeRunStory(won));
    if (!labRef.current) {
      // ES-25B: what happened, told once by the engine; the Nexus only repeats it.
      const book = loadNexus(), scene = currentScene();
      const { voyage, crew } = closeVoyage(voyageRef.current, memoryRef.current, swarmRef.current, {
        n: book.voyages + 1,
        mode: climb ? "SUMMIT" : realm ? realm.id : dailyRef.current ? "DAILY" : trip ? "EXPEDITION"
          : runtimeProgressionRef.current.mode === "INFINITE" ? "INFINITE" : worldRouteRunActiveRef.current ? "WORLD" : "CAMPAIGN",
        world: scene === "ASTERIA" || scene === "FERRUM" || scene === "PYRA" ? scene : null,
        outcome: cameHome ? "HOME" : won ? "WON" : "LOST", sector: lastSectorFought(),
        missions: missionTallyRef.current, record: scoreRef.current > (statsRef.current?.highScore ?? 0),
        gone: stolenOrbiRef.current.map(({ energyId }) => energyId),
      }, (trait) => TRAITS[trait].deed);
      comeHome(book, voyage, crew);
      saveNexus(book);
      setHomecoming(crew);
    }
    if (!won && !cameHome && !dailyRef.current && !climb && !realm) {
      const lost = [...swarmRef.current,
        ...enemiesRef.current.flatMap((enemy) => enemy.thief?.captive ?? [])];
      const record = createEchoRecord(lost, (getFormationMostUsed() as FormationType) in FORMATIONS
        ? getFormationMostUsed() as FormationType : activeFormationRef.current,
        currentWaveRef.current, scoreRef.current);
      if (record) {
        saveEchoRecord(record);
        setEchoSector(echoSectorFor(record, runtimeProgressionRef.current.mode === "INFINITE"));
      }
    }

    // Persist scores
    // The Summit has its own record: reaching it does not finish the Campaign.
    // ES-28: neither does a world with rules of its own.
    if (realm) commitStats(false, scoreRef.current);
    else commitStats(won && !climb, scoreRef.current);
  };

  /** Scenery and natives of the world this Infinite sector belongs to. */
  const enterInfiniteWorld = (sector: number) => {
    if (sector >= 59) prewarmForgedArt(["duels"]);
    if (scoreAttackActivationRef.current) return;
    const universe = reachUniverse(sector), ahead = journeyRef.current && universeAt(journeyRef.current, sector + 2);
    const world = universe ? worldIn(universe, sector) : getInfiniteWorld(sector);
    if (ahead) prewarmForgedArt([ahead.sky, "planets"]);
    // Two sectors per world: the next one loads while this one is played.
    for (const next of [world, ahead ? worldIn(ahead, sector + 2) : getInfiniteWorld(sector + 2)]) {
      prewarmWorldArt(next !== "RIFT", next, tallView);
    }
    arriveInWorld(world, `infinite-${sector}-${world.toLowerCase()}`);
  };

  /** ES-30: every ten sectors past the known worlds, somebody is the first to arrive somewhere. */
  const reachUniverse = (sector: number): Universe | null => {
    const journey = journeyRef.current;
    if (!journey) return null;
    const before = journey.universe, next = universeAt(journey, sector);
    if (before && before.code !== next?.code) {
      saveLandfall(before.code, UNIVERSE_SPAN);
      bankCargo(CROSSING_CREDITS);
      tellPlay(say(`Cruzaste ${before.name}`, `You crossed ${before.name}`), say(`+${CROSSING_CREDITS} Nano Créditos. Sus coordenadas quedan en el Infinito`, `+${CROSSING_CREDITS} Nano Credits. Its coordinates stay in the Infinite`), before.color);
    }
    if (next) saveLandfall(next.code, depthIn(sector));
    if (next?.code === before?.code) return next;
    journey.universe = next;
    tuneScore(next?.song ?? null);
    if (!next) return null;
    journey.seen.push(next.code);
    prewarmForgedArt([next.sky, "planets"]);
    realmBannerMsRef.current = 5_200;
    setRealmBanner({
      over: journey.origin === next.code ? say(`Coordenadas ${next.code}`, `Coordinates ${next.code}`) : say(`Nace un universo · ${next.code}`, `A universe is born · ${next.code}`),
      title: next.name, text: `${next.law.name[language]}: ${next.law.rule[language].charAt(0).toLowerCase()}${next.law.rule[language].slice(1)}`, color: next.color,
    });
    playEnergyOverloadSound();
    syncSwarmMusic(true);
    return next;
  };

  /** The run goes on in another world: scenery, natives, law and boss. */
  const arriveInWorld = (world: ReturnType<typeof getInfiniteWorld>, routeKey: string) => {
    setJumps((count) => count + 1);
    const current = worldRouteRunActiveRef.current ? worldRouteThemeRef.current : "RIFT";
    if (world !== "RIFT") worldRouteThemeRef.current = world;
    worldRouteRunActiveRef.current = world !== "RIFT";
    if (isAsteria(worldRouteRunActiveRef.current, worldRouteThemeRef.current)) {
      preloadAsteriaPremiumWorld();
    }
    if (world === current) return;
    asteriaLiveCursorRef.current = createRouteCursor(routeKey);
    const { x, y } = playerPosRef.current;
    const name = INFINITE_WORLD_NAMES[world][language === "es" ? "es" : "en"];
    pushShockwave(shockwavesRef.current, x, y, "#c4b5fd", 420, 1100, 12);
    addFloatingText(name, x, y - 58, "#ddd6fe");
    postDialogue("COMPANION", language === "es"
      ? `Cruzando a ${name}. Sus criaturas ya saben que estamos aquí.`
      : `Crossing into ${name}. Its creatures already know we are here.`);
  };

  /** Cargo that is home stays home, even if the app closes right now. */
  const bankCargo = (credits: number) => {
    if (credits <= 0) return;
    nanoCreditsRef.current += credits;
    runNanoCreditsEarnedRef.current += credits;
    setNanoCredits(nanoCreditsRef.current);
    updateStatsAndSave({ ...loadGameStats(), totalNanoCredits: nanoCreditsRef.current });
  };

  /** The stop is behind: its cargo goes to the hold and the map opens. */
  const closeExpeditionStop = (trip: ExpeditionState, sector: number) => {
    const mission = missionRef.current;
    const safe = unloadStop(trip, mission?.key === `C${sector}` && mission.outcome === "DONE");
    bankCargo(safe);
    refreshExpedition((version) => version + 1);
  };

  // --- THE WAY UP (ES-24B) ---
  /** Turning the phone never breaks a fight: the arena takes the new shape when the next sector begins. */
  const turnWorld = () => {
    const width = WORLD_WIDTH, height = WORLD_HEIGHT;
    if (!shapeWorld(tallView && !labRef.current)) return;
    const move = (thing: { x: number; y: number }) => {
      thing.x = Math.max(24, Math.min(WORLD_WIDTH - 24, thing.x / width * WORLD_WIDTH));
      thing.y = Math.max(24, Math.min(WORLD_HEIGHT - 24, thing.y / height * WORLD_HEIGHT));
    };
    const { x, y } = playerPosRef.current;
    move(playerPosRef.current);
    const dx = playerPosRef.current.x - x, dy = playerPosRef.current.y - y;
    // The swarm keeps its place around ENERGY; the rest keeps its place in the arena.
    for (const member of swarmRef.current) {
      member.x += dx; member.y += dy;
      member.targetX += dx; member.targetY += dy;
    }
    pointerRef.current = { ...playerPosRef.current };
    clickToMoveTargetRef.current = null;
    for (const thing of [...enemiesRef.current, ...resourcesRef.current]) move(thing);
    projectilesRef.current = [];
    trailPointsRef.current = [];
    spaceRef.current = createLivingSpace();
    worldLawRef.current = createWorldLaw("NONE", 1);
    const camera = cameraStateRef.current;
    camera.cameraX += dx;
    camera.cameraY += dy;
  };
  const ascentPlace = (): AscentPlace => universeNow() ? universeNow()!.ascent : !worldRouteRunActiveRef.current ? activeBiome
    : isFerrum(true, worldRouteThemeRef.current) ? "FERRUM" : isPyra(true, worldRouteThemeRef.current) ? "PYRA" : "ASTERIA";
  const updateAscent = (delta: number) => {
    if (!isTallWorld()) return;
    if (realmRef.current) return;
    const goal: AscentGoal = bossActiveRef.current ? (bossIntroTimeRef.current !== null ? "ENTRANCE" : "DUEL")
      : bossDefeatedSequenceActiveRef.current ? "DUEL" : waveActiveRef.current ? "CRUISE" : "TRAVEL";
    const down = stepAscent(ascentRef.current, goal, delta);
    if (bossActiveRef.current) return;
    driftWorldLaw(worldLawRef.current, down);
    for (const resource of resourcesRef.current) resource.y = driftLoot(resource.y, playerPosRef.current.y, down);
  };

  // --- THE HUNT (ES-23C) ---
  const quarryOnMap = () => { const trip = expeditionRef.current; return trip && bossActiveRef.current ? trip.quarry : null; };
  const meetQuarry = (trip: ExpeditionState) => {
    const stop = trip.path.length;
    huntRef.current = createMeeting(stop, trip.quarry);
    trip.met.push(huntRef.current);
    // The sector itself is already won: when it runs away, the stop closes.
    waveTimeRemainingRef.current = 0;
    waveBudgetSpawnedRef.current = Number.MAX_SAFE_INTEGER;
    bossContractRef.current = null;
    bossBreakRef.current = createBossBreakState();
    playBossChargeSound();
    spawnBoss();
  };
  /** Its wounds are written down as they happen. */
  const woundQuarry = (broken: number) => {
    const quarry = quarryOnMap();
    if (!quarry || broken <= quarry.broken) return;
    quarry.broken = broken;
    if (!dailyRef.current) keepWounds(quarry);
  };
  const updateHunt = (delta: number) => {
    const meeting = huntRef.current, boss = bossRef.current, trip = expeditionRef.current;
    if (!meeting || !boss || !trip) return;
    const { quarry } = trip;
    if (stepMeeting(meeting, boss.health / boss.maxHealth, bossIntroTimeRef.current === null, delta)) {
      const { x, y } = playerPosRef.current, gap = Math.hypot(boss.x - x, boss.y - y) || 1;
      boss.vx = (boss.x - x) / gap;
      boss.vy = Math.min(-0.35, (boss.y - y) / gap);
      bossCurrentAttackRef.current = null;
      bossAttackTelegraphRef.current = 0;
      setBossAttackName(null);
      hazardZonesRef.current = [];
      shieldNodesRef.current = [];
      compactArrayInPlace(projectilesRef.current, (shot) => shot.fromPlayer);
      enemiesRef.current = enemiesRef.current.filter((enemy) => enemy === boss);
      setHuntSeconds(0);
      setBossTransitionName(null);
      setIsCoreExposed(false);
      // What it was about to throw goes with it.
      if (boss.archonAttack) boss.archonAttack = createThresholdArchonAttack();
      if (boss.omegaAttack) boss.omegaAttack = createOmegaFoundryAttack();
      if (boss.solfernaxAttack) boss.solfernaxAttack = createSolfernaxAttack();
      const torn = quarry.broken - meeting.before;
      trip.cargo += torn * PIECE_CARGO;
      quarry.escapes += 1;
      if (!dailyRef.current) keepWounds(quarry);
      playBossPulseSound();
      pushShockwave(shockwavesRef.current, boss.x, boss.y, "#ffd166", 380, 900, 14);
      if (torn > 0) addFloatingText(language === "es" ? `+${torn * PIECE_CARGO} DE CARGA` : `+${torn * PIECE_CARGO} CARGO`, x, y - 52, "#86efac");
      postDialogue("COMPANION", COMPANION.huntFled(quarry.name, torn));
      return;
    }
    if (meeting.fleeMs < 0) { setHuntSeconds(Math.max(1, Math.ceil((HUNT_MS - meeting.ageMs) / 1000))); return; }
    const pace = 2 + (meeting.fleeMs / FLEE_MS) ** 2 * 26, frames = delta / 16.6;
    boss.x += boss.vx * pace * frames;
    boss.y += boss.vy * pace * frames;
    if (meeting.fleeMs < FLEE_MS) return;
    pushShockwave(shockwavesRef.current, boss.x, boss.y, "#ffffff", 260, 520, 10);
    huntRef.current = null;
    setHuntSeconds(null);
    clearDuel();
    bossBreakRef.current = createBossBreakState();
    startBgm("EXPLORATION");
  };

  /** Going home from the map happens before the next sector is fought. */
  const lastSectorFought = () => summitRef.current ? summitRef.current.beaten : realmRef.current ? realmSteps(realmRef.current) : currentWaveRef.current -
    (expeditionRef.current?.outcome === "RETURNED" ? 1 : 0);

  const travelTo = (lane: number) => {
    const trip = expeditionRef.current;
    const falling = trip && doomedNode(trip);
    const node = trip && chooseNode(trip, lane);
    if (!trip || !node) return;
    const { x, y } = playerPosRef.current;
    const offer = PORTAL_OFFERS[node.route];
    prewarmWorldArt(true, node.world, tallView);
    arriveInWorld(node.world, `expedition-${trip.seed}-${node.stop}`);
    if (falling) {
      postDialogue("COMPANION", COMPANION.worldEaten(
        INFINITE_WORLD_NAMES[falling.world][language === "es" ? "es" : "en"], trip.eaten.length));
    }
    routeRef.current = { kind: node.route, sector: currentWaveRef.current, hordeMs: 0 };
    if (node.route === "CALM") restoreShield(40);
    if (!node.boss) addFloatingText(offer.name[language], x, y - 34, offer.color);
    playEnergyOverloadSound();
    touch("GAIN");
    // Choosing was the rest: straight to the fight.
    waveBreakTimerRef.current = 2_200;
    setWaveBreakTimeLeft(3);
    lastTimeRef.current = performance.now();
    refreshExpedition((version) => version + 1);
  };

  /** ES-21A: part of the cargo goes overboard, and the Devourer after it. */
  const defendFromMap = () => {
    const trip = expeditionRef.current;
    if (!trip || defendWorld(trip) === 0) return;
    playOrbiConvergenceSound("FIRE");
    touch("IMPACT");
    refreshExpedition((version) => version + 1);
  };

  const completeExpedition = () => triggerGameOver(true);

  const returnFromExpedition = () => {
    const trip = expeditionRef.current;
    if (!trip) return;
    bankCargo(settleExpedition(trip, "RETURNED"));
    triggerGameOver(false);
  };

  /** The nine energies, already grown, for the modes that start late. */
  const gatherVeterans = () => {
    swarmRef.current = [];
    gaiaEvolutionRef.current = createGaiaEvolutionState();
    gaiaMemberRef.current = null;
    swarmDoctrineRef.current = createSwarmDoctrineState();
    for (const energyId of ORBI_COLLECTIBLE_ENERGY_IDS) {
      addSwarmMember(undefined, undefined, energyId);
      addSwarmMember(undefined, undefined, energyId, DIRECT_INFINITE_CORES);
    }
    floatingTextsRef.current = [];
    gaiaMomentMsRef.current = 0;
  };

  /** Direct Infinite: a veteran swarm and two upgrades, no campaign replay. */
  const beginDirectInfiniteRun = () => {
    const coordinates = coordinatesRef.current;
    journeyRef.current = createJourney(`orbi-run-${runStartTimeRef.current}`, coordinates);
    // Whoever comes with a link may never have played: the first night waits for their first Campaign.
    firstNightRef.current = null;
    // The same coordinates bring the same waves, too.
    const runtime = createInfiniteRuntimeState(createInfiniteSession(coordinates ? `orbi-universe-${coordinates}` :
      `orbi-run-${runStartTimeRef.current}`, NEUTRAL_INFINITE_RUN_CONTEXT));
    runtimeProgressionRef.current = runtime;
    currentWaveRef.current = getRuntimeSector(runtime);
    setCurrentWave(currentWaveRef.current);
    gatherVeterans();
    pendingUpgradePicksRef.current = DIRECT_INFINITE_UPGRADES;
    worldRouteRunActiveRef.current = false;
    enterInfiniteWorld(currentWaveRef.current);
    persistInfiniteReach(currentWaveRef.current, getRuntimeWaveNumber(runtime));
  };

  // --- WORLDS WITH RULES OF THEIR OWN (ES-28) ---
  const startRealmGame = (id: RealmId) => {
    directInfiniteStartRef.current = false;
    void startGameWithMode("CAMPAIGN", false, false, false, false, null, id);
  };
  const realmArena = () => ({ width: WORLD_WIDTH, height: WORLD_HEIGHT });
  const announceRealm = (over: string, title: string, text: string) => {
    if (!realmRef.current) return;
    realmBannerMsRef.current = 4_600;
    setRealmBanner({ over, title, text, color: REALMS[realmRef.current.id].color });
  };
  /** How strong the enemies are; the realm decides who comes and when. */
  const realmStrength = (sector: number) => {
    currentWaveRef.current = sector;
    runtimeProgressionRef.current = createCampaignRuntimeState(sector);
    setCurrentWave(sector);
  };
  const beginRealmRun = (run: RealmRun) => {
    realmStrength(3);
    firstNightRef.current = null;
    missionRef.current = null;
    swarmRef.current = [];
    for (const energyId of REALM_CREW) addSwarmMember(undefined, undefined, energyId, run.id === "NULA" ? 2 : 1);
    floatingTextsRef.current = [];
    waveActiveRef.current = true;
    waveTimeRemainingRef.current = 0;
    setIsWaveBreak(false);
    setWaveIntroConfig(null);
    realmGatheredRef.current = 0;
    if (run.id === "NULA") enterNula(run.nula, 1);
    else if (run.id === "MAREA") enterSea(run.tide, 1);
    else if (run.id === "SIMBIA") {
      // The body is as large as the arena, and only now is it known whether it stands or lies.
      run.symbia = createSymbia(run.symbia.seed, realmArena());
      Object.assign(playerPosRef.current, { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 + 170 });
      announceRealm("SIMBIA", say("El cuerpo dormido", "The sleeping body"), REALMS.SIMBIA.rule[language]);
    } else {
      Object.assign(run.night.core, { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 });
      Object.assign(playerPosRef.current, { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 + 190 });
      announceRealm(say("Primer día", "First day"), REALMS.NIGHT.name[language], REALMS.NIGHT.rule[language]);
    }
  };

  /** ES-28A: a body without eyes. Only NULA moves it. */
  const createBlind = ({ kind, x, y, ear, hollow }: NulaBirth): Enemy => {
    const { health, size, color } = BLIND_BODIES[kind], life = health * getCurrentCombatPressure().enemyHealthMultiplier;
    return {
      id: `${kind.toLowerCase()}_${Math.random().toString(36).slice(2)}`, type: EnemyType[kind], x, y, vx: 1, vy: 0, health: life, maxHealth: life,
      speed: 0, size, color, shootCooldown: 999_999, pulseCooldown: 999_999, contactDamageCooldown: 0, isDead: false, isBoss: false, flashTicks: 0, ear, hollow,
    };
  };
  const enterNula = (nula: NulaState, stage: number) => {
    const { hushed } = nula;
    enemiesRef.current = enterNulaStage(nula, stage, playerPosRef.current, realmArena()).map(createBlind);
    projectilesRef.current = [];
    nula.hushed = hushed;
    const { name, text } = NULA_SECTORS[stage - 1];
    announceRealm(say(`NULA · sector ${stage} de ${NULA_STAGES}`, `NULA · sector ${stage} of ${NULA_STAGES}`), name[language], text[language]);
    syncSwarmMusic();
  };
  const toggleHush = (nula: NulaState): boolean => {
    if (!isPlaying || isGameOver || isPausedRef.current || isPhotoMode || isUpgradeSelectionOpenRef.current) return false;
    nula.hushed = !nula.hushed;
    playClickSound();
    touch("GAIN");
    if (nula.hushed) feelTogether(feelingsRef.current, "SCARED", timeElapsedRef.current, 500);
    syncSwarmMusic();
    refreshRealm((version) => version + 1);
    return true;
  };
  const singerAt = (id: string) => {
    const singer = realmRef.current?.id === "NULA" ? realmRef.current.nula.singer : null;
    return singer?.id === id ? singer : null;
  };
  /** Whoever is nearest goes there and sings. It comes back by itself. */
  const singHere = (nula: NulaState, x: number, y: number) => {
    const member = swarmRef.current.filter(({ energyId }) => energyId && energyId !== "GAIA").sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    const px = Math.max(30, Math.min(WORLD_WIDTH - 30, x)), py = Math.max(30, Math.min(WORLD_HEIGHT - 30, y));
    if (!member?.energyId || !sing(nula, member.id, member.energyId, px, py)) {
      addFloatingText(say("Está recuperando la voz", "It is catching its breath"), px, py - 26, "#fca5a5");
      return;
    }
    signalRef.current.mark = null;
    signalRef.current.crew = [];
    nulaHintsRef.current.add("SONG");
    const { color } = getCollectibleEnergyDefinition(member.energyId);
    pushShockwave(shockwavesRef.current, px, py, color, 90, 420, 5);
    addFloatingText(say(`${member.energyId} canta`, `${member.energyId} sings`), px, py - 54, color);
    playCrystalSound();
    touch("GAIN");
  };
  /** Each lesson once, when it is about to be needed. */
  const teachNula = (nula: NulaState) => {
    const told = nulaHintsRef.current, tap = viewportProfile.touchControlsRecommended;
    if (playNoticeRef.current || realmBannerMsRef.current > 0) return;
    if (!told.has("HUSH") && nula.ageMs > 1_200) {
      told.add("HUSH");
      tellPlay(say("Calla a tu enjambre", "Hush your swarm"), tap ? say("Con el botón Callar nadie te oye", "With the Hush button nobody hears you") : say("Con V nadie te oye; con V vuelve a disparar", "V: nobody hears you; V again: it fires"), "#7ff3e6");
    } else if (!told.has("VOICE") && told.has("HUSH") && nula.stage < NULA_STAGES) {
      told.add("VOICE");
      tellPlay(say("Libera las voces", "Free the voices"), say("Quédate junto a cada flor de hueso hasta que se abra", "Stay by each flower of bone until it opens"), "#ffd166");
    } else if (!told.has("SONG") && nula.stage >= 2 && nula.ageMs > 1_500) {
      told.add("SONG");
      tellPlay(say("Un ORBI puede distraerlos", "An ORBI can draw them away"), say("Mantén pulsado un punto: cantará allí y todos irán a buscarlo", "Hold a point: it will sing there and everybody will look for it"), "#ffd166");
    } else if (!told.has("BELL") && nula.stage === NULA_STAGES) {
      told.add("BELL");
      tellPlay(say("Haz que choque con las campanas", "Make it run into the bells"), say("Corre hacia el último ruido: canta o dispara junto a una campana", "It runs at the last sound: sing or fire next to a bell"), "#7ff3e6");
    }
  };
  const updateNula = (run: Extract<RealmRun, { id: "NULA" }>, delta: number) => {
    const { nula } = run, step = stepNula(nula, { deltaMs: delta, pilot: playerPosRef.current, foes: enemiesRef.current, arena: realmArena() });
    teachNula(nula);
    if (step.freed) {
      const { x, y } = step.freed;
      playVictorySound();
      touch("GAIN");
      scoreRef.current += 400;
      restoreShield(12);
      pushShockwave(shockwavesRef.current, x, y, "#ffd166", 260, 620, 9);
      addFloatingText(say("Una voz vuelve a sonar", "A voice sounds again"), x, y - 62, "#ffd166");
      refreshRealm((version) => version + 1);
    }
    if (step.opened) {
      playEnergyOverloadSound();
      tellPlay(say("La salida se abrió", "The way out is open"), say("Sigue la luz dorada", "Follow the golden light"), "#ffd166");
    }
    if (step.startled > 0) playDisruptorChargeSound();
    if (step.returned) {
      pushShockwave(shockwavesRef.current, step.returned.x, step.returned.y, "#fef3c7", 70, 360, 4);
      playRecruitSound();
    }
    if (step.aimed) playBossChargeSound();
    if (step.crashed) {
      const { foe, gong } = step.crashed;
      // It reels already, and then everything hurts it twice.
      pushSwarmImpact("bell", foe, foe.maxHealth * CRASH_SHARE / hollowDamage(foe.hollow!), "#dffcf8");
      pushShockwave(shockwavesRef.current, gong.x, gong.y, "#dffcf8", 380, 900, 13);
      screenShakeRef.current = Math.max(screenShakeRef.current, 14);
      playHeavyImpactSound();
      playBossShardsSound();
      touch("TRIUMPH");
      addFloatingText(say("¡Choca! Dispárale ahora", "It crashed! Fire now"), foe.x, foe.y - 92, "#8affc1");
      refreshRealm((version) => version + 1);
    }
    if (nula.stage === NULA_STAGES && run.endMs < 0 && !enemiesRef.current.some(({ hollow, isDead }) => hollow && !isDead)) {
      nula.wonMs = 0;
      nula.hushed = false;
      run.endMs = 0;
      enemiesRef.current = [];
      projectilesRef.current = [];
      playEnergyOverloadSound();
      syncSwarmMusic();
      pushShockwave(shockwavesRef.current, playerPosRef.current.x, playerPosRef.current.y, "#ffd166", 900, 900, 18);
      return;
    }
    if (!step.left) return;
    const quiet = nula.quiet;
    bankCargo(quiet ? 45 : 20);
    restoreShield(40);
    if (quiet) tellPlay(say("Ni un solo ruido", "Not a single sound"), say("Cruzaste el sector sin disparar: +45 Nano Créditos", "You crossed the sector without a shot: +45 Nano Credits"), "#7ff3e6");
    pushShockwave(shockwavesRef.current, playerPosRef.current.x, playerPosRef.current.y, "#ffd166", 420, 800, 12);
    enterNula(nula, nula.stage + 1);
    triggerUpgradeSelection();
  };

  const placeNightFoe = (type: EnemyType, x: number, y: number) => {
    const before = enemiesRef.current.length;
    spawnEnemy(type);
    const placed = enemiesRef.current[before];
    if (placed) Object.assign(placed, { x, y, enemyFormation: undefined });
  };
  const updateNight = (run: Extract<RealmRun, { id: "NIGHT" }>, delta: number) => {
    const { night } = run, { core } = night, gathered = runResourcesCollectedRef.current;
    if (gathered > realmGatheredRef.current && night.phase !== "NIGHT") gather(night, gathered - realmGatheredRef.current);
    realmGatheredRef.current = gathered;
    const step = stepNight(night, {
      deltaMs: delta, pilot: playerPosRef.current, foes: enemiesRef.current, arena: realmArena(), room: MAX_ENEMIES - enemiesRef.current.length - 6 });
    for (const { kind, x, y } of step.gifts) spawnResource(x, y, kind);
    for (const { kind, x, y } of step.sends) placeNightFoe(EnemyType[kind], x, y);
    if (step.bites.length > 0 && night.charge <= 0) {
      playDamageSound();
      screenShakeRef.current = Math.max(screenShakeRef.current, 4);
    }
    for (const foe of step.burnt) pushSwarmImpact("dawn", foe, foe.maxHealth * 20, "#ffd98a");
    if (step.began === "DUSK") {
      playBossArrivalSound();
      announceRealm(say(`Noche ${night.night} de ${NIGHTS}`, `Night ${night.night} of ${NIGHTS}`), say("El planeta tapa el sol", "The planet covers the sun"),
        say("Quédate cerca de la central: tu luz y tus ORBI de guardia son lo único que queda.", "Stay near the station: your light and your ORBI on guard are all that is left."));
    }
    if (step.began === "NIGHT") syncSwarmMusic(true);
    if (step.began === "DAWN") {
      playVictorySound();
      touch("TRIUMPH");
      pushShockwave(shockwavesRef.current, core.x, core.y, "#ffe2a0", 1_100, 900, 20);
      scoreRef.current += 1_500 * night.night;
      bankCargo(25 + night.night * 10);
      restoreShield(50);
      if (night.night < NIGHTS) announceRealm(say("Amanece", "Dawn"), say("La luz quema lo que quedaba", "The light burns what was left"), say("La central se repara. Reúne energía otra vez.", "The station repairs itself. Gather energy again."));
    }
    if (step.began === "DAY") {
      realmStrength(3 + (night.night - 1) * 2);
      syncSwarmMusic(true);
      triggerUpgradeSelection();
    }
    if (!nightHintsRef.current.has("GUARD") && night.phase === "DAY" && night.ageMs > 12_000 && !playNoticeRef.current && swarmRef.current.length >= 5) {
      nightHintsRef.current.add("GUARD");
      tellPlay(say("Deja ORBI de guardia", "Leave ORBI on guard"), say(`Mantén pulsado un punto cerca de la central. Caben ${NIGHT_POSTS}`, `Hold a point near the station. There is room for ${NIGHT_POSTS}`), "#ffcf5c");
    }
    if (night.outcome === "HOLDING" || run.endMs >= 0) return;
    run.endMs = 0;
    if (night.outcome === "LOST") {
      triggerExplosion(particlesRef.current, getQualityConfig(stats.qualityPreset).maxParticles, ParticleType.ENEMY_DESTROYED, core.x, core.y, "#ffb648", 40, 4);
      pushShockwave(shockwavesRef.current, core.x, core.y, "#ff8a4a", 900, 900, 20);
      screenShakeRef.current = Math.max(screenShakeRef.current, 22);
      playEnemyExplodeSound(true);
    }
  };
  // ES-29: whoever lives in MAREA and in SIMBIA is moved by its world; the engine does the rest.
  const addWild = ({ kind, x, y, wild, health = 1 }: WildBirth<keyof typeof WILD_BODIES>): Enemy => {
    const { health: whole, size, color } = WILD_BODIES[kind], life = whole * getCurrentCombatPressure().enemyHealthMultiplier;
    const one: Enemy = {
      id: `${kind.toLowerCase()}_${Math.random().toString(36).slice(2)}`, type: EnemyType[kind], x, y, vx: 1, vy: 0, health: life * health, maxHealth: life,
      speed: 0, size, color, shootCooldown: 999_999, pulseCooldown: 999_999, contactDamageCooldown: 0, isDead: false, isBoss: false, flashTicks: 0, wild,
    };
    enemiesRef.current.push(one);
    return one;
  };
  /** They leave the fight without falling: the sea covered them, or somebody is healing them. */
  const withdraw = (gone: readonly Enemy[]) => { if (gone.length > 0) compactArrayInPlace(enemiesRef.current, (enemy) => !gone.includes(enemy)); };
  const strikeGround = (kind: "VENT" | "SPLASH" | "SPORE", x: number, y: number, r: number, playerDamage: number) => {
    const fire = kind === "VENT";
    groundStrikesRef.current.push({ kind, x, y, halfWidth: r, halfHeight: r, damage: fire ? 42 : 0, healthShare: fire ? 0.12 : 0, playerDamage });
  };
  const enterSea = (tide: TideState, stage: number) => {
    realmStrength(2 + stage);
    enemiesRef.current = [];
    projectilesRef.current = [];
    compactArrayInPlace(resourcesRef.current, ({ type }) => type === "ORBI");
    recallGuards();
    for (const birth of enterTideStage(tide, stage, playerPosRef.current, realmArena())) addWild(birth);
    quenchFire(spaceRef.current);
    const { name, text } = TIDE_SEAS[stage - 1];
    announceRealm(say(`MAREA · ${stage} de ${TIDE_STAGES}`, `MAREA · ${stage} of ${TIDE_STAGES}`), name[language], text[language]);
  };
  /** The sea slows and carries whoever crosses it. A Dash goes over the water. */
  const swimTide = (delta: number, movedX: number, movedY: number, dashing: boolean) => {
    const run = realmRef.current, pilot = playerPosRef.current;
    if (run?.id !== "MAREA") return;
    const pull = seaPull(run.tide, pilot, { x: movedX, y: movedY }, dashing, delta);
    pilot.x = Math.max(16, Math.min(WORLD_WIDTH - 16, pilot.x + pull.x));
    pilot.y = Math.max(16, Math.min(WORLD_HEIGHT - 16, pilot.y + pull.y));
  };
  const teachTide = (tide: TideState) => {
    const told = realmHintsRef.current;
    if (playNoticeRef.current || realmBannerMsRef.current > 0) return;
    if (!told.has("WRECK") && tide.phase === "LOW" && tide.ageMs > 5_500 && tide.stage === 1) {
      told.add("WRECK");
      tellPlay(say("La marea baja descubre botín", "Low tide uncovers loot"), say("Acércate a una cápsula y se abre. Cuidado con las grietas de fuego", "Fly up to a capsule and it opens. Beware of the cracks of fire"), "#ffd98a");
    } else if (!told.has("SWIM") && isSwimming(tide, playerPosRef.current)) {
      told.add("SWIM");
      tellPlay(say("El mar te frena y te arrastra", "The sea slows and drags you"), say("Sigue la flecha dorada hasta una isla. El Dash pasa por encima del agua", "Follow the golden arrow to an island. The Dash goes over the water"), "#63d2ff");
    }
  };
  const updateTide = (run: Extract<RealmRun, { id: "MAREA" }>, delta: number) => {
    const { tide } = run, pilot = playerPosRef.current;
    const step = stepTide(tide, { deltaMs: delta, pilot, foes: enemiesRef.current, arena: realmArena(), room: MAX_ENEMIES - enemiesRef.current.length - 4 });
    withdraw(step.sunk);
    for (const birth of step.births) { const one = addWild(birth); if (birth.wild.link !== undefined) tide.nests[birth.wild.link].foe = one.id; }
    for (const { kind, x, y, r } of step.strikes) strikeGround(kind === "FIRE" ? "VENT" : "SPLASH", x, y, r, kind === "FIRE" ? 14 : 18);
    teachTide(tide);
    if (step.began === "RISING") { playBossChargeSound(); addFloatingText(say("Sube la marea", "The tide is rising"), pilot.x, pilot.y - 62, "#63d2ff"); }
    if (step.began === "HIGH") { quenchFire(spaceRef.current); playShieldDeflectSound(); }
    if (step.began === "LOW") addFloatingText(say("El fondo queda al descubierto", "The bed is in the open"), pilot.x, pilot.y - 62, "#ffd98a");
    if (step.aimed?.type === EnemyType.TIDE_UNDERTOW) playBossChargeSound();
    if (step.grounded) {
      playHeavyImpactSound();
      screenShakeRef.current = Math.max(screenShakeRef.current, 12);
      pushShockwave(shockwavesRef.current, step.grounded.x, step.grounded.y, "#bfeaff", 320, 800, 12);
      addFloatingText(say("¡Varada! Dispárale ahora", "Aground! Fire now"), step.grounded.x, step.grounded.y - 96, "#8affc1");
    }
    if (step.called) {
      playBossArrivalSound();
      pushShockwave(shockwavesRef.current, step.called.x, step.called.y, "#63d2ff", 700, 900, 16);
      tellPlay(say("La Resaca llama al mar", "The Undertow calls the sea"), say("Busca una isla: la marea vuelve antes de tiempo", "Find an island: the tide is back before its time"), "#63d2ff");
    }
    if (step.opened) {
      const { x, y, loot } = step.opened;
      playCrystalSound();
      touch("GAIN");
      scoreRef.current += 250;
      pushShockwave(shockwavesRef.current, x, y, "#ffe08a", 150, 520, 7);
      if (loot === "ORBI") spawnResource(x, y - 34, "ORBI");
      else if (loot === "CRYSTALS") for (let piece = 0; piece < 6; piece += 1) spawnResource(x + Math.cos(piece) * 40, y + Math.sin(piece) * 40, "ENERGY");
      else if (loot === "SHIELD") restoreShield(35);
      else bankCargo(15);
      addFloatingText(loot === "ORBI" ? say("Un ORBI dormía dentro", "An ORBI was asleep inside") : loot === "CRYSTALS" ? say("Cristales", "Crystals") : loot === "SHIELD" ? say("+35 de escudo", "+35 shield") : say("+15 Nano Créditos", "+15 Nano Credits"), x, y - 52, "#ffe08a");
    }
    if (step.broken) {
      const left = tide.nests.filter(({ broken }) => !broken).length, { x, y } = step.broken;
      scoreRef.current += 600;
      restoreShield(10);
      playEnergyOverloadSound();
      pushShockwave(shockwavesRef.current, x, y, "#ff9f8a", 260, 620, 9);
      addFloatingText(left > 0 ? say(left === 1 ? "Queda 1 nido" : `Quedan ${left} nidos`, left === 1 ? "1 nest left" : `${left} nests left`) : say("El fondo está limpio", "The bed is clear"), x, y - 58, "#ff9f8a");
    }
    if (tide.stage === TIDE_STAGES && !enemiesRef.current.some(({ type, isDead }) => type === EnemyType.TIDE_UNDERTOW && !isDead)) {
      tide.wonMs = 0;
      closeRealm(run, "#63d2ff");
      return;
    }
    if (!step.cleared) return;
    bankCargo(25);
    restoreShield(40);
    scoreRef.current += 1_200;
    playVictorySound();
    touch("TRIUMPH");
    pushShockwave(shockwavesRef.current, pilot.x, pilot.y, "#bfeaff", 1_000, 900, 18);
    enterSea(tide, tide.stage + 1);
    triggerUpgradeSelection();
  };
  /** The last blow of MAREA or SIMBIA: everything stops, and the world has a moment to itself. */
  const closeRealm = (run: RealmRun, color: string) => {
    run.endMs = 0;
    enemiesRef.current = [];
    projectilesRef.current = [];
    recallGuards();
    playEnergyOverloadSound();
    touch("TRIUMPH");
    pushShockwave(shockwavesRef.current, playerPosRef.current.x, playerPosRef.current.y, color, 1_000, 950, 20);
  };
  const teachSymbia = (state: SymbiaState) => {
    const told = realmHintsRef.current, pilot = playerPosRef.current, tap = viewportProfile.touchControlsRecommended;
    if (playNoticeRef.current || realmBannerMsRef.current > 0) return;
    if (!told.has("HEAL") && state.hearts.some((heart) => heart.open && heart.state === "SICK" && Math.hypot(heart.x - pilot.x, heart.y - pilot.y) < 420)) {
      told.add("HEAL");
      tellPlay(say("¿Sanarlo o romperlo?", "Heal it or break it?"), say(`${tap ? "Mantén pulsado" : "Mantén el clic"} dentro del círculo: un ORBI se queda y lo sana. Sanar paga más`, `Hold ${tap ? "" : "the click "}inside the circle: an ORBI stays and heals it. Healing pays more`), "#ffe08a");
    } else if (!told.has("GNAW") && state.hearts.some(({ gnawed, mother }) => gnawed && !mother)) {
      told.add("GNAW");
      tellPlay(say("Lo están royendo", "They are gnawing at it"), say("Mientras haya alguien encima no sana. Llévate la pelea lejos: donde nadie pelea, todo crece", "It does not heal with somebody on it. Take the fight away: everything grows where nobody fights"), "#ff9f8a");
    }
  };
  const updateSymbia = (run: Extract<RealmRun, { id: "SIMBIA" }>, delta: number) => {
    const { symbia } = run, pilot = playerPosRef.current;
    const step = stepSymbia(symbia, {
      deltaMs: delta, pilot, foes: enemiesRef.current, arena: realmArena(), room: MAX_ENEMIES - enemiesRef.current.length - 4, guards: postsRef.current.posts, fallen: realmFallenRef.current,
    });
    realmFallenRef.current = [];
    withdraw(step.calmed);
    for (const birth of step.births) {
      if (!("wild" in birth)) { placeNightFoe(EnemyType[birth.kind], birth.x, birth.y); continue; }
      const one = addWild(birth);
      if (birth.wild.link !== undefined) symbia.hearts[birth.wild.link].foe = one.id;
      if (birth.kind === "SYMBIA_TIZON") symbia.tizon = one.id;
    }
    for (const { foe, damage } of step.bites) pushSwarmImpact("sprout", foe, damage * getCurrentCombatPressure().enemyHealthMultiplier, "#8ff0a4");
    for (const { x, y, r } of step.strikes) strikeGround("SPORE", x, y, r, 14);
    if (step.shield > 0) restoreShield(step.shield);
    if (step.aimed) playBossChargeSound();
    teachSymbia(symbia);
    if (step.opened) {
      playBossArrivalSound();
      announceRealm("SIMBIA", say("El Corazón Madre despierta", "The Mother Heart wakes up"), say("El Tizón creció dentro. Derríbalo y sánala, o rómpela y se irá con ella.", "The Blight grew inside it. Bring it down and heal her, or break her and it goes with her."));
    }
    const solution = step.healed ?? step.broken;
    if (solution) {
      const { x, y, mother } = solution, well = step.healed !== null;
      for (const post of recallNear(postsRef.current, solution, 170)) welcomeBack(post);
      scoreRef.current += (well ? 900 : 300) * (mother ? 4 : 1);
      bankCargo((well ? 35 : 8) * (mother ? 3 : 1));
      if (well) restoreShield(25);
      if (!mother) {
        for (let piece = 0; piece < (well ? 5 : 2); piece += 1) spawnResource(x + Math.cos(piece * 1.3) * 62, y + Math.sin(piece * 1.3) * 62, "ENERGY");
        if (well) spawnResource(x, y - 78, "ORBI");
      }
      if (well) { playVictorySound(); touch("TRIUMPH"); } else { playEnemyExplodeSound(true); screenShakeRef.current = Math.max(screenShakeRef.current, 12); }
      pushShockwave(shockwavesRef.current, x, y, well ? "#8ff0a4" : "#8d5bb0", well ? 420 : 300, 800, 12);
      addFloatingText(well ? say("Vuelve a latir", "It beats again") : say("Un corazón menos", "One heart less"), x, y - 92, well ? "#8ff0a4" : "#c9a2e8");
    }
    if (step.won) {
      const ending = symbiaEnding(symbia);
      bankCargo(ending === "BLOOM" ? 120 : ending === "SCAR" ? 45 : 10);
      scoreRef.current += ending === "BLOOM" ? 5_000 : ending === "SCAR" ? 2_000 : 500;
      closeRealm(run, ending === "SILENCE" ? "#8d5bb0" : "#8ff0a4");
      return;
    }
    // Every second heart, healed or broken, the swarm learns something.
    if (solution && solved(symbia) % 2 === 0 && solved(symbia) < HEARTS) {
      realmStrength(3 + solved(symbia) / 2);
      triggerUpgradeSelection();
    }
  };
  const updateRealm = (run: RealmRun, delta: number) => {
    if (realmBannerMsRef.current > 0 && (realmBannerMsRef.current -= delta) <= 0) setRealmBanner(null);
    if (run.endMs >= 0) {
      const rest = { deltaMs: delta, pilot: playerPosRef.current, foes: [], arena: realmArena() };
      if (run.id === "NULA") stepNula(run.nula, rest);
      else if (run.id === "MAREA") stepTide(run.tide, { ...rest, room: 0 });
      else if (run.id === "SIMBIA") stepSymbia(run.symbia, { ...rest, room: 0, guards: [], fallen: [] });
      if ((run.endMs += delta) > 2_400) triggerGameOver(realmWon(run));
      return;
    }
    if (run.id === "NULA") updateNula(run, delta);
    else if (run.id === "MAREA") updateTide(run, delta);
    else if (run.id === "SIMBIA") updateSymbia(run, delta);
    else updateNight(run, delta);
  };

  // --- THE SUMMIT OF THE BOSSES (ES-21C) ---
  /** Straight to the first boss, with a crew that already knows how to fight. */
  const beginSummitRun = () => {
    currentWaveRef.current = BOSS_WAVE_NUMBER;
    runtimeProgressionRef.current = createCampaignRuntimeState(BOSS_WAVE_NUMBER);
    setCurrentWave(BOSS_WAVE_NUMBER);
    gatherVeterans();
    pendingUpgradePicksRef.current = SUMMIT_UPGRADES;
  };

  /** The duel is over: everything of that boss leaves the arena. */
  const clearDuel = () => {
    bossActiveRef.current = false;
    bossRef.current = null;
    returnEveryCaptive();
    enemiesRef.current = [];
    projectilesRef.current = [];
    hazardZonesRef.current = [];
    shieldNodesRef.current = [];
    bossCurrentAttackRef.current = null;
    bossIntroTimeRef.current = null;
    setBossAttackName(null);
    setBossIntroTime(null);
    setBossTransitionName(null);
    setBossShieldNodes(0);
    setIsCoreExposed(false);
  };

  /** A boss fell. At the top the climb ends; before it, the pilot takes one of its attacks. */
  const climbSummit = () => {
    const summit = summitRef.current;
    if (!summit) return;
    bankCargo(beatSummitBoss(summit));
    clearDuel();
    if (summit.outcome === "TOP") { triggerGameOver(true); return; }
    waveActiveRef.current = false;
    setUpgradeSelectionOpen(true);
    playEnergyOverloadSound();
    refreshExpedition((version) => version + 1);
  };

  const takeLoan = (index: number) => {
    const summit = summitRef.current;
    const taken = summit && borrowAttack(summit, index);
    if (!summit || !taken) return;
    const { world } = summit.duels[summit.duel];
    setUpgradeSelectionOpen(false);
    playOrbiConvergenceSound("FIRE");
    touch("GAIN");
    prewarmWorldArt(world !== null, world ?? worldRouteThemeRef.current, tallView);
    arriveInWorld(world ?? "RIFT", `summit-${summit.seed}-${summit.duel}`);
    restoreShield(SUMMIT_REPAIR);
    waveBudgetSpawnedRef.current = 0;
    waveTimeRemainingRef.current = 0;
    waveBreakTimerRef.current = 2_600;
    setIsWaveBreak(true);
    setWaveBreakTimeLeft(3);
    lastTimeRef.current = performance.now();
    triggerUpgradeSelection();
  };

  /** ES-21C: the attack on loan loads and fires by itself; the engine resolves what it touches. */
  const updateLoan = (delta: number) => {
    const loan = summitRef.current?.loan;
    if (!loan) return;
    const fighting = bossActiveRef.current && bossIntroTimeRef.current === null && !bossDefeatedSequenceActiveRef.current;
    const step = stepLoan(loan, {
      deltaMs: delta, pilot: playerPosRef.current, boss: fighting ? bossRef.current : null,
      foes: enemiesRef.current, shots: projectilesRef.current,
    });
    const { color } = LOANS[loan.id];
    if (step.cast) {
      playBossChargeSound();
      pushShockwave(shockwavesRef.current, playerPosRef.current.x, playerPosRef.current.y, color, 90, 360, 6);
    }
    for (const { foe, share } of step.impacts) pushSwarmImpact("loan", foe, loanDamage(foe, share), color);
    for (const { x, y, radius } of step.bursts) {
      pushShockwave(shockwavesRef.current, x, y, color, radius * 1.3, 420, 9);
      screenShakeRef.current = Math.max(screenShakeRef.current, 8);
      playHeavyImpactSound();
    }
    for (const shot of step.erased) {
      shot.life = 0;
      pushShockwave(shockwavesRef.current, shot.x, shot.y, color, 22, 220, 3);
    }
    for (const shot of step.turned) {
      Object.assign(shot, {
        fromPlayer: true, color, vx: shot.vx * -1.35, vy: shot.vy * -1.35, damage: shot.damage * 1.5,
        life: Math.max(shot.life, 1_200),
      });
    }
  };

  const enterInfiniteAfterCampaignVictory = () => {
    architectEncounterSlotRef.current = revokeBlackoutArchitectDormantEncounter();
    clearArchitectQaDiagnostic();
    architectEngineIdentityOwnerRef.current?.revoke();
    const fresh = loadGameStats();
    const handoff = beginInfiniteAfterCampaignVictory(
      fresh,
      getCampaignVictoryCheckpointInput(scoreRef.current),
      runCommitLedgerRef.current,
      `orbi-run-${runStartTimeRef.current}`,
    );

    runCommitLedgerRef.current = handoff.checkpoint.ledger;
    updateStatsAndSave(handoff.checkpoint.stats);
    setHighScore(handoff.checkpoint.stats.highScore);

    const infiniteRuntime =
      createInfiniteRuntimeState(handoff.session);
    runtimeProgressionRef.current = infiniteRuntime;

    journeyRef.current = createJourney(`orbi-run-${runStartTimeRef.current}`);
    const infiniteSector = getRuntimeSector(infiniteRuntime);
    const infiniteWave = getRuntimeWaveNumber(infiniteRuntime);

    currentWaveRef.current = infiniteSector;
    setCurrentWave(infiniteSector);
    enterInfiniteWorld(infiniteSector);
    persistInfiniteReach(
      infiniteSector,
      infiniteWave,
    );

    waveActiveRef.current = false;
    waveBudgetSpawnedRef.current = 0;
    waveTimeRemainingRef.current = 0;
    spawnTimerRef.current = 0;
    waveBreakTimerRef.current = INTER_WAVE_DURATION;
    setIsWaveBreak(true);
    setWaveBreakTimeLeft(
      Math.ceil(INTER_WAVE_DURATION / 1000),
    );

    bossRematchGateRef.current =
      createRuntimeBossRematchGateState();
    activeBossRematchProfileRef.current = null;
    clearDuel();

    if (handoff.descriptor.biomeIntent) {
      setActiveBiome(handoff.descriptor.biomeIntent);
      playBiomeChangeSound();
    }

    setWaveName(
      `INFINITE SWARM // SECTOR ${infiniteSector} · WAVE ${infiniteWave}/${handoff.descriptor.waveCount}`,
    );

    playVictorySound();
    postDialogue("COMPANION", COMPANION.onwards());
    postDialogue("COMPANION", COMPANION.infinite(infiniteSector, infiniteWave, handoff.descriptor.waveCount));
    startBgm("HIGH_INTENSITY");
  };

  // --- PROCEDURAL REWARDS & ENEMY SPAWN MULTIPLIERS ---
  const spawnResource = (x: number, y: number, forceType?: "NANO" | "ENERGY" | "ORBI") => {
    if (labRef.current) return;
    if (resourcesRef.current.length >= MAX_RESOURCES) return;

    const roll = Math.random();
    let type: "NANO" | "ENERGY" | "ORBI" = "NANO";
    let color = "#fbbf24"; // Amber nano
    let size = 6;
    let amount = 1;

    if (forceType) {
      type = forceType;
    } else {
      dropsWithoutCoreRef.current += 1;
      if (
        roll < 0.12 ||
        isWildCoreGuaranteed(dropsWithoutCoreRef.current, swarmRef.current.length)
      ) {
        dropsWithoutCoreRef.current = 0;
        type = "ORBI"; // Recruits new member
        color = "#ec4899"; // pink fallback
        size = 8;
      } else if (roll < 0.35) {
        type = "ENERGY"; // Cyan purifier crystal
        color = "#06b6d4";
        size = 7;
      }
    }

    let orbiAffinity: OrbiAffinity | undefined = undefined;
    let orbiCombatRole: OrbiCombatRole | undefined = undefined;
    let orbiEnergyId: OrbiEnergyId | undefined = undefined;
    let orbiAttackSignature: OrbiMember["attackSignature"] = undefined;

    if (type === "ENERGY") {
      color = "#06b6d4";
      size = 7;
    } else if (type === "ORBI") {
      orbiEnergyId = getNextEnergyIdFromBag();
      const energyDefinition = getCollectibleEnergyDefinition(orbiEnergyId);
      orbiAffinity = energyDefinition.affinity;
      orbiCombatRole = energyDefinition.combatRole;
      orbiAttackSignature = energyDefinition.attackSignature;
      color = energyDefinition.color;
      size = 9; // slightly larger for Wild Orbi

      playCrystalSound();
      triggerExplosion(
        particlesRef.current,
        getQualityConfig(stats.qualityPreset).maxParticles,
        ParticleType.SWARM_RECRUIT,
        x,
        y,
        color,
        25,
        3.5
      );
      postDialogue("COMPANION", COMPANION.freed(energyDefinition.displayName));
    }

    resourcesRef.current.push({
      id: Math.random().toString(),
      type,
      x,
      y,
      size,
      color,
      amount,
      orbiAffinity,
      orbiCombatRole,
      orbiEnergyId,
      orbiAttackSignature,
      consumed: false,
      spawnTime: Date.now()
    });
  };

  // --- AFFINITY FUSION DIRECTOR ---
  const tryTriggerAffinityFusion = () => {
    const resolution = resolveAffinityFusion(
      swarmRef.current,
      fusionEnergyRef.current,
      new Set(swarmDoctrineRef.current.founderIds),
    );
    if (!resolution) return false;
    // EVO8 founders must retain their earned progression. Fusion may use
    // surplus recruited copies, but never consume the original ten energy
    // bearers (including GAIA's unique identity).
    if (resolution.sourceIds.some((id) =>
      swarmDoctrineRef.current.founderIds.includes(id)
    )) return false;

    const fusedMemberId =
      `affinity_fusion_${resolution.recipe.id.toLowerCase()}_${runOrbiAcquiredRef.current + 1}`;
    const applied = applyAffinityFusion(
      swarmRef.current,
      resolution,
      fusedMemberId,
      playerPosRef.current,
    );
    if (!applied) return false;

    // Fusion is contraction-only (3 -> 1), but keep the doctrine boundary
    // fail-closed in case a stale/corrupt runtime roster reaches this helper.
    if (
      applied.members.length >
      getSwarmDoctrineCapacity(swarmDoctrineRef.current)
    ) {
      return false;
    }

    swarmRef.current = applied.members;
    fusionEnergyRef.current = consumeAffinityFusionEnergy(
      fusionEnergyRef.current,
    );

    // Intentionally do NOT register the level-5 fusion body with Swarm Doctrine.
    // Historical source credits stay monotonic; later real promotions remain
    // exclusively owned by the normal doctrine progression path.
    runOrbiAcquiredRef.current += 1;
    updateRunMaxSwarmSize();
    playRecruitSound();
    screenShakeRef.current = 15;

    triggerExplosion(
      particlesRef.current,
      getQualityConfig(stats.qualityPreset).maxParticles,
      ParticleType.FUSION,
      applied.fusedMember.x,
      applied.fusedMember.y,
      applied.fusedMember.color,
      32,
      4.2,
    );
    addFloatingText(
      `FUSION: ${applied.fusedMember.name}`,
      playerPosRef.current.x,
      playerPosRef.current.y - 42,
      applied.fusedMember.color,
    );
    postDialogue("COMPANION", COMPANION.fused(applied.fusedMember.name.split("-")[0]));
    return true;
  };

  // --- WAVE TRANSITIONS DIRECTOR ---
  // --- THE LABORATORY (ES-22C) ---
  const startLab = (index: number | "FREE", free = labLastRef.current.free) => {
    directInfiniteStartRef.current = false;
    labLastRef.current = { at: index, free };
    setLabMapOpen(false);
    const next = index === "FREE" ? openLab(null, free.crew, free.visitors) : openLab(LAB_PUZZLES[index]);
    if (labRef.current && isPlaying) { enterLab(next); return; }
    void startGameWithMode("CAMPAIGN", false, false, false, false, next);
  };
  const leaveLab = () => { exitToMenu(); setLabMapOpen(true); };

  const placeLabFoe = (foe: LabFoe) => {
    const before = enemiesRef.current.length;
    spawnEnemy(foe.type);
    const placed = enemiesRef.current[before];
    if (!placed) return;
    Object.assign(placed, {
      ...labPlace(foe, labRef.current?.upright === true), health: foe.health, maxHealth: foe.health,
      speed: foe.still ? 0 : placed.speed, shootCooldown: foe.shoots ? 90 : 999_999, enemyFormation: undefined,
    });
    if (foe.still) labRef.current?.homes.set(placed.id, { x: placed.x, y: placed.y });
  };
  /** The cycle of plans is set on the one this puzzle is about. */
  const agreeOn = (plan: DuoPlanId) =>
    ((DUO_ORDER.indexOf(plan) - LAB_SECTOR) % DUO_ORDER.length + DUO_ORDER.length) % DUO_ORDER.length;
  const bringVisitors = (lab: LabState) => {
    enemiesRef.current = [];
    lab.homes.clear();
    for (const foe of lab.puzzle?.foes ?? visitorsOf(lab.visitors)) placeLabFoe(foe);
    const given = duoRef.current.given;
    duoRef.current = { ...createDuo(), restMs: 1_100, given: lab.puzzle?.plan ? agreeOn(lab.puzzle.plan) : given };
  };

  /** Everything back to the first instant of a session, with its crew and its visitors. */
  const enterLab = (session: LabState) => {
    const lab = openLab(session.puzzle, session.crew, session.visitors);
    lab.upright = panoramicViewport.height > panoramicViewport.width;
    labRef.current = lab;
    currentWaveRef.current = LAB_SECTOR;
    runtimeProgressionRef.current = createCampaignRuntimeState(LAB_SECTOR);
    setCurrentWave(LAB_SECTOR);
    firstNightRef.current = null;
    shapeWorld(false);
    cameraFreshRef.current = true;
    playerPosRef.current = { ...LAB_CENTRE };
    pointerRef.current = { ...LAB_CENTRE };
    clickToMoveTargetRef.current = null;
    shieldRef.current = SHIELD_MAX;
    setShield(SHIELD_MAX);
    projectilesRef.current = [];
    resourcesRef.current = [];
    floatingTextsRef.current = [];
    groundStrikesRef.current = [];
    postsRef.current = createPosts();
    resetPlays();
    spaceRef.current = createLivingSpace();
    circuitRef.current = createCircuit();
    circuitNoticeRef.current = null;
    cargoHoldRef.current = createCargoHold();
    thirdRef.current = createThirdElement();
    thirdNoticeRef.current = null;
    plantNoticesRef.current = [];
    anatomyNoticesRef.current = [];
    signalRef.current = createSignal();
    swarmRef.current = [];
    swarmDoctrineRef.current = createSwarmDoctrineState();
    gaiaMemberRef.current = null;
    anatomyRef.current = createAnatomy();
    setAnatomyPlaces({ ...anatomyRef.current.places });
    plantRef.current = createPlant();
    breathRef.current = createBreath();
    setBreathCharges(breathRef.current.charges);
    // One by one: here two of the same energy are two bodies, not one that grew.
    for (const energyId of lab.crew) {
      const others = swarmRef.current;
      swarmRef.current = [];
      addSwarmMember(undefined, undefined, energyId);
      swarmRef.current = [...others, ...swarmRef.current];
    }
    const formation = lab.puzzle?.formation ?? activeFormationRef.current;
    activeFormationRef.current = formation;
    setActiveFormation(formation);
    formationCooldownRef.current = 0;
    lastFormationChangeMsRef.current = null;
    convergenceRef.current = createConvergenceState();
    missionRef.current = lab.puzzle?.cargo ? createMission("HAUL", LAB_SECTOR, "LAB", playerPosRef.current) : null;
    waveActiveRef.current = true;
    setIsWaveBreak(false);
    setWaveIntroConfig(null);
    bringVisitors(lab);
    floatingTextsRef.current = [];
    refreshLab((version) => version + 1);
  };

  /** What the engine tells the laboratory. Everywhere else it is only a question that answers no. */
  const labNote = (event: string) => {
    const lab = labRef.current;
    if (!lab) return;
    const before = lab.puzzle && lab.tally.size;
    if (noteLab(lab, event) && lab.puzzle) {
      saveLab(lab.puzzle.id);
      playVictorySound();
      touch("TRIUMPH");
      const { x, y } = playerPosRef.current;
      pushShockwave(shockwavesRef.current, x, y, "#ffd166", 420, 900, 14);
    }
    if (before !== null) refreshLab((version) => version + 1);
  };

  const updateLab = (delta: number) => {
    const lab = labRef.current;
    if (!lab) return;
    lab.ageMs += delta;
    if (lab.solvedMs >= 0) lab.solvedMs += delta;
    settleFoes(lab.homes, enemiesRef.current, delta);
    if (lab.puzzle?.charged) combatResonanceRef.current = { ...combatResonanceRef.current, resonance: 100 };
    const dash = propulsionDashRef.current, soon = timeElapsedRef.current + 2_500;
    if (dash.cooldownUntilMs > soon) propulsionDashRef.current = { ...dash, cooldownUntilMs: soon };
    if (lab.beamMs > 0 && (lab.beamMs -= delta) <= 0 && lab.solvedMs < 0) {
      lab.tally.clear();
      convergenceRef.current = createConvergenceState();
      bringVisitors(lab);
      refreshLab((version) => version + 1);
    }
    // Every fragment was carried in by hand: there are more.
    if (lab.puzzle?.cargo && lab.solvedMs < 0 && missionRef.current?.outcome !== "ACTIVE") {
      missionRef.current = createMission("HAUL", LAB_SECTOR, "LAB", playerPosRef.current);
    }
    // Nobody is left without something to try on, and a plan that was carried out is agreed again.
    const asked = lab.puzzle ? lab.puzzle.foes.length : 1, duo = duoRef.current;
    const over = lab.puzzle?.plan ? duo.finished > 0 && !duo.plan : enemiesRef.current.every(({ isDead }) => isDead);
    if (asked > 0 && lab.solvedMs < 0 && over) {
      waveBreakTimerRef.current -= delta;
      if (waveBreakTimerRef.current <= 0) { bringVisitors(lab); waveBreakTimerRef.current = 1_400; }
    } else waveBreakTimerRef.current = 1_400;
  };

  const handleWaveTransitions = (delta: number) => {
    if (labRef.current) { updateLab(delta); return; }
    if (realmRef.current) { updateRealm(realmRef.current, delta); return; }
    if (realmBannerMsRef.current > 0 && (realmBannerMsRef.current -= delta) <= 0) setRealmBanner(null);
    if (bossActiveRef.current) return;

    if (waveActiveRef.current) {
      const runtimeProjection =
        getCurrentRuntimeProjection();
      const descriptor = runtimeProjection.descriptor;
      const effectiveEnemyBudget =
        runtimeProjection.enemyBudget;
      const completionDescriptor =
        effectiveEnemyBudget === descriptor.spawn.enemyBudget
          ? descriptor
          : {
              ...descriptor,
              spawn: {
                ...descriptor.spawn,
                enemyBudget: effectiveEnemyBudget,
              },
            };

      if (shouldTickRuntimeTimer(descriptor)) {
        waveTimeRemainingRef.current -= delta;
      }

      const livingEnemyCount =
        countLivingStandardEnemies(
          enemiesRef.current,
        );

      const milestoneEncounter =
        runtimeProjection.milestoneEncounter;
      const bossRematchProfile =
        milestoneEncounter?.kind === "BOSS_REMATCH"
          ? milestoneEncounter
          : null;

      bossRematchGateRef.current =
        syncRuntimeBossRematchGate(
          bossRematchGateRef.current,
          descriptor.descriptorId,
          milestoneEncounter,
        );
      bossRematchGateRef.current =
        stepRuntimeBossRematchGate(
          bossRematchGateRef.current,
          delta,
        );

      if (bossRematchProfile) {
        const rematchRequest =
          requestRuntimeBossRematch(
            bossRematchGateRef.current,
            bossRematchProfile,
            {
              spawnedEnemyCount:
                waveBudgetSpawnedRef.current,
              effectiveEnemyBudget,
              livingRegularEnemyCount:
                livingEnemyCount,
            },
          );
        bossRematchGateRef.current =
          rematchRequest.state;

        if (rematchRequest.telegraphStarted) {
          const inboundWorldBoss = rematchBoss(bossRematchProfile.sector);
          const familyProfile = inboundWorldBoss
            ? getBossChassisProfile(inboundWorldBoss)
            : getInfiniteBossFamilyProfile(bossRematchProfile.bossIdentity);
          setWaveName(
            `BOSS MILESTONE INBOUND // ${familyProfile.displayName.toUpperCase()}`,
          );
          playBossChargeSound();
          postDialogue("COMPANION", COMPANION.bossReturns(familyProfile.displayName));
          addFloatingText(
            `⚠ ${familyProfile.displayName.toUpperCase()} INBOUND`,
            playerPosRef.current.x,
            playerPosRef.current.y - 60,
            familyProfile.color,
          );
        }

        if (rematchRequest.readyToSpawn) {
          if (!offerBossContract(bossRematchProfile)) spawnBoss(bossRematchProfile);
          return;
        }
      }

      const completionSnapshot = {
        remainingTimeMs: waveTimeRemainingRef.current,
        spawnedEnemyCount: waveBudgetSpawnedRef.current,
        livingEnemyCount,
        bossDefeated: false,
      };
      const baseWaveComplete = isRuntimeWaveComplete(
        completionDescriptor,
        completionSnapshot,
      );
      // ES-14B: clearing the whole sector ends it. Good play used to be paid
      // with an empty arena until the timer ran out.
      const sectorCleared =
        !baseWaveComplete &&
        descriptor.sourceMode === "CAMPAIGN" &&
        descriptor.completionPolicy.type === "TIMEBOX" &&
        !scoreAttackActivationRef.current &&
        !holdsSectorOpen(missionRef.current) &&
        waveBudgetSpawnedRef.current >= effectiveEnemyBudget &&
        livingEnemyCount === 0;
      if (sectorCleared) {
        const secondsSaved = Math.max(0, Math.floor(waveTimeRemainingRef.current / 1000));
        const bonus = secondsSaved * 25;
        scoreRef.current += bonus;
        const { x, y } = playerPosRef.current;
        pushShockwave(shockwavesRef.current, x, y, "#86efac", 240, 700, 8);
        addFloatingText(language === "es"
          ? `SECTOR DESPEJADO +${bonus}` : `SECTOR CLEARED +${bonus}`,
          x, y - 50, "#86efac");
        spawnResource(Math.min(WORLD_WIDTH - 60, x + 70), y, "ORBI");
      }
      const waveComplete =
        ((baseWaveComplete && !runsMissionOvertime(descriptor.sourceMode, delta)) || sectorCleared) &&
        isRuntimeBossRematchResolved(
          bossRematchGateRef.current,
          milestoneEncounter,
        );

      if (waveComplete && expeditionRef.current && quarryWaits(expeditionRef.current, currentWaveRef.current)) {
        meetQuarry(expeditionRef.current);
        return;
      }
      if (waveComplete) {
        const activeScoreAttack = scoreAttackActivationRef.current;
        if (activeScoreAttack) {
          const terminalApplication =
            resolveScoreAttackLiveTerminalApplication(
              activeScoreAttack,
              runtimeProgressionRef.current,
              completionSnapshot,
              statsRef.current,
              scoreRef.current,
            );
          if (!terminalApplication) {
            triggerGameOver(false);
            return;
          }
          if (
            terminalApplication.statsCommitApplication
              .changedDedicatedRecord
          ) {
            updateStatsAndSave({ ...terminalApplication.stats });
          }
          triggerGameOver(true);
          return;
        }

        // Wave complete! Transition into intermission
        if (descriptor.sourceMode === "CAMPAIGN") settleMission();
        rememberSector();
        waveActiveRef.current = false;
        waveBreakTimerRef.current = INTER_WAVE_DURATION;
        setIsWaveBreak(true);
        setWaveBreakTimeLeft(Math.ceil(INTER_WAVE_DURATION / 1000));
        
        // Recover some shield as a reward
        const regenBonus = 20 + (upgradesLevel.hydrogen_deflector || 0) * 5;
        const currentShieldMax = SHIELD_MAX + (upgradesLevel.hydrogen_deflector || 0) * 15 + (activeRunUpgradesRef.current.foton_integrity || 0) * 30;
        shieldRef.current = Math.min(
          currentShieldMax,
          shieldRef.current + regenBonus
        );

        // Clear active hazards
        hazardZonesRef.current = [];

        const completedRuntime =
          runtimeProgressionRef.current;

        if (completedRuntime.mode === "INFINITE") {
          const completedSector =
            getRuntimeSector(completedRuntime);
          const nextRuntime =
            advanceInfiniteRuntimeState(completedRuntime);
          const nextDescriptor =
            getCachedRuntimeProjectionBundle(
              runtimeProjectionBundleCacheRef.current,
              nextRuntime,
              swarmRef.current.length,
            ).descriptor;
          const nextSector = getRuntimeSector(nextRuntime);
          const nextWave = getRuntimeWaveNumber(nextRuntime);

          runtimeProgressionRef.current = nextRuntime;
          currentWaveRef.current = nextSector;
          setCurrentWave(nextSector);
          persistInfiniteReach(
            nextSector,
            nextWave,
          );

          setWaveName(
            `INFINITE LINK // SECTOR ${nextSector} · WAVE ${nextWave}/${nextDescriptor.waveCount}`,
          );
          postDialogue("COMPANION", COMPANION.nextInfinite(nextSector, nextWave, nextDescriptor.waveCount));

          if (
            nextSector !== completedSector &&
            nextDescriptor.biomeIntent
          ) {
            setActiveBiome(nextDescriptor.biomeIntent);
            playBiomeChangeSound();
            triggerExplosion(
              particlesRef.current,
              getQualityConfig(stats.qualityPreset).maxParticles,
              ParticleType.BIOME_PORTAL,
              playerPosRef.current.x,
              playerPosRef.current.y,
              "#a78bfa",
              20,
            );
          }

          if (nextSector !== completedSector) {
            enterInfiniteWorld(nextSector);
            if (grantsInfiniteUpgrade(nextSector)) triggerUpgradeSelection();
          }

          startBgm("HIGH_INTENSITY");
        } else {
          const completedWave = currentWaveRef.current;

          // Advance handcrafted campaign sector.
          currentWaveRef.current += 1;
          runtimeProgressionRef.current =
            createCampaignRuntimeState(
              currentWaveRef.current,
            );
          setCurrentWave(currentWaveRef.current);

          // Open mid-run upgrades selector on intermission for specific reward waves!
          if (UPGRADE_REWARD_WAVES.includes(completedWave)) {
            triggerUpgradeSelection();
          }

          if (currentWaveRef.current === BOSS_WAVE_NUMBER) {
            // Warning before boss entry!
            const ferrumBoss=isFerrum(worldRouteRunActiveRef.current,worldRouteThemeRef.current);
            const asteriaBoss=isAsteria(worldRouteRunActiveRef.current,worldRouteThemeRef.current);
            const pyraBoss=isPyra(worldRouteRunActiveRef.current,worldRouteThemeRef.current);
            setWaveName(pyraBoss
              ? "BOSS WARNING: SOLFERNAX AWAKENING"
              : ferrumBoss
              ? "BOSS WARNING: OMEGA FOUNDRY APPROACHING"
              : asteriaBoss
                ? "BOSS WARNING: THRESHOLD ARCHON APPROACHING"
                : "BOSS WARNING: DEVOURER APPROACHING");
            postDialogue("COMPANION", COMPANION.bossNear(pyraBoss ? "PYRA" : ferrumBoss ? "FERRUM" : asteriaBoss ? "ASTERIA" : null));
            startBgm("BOSS");
          } else {
            setWaveName("PREPARATION BREAK");
            postDialogue("COMPANION", COMPANION.nextSector(currentWaveRef.current));
            
            // Rotate Biome procedurally on new campaign wave.
            const bIdx =
              (currentWaveRef.current - 1) %
              BIOME_ROTATION.length;
            const nextBiome = BIOME_ROTATION[bIdx];
            setActiveBiome(nextBiome);
            playBiomeChangeSound();

            triggerExplosion(
              particlesRef.current,
              getQualityConfig(stats.qualityPreset).maxParticles,
              ParticleType.BIOME_PORTAL,
              playerPosRef.current.x,
              playerPosRef.current.y,
              "#a78bfa",
              20,
            );
          }
        }
        settleSectorRoute();
      }
    } else {
      // In intermission break
      updatePortals(delta);
      updateFirstNight(delta);
      if (!holdsFirstSector(firstNightRef.current)) waveBreakTimerRef.current -= delta;
      setWaveBreakTimeLeft(Math.ceil(waveBreakTimerRef.current / 1000));

      if (waveBreakTimerRef.current <= 0) {
        // Start the wave!
        portalsRef.current = closedPortals();
        turnWorld();
        waveActiveRef.current = true;
        const descriptor = getCurrentRuntimeDescriptor();
        const cfg =
          descriptor.sourceMode === "CAMPAIGN"
            ? getWaveConfig(currentWaveRef.current)
            : null; // presentation-only WaveIntro contract
        waveTimeRemainingRef.current =
          descriptor.completionPolicy.type === "TIMEBOX"
            ? descriptor.completionPolicy.durationMs
            : (cfg?.duration ?? 0);
        waveDurationRef.current = waveTimeRemainingRef.current;
        waveBudgetSpawnedRef.current = 0;
        enemyFormationDirectorRef.current =
          createLiveEnemyFormationDirectorState();
        pendingCommandLinkBreakRef.current = null;
        pendingCommandLinkPulseRef.current = null;
        setIsWaveBreak(false);
        // Presentation-only override: the common Campaign descriptor is never
        // mutated. Legacy Campaign continues to announce Blackout Devourer.
        const archonWaveIntro = isAsteria(worldRouteRunActiveRef.current,worldRouteThemeRef.current) && Boolean(
          resolveAsteriaArchonEncounter(
            worldRouteRunActiveRef.current, descriptor,
          ),
        );
        const omegaWaveIntro=isFerrum(worldRouteRunActiveRef.current,worldRouteThemeRef.current) &&
          Boolean(resolveOmegaFoundryEncounter(worldRouteRunActiveRef.current,descriptor));
        const solfernaxWaveIntro=isPyra(worldRouteRunActiveRef.current,worldRouteThemeRef.current) &&
          Boolean(resolveSolfernaxEncounter(worldRouteRunActiveRef.current,descriptor));
        const summoned = summitRef.current?.duels[summitRef.current.duel].boss;
        const duelWaveIntro = isDuelBoss(summoned) ? getBossChassisProfile(summoned) : null;
        const activeWaveName = archonWaveIntro
          ? "Threshold Archon" : omegaWaveIntro ? "Omega Foundry"
          : solfernaxWaveIntro ? "Solfernax" : duelWaveIntro?.displayName ?? descriptor.display.name;
        setWaveName(activeWaveName);

        postDialogue("COMPANION", COMPANION.sector(summitRef.current ? duelName(summitRef.current) : currentWaveRef.current, cfg
          ? describeWaveIntro({ ...cfg, displayName: activeWaveName }, getActiveLanguage()).title : localizeBossText(activeWaveName, getActiveLanguage())));

        // Set up hazards if applicable
        if (descriptor.modifiers.includes("BLACKOUT_HAZARD_ZONES")) {
          hazardZonesRef.current = [
            { x: WORLD_WIDTH * 0.25 + Math.random() * 100, y: WORLD_HEIGHT * 0.25 + Math.random() * 100, r: 80 },
            { x: WORLD_WIDTH * 0.75 + Math.random() * 100, y: WORLD_HEIGHT * 0.25 + Math.random() * 100, r: 80 },
            { x: WORLD_WIDTH * 0.25 + Math.random() * 100, y: WORLD_HEIGHT * 0.75 + Math.random() * 100, r: 80 },
            { x: WORLD_WIDTH * 0.75 + Math.random() * 100, y: WORLD_HEIGHT * 0.75 + Math.random() * 100, r: 80 },
          ];
        } else {
          hazardZonesRef.current = [];
        }

        // Trigger visual cinematic Wave Intro overlay for handcrafted campaign waves.
        setWaveIntroConfig(archonWaveIntro && cfg ? {
          ...cfg,
          name: "Threshold Archon",
          displayName: "Threshold Archon",
          subtitle: "ASTERIA // Guardian of the Orbital Threshold",
          description: "Two giant orbital rings awaken above ASTERIA. Break the Archon's three defensive phases.",
          tacticalAdvice: "Dodge announced beams and cross between beacon lanes; focus ORBI on the exposed core.",
          introColor: "#facc15",
        } : omegaWaveIntro && cfg ? {
          ...cfg,name:"Omega Foundry",displayName:"Omega Foundry",
          subtitle:"FERRUM // Walking Assembly Sovereign",
          description:"Fábrica caminante con pistones extensibles, engranajes y reactor superior.",
          tacticalAdvice:"Evita los pistones; destruye engranajes y cruza entre las corrientes.",
          introColor:"#fb923c",
        } : solfernaxWaveIntro && cfg ? {
          ...cfg,name:"Solfernax",displayName:"Solfernax",
          subtitle:"PYRA // Sovereign of the Magma Core",
          description:"Reactor vivo dentro de un anillo de magma. Tres fases con respiraderos, compuertas térmicas y colapso controlado.",
          tacticalAdvice:"Esquiva rutas anunciadas; deja libres los pasillos centrales y enfoca ORBI en el reactor enfriado.",
          introColor:"#fb923c",
        } : duelWaveIntro && cfg ? {
          ...cfg, name: duelWaveIntro.displayName, displayName: duelWaveIntro.displayName, introColor: duelWaveIntro.color,
        } : cfg);
        setTimeout(() => {
          setWaveIntroConfig(null);
        }, 2500);

        if (descriptor.completionPolicy.type === "BOSS_DEFEAT") {
          // The Summit keeps the pact for the last one: before, the choice is what to borrow.
          const climb = summitRef.current;
          if ((climb && climb.duel < climb.duels.length - 1) || !offerBossContract()) spawnBoss();
        } else {
          // Increase background tracks
          if (currentWaveRef.current >= 5) {
            startBgm("HIGH_INTENSITY");
          } else {
            startBgm("EXPLORATION");
          }
        }
      }
    }
  };

  // --- SPAWN REGULAR ENEMY ---
  const spawnEnemy = (forcedType?: EnemyType) => {
    const runtimeProjection =
      getCurrentRuntimeProjection();
    const descriptor = runtimeProjection.descriptor;
    if (
      enemiesRef.current.length >=
      Math.min(MAX_ENEMIES, descriptor.spawn.maxConcurrentEnemies)
    ) return;

    const biomeCfg = getBiomeConfig(activeBiome);
    const combatPressure =
      runtimeProjection.combatPressure;
    const mutatorEffects =
      runtimeProjection.mutatorEffects;
    const milestoneEncounter =
      runtimeProjection.milestoneEncounter;
    const minibossProfile =
      milestoneEncounter?.kind === "MINIBOSS"
        ? milestoneEncounter
        : null;
    const effectiveEnemyBudget =
      runtimeProjection.enemyBudget;

    minibossGateRef.current =
      syncRuntimeMinibossGate(
        minibossGateRef.current,
        descriptor.descriptorId,
        milestoneEncounter,
      );

    const finalBudgetSlot =
      Boolean(minibossProfile) &&
      waveBudgetSpawnedRef.current ===
        effectiveEnemyBudget - 1;
    let spawningMiniboss = false;

    if (finalBudgetSlot && minibossProfile) {
      const request = requestRuntimeMinibossSpawn(
        minibossGateRef.current,
        minibossProfile,
      );
      minibossGateRef.current = request.state;

      if (request.telegraphStarted) {
        playEliteChargeSound();
        setWaveName(
          "MINIBOSS INBOUND // BLACKOUT WARDEN",
        );
        postDialogue("COMPANION", COMPANION.warden());
        addFloatingText(
          "⚠ BLACKOUT WARDEN INBOUND",
          playerPosRef.current.x,
          playerPosRef.current.y - 55,
          "#fbbf24",
        );
        return;
      }

      if (!request.readyToSpawn) {
        return;
      }

      spawningMiniboss = true;
    }

    // Pick a random enemy type or use the forced type.
    // The milestone champion owns the final budget slot.
    const comp = descriptor.spawn.enemyComposition;
    const tacticalType =
      !spawningMiniboss && !forcedType
        ? resolveRuntimeTacticalEnemySpawn({
            descriptor,
            spawnOrdinal: waveBudgetSpawnedRef.current,
          })
        : null;
    const routeCamera = cameraStateRef.current;
    // Keep the original evolution budget count allocation-free, before extra
    // ASTERIA spawn routing; existing adoption tests inspect this early seam.
    const activeEvolvedEnemies = countActiveEvolvedEnemies(enemiesRef.current);
    // ES-14C: Infinite borrows the campaign's own native slots, late-sector
    // roster included. Campaign worlds keep their exact original routing.
    const infiniteNatives = descriptor.sourceMode === "INFINITE" &&
      !scoreAttackActivationRef.current;
    const nativeRoute = infiniteNatives || worldRouteRunActiveRef.current;
    const nativeTheme = infiniteNatives
      ? universeNow() ? nativeIn(universeNow()!, descriptor.sector, waveBudgetSpawnedRef.current) : getInfiniteNativeWorld(descriptor.sector, waveBudgetSpawnedRef.current)
      : worldRouteThemeRef.current;
    const nativeMode = infiniteNatives ? "CAMPAIGN" : descriptor.sourceMode;
    // World runs introduce their natives in the very first sector.
    const nativeWave = infiniteNatives ? 9 : nativeRoute
      ? Math.max(2, descriptor.waveNumber) : descriptor.waveNumber;
    const nativeCap = getNativeTypeCap(infiniteNatives, descriptor.waveNumber);
    const nativeSaturated = (type: EnemyType, cap: number = nativeCap) => {
      let living = 0;
      for (const enemy of enemiesRef.current) {
        if (enemy.type === type && !enemy.isDead) living += 1;
      }
      return living >= cap;
    };
    // WBE-01E: use an existing ordinary wave budget slot, NEVER a parallel encounter.
    const spanWardenSpawn=shouldSpawnSpanWarden(
      isAsteria(nativeRoute,nativeTheme),nativeMode,
      nativeWave,waveBudgetSpawnedRef.current,
      Boolean(forcedType),spawningMiniboss,
      nativeSaturated(EnemyType.SPAN_WARDEN,1),
    )?selectSpanWardenSpawn(routeCamera,playerPosRef.current,
      WORLD_WIDTH,WORLD_HEIGHT,Math.max(210,combatPressure.spawnSafetyRadius)):null;
    const railcutterSpawn = shouldSpawnAsteriaRailcutter(
      isAsteria(nativeRoute,nativeTheme),nativeMode,
      nativeWave,waveBudgetSpawnedRef.current,
      Boolean(forcedType),spawningMiniboss,
      nativeSaturated(EnemyType.RAILCUTTER),
    )
      ? selectAsteriaRailcutterSpawn(
          routeCamera,playerPosRef.current,WORLD_WIDTH,WORLD_HEIGHT,
          Math.max(170,combatPressure.spawnSafetyRadius),
        )
      : null;
    const originalFoe=resolveAsteriaNewFoe(
      isAsteria(nativeRoute,nativeTheme),nativeMode,
      nativeWave,waveBudgetSpawnedRef.current,
      Boolean(forcedType),spawningMiniboss,
      candidate=>nativeSaturated(EnemyType[candidate]),
    );
    const originalFoeSpawn=originalFoe
      ?selectAsteriaNewFoeSpawn(
          originalFoe,routeCamera,playerPosRef.current,
          WORLD_WIDTH,WORLD_HEIGHT,Math.max(170,combatPressure.spawnSafetyRadius),
        )
      :null;
    // FERRUM replaces ordinary live campaign slots; global budgets unchanged.
    const foremanSpawn=shouldSpawnForeman(
      isFerrum(nativeRoute,nativeTheme),
      nativeMode,nativeWave,waveBudgetSpawnedRef.current,
      Boolean(forcedType),spawningMiniboss,
      nativeSaturated(EnemyType.FERRITE_FOREMAN,1))
      ?selectForemanSpawn(routeCamera,playerPosRef.current,WORLD_WIDTH,WORLD_HEIGHT,
        combatPressure.spawnSafetyRadius):null;
    const ferrumFoe=resolveFerrumFoe(
      isFerrum(nativeRoute,nativeTheme),
      nativeMode,nativeWave,waveBudgetSpawnedRef.current,
      Boolean(forcedType),spawningMiniboss,
      candidate=>nativeSaturated(EnemyType[candidate]));
    const ferrumSpawn=ferrumFoe?selectFerrumFoeSpawn(routeCamera,
      playerPosRef.current,WORLD_WIDTH,WORLD_HEIGHT,
      Math.max(170,combatPressure.spawnSafetyRadius)):null;
    // PYRA replaces one genuine ordinary Campaign spawn slot, never rematches.
    const emberSpawn=shouldSpawnEmberSkater(
      isPyra(nativeRoute,nativeTheme),
      nativeMode,nativeWave,waveBudgetSpawnedRef.current,
      Boolean(forcedType),spawningMiniboss,
      nativeSaturated(EnemyType.EMBER_SKATER))
      ?selectEmberSkaterSpawn(routeCamera,playerPosRef.current,
        WORLD_WIDTH,WORLD_HEIGHT,combatPressure.spawnSafetyRadius):null;
    const slagSpawn=shouldSpawnSlagSpear(
      isPyra(nativeRoute,nativeTheme),
      nativeMode,nativeWave,waveBudgetSpawnedRef.current,
      Boolean(forcedType),spawningMiniboss,
      nativeSaturated(EnemyType.SLAG_SPEAR))
      ?selectSlagSpearSpawn(routeCamera,playerPosRef.current,
        WORLD_WIDTH,WORLD_HEIGHT,combatPressure.spawnSafetyRadius):null;
    const dredgerSpawn=shouldSpawnLavaDredger(
      isPyra(nativeRoute,nativeTheme),
      nativeMode,nativeWave,waveBudgetSpawnedRef.current,
      Boolean(forcedType),spawningMiniboss,
      nativeSaturated(EnemyType.LAVA_DREDGER,Math.min(2,nativeCap)))
      ?selectLavaDredgerSpawn(routeCamera,playerPosRef.current,
        WORLD_WIDTH,WORLD_HEIGHT,combatPressure.spawnSafetyRadius):null;
    const cinderlingSpawn=shouldSpawnCinderling(
      isPyra(nativeRoute,nativeTheme),
      nativeMode,nativeWave,waveBudgetSpawnedRef.current,
      Boolean(forcedType),spawningMiniboss,
      nativeSaturated(EnemyType.CINDERLING))
      ?selectCinderlingSpawn(routeCamera,playerPosRef.current,
        WORLD_WIDTH,WORLD_HEIGHT,combatPressure.spawnSafetyRadius):null;
    const seraphSpawn=shouldSpawnCalderaSeraph(
      isPyra(nativeRoute,nativeTheme),
      nativeMode,nativeWave,waveBudgetSpawnedRef.current,
      Boolean(forcedType),spawningMiniboss,
      nativeSaturated(EnemyType.CALDERA_SERAPH,1))
      ?selectCalderaSeraphSpawn(routeCamera,playerPosRef.current,
        WORLD_WIDTH,WORLD_HEIGHT,combatPressure.spawnSafetyRadius):null;
    const type = seraphSpawn?EnemyType.CALDERA_SERAPH:
      cinderlingSpawn?EnemyType.CINDERLING:
      dredgerSpawn?EnemyType.LAVA_DREDGER:
      slagSpawn?EnemyType.SLAG_SPEAR:
      emberSpawn?EnemyType.EMBER_SKATER:
      foremanSpawn?EnemyType.FERRITE_FOREMAN:
      ferrumFoe&&ferrumSpawn?EnemyType[ferrumFoe]:spanWardenSpawn
      ? EnemyType.SPAN_WARDEN
      : railcutterSpawn
      ? EnemyType.RAILCUTTER
      : originalFoeSpawn&&originalFoe
        ? EnemyType[originalFoe]
      : spawningMiniboss && minibossProfile
        ? minibossProfile.enemyType
        : forcedType ||
          tacticalType ||
          (comp[Math.floor(Math.random() * comp.length)] ||
            EnemyType.CRAWLER);
    const evolvedProfile =
      spawningMiniboss || type===EnemyType.SPAN_WARDEN ||
      type===EnemyType.SHADE_GEAR || type===EnemyType.M9_WELDER ||
      type===EnemyType.FOUNDRY_CLAW || type===EnemyType.OXIDE_MODULATOR ||
      type===EnemyType.FERRITE_FOREMAN || type===EnemyType.EMBER_SKATER ||
      type===EnemyType.SLAG_SPEAR || type===EnemyType.LAVA_DREDGER ||
      type===EnemyType.CINDERLING || type===EnemyType.CALDERA_SERAPH
        ? null
        : resolveEvolvedEnemySpawn({
            descriptor,
            enemyType: type,
            spawnOrdinal:
              waveBudgetSpawnedRef.current,
            activeEvolvedEnemies,
          });

    // ES-30: the law of a universe bends whoever is born in it.
    const cosmos = universeNow()?.law ?? COMMON_LAW;
    const healthMultiplier =
      combatPressure.enemyHealthMultiplier *
      (routeRef.current?.kind === "ARMOR" ? ARMOR_HEALTH : 1) * cosmos.foeHealth;
    const movementSpeedMultiplier =
      combatPressure.enemyMovementSpeedMultiplier *
      mutatorEffects.enemySpeedMultiplier *
      (routeRef.current?.kind === "SWIFT" ? SWIFT_SPEED : 1) * cosmos.foeSpeed;

    // Pick spawn boundaries (coherently outside the camera viewport but within 1600x960 world)
    const cam = routeCamera;
    const margin = 100; // spawn 100px outside the camera viewport

    let ex = 0;
    let ey = 0;
    
    // Pick one of four sides of the viewport
    const side = pickSpawnSide(Math.random(), {
      left: cam.cameraX, top: cam.cameraY,
      right: cam.cameraX + cam.viewportWidth / cam.zoom, bottom: cam.cameraY + cam.viewportHeight / cam.zoom,
    }, { width: WORLD_WIDTH, height: WORLD_HEIGHT });
    if (side === 0) { // TOP
      ex = cam.cameraX + Math.random() * (cam.viewportWidth / cam.zoom);
      ey = cam.cameraY - margin;
    } else if (side === 1) { // RIGHT
      ex = cam.cameraX + (cam.viewportWidth / cam.zoom) + margin;
      ey = cam.cameraY + Math.random() * (cam.viewportHeight / cam.zoom);
    } else if (side === 2) { // BOTTOM
      ex = cam.cameraX + Math.random() * (cam.viewportWidth / cam.zoom);
      ey = cam.cameraY + (cam.viewportHeight / cam.zoom) + margin;
    } else { // LEFT
      ex = cam.cameraX - margin;
      ey = cam.cameraY + Math.random() * (cam.viewportHeight / cam.zoom);
    }

    // Clamp coordinates to stay within the 1600x960 world bounds
    ex = Math.max(16, Math.min(WORLD_WIDTH - 16, ex));
    ey = Math.max(16, Math.min(WORLD_HEIGHT - 16, ey));

    // Ensure we are not spawning right on top of the player!
    const spawnDx = ex - playerPosRef.current.x;
    const spawnDy = ey - playerPosRef.current.y;
    const spawnDistanceSquared =
      spawnDx * spawnDx + spawnDy * spawnDy;
    const spawnSafetyRadius = Math.max(
      150,
      combatPressure.spawnSafetyRadius,
    );
    if (
      spawnDistanceSquared <
      spawnSafetyRadius * spawnSafetyRadius
    ) {
      const angle = Math.random() * Math.PI * 2;
      const relocationRadius = Math.max(
        300,
        spawnSafetyRadius * 2,
      );
      ex = Math.max(16, Math.min(WORLD_WIDTH - 16, playerPosRef.current.x + Math.cos(angle) * relocationRadius));
      ey = Math.max(16, Math.min(WORLD_HEIGHT - 16, playerPosRef.current.y + Math.sin(angle) * relocationRadius));
    }
    // Replace the legacy position ONLY for the new ASTERIA-native actor.
    // All other modes retain the existing four-side camera spawn policy.
    if(seraphSpawn){ex=seraphSpawn.x;ey=seraphSpawn.y;
    }else if(cinderlingSpawn){ex=cinderlingSpawn.x;ey=cinderlingSpawn.y;
    }else if(dredgerSpawn){ex=dredgerSpawn.x;ey=dredgerSpawn.y;
    }else if(slagSpawn){ex=slagSpawn.x;ey=slagSpawn.y;
    }else if(emberSpawn){ex=emberSpawn.x;ey=emberSpawn.y;
    }else if(foremanSpawn){ex=foremanSpawn.x;ey=foremanSpawn.y;
    }else if(ferrumFoe&&ferrumSpawn){
      ex=ferrumSpawn.x;ey=ferrumSpawn.y;
    }else if (spanWardenSpawn) {
      ex=spanWardenSpawn.x;ey=spanWardenSpawn.y;
    } else if (railcutterSpawn) {
      ex = railcutterSpawn.x;
      ey = railcutterSpawn.y;
    } else if (originalFoeSpawn) {
      ex = originalFoeSpawn.x;
      ey = originalFoeSpawn.y;
    }

    // ES-24B: on the way up, whoever attacks comes from ahead.
    if (isTallWorld()) {
      const ahead = fromAhead({ x: ex, y: ey }, playerPosRef.current,
        { top: cam.cameraY, bottom: cam.cameraY + cam.viewportHeight / cam.zoom }, Math.random());
      if (Math.hypot(ahead.x - playerPosRef.current.x, ahead.y - playerPosRef.current.y) >= spawnSafetyRadius) { ex = ahead.x; ey = ahead.y; }
    }

    // Class Attributes
    let health = 15 * healthMultiplier;
    let speed = (0.8 + Math.random() * 0.6) * biomeCfg.enemySpeedMultiplier * movementSpeedMultiplier;
    let size = 10;
    let color = "#ef4444"; // standard Red crawler

    if (type === EnemyType.PARASITE) {
      health = 8 * healthMultiplier;
      let baseSpeed = 1.8 * biomeCfg.enemySpeedMultiplier * movementSpeedMultiplier;
      if (descriptor.modifiers.includes("PARASITE_SPEED_SURGE")) {
        baseSpeed *= 1.4;
      }
      speed = baseSpeed;
      size = 8;
      color = "#f43f5e"; // rose pink parasite
    } else if (type === EnemyType.RAILCUTTER) {
      health = 26 * healthMultiplier;
      speed = 0.95 * biomeCfg.enemySpeedMultiplier * movementSpeedMultiplier;
      size = 12;
      color = "#22d3ee";
    } else if (type === EnemyType.SKY_SPECTER) {
      health = 19 * healthMultiplier;
      speed = 1.1 * biomeCfg.enemySpeedMultiplier * movementSpeedMultiplier;
      size = 11;
      color = "#a5b4fc";
    } else if (type === EnemyType.BEACON_PRISM) {
      health = 32 * healthMultiplier;
      speed = 0.63 * biomeCfg.enemySpeedMultiplier * movementSpeedMultiplier;
      size = 14;
      color = "#facc15";
    } else if (type === EnemyType.ION_SAIL) {
      health = 22 * healthMultiplier;
      speed = 1.15 * biomeCfg.enemySpeedMultiplier * movementSpeedMultiplier;
      size = 12;
      color = "#2dd4bf";
    } else if (type === EnemyType.SPAN_WARDEN) {
      health=112*healthMultiplier;
      speed=.55*biomeCfg.enemySpeedMultiplier*movementSpeedMultiplier;
      size=24;color="#67e8f9";
    } else if(type===EnemyType.SHADE_GEAR){
      health=29*healthMultiplier;
      speed=1.04*biomeCfg.enemySpeedMultiplier*movementSpeedMultiplier;
      size=14;color="#f59e0b";
    } else if(type===EnemyType.M9_WELDER){
      health=34*healthMultiplier;
      speed=.72*biomeCfg.enemySpeedMultiplier*movementSpeedMultiplier;
      size=15;color="#fb923c";
    } else if(type===EnemyType.FOUNDRY_CLAW){
      health=47*healthMultiplier;
      speed=.84*biomeCfg.enemySpeedMultiplier*movementSpeedMultiplier;
      size=18;color="#fda4af";
    } else if(type===EnemyType.OXIDE_MODULATOR){
      health=56*healthMultiplier;
      speed=.6*biomeCfg.enemySpeedMultiplier*movementSpeedMultiplier;
      size=18;color="#a3e635";
    } else if(type===EnemyType.FERRITE_FOREMAN){
      health=148*healthMultiplier;
      speed=.62*biomeCfg.enemySpeedMultiplier*movementSpeedMultiplier;
      size=29;color="#fbbf24";
    } else if(type===EnemyType.EMBER_SKATER){
      health=27*healthMultiplier;
      speed=1.12*biomeCfg.enemySpeedMultiplier*movementSpeedMultiplier;
      size=13;color="#fb923c";
    } else if(type===EnemyType.SLAG_SPEAR){
      health=35*healthMultiplier;
      speed=.77*biomeCfg.enemySpeedMultiplier*movementSpeedMultiplier;
      size=16;color="#fdba74";
    } else if(type===EnemyType.LAVA_DREDGER){
      health=116*healthMultiplier;
      speed=.59*biomeCfg.enemySpeedMultiplier*movementSpeedMultiplier;
      size=26;color="#f97316";
    } else if(type===EnemyType.CINDERLING){
      health=24*healthMultiplier;
      speed=1.18*biomeCfg.enemySpeedMultiplier*movementSpeedMultiplier;
      size=11;color="#fbbf24";
    } else if(type===EnemyType.CALDERA_SERAPH){
      health=182*healthMultiplier;
      speed=.59*biomeCfg.enemySpeedMultiplier*movementSpeedMultiplier;
      size=32;color="#fb923c";
    } else if (type === EnemyType.DRONE) {
      health = 20 * healthMultiplier;
      speed = 0.7 * biomeCfg.enemySpeedMultiplier * movementSpeedMultiplier;
      size = 11;
      color = "#a855f7"; // purple drone
    } else if (type === EnemyType.RIFT_HUNTER) {
      health = 34 * healthMultiplier;
      speed = 1.55 * biomeCfg.enemySpeedMultiplier * movementSpeedMultiplier;
      size = 10;
      color = "#fb923c";
    } else if (type === EnemyType.SIEGE_PRISM) {
      health = 52 * healthMultiplier;
      speed = 0.42 * biomeCfg.enemySpeedMultiplier * movementSpeedMultiplier;
      size = 14;
      color = "#f472b6";
    } else if (type === EnemyType.SWARM_REAVER) {
      health = 38 * healthMultiplier;
      speed = 1.45 * biomeCfg.enemySpeedMultiplier * movementSpeedMultiplier;
      size = 11;
      color = "#f97316";
    } else if (type === EnemyType.VOID_ANCHOR) {
      health = 65 * healthMultiplier;
      speed = 0.35 * biomeCfg.enemySpeedMultiplier * movementSpeedMultiplier;
      size = 16;
      color = "#22d3ee";
    } else if (type === EnemyType.MINE_WEAVER) {
      health = 42 * healthMultiplier;
      speed = 0.65 * biomeCfg.enemySpeedMultiplier * movementSpeedMultiplier;
      size = 12;
      color = "#eab308";
    } else if (type === EnemyType.MIRROR_WARDEN) {
      health = 58 * healthMultiplier;
      speed = 0.75 * biomeCfg.enemySpeedMultiplier * movementSpeedMultiplier;
      size = 15;
      color = "#e0f2fe";
    } else if (type === EnemyType.SPLITTER) {
      health = 18 * healthMultiplier;
      speed = 0.9 * biomeCfg.enemySpeedMultiplier * movementSpeedMultiplier;
      size = 12;
      color = "#22c55e"; // Green splitter
    } else if (type === EnemyType.DISRUPTOR) {
      health = 25 * healthMultiplier;
      speed = 0.9 * biomeCfg.enemySpeedMultiplier * movementSpeedMultiplier;
      size = 11;
      color = "#eab308"; // Amber disruptor
    } else if (type === EnemyType.BLACKOUT_ELITE) {
      health = 45 * healthMultiplier;
      speed = 0.5 * biomeCfg.enemySpeedMultiplier * movementSpeedMultiplier;
      size = 15;
      color = "#3b82f6"; // Blue elite armored
    }

    if (evolvedProfile) {
      health *= evolvedProfile.healthMultiplier;
      speed *= evolvedProfile.movementSpeedMultiplier;
    }

    if (spawningMiniboss && minibossProfile) {
      health *= minibossProfile.healthMultiplier;
      speed *=
        minibossProfile.movementSpeedMultiplier;
      size *= minibossProfile.sizeMultiplier;
      color = "#fbbf24";
    }

    // Elite size scaling roll. Milestone champions never stack a second
    // random elite multiplier on top of their certified encounter profile.
    const effectiveEliteChance = Math.min(
      0.75,
      descriptor.spawn.eliteChance +
        mutatorEffects.eliteChanceBonus,
    );
    const isElite =
      !spawningMiniboss &&
      !evolvedProfile &&
      !tacticalType &&
      type!==EnemyType.SPAN_WARDEN &&
      type!==EnemyType.SHADE_GEAR && type!==EnemyType.M9_WELDER &&
      type!==EnemyType.FOUNDRY_CLAW && type!==EnemyType.OXIDE_MODULATOR &&
      type!==EnemyType.FERRITE_FOREMAN && type!==EnemyType.EMBER_SKATER &&
      type!==EnemyType.SLAG_SPEAR && type!==EnemyType.LAVA_DREDGER &&
      type!==EnemyType.CINDERLING && type!==EnemyType.CALDERA_SERAPH &&
      Math.random() < effectiveEliteChance;
    if (isElite) {
      health *= 1.8;
      size *= 1.4;
      color = "#f43f5e";
    }

    const formationResolution =
      requestLiveEnemyFormationSpawn(
        enemyFormationDirectorRef.current,
        {
          sourceMode: descriptor.sourceMode,
          waveNumber: descriptor.waveNumber,
          descriptorId: descriptor.descriptorId,
          milestoneActive: descriptor.milestone !== null,
          spawnOrdinal: waveBudgetSpawnedRef.current,
          enemyType: type,
          eligibleEnemy:
            !spawningMiniboss &&
            !evolvedProfile &&
            !isElite &&
            type !== EnemyType.RAILCUTTER &&
            type !== EnemyType.SKY_SPECTER &&
            type !== EnemyType.BEACON_PRISM &&
            type !== EnemyType.ION_SAIL &&
            type !== EnemyType.SPAN_WARDEN &&
            type !== EnemyType.SHADE_GEAR && type !== EnemyType.M9_WELDER &&
            type !== EnemyType.FOUNDRY_CLAW && type !== EnemyType.OXIDE_MODULATOR &&
            type !== EnemyType.FERRITE_FOREMAN && type !== EnemyType.EMBER_SKATER &&
            type !== EnemyType.SLAG_SPEAR && type !== EnemyType.LAVA_DREDGER &&
            type !== EnemyType.CINDERLING &&
            type !== EnemyType.CALDERA_SERAPH,
          remainingCapacity:
            Math.min(
              MAX_ENEMIES,
              descriptor.spawn.maxConcurrentEnemies,
            ) - enemiesRef.current.length,
          nowMs: timeElapsedRef.current,
          anchorX: playerPosRef.current.x,
          anchorY: playerPosRef.current.y,
          worldWidth: WORLD_WIDTH,
          worldHeight: WORLD_HEIGHT,
        },
      );
    enemyFormationDirectorRef.current =
      formationResolution.state;
    const enemyFormation =
      formationResolution.assignment;

    if (enemyFormation) {
      const initialFormationMotion =
        projectLiveEnemyFormationMotion({
          assignment: enemyFormation,
          nowMs: timeElapsedRef.current,
          worldWidth: WORLD_WIDTH,
          worldHeight: WORLD_HEIGHT,
        });
      ex = initialFormationMotion.x;
      ey = initialFormationMotion.y;
    }

    if (
      !spawningMiniboss &&
      type === EnemyType.BLACKOUT_ELITE &&
      descriptor.modifiers.includes("ELITE_SUPPORT")
    ) {
      setTimeout(() => {
        spawnEnemy(EnemyType.DRONE);
      }, 150);
    }

    enemiesRef.current.push({
      id: Math.random().toString(),
      type,
      x: ex,
      y: ey,
      vx: 0,
      vy: 0,
      health,
      maxHealth: health,
      speed,
      size: size * cosmos.foeSize,
      color,
      shootCooldown: (type === EnemyType.DRONE && descriptor.modifiers.includes("DRONE_TARGETING_DENSITY")) 
        ? (80 + Math.random() * 80) * 0.6 
        : 80 + Math.random() * 80,
      pulseCooldown: 120,
      contactDamageCooldown: 0,
      isDead: false,
      isBoss: false,
      railcutterAttack: type===EnemyType.RAILCUTTER
        ?createRailcutterAttack():undefined,
      skySpecterAttack: type===EnemyType.SKY_SPECTER
        ?createSkySpecterAttack(ey>playerPosRef.current.y?1:-1):undefined,
      beaconPrismAttack: type===EnemyType.BEACON_PRISM
        ?createBeaconPrismAttack():undefined,
      ionSailAttack: type===EnemyType.ION_SAIL
        ?createIonSailAttack():undefined,
      spanWardenAttack: type===EnemyType.SPAN_WARDEN
        ?createSpanWardenAttack():undefined,
      shadeGearAttack:type===EnemyType.SHADE_GEAR?createShadeGearAttack():undefined,
      m9WelderAttack:type===EnemyType.M9_WELDER?createM9WelderAttack():undefined,
      foundryClawAttack:type===EnemyType.FOUNDRY_CLAW?createFoundryClawAttack():undefined,
      oxideModulatorAttack:type===EnemyType.OXIDE_MODULATOR?createOxideModulatorAttack():undefined,
      ferriteForemanAttack:type===EnemyType.FERRITE_FOREMAN?createForemanAttack():undefined,
      emberSkaterAttack:type===EnemyType.EMBER_SKATER?createEmberSkaterAttack():undefined,
      slagSpearAttack:type===EnemyType.SLAG_SPEAR?createSlagSpearAttack():undefined,
      lavaDredgerAttack:type===EnemyType.LAVA_DREDGER?createLavaDredgerAttack():undefined,
      cinderlingAttack:type===EnemyType.CINDERLING?createCinderlingAttack():undefined,
      calderaSeraphAttack:type===EnemyType.CALDERA_SERAPH?createCalderaSeraphAttack():undefined,
      enemyFormation: enemyFormation ?? undefined,
      flashTicks: 0,
      evolvedVariantId: evolvedProfile?.id,
      evolvedSignature: evolvedProfile?.signature,
      evolvedContactDamageMultiplier:
        evolvedProfile?.contactDamageMultiplier,
      evolvedAttackRateMultiplier:
        evolvedProfile?.attackRateMultiplier,
      evolvedProjectileSpeedMultiplier:
        evolvedProfile?.projectileSpeedMultiplier,
      evolvedRewardMultiplier:
        evolvedProfile?.rewardMultiplier,
      evolvedSpecialIntensity:
        evolvedProfile?.specialIntensity,
      milestoneKind:
        spawningMiniboss ? "MINIBOSS" : undefined,
      milestoneId:
        spawningMiniboss && minibossProfile
          ? minibossProfile.milestoneId
          : undefined,
      milestoneMovementSpeedMultiplier:
        spawningMiniboss && minibossProfile
          ? minibossProfile.movementSpeedMultiplier
          : undefined,
      milestoneContactDamageMultiplier:
        spawningMiniboss && minibossProfile
          ? minibossProfile.contactDamageMultiplier
          : undefined,
      milestoneRewardMultiplier:
        spawningMiniboss && minibossProfile
          ? minibossProfile.rewardMultiplier
          : undefined,
    });

    if(type===EnemyType.SPAN_WARDEN){
      playEliteChargeSound();
      addFloatingText("SPAN WARDEN",ex,ey-44,"#a5f3fc");
    }
    if (spawningMiniboss) {
      minibossGateRef.current =
        markRuntimeMinibossSpawned(
          minibossGateRef.current,
        );
      playHeavyImpactSound();
      triggerExplosion(
        particlesRef.current,
        getQualityConfig(stats.qualityPreset)
          .maxParticles,
        ParticleType.BOSS_ENTRY,
        ex,
        ey,
        "#fbbf24",
        30,
        2.2,
      );
      postDialogue("COMPANION", COMPANION.warden());
    }

    waveBudgetSpawnedRef.current += 1;

    // Check for Threat Intel Popup triggering on spawn
    const knownThreats = statsRef.current?.discoveredThreats || stats.discoveredThreats || [];
    const targetThreats = [EnemyType.DRONE, EnemyType.DISRUPTOR, EnemyType.BLACKOUT_ELITE, EnemyType.BOSS_DEVOURER];
    if (!labRef.current && targetThreats.includes(type) && !knownThreats.includes(type)) {
      setPausedState(true);
      setActiveThreatIntel(type);
      
      const nextThreats = [...knownThreats, type];
      const nextStats = {
        ...(statsRef.current || stats),
        discoveredThreats: nextThreats
      };
      updateStatsAndSave(nextStats);
    }
  };

  // --- THE PACT BEFORE A BOSS (ES-18C) ---
  const closeContractOffer = () => {
    if (contractOfferRef.current) setUpgradeSelectionOpen(false);
    contractOfferRef.current = null;
    setContractOffer(null);
  };

  const rematchBoss = (sector: number) => { const universe = universeNow(); return universe ? bossIn(universe, sector) : selectInfiniteWorldBoss(sector); };
  /** The fight waits, with the same pause as an upgrade, until the pilot answers. */
  const offerBossContract = (rematchProfile: InfiniteBossRematchProfile | null = null): boolean => {
    bossContractRef.current = null;
    if (scoreAttackActivationRef.current) return false;
    const world = worldRouteRunActiveRef.current ? worldRouteThemeRef.current : null;
    const chassis = rematchProfile ? rematchBoss(rematchProfile.sector) ?? "DEVOURER"
      : isAsteria(Boolean(world), worldRouteThemeRef.current) ? "ASTERIA_ARCHON"
      : isFerrum(Boolean(world), worldRouteThemeRef.current) ? "FERRUM_OMEGA"
      : isPyra(Boolean(world), worldRouteThemeRef.current) ? "PYRA_SOLFERNAX" : "DEVOURER";
    // ES-27: with these two there is nothing to negotiate.
    if (isDuelBoss(chassis)) return false;
    const family = rematchProfile && chassis === "DEVOURER"
      ? getInfiniteBossFamilyProfile(rematchProfile.bossIdentity) : null;
    const profile = getBossChassisProfile(chassis);
    const offer: ContractOffer = {
      chassis, rematchProfile,
      bossName: localizeBossText(family?.displayName ?? profile.displayName, language),
      color: family?.color ?? profile.color,
      clauses: offerClauses(chassis, (dailyRef.current?.seed ?? runStartTimeRef.current) + currentWaveRef.current * 7),
    };
    contractOfferRef.current = offer;
    setContractOffer(offer);
    setUpgradeSelectionOpen(true);
    playBossArrivalSound();
    return true;
  };

  const signBossContract = (index: number | null) => {
    const offer = contractOfferRef.current;
    if (!offer) return;
    const clause = index === null ? null : offer.clauses[index];
    bossContractRef.current = clause
      ? { chassis: offer.chassis, veto: clause.veto.id, boost: clause.boost.id } : null;
    closeContractOffer();
    playClickSound();
    spawnBoss(offer.rematchProfile);
  };

  /** Only a victory pays, and only once. */
  const payBossContract = () => {
    if (!bossContractRef.current) return;
    bossContractRef.current = null;
    nanoCreditsRef.current += CONTRACT_CREDITS;
    runNanoCreditsEarnedRef.current += CONTRACT_CREDITS;
    setNanoCredits(nanoCreditsRef.current);
    scoreRef.current += CONTRACT_SCORE;
    const { x, y } = playerPosRef.current;
    addFloatingText(language === "es" ? `PACTO CUMPLIDO · +${CONTRACT_CREDITS}` : `PACT FULFILLED · +${CONTRACT_CREDITS}`,
      x, y - 70, "#fde68a");
  };

  // --- SPAWN GIANT DEVOURER BOSS ---
  // Legacy section boundary retained; H7 routes this boundary through the shared chassis engine.
  // --- SPAWN SHARED BOSS CHASSIS ---
  const spawnBoss = (
    rematchProfile: InfiniteBossRematchProfile | null = null,
    stage: BossEncounterStage = "PRIMARY",
  ) => {
    // Legacy boss entry/replacement revokes; never issues an Architect ticket.
    architectEncounterSlotRef.current = revokeBlackoutArchitectDormantEncounter();
    clearArchitectQaDiagnostic();
    architectEngineIdentityOwnerRef.current?.revoke();
    returnEveryCaptive();
    enemiesRef.current = [];
    enemyFormationDirectorRef.current =
      createLiveEnemyFormationDirectorState();
    pendingCommandLinkBreakRef.current = null;
    pendingCommandLinkPulseRef.current = null;
    hazardZonesRef.current = [];

    const isRematch = rematchProfile !== null;
    const raidProfile =
      stage === "RAID_ESCALATION"
        ? (rematchProfile?.raidEscalation ?? null)
        : null;
    if (stage === "RAID_ESCALATION" && !raidProfile) return;

    // Exclusive world encounter identity; shared Campaign descriptor stays untouched.
    const archonEncounter=!isRematch && stage==="PRIMARY"
      ?resolveAsteriaArchonEncounter(isAsteria(worldRouteRunActiveRef.current,worldRouteThemeRef.current),
        getCurrentRuntimeDescriptor()):null;
    const omegaEncounter=!isRematch && stage==="PRIMARY"
      ?resolveOmegaFoundryEncounter(isFerrum(worldRouteRunActiveRef.current,worldRouteThemeRef.current),
        getCurrentRuntimeDescriptor()):null;
    const solfernaxEncounter=!isRematch && stage==="PRIMARY"
      ?resolveSolfernaxEncounter(isPyra(worldRouteRunActiveRef.current,worldRouteThemeRef.current),
        getCurrentRuntimeDescriptor()):null;
    // ES-14C: Infinite rematches meet the boss of the world being crossed.
    const infiniteWorldBoss = rematchProfile && stage === "PRIMARY"
      ? rematchBoss(rematchProfile.sector) : null;
    // ES-23C: the boss of the trip is the same one wherever it is met, with whatever it is still missing.
    const trip = expeditionRef.current, quarry = !isRematch && stage === "PRIMARY" && trip ? trip.quarry : null, meeting = huntRef.current;
    // ES-27: two of the climb belong to no world.
    const summoned = stage === "PRIMARY" ? summitRef.current?.duels[summitRef.current.duel].boss : undefined;
    const chassisId=quarry?bossOfWorld(quarry.world):isDuelBoss(summoned)?summoned:solfernaxEncounter?"PYRA_SOLFERNAX":
      omegaEncounter?"FERRUM_OMEGA":
      archonEncounter?"ASTERIA_ARCHON":
      infiniteWorldBoss ?? (raidProfile?.chassis??"DEVOURER");
    // A pact binds the boss it was offered for, never the raid that follows.
    if (stage !== "PRIMARY") bossContractRef.current = null;
    const chassisProfile = getBossChassisProfile(chassisId);
    const familyProfile =
      rematchProfile && stage === "PRIMARY" && !infiniteWorldBoss
        ? getInfiniteBossFamilyProfile(rematchProfile.bossIdentity)
        : null;
    bossActiveRef.current = true;

    if (isRematch && stage === "PRIMARY") {
      activeBossRematchProfileRef.current = rematchProfile;
    }

    if (!isRematch && !meeting) {
      bossSessionStartTimeRef.current = Date.now();
      const currentStats = statsRef.current || stats;
      const nextStats = {
        ...currentStats,
        bossAttempts: (currentStats.bossAttempts || 0) + 1,
      };
      updateStatsAndSave(nextStats);
    }

    const healthMultiplier =
      raidProfile?.healthMultiplier ??
      rematchProfile?.healthMultiplier ??
      // ES-21A: the last boss of a trip is as strong as what the Devourer fed it.
      (summitRef.current ? SUMMIT_HEALTH[summitRef.current.duel] : hungerHealth(expeditionRef.current));
    const health = chassisProfile.baseHealth * healthMultiplier * BOSS_RESILIENCE;
    const damageMultiplier =
      raidProfile?.damageMultiplier ?? rematchProfile?.damageMultiplier ??
      (quarry ? quarryPower(quarry.broken) * (meeting ? MEETING_POWER[meeting.stop] ?? 1 : 1) : undefined);
    const attackRateMultiplier =
      raidProfile?.attackRateMultiplier ?? rematchProfile?.attackRateMultiplier ?? (quarry ? quarryPace(quarry.broken) : undefined);
    const rewardMultiplier =
      raidProfile?.rewardMultiplier ?? rematchProfile?.rewardMultiplier;

    const boss: Enemy = {
      id:
        stage === "RAID_ESCALATION"
          ? `${chassisId.toLowerCase()}_${rematchProfile?.sector ?? "infinite"}`
          : isRematch
            ? `${rematchProfile?.bossIdentity.toLowerCase() ?? "infinite_boss"}_${rematchProfile?.sector ?? "infinite"}`
            : isDuelBoss(chassisId) ? `duel_${chassisId.toLowerCase()}`
            : solfernaxEncounter ?? omegaEncounter ?? archonEncounter ?? "blackout_devourer_boss",
      type: chassisProfile.enemyType,
      x: WORLD_WIDTH / 2,
      y: -80,
      vx: 0,
      vy: 0,
      health,
      maxHealth: health,
      speed: 0,
      size: chassisProfile.size,
      color: familyProfile?.color ?? chassisProfile.color,
      shootCooldown: 100,
      pulseCooldown: 180,
      contactDamageCooldown: 0,
      isDead: false,
      isBoss: true,
      bossPhase: 1,
      flashTicks: 0,
      milestoneKind: isRematch ? "BOSS_REMATCH" : undefined,
      milestoneId: rematchProfile?.milestoneId,
      milestoneSector: rematchProfile?.sector,
      infiniteBossIdentity:
        stage === "PRIMARY" && !infiniteWorldBoss
          ? rematchProfile?.bossIdentity : undefined,
      bossChassis: chassisId,
      archonAttack:chassisId==="ASTERIA_ARCHON"?createThresholdArchonAttack():undefined,
      omegaAttack:chassisId==="FERRUM_OMEGA"?createOmegaFoundryAttack():undefined,
      solfernaxAttack:chassisId==="PYRA_SOLFERNAX"?createSolfernaxAttack():undefined,
      ...(isDuelBoss(chassisId) ? birthOf(chassisId, swarmRef.current, currentScene()) : {}),
      bossEncounterStage: stage,
      milestoneContactDamageMultiplier: damageMultiplier,
      milestoneDamageMultiplier: damageMultiplier,
      milestoneAttackRateMultiplier: attackRateMultiplier,
      milestoneRewardMultiplier: rewardMultiplier,
    };

    if (quarry) {
      boss.health = health * quarryHealth(quarry.broken);
      boss.bornBroken = boss.brokenPlates = quarry.broken;
      if (meeting) {
        boss.id = `${boss.id}_meeting_${meeting.stop}`;
        boss.fleesAt = health * fleesAt(quarry.broken);
      }
    }

    // Opening on another pattern is not a change of phase: no transition plays.
    const phase = contractPattern(bossContractRef.current, chassisId, 1);
    if (boss.archonAttack) boss.archonAttack = { ...boss.archonAttack, phase };
    if (boss.omegaAttack) boss.omegaAttack = { ...boss.omegaAttack, phase };
    if (boss.solfernaxAttack) boss.solfernaxAttack = { ...boss.solfernaxAttack, phase };

    enemiesRef.current.push(boss);
    bossRef.current = boss;

    bossIntroTimeRef.current = chassisProfile.introDurationMs;
    setBossIntroTime(chassisProfile.introDurationMs);
    setBossHp(boss.health);
    setBossMaxHp(health);
    setBossPhase(1);
    setBossAttackName(null);
    setBossShieldNodes(0);
    setIsCoreExposed(false);
    setBossTransitionName(null);

    bossAttackTimerRef.current = 1000;
    bossCurrentAttackRef.current = null;
    bossAttackTelegraphRef.current = 0;
    bossAttackDurationRef.current = 0;
    bossAttackAngleRef.current = 0;
    bossAttackTargetPosRef.current = {
      x: WORLD_WIDTH / 2,
      y: WORLD_HEIGHT / 2,
    };
    shieldNodesRef.current = [];
    coreExposedTimerRef.current = 0;
    phaseTransitionTimerRef.current = 0;
    bossSummonTimersRef.current = {};
    bossHunterWaveCooldownRef.current = 8000;
    bossHunterWaveTelegraphRef.current = 0;
    gravityWellPulseTimerRef.current = 0;
    shownThreatIntelsRef.current = [];

    triggerExplosion(
      particlesRef.current,
      getQualityConfig(stats.qualityPreset).maxParticles,
      ParticleType.BOSS_ENTRY,
      WORLD_WIDTH / 2,
      WORLD_HEIGHT / 2,
      chassisProfile.color,
      40,
    );

    if (isRematch && stage === "PRIMARY") {
      bossRematchGateRef.current = markRuntimeBossRematchSpawned(
        bossRematchGateRef.current,
      );
    }

    if (isRematch) {
      setWaveName(
        stage === "RAID_ESCALATION"
          ? `${chassisProfile.displayName.toUpperCase()} // RAID SECTOR ${rematchProfile?.sector ?? currentWaveRef.current}`
          : `${(familyProfile?.displayName ?? chassisProfile.displayName).toUpperCase()} // SECTOR ${rematchProfile?.sector ?? currentWaveRef.current}`,
      );
    }

    startBgm("HIGH_INTENSITY");
    playBossArrivalSound();
    feelTogether(feelingsRef.current, "AWE", timeElapsedRef.current, 2_800);
    postDialogue("COMPANION", quarry ? meeting ? COMPANION.huntNear(quarry.name, quarry.broken) : COMPANION.huntLast(quarry.name, quarry.broken)
        : stage === "RAID_ESCALATION" ? COMPANION.raid(chassisProfile.displayName, chassisProfile.weakpoints.count)
        : isRematch ? COMPANION.bossReturns(familyProfile?.displayName ?? chassisProfile.displayName)
        : COMPANION.bossEnters(solfernaxEncounter ? "SOLFERNAX" : archonEncounter ? "ARCHON" : omegaEncounter ? "OMEGA" : "DEVOURER"));

    if (stage === "RAID_ESCALATION") {
      spawnBossShieldNodes(boss);
    }
  };

  const skipBossIntro = () => {
    if (bossIntroTimeRef.current === null) return;
    bossIntroTimeRef.current = null;
    setBossIntroTime(null);
    if (bossRef.current) {
      bossRef.current.y = 150;
    }
    playHeavyImpactSound();
    const activeChassis = getBossChassisProfile(
      bossRef.current?.bossChassis ?? "DEVOURER",
    );
    postDialogue("COMPANION", COMPANION.fight(activeChassis.displayName));
  };

  const spawnBossShieldNodes = (boss: Enemy) => {
    const chassis = getBossChassisProfile(boss.bossChassis ?? "DEVOURER");
    const weakpoints = chassis.weakpoints;
    const wormChain =
      weakpoints.motion === "SERPENTINE"
        ? createWormSegmentChain(
            weakpoints.count,
            { x: boss.x, y: boss.y },
            weakpoints.chainPhysics,
          )
        : [];

    shieldNodesRef.current = [];
    for (let i = 0; i < weakpoints.count; i++) {
      const angle = (i * Math.PI * 2) / weakpoints.count;
      const wormSegment = wormChain[i];
      shieldNodesRef.current.push({
        id: wormSegment?.id ?? Math.random().toString(),
        x: wormSegment?.x ?? boss.x + Math.cos(angle) * weakpoints.radiusX,
        y: wormSegment?.y ?? boss.y + Math.sin(angle) * weakpoints.radiusY,
        vx: wormSegment?.vx ?? 0,
        vy: wormSegment?.vy ?? 0,
        health: weakpoints.health,
        maxHealth: weakpoints.health,
        angle,
        flashTicks: 0,
        motion: weakpoints.motion,
        radiusX: weakpoints.radiusX,
        radiusY: weakpoints.radiusY,
        angularVelocityPerFrame: weakpoints.angularVelocityPerFrame,
        collisionRadius: weakpoints.collisionRadius,
      });
    }
    setBossShieldNodes(weakpoints.count);
    playEliteChargeSound();
    postDialogue("COMPANION", COMPANION.guardsUp(chassis.id));
  };

  const spawnBossMinion = (type: EnemyType, x: number, y: number) => {
    if (enemiesRef.current.length >= MAX_ENEMIES) return;
    
    let hp = 15;
    let speed = 1.0;
    let size = 10;
    let color = "#ef4444";

    if (type === EnemyType.CRAWLER) { hp = 15; speed = 1.1; size = 10; color = "#ef4444"; }
    else if (type === EnemyType.DRONE) { hp = 25; speed = 0.8; size = 12; color = "#f97316"; }
    else if (type === EnemyType.PARASITE) { hp = 10; speed = 1.5; size = 8; color = "#fb7185"; }
    else if (type === EnemyType.DISRUPTOR) { hp = 40; speed = 0.7; size = 14; color = "#06b6d4"; }
    else if (type === EnemyType.RIFT_HUNTER) { hp = 34; speed = 1.55; size = 10; color = "#fb923c"; }
    else if (type === EnemyType.VOID_ANCHOR) { hp = 65; speed = 0.35; size = 16; color = "#22d3ee"; }
    else if (type === EnemyType.SIEGE_PRISM) { hp = 52; speed = 0.42; size = 14; color = "#f472b6"; }

    enemiesRef.current.push({
      id: Math.random().toString(),
      type,
      x,
      y,
      vx: (Math.random() - 0.5) * 0.5,
      vy: (Math.random() - 0.5) * 0.5,
      health: hp,
      maxHealth: hp,
      speed,
      size,
      color,
      shootCooldown: 80 + Math.random() * 80,
      pulseCooldown: 120,
      contactDamageCooldown: 0,
      isDead: false,
      isBoss: false,
      isMinion: true,
      flashTicks: 0
    });
  };

  /** Under a pact two phases can share a pattern: the HUD still counts them. */
  const notePactPhase = (boss: Enemy, healthPhase: number) => {
    if (boss.bossPhase === healthPhase) return;
    boss.bossPhase = healthPhase;
    setBossPhase(healthPhase);
    bossMaxPhaseReachedRef.current = Math.max(bossMaxPhaseReachedRef.current, healthPhase);
  };
  const pactPhaseTitle = (boss: Enemy, healthPhase: number, pattern: number): string | null => {
    const attacks = bossContractRef.current && PHASED_ATTACKS[boss.bossChassis ?? "DEVOURER"];
    if (!attacks) return null;
    const label = language === "es" ? "FASE" : "PHASE";
    return `${label} ${"I".repeat(healthPhase)}: ${attacks[pattern - 1].name[language].toUpperCase()}`;
  };

  /** ES-27: El Reverso and La Cacofonía decide; the engine's own damage, panel, sounds and swarm answer. */
  const updateDuelBoss = (boss: Enemy, id: DuelBossId, delta: number) => {
    const pilot = playerPosRef.current, es = language === "es";
    if (phaseTransitionTimerRef.current > 0) {
      phaseTransitionTimerRef.current = Math.max(0, phaseTransitionTimerRef.current - delta);
      if (phaseTransitionTimerRef.current === 0) setBossTransitionName(null);
    }
    const news = stepDuelBoss(boss, {
      deltaMs: delta, pilot, swarm: swarmRef.current, musicInMs: musicBeatInMs(), mirrorRoom: isTallWorld() ? 105 : 250,
    });
    if (news.phase) {
      setBossPhase(news.phase);
      bossMaxPhaseReachedRef.current = Math.max(bossMaxPhaseReachedRef.current, news.phase);
      phaseTransitionTimerRef.current = 1_500;
      setBossTransitionName(DUEL_PHASES[id][news.phase - 2][language]);
      playBossPhaseTransitionSound();
    }
    setBossAttackName(news.attack?.[language] ?? null);
    setIsCoreExposed(news.open);
    if (news.announced) playBossChargeSound();
    if (news.landed) playDisruptorPulseSound();
    if (news.pull) {
      pilot.x += news.pull.x;
      pilot.y += news.pull.y;
    }
    for (const { damage } of news.hits) damagePlayerFromBoss(damage, id.toLowerCase());
    if (news.opened) {
      playEliteChargeSound();
      addFloatingText(boss.reverse ? (es ? "Quedó deslumbrado: ¡ahora!" : "It is dazzled: now!")
        : news.silence ? (es ? "¡Silencio! Golpéalo ahora" : "Silence! Strike now") : (es ? "Perdió el compás: ¡ahora!" : "It lost the beat: now!"), boss.x, boss.y - 104, "#8affc1");
    }
    if (news.stole.length > 0) {
      playBossChargeSound();
      postDialogue("COMPANION", COMPANION.robbed(news.stole.map(({ energy }) => energy)));
      syncSwarmMusic();
    }
    if (news.took) {
      const { energy, x, y } = news.took, { color } = getCollectibleEnergyDefinition(energy);
      playOrbiConvergenceSound("FIRE");
      touch("GAIN");
      pushShockwave(shockwavesRef.current, x, y, color, 40, 210, 4);
      addFloatingText(es ? `${energy} vuelve a tocar` : `${energy} plays again`, x, y - 26, color);
      syncSwarmMusic();
    }
  };

  const updateBossAI = (boss: Enemy, delta: number) => {
    if (huntRef.current && huntRef.current.fleeMs >= 0) return;
    const chassisProfile = getBossChassisProfile(boss.bossChassis ?? "DEVOURER");

    // 1. INTRO CINEMATIC TICK
    if (bossIntroTimeRef.current !== null) {
      bossIntroTimeRef.current -= delta;
      setBossIntroTime(Math.max(0, bossIntroTimeRef.current));

      // Slow vertical hover entry
      const entered = 1 - Math.max(0, bossIntroTimeRef.current) / chassisProfile.introDurationMs;
      // ES-24B: standing up, it comes down to meet the pilot instead of waiting far above.
      // ES-27: the two of the duels come lower, so everything around them can be seen and reached.
      const rest = isTallWorld() ? Math.max(150, playerPosRef.current.y - 300) : isDuelBoss(boss.bossChassis) ? 255 : 150;
      boss.y = rest - (1 - entered) * 230 - (isTallWorld() ? (1 - entered) * 240 : 0);
      boss.x = isTallWorld() ? Math.max(200, Math.min(WORLD_WIDTH - 200, playerPosRef.current.x)) : WORLD_WIDTH / 2;

      // Center camera gradually between Foton and Boss
      const cam = cameraStateRef.current;
      const targetMidX = (playerPosRef.current.x + boss.x) / 2 - cam.viewportWidth / 2;
      const targetMidY = (playerPosRef.current.y + boss.y) / 2 - cam.viewportHeight / 2;
      cam.cameraX += (targetMidX - cam.cameraX) * 0.05 * (delta / 16.6);
      cam.cameraY += (targetMidY - cam.cameraY) * 0.05 * (delta / 16.6);

      if (bossIntroTimeRef.current <= 0) {
        bossIntroTimeRef.current = null;
        setBossIntroTime(null);
        playHeavyImpactSound();
        postDialogue("COMPANION", COMPANION.fight(chassisProfile.displayName));
      }
      return;
    }

    if (isDuelBoss(boss.bossChassis)) { updateDuelBoss(boss, boss.bossChassis, delta); return; }

    // PYRA-06: real canonical boss entity and cooldowns, with original
    // timed hazard geometry and a post-attack ORBI reactor window.
    if(boss.type===EnemyType.BOSS_SOLFERNAX && boss.solfernaxAttack){
      if(phaseTransitionTimerRef.current>0){
        phaseTransitionTimerRef.current=Math.max(0,phaseTransitionTimerRef.current-delta);
        if(phaseTransitionTimerRef.current===0)setBossTransitionName(null);
        return;
      }
      const healthPhase=getSolfernaxPhase(boss.health,boss.maxHealth);
      const phase=contractPattern(bossContractRef.current,"PYRA_SOLFERNAX",healthPhase);
      const step=stepSolfernax(boss.solfernaxAttack,boss,
        playerPosRef.current,delta,phase);
      boss.solfernaxAttack=step.attack;
      if(step.phaseChanged||phase!==healthPhase)notePactPhase(boss,healthPhase);
      if(step.phaseChanged){
        boss.bossPhase=healthPhase;setBossPhase(healthPhase);
        bossMaxPhaseReachedRef.current=Math.max(bossMaxPhaseReachedRef.current,healthPhase);
        phaseTransitionTimerRef.current=1650;
        setBossTransitionName(pactPhaseTitle(boss,healthPhase,phase)??(phase===2?"FASE II: COMPUERTAS TERMICAS":
          "FASE III: COLAPSO DEL NUCLEO"));
        setBossAttackName(null);setIsCoreExposed(false);
        playBossPhaseTransitionSound();
        addFloatingText(phase===2?"THERMAL GATES":"CORE COLLAPSE",
          boss.x,boss.y-98,"#fde68a");
        return;
      }
      if(step.warned){
        setBossAttackName(SOLFERNAX_ATTACK_NAMES[phase]);
        playBossChargeSound();
        addFloatingText(phase===1?"RESPIRADEROS":
          phase===2?"COMPUERTAS":"COLAPSO ANUNCIADO",
          boss.x,boss.y-98,"#fbbf24");
      }
      if(step.fired)playDisruptorPulseSound();
      if(step.exposed){
        setIsCoreExposed(true);setBossAttackName(null);
        playEliteChargeSound();
        addFloatingText("REACTOR ENFRIADO / EXPUESTO",
          boss.x,boss.y-102,"#fef08a");
      }
      if(!["EXPOSED","WARNING","ACTIVE"].includes(step.attack.stage))
        setIsCoreExposed(false);
      // Attack contact and player invulnerability still belong to the
      // existing boss-damage API. Never damage during a warning.
      if(solfernaxAttackContact(step.attack,boss,playerPosRef.current))
        damagePlayerFromBoss(phase===3?15:phase===2?13:11,
          phase===1?"solfernax_molten_vents":
          phase===2?"solfernax_thermal_gates":"solfernax_controlled_collapse");
      return;
    }

    // WBE-01F: the current boss entity, cooldown, hit resolver and rewards
    // remain authoritative. Only ASTERIA's phase choreography is original.
    if(boss.type===EnemyType.BOSS_ARCHON && boss.archonAttack){
      if(phaseTransitionTimerRef.current>0){
        phaseTransitionTimerRef.current=Math.max(0,phaseTransitionTimerRef.current-delta);
        if(phaseTransitionTimerRef.current===0)setBossTransitionName(null);
        return;
      }
      const healthPhase=getThresholdArchonPhase(boss.health,boss.maxHealth);
      const phase=contractPattern(bossContractRef.current,"ASTERIA_ARCHON",healthPhase);
      const step=stepThresholdArchon(boss.archonAttack,boss,
        playerPosRef.current,delta,phase);
      boss.archonAttack=step.attack;
      if(step.phaseChanged||phase!==healthPhase)notePactPhase(boss,healthPhase);
      if(step.phaseChanged){
        boss.bossPhase=healthPhase;
        setBossPhase(healthPhase);
        bossMaxPhaseReachedRef.current=Math.max(bossMaxPhaseReachedRef.current,healthPhase);
        phaseTransitionTimerRef.current=1700;
        setBossTransitionName(pactPhaseTitle(boss,healthPhase,phase)??(phase===2?"FASE II: CORREDORES DE BALIZAS":"FASE III: SOBRECARGA DE ANILLOS"));
        setBossAttackName(null);setIsCoreExposed(false);
        playBossPhaseTransitionSound();
        addFloatingText(phase===2?"TRI-BEACON":"RING OVERLOAD",boss.x,boss.y-72,"#facc15");
        return;
      }
      if(step.announced){
        setBossAttackName(ARCHON_ATTACK_NAMES[phase]);
        playBossChargeSound();
        addFloatingText(phase===1?"TELESCOPIC SWEEP":phase===2?"THREE BEACONS":"RING OVERLOAD",
          boss.x,boss.y-80,"#fde68a");
      }
      if(step.committed)playDisruptorPulseSound();
      if(step.openedCore){
        setIsCoreExposed(true);setBossAttackName(null);
        playEliteChargeSound();
        addFloatingText("NUCLEO EXPUESTO",boss.x,boss.y-83,"#67e8f9");
      }
      if(step.attack.stage!=="EXPOSED" && step.attack.stage!=="ACTIVE" &&
        step.attack.stage!=="WARNING")setIsCoreExposed(false);
      if(step.contact)damagePlayerFromBoss(phase===3?14:phase===2?12:11,
        phase===1?"archon_rail_sweep":phase===2?"archon_tri_beacon":"archon_ring_overload");
      return;
    }


    // FERRUM-04: original attack director; shared boss core remains the sole
    // authority over player health/cooldowns, ORBI hits, score and victory.
    if(boss.type===EnemyType.BOSS_OMEGA && boss.omegaAttack){
      if(phaseTransitionTimerRef.current>0){
        phaseTransitionTimerRef.current=Math.max(0,phaseTransitionTimerRef.current-delta);
        if(phaseTransitionTimerRef.current===0)setBossTransitionName(null);
        return;
      }
      const healthPhase=getOmegaFoundryPhase(boss.health,boss.maxHealth);
      const phase=contractPattern(bossContractRef.current,"FERRUM_OMEGA",healthPhase);
      const step=stepOmegaFoundry(boss.omegaAttack,boss,playerPosRef.current,delta,phase);
      boss.omegaAttack=step.attack;
      if(step.phaseChanged||phase!==healthPhase)notePactPhase(boss,healthPhase);
      if(step.phaseChanged){
        boss.bossPhase=healthPhase;setBossPhase(healthPhase);
        bossMaxPhaseReachedRef.current=Math.max(bossMaxPhaseReachedRef.current,healthPhase);
        phaseTransitionTimerRef.current=1550;
        setBossTransitionName(pactPhaseTitle(boss,healthPhase,phase)??(phase===2?"FASE II: CADENA DE ENSAMBLAJE":"FASE III: REACTOR Y CORRIENTES"));
        setBossAttackName(null);setIsCoreExposed(false);
        playBossPhaseTransitionSound();
        addFloatingText(phase===2?"GEAR PRODUCTION":"REACTOR SWEEP",boss.x,boss.y-85,"#fb923c");
        return;
      }
      if(step.announced){
        setBossAttackName(OMEGA_ATTACK_NAMES[phase]);
        playBossChargeSound();
        addFloatingText(phase===1?"PISTON ARMS":phase===2?"GEARS INBOUND":"CONVEYORS",
          boss.x,boss.y-90,"#fbbf24");
      }
      if(step.committed)playDisruptorPulseSound();
      if(step.assemblyPulse){
        let living=0;
        for(const ally of enemiesRef.current){
          if(!ally.isDead&&ally.omegaGearSourceId===boss.id)living++;
        }
        const count=Math.min(omegaGearSlots(living,contractDamage(bossContractRef.current,"omega_gear_assembly")>1?3:2),Math.max(0,MAX_ENEMIES-enemiesRef.current.length));
        for(let i=0;i<count;i++){
          const side=i%2===0?-1:1;
          enemiesRef.current.push({
            id:`${boss.id}:gear:${step.attack.cycle}:${i}`,
            type:EnemyType.SHADE_GEAR,
            x:boss.x+side*90,y:boss.y+52,
            vx:0,vy:0,health:46,maxHealth:46,speed:1.05,
            size:13,color:"#fb923c",
            shootCooldown:100,pulseCooldown:110,contactDamageCooldown:0,
            isDead:false,isBoss:false,isMinion:true,flashTicks:0,
            shadeGearAttack:createShadeGearAttack(),omegaGearSourceId:boss.id,
          });
        }
        if(count>0){
          playBossShardsSound();
          addFloatingText(`ASSEMBLY +${count} / 4`,boss.x,boss.y+85,"#fdba74");
        }
      }
      if(step.exposed){
        setIsCoreExposed(true);setBossAttackName(null);
        playEliteChargeSound();
        addFloatingText("REACTOR EXPUESTO",boss.x,boss.y-98,"#fef08a");
      }
      if(!["EXPOSED","ACTIVE","WARNING"].includes(step.attack.stage))
        setIsCoreExposed(false);
      if(omegaAttackContact(step.attack,boss,playerPosRef.current))
        damagePlayerFromBoss(phase===3?15:12,phase===1?"omega_piston_arms":"omega_conveyor_sweep");
      // The giant walking factory advances slowly only between locked attacks.
      // Keeping it stationary through WARNING/ACTIVE preserves readable lanes.
      if(step.attack.stage==="PREPARE"||step.attack.stage==="RECOVER"){
        const dx=playerPosRef.current.x-boss.x,dy=playerPosRef.current.y-boss.y;
        const distance=Math.hypot(dx,dy);
        if(distance>300){
          const travel=Math.min(delta*.032,distance-300);
          boss.x=Math.max(WORLD_BOUNDS.minX+85,Math.min(WORLD_BOUNDS.maxX-85,boss.x+dx/distance*travel));
          boss.y=Math.max(WORLD_BOUNDS.minY+85,Math.min(WORLD_BOUNDS.maxY-85,boss.y+dy/distance*travel));
        }
      }
      return;
    }

    // 2. PHASE TRANSITION TICK
    if (phaseTransitionTimerRef.current > 0) {
      phaseTransitionTimerRef.current -= delta;
      
      // Center camera on boss during transitions
      const cam = cameraStateRef.current;
      const targetX = boss.x - cam.viewportWidth / 2;
      const targetY = boss.y - cam.viewportHeight / 2;
      cam.cameraX += (targetX - cam.cameraX) * 0.05 * (delta / 16.6);
      cam.cameraY += (targetY - cam.cameraY) * 0.05 * (delta / 16.6);

      if (
        Math.random() <
        projectFrameProbability(0.15, delta)
      ) {
        triggerExplosion(
          particlesRef.current,
          getQualityConfig(stats.qualityPreset).maxParticles,
          ParticleType.BIOME_PORTAL,
          boss.x,
          boss.y,
          boss.bossPhase === 2 ? "#a855f7" : "#ec4899",
          4
        );
      }

      if (phaseTransitionTimerRef.current <= 0) {
        setBossTransitionName(null);
        bossAttackTimerRef.current = 1000;
      }
      return;
    }

    // 3. VULNERABILITY WINDOW TICK
    if (coreExposedTimerRef.current > 0) {
      coreExposedTimerRef.current -= delta;
      setIsCoreExposed(true);
      if (coreExposedTimerRef.current <= 0) {
        setIsCoreExposed(false);
        const phase = boss.bossPhase || 1;
        if (
          chassisProfile.id !== "WORM_SEGMENTS" &&
          (
            phase === 2 ||
            (chassisProfile.id === "TITAN_CORE" && phase <= 2)
          )
        ) {
          spawnBossShieldNodes(boss);
        }
      }
    }

    // 4. FIXED-COUNT BOSS WEAKPOINT POSITION UPDATES
    if (shieldNodesRef.current.length > 0) {
      if (chassisProfile.id === "WORM_SEGMENTS") {
        stepWormSegmentChainInPlace(
          shieldNodesRef.current,
          { x: boss.x, y: boss.y },
          delta,
          chassisProfile.weakpoints.chainPhysics,
        );
      } else {
        shieldNodesRef.current.forEach((node) => {
          if (node.motion === "ORBITAL") {
            node.angle += node.angularVelocityPerFrame * (delta / 16.6);
          }
          node.x = boss.x + Math.cos(node.angle) * node.radiusX;
          node.y = boss.y + Math.sin(node.angle) * node.radiusY;
        });
      }

      shieldNodesRef.current.forEach((node) => {
        node.flashTicks = decayFrameTicks(node.flashTicks, delta);

        if (Math.random() < projectFrameProbability(0.1, delta)) {
          const px = node.x + (Math.random() - 0.5) * 8;
          const py = node.y + (Math.random() - 0.5) * 8;
          pushVfxParticle({
            id: Math.random().toString(),
            type: ParticleType.FUSION,
            x: px,
            y: py,
            vx: (boss.x - px) * 0.08,
            vy: (boss.y - py) * 0.08,
            color: chassisProfile.color,
            size: 1.5,
            alpha: 1.0,
            life: 15,
            maxLife: 15,
          });
        }
      });
    }

    // Check Phase Transitions
    const hpPercentage = boss.health / boss.maxHealth;
    if ((boss.bossPhase || 1) === 1 && hpPercentage <= 0.70) {
      boss.bossPhase = 2;
      setBossPhase(2);
      if (!isActiveBossRematch()) {
        bossMaxPhaseReachedRef.current = Math.max(
          bossMaxPhaseReachedRef.current,
          2,
        );
      }
      playBossPhaseTransitionSound();
      phaseTransitionTimerRef.current = 2000;
      setBossTransitionName(
        chassisProfile.id === "WORM_SEGMENTS"
          ? "PHASE 2: RIFT COIL"
          : chassisProfile.id === "TITAN_CORE"
            ? "PHASE 2: SEGMENT FORTRESS"
            : "PHASE 2: COLLAPSE ENGINE",
      );
      hazardZonesRef.current = [];
      bossCurrentAttackRef.current = null;
      setBossAttackName(null);
      if (chassisProfile.id !== "WORM_SEGMENTS") {
        spawnBossShieldNodes(boss);
      }
      return;
    }
    if ((boss.bossPhase || 1) === 2 && hpPercentage <= 0.35) {
      boss.bossPhase = 3;
      setBossPhase(3);
      if (!isActiveBossRematch()) {
        bossMaxPhaseReachedRef.current = Math.max(
          bossMaxPhaseReachedRef.current,
          3,
        );
      }
      playBossPhaseTransitionSound();
      phaseTransitionTimerRef.current = 2000;
      setBossTransitionName(
        chassisProfile.id === "WORM_SEGMENTS"
          ? "PHASE 3: RIFT HEART"
          : chassisProfile.id === "TITAN_CORE"
            ? "PHASE 3: QUANTUM CORE"
            : "PHASE 3: SINGULARITY CROWN",
      );
      hazardZonesRef.current = [];
      bossCurrentAttackRef.current = null;
      setBossAttackName(null);
      if (chassisProfile.id !== "WORM_SEGMENTS") {
        shieldNodesRef.current = [];
        setBossShieldNodes(0);
        setIsCoreExposed(false);
        coreExposedTimerRef.current = 0;
      }
      return;
    }

    // 5. BOSS MOVEMENT AI
    if (bossCurrentAttackRef.current === "devourer_charge" && bossAttackTelegraphRef.current <= 0 && bossAttackDurationRef.current > 0) {
      boss.x += boss.vx * (delta / 16.6);
      boss.y += boss.vy * (delta / 16.6);

      let hitWall = false;
      if (boss.x < WORLD_BOUNDS.minX + 40) { boss.x = WORLD_BOUNDS.minX + 40; boss.vx *= -0.5; hitWall = true; }
      if (boss.x > WORLD_BOUNDS.maxX - 40) { boss.x = WORLD_BOUNDS.maxX - 40; boss.vx *= -0.5; hitWall = true; }
      if (boss.y < BOSS_CEILING) { boss.y = BOSS_CEILING; boss.vy *= -0.5; hitWall = true; }
      if (boss.y > WORLD_BOUNDS.maxY - 40) { boss.y = WORLD_BOUNDS.maxY - 40; boss.vy *= -0.5; hitWall = true; }

      if (hitWall) {
        screenShakeRef.current = 15;
        playHeavyImpactSound();
        triggerExplosion(
          particlesRef.current,
          getQualityConfig(stats.qualityPreset).maxParticles,
          ParticleType.ENEMY_DESTROYED,
          boss.x,
          boss.y,
          "#e11d48",
          12,
          1.8
        );
      }
    } else {
      const pursuit = projectBossPursuit({
        bossX: boss.x,
        bossY: boss.y,
        playerX: playerPosRef.current.x,
        playerY: playerPosRef.current.y,
        phase: boss.bossPhase || 1,
        deltaMs: delta,
        bounds: WORLD_BOUNDS,
        margin: 40,
      });
      boss.x = pursuit.x;
      boss.y = pursuit.y;
      keepBossInArena(boss);
    }

    if (chassisProfile.id === "DEVOURER") {
    // 6. SUMMON ADDS
    BLACKOUT_DEVOURER_CANON.summonRules.forEach((rule) => {
      if ((boss.bossPhase || 1) >= rule.phase) {
        const timerKey = rule.enemyType;
        if (bossSummonTimersRef.current[timerKey] === undefined) {
          bossSummonTimersRef.current[timerKey] = rule.cooldown;
        } else {
          bossSummonTimersRef.current[timerKey] -= delta;
          if (bossSummonTimersRef.current[timerKey] <= 0) {
            bossSummonTimersRef.current[timerKey] = rule.cooldown + Math.random() * 3000;

            const currentCount = countMinionsOfType(
              enemiesRef.current,
              rule.enemyType,
            );
            if (currentCount < rule.maxCount) {
              const spawnCount = Math.min(2, rule.maxCount - currentCount);
              for (let i = 0; i < spawnCount; i++) {
                const sx = boss.x + (i === 0 ? -60 : 60) + (Math.random() - 0.5) * 20;
                const sy = boss.y + 40 + Math.random() * 20;
                spawnBossMinion(rule.enemyType, sx, sy);
              }
            }
          }
        }
      }
    });

    if (chassisProfile.id === "DEVOURER") {
    // H3 HUNTER WAVE: bounded support ability. It pauses regular attack
    // selection during a readable 1.2s warning, then deploys a small fixed
    // package. No enemy scan or scheduler is added to the hot path.
    if (bossHunterWaveTelegraphRef.current > 0) {
      bossHunterWaveTelegraphRef.current -= delta;
      if (bossHunterWaveTelegraphRef.current <= 0) {
        const phase = boss.bossPhase || 1;
        const packageTypes = phase >= 3
          ? [EnemyType.PARASITE, EnemyType.PARASITE, EnemyType.DISRUPTOR, EnemyType.SPLITTER]
          : phase >= 2
            ? [EnemyType.CRAWLER, EnemyType.DRONE, EnemyType.SPLITTER]
            : [EnemyType.CRAWLER, EnemyType.CRAWLER, EnemyType.DRONE];
        for (let i = 0; i < packageTypes.length; i += 1) {
          if (enemiesRef.current.length >= MAX_ENEMIES - 1) break;
          const angle = (i / packageTypes.length) * Math.PI * 2;
          spawnBossMinion(
            packageTypes[i],
            boss.x + Math.cos(angle) * 72,
            boss.y + Math.sin(angle) * 56,
          );
        }
        bossHunterWaveCooldownRef.current = phase >= 3 ? 6000 : phase >= 2 ? 7200 : 8500;
        addFloatingText("HUNTER WAVE", boss.x, boss.y - 58, "#f97316");
      }
    } else {
      bossHunterWaveCooldownRef.current -= delta;
      if (
        bossHunterWaveCooldownRef.current <= 0 &&
        bossCurrentAttackRef.current === null &&
        phaseTransitionTimerRef.current <= 0
      ) {
        bossHunterWaveTelegraphRef.current = 1200;
        addFloatingText("HUNTER WAVE INCOMING", boss.x, boss.y - 58, "#fbbf24");
        if (!shownThreatIntelsRef.current.includes("hunter_wave")) {
          shownThreatIntelsRef.current.push("hunter_wave");
          postDialogue("COMPANION", COMPANION.hunters());
        }
      }
    }

    }

    // H5 boss-family specialist support reuses the existing summon timer map and hard enemy cap.
    if (boss.infiniteBossIdentity) {
      const family = getInfiniteBossFamilyProfile(boss.infiniteBossIdentity);
      const timerKey = `H5_${family.identity}`;
      const currentTimer = bossSummonTimersRef.current[timerKey];
      if (currentTimer === undefined) {
        bossSummonTimersRef.current[timerKey] = family.supportCooldownMs;
      } else {
        bossSummonTimersRef.current[timerKey] -= delta;
        if (bossSummonTimersRef.current[timerKey] <= 0) {
          bossSummonTimersRef.current[timerKey] = family.supportCooldownMs;
          const activeSupport = countMinionsOfType(
            enemiesRef.current,
            family.supportEnemyType,
          );
          if (
            activeSupport < family.supportMaxCount &&
            enemiesRef.current.length < MAX_ENEMIES
          ) {
            const angle = Math.random() * Math.PI * 2;
            spawnBossMinion(
              family.supportEnemyType,
              boss.x + Math.cos(angle) * 120,
              boss.y + Math.sin(angle) * 120,
            );
            addFloatingText(
              `${family.displayName.toUpperCase()} // SUPPORT VECTOR`,
              boss.x,
              boss.y - 58,
              family.color,
            );
          }
        }
      }
    }

    }

    // 7. ACTIVE ATTACK COOLDOWNS / SELECTION
    if (bossCurrentAttackRef.current === null && bossHunterWaveTelegraphRef.current <= 0) {
      const bossAttackRateMultiplier =
        boss.milestoneAttackRateMultiplier ?? 1;
      bossAttackTimerRef.current -=
        delta * bossAttackRateMultiplier;
      if (bossAttackTimerRef.current <= 0) {
        const planned = BLACKOUT_DEVOURER_CANON.attacks.find((a) =>
          a.id === bossNextAttackRef.current && a.minimumPhase <= (boss.bossPhase || 1));
        const chosen = planned ?? pickBossAttack(boss, bossLastAttacksRef.current);
        if (chosen) {
          bossCurrentAttackRef.current = chosen.id;
          setBossAttackName(chosen.displayName);
          // ES-16B: the next one is decided now, so the HUD can tell the truth.
          const following = pickBossAttack(boss, [...bossLastAttacksRef.current, chosen.id].slice(-2));
          bossNextAttackRef.current = following?.id ?? null;
          setBossNextAttackName(following?.displayName ?? null);
          bossAttackTelegraphRef.current = chosen.telegraphDuration;
          bossAttackDurationRef.current = chosen.id === "blackout_sweep" ? 5000 : (chosen.id === "rotating_eclipse_lanes" ? 6000 : 3000);
          bossAttackAngleRef.current = Math.atan2(playerPosRef.current.y - boss.y, playerPosRef.current.x - boss.x);
          bossAttackTargetPosRef.current = { x: playerPosRef.current.x, y: playerPosRef.current.y };

          if (
            !isActiveBossRematch() &&
            !bossAttacksSeenThisRunRef.current.includes(chosen.id)
          ) {
            bossAttacksSeenThisRunRef.current.push(chosen.id);
          }

          if (chosen.id === "devourer_beam") playBossChargeSound();
          else if (chosen.id === "gravity_well") playDisruptorChargeSound(true);
          else if (chosen.id === "orbital_shards") playBossShardsSound();
          else if (chosen.id === "blackout_sweep") playDisruptorPulseSound(true);
          else if (chosen.id === "singularity_pulse") playBossPulseSound();
          else if (chosen.id === "rotating_eclipse_lanes") playDisruptorPulseSound(true);
          else if (chosen.id === "devourer_charge") playBossChargeSound();

          if (!shownThreatIntelsRef.current.includes(chosen.id)) {
            shownThreatIntelsRef.current.push(chosen.id);
            postDialogue("COMPANION", COMPANION.bossAttack(chosen.displayName));
            addFloatingText(`WARNING: ${chosen.displayName.toUpperCase()}`, boss.x, boss.y - 45, chosen.warningColor || "#f43f5e");
          } else {
            addFloatingText(`PREPARING ${chosen.displayName.toUpperCase()}`, boss.x, boss.y - 45, chosen.warningColor || "#f43f5e");
          }
        }
      }
    } else {
      // 8. TELEGRAPH OR COMBAT ACTION PHASE TICK
      if (bossAttackTelegraphRef.current > 0) {
        bossAttackTelegraphRef.current -= delta;
        
        if (bossAttackTelegraphRef.current > 300) {
          if (bossCurrentAttackRef.current === "devourer_beam" || bossCurrentAttackRef.current === "devourer_charge") {
            bossAttackAngleRef.current = Math.atan2(playerPosRef.current.y - boss.y, playerPosRef.current.x - boss.x);
            bossAttackTargetPosRef.current = { x: playerPosRef.current.x, y: playerPosRef.current.y };
          }
        }

        if (bossAttackTelegraphRef.current <= 0) {
          if (bossCurrentAttackRef.current === "devourer_charge") {
            const angle = bossAttackAngleRef.current;
            boss.vx = Math.cos(angle) * 11.0;
            boss.vy = Math.sin(angle) * 11.0;
          }
        }
      } else if (bossAttackDurationRef.current > 0) {
        bossAttackDurationRef.current -= delta;

        executeBossAttackTicks(boss, delta);

        if (bossAttackDurationRef.current <= 0) {
          const finishedId = bossCurrentAttackRef.current;
          bossCurrentAttackRef.current = null;
          setBossAttackName(null);
          
          if (finishedId) bossLastAttacksRef.current.push(finishedId);
          if (bossLastAttacksRef.current.length > 2) bossLastAttacksRef.current.shift();

          bossAttackTimerRef.current = 2200 + Math.random() * 1800;
        }
      }
    }
  };

  /** Weighted choice among the attacks of this phase, never repeating the last two. */
  const pickBossAttack = (boss: Enemy, recent: readonly string[]) => {
    return chooseBossAttack(BLACKOUT_DEVOURER_CANON.attacks, boss.bossPhase || 1, recent,
      bossContractRef.current, (attack) => getBossChassisAttackWeight(boss.bossChassis, attack.id,
        getInfiniteBossAttackWeight(boss.infiniteBossIdentity, attack.id, attack.weight)), Math.random());
  };

  const executeBossAttackTicks = (boss: Enemy, delta: number) => {
    const attackId = bossCurrentAttackRef.current;
    if (!attackId) return;

    switch (attackId) {
      case "devourer_beam": {
        bossAttackAngleRef.current += 0.006 * (delta / 16.6);

        const beamLength = 1200;
        const px = playerPosRef.current.x;
        const py = playerPosRef.current.y;
        
        const bx = boss.x;
        const by = boss.y;
        const angle = bossAttackAngleRef.current;
        const dx = Math.cos(angle);
        const dy = Math.sin(angle);

        const t = Math.max(0, Math.min(beamLength, (px - bx) * dx + (py - by) * dy));
        const projX = bx + t * dx;
        const projY = by + t * dy;

        const beamDx = px - projX;
        const beamDy = py - projY;
        const distToBeamSquared =
          beamDx * beamDx + beamDy * beamDy;
        if (distToBeamSquared < 25 * 25) {
          damagePlayerFromBoss(1.6 * (delta / 16.6), "devourer_beam");
        }
        
        if (
          Math.random() <
          projectFrameProbability(0.4, delta)
        ) {
          const randDist = Math.random() * beamLength;
          pushVfxParticle({
            id: Math.random().toString(),
            type: ParticleType.FUSION,
            x: bx + randDist * dx + (Math.random() - 0.5) * 15,
            y: by + randDist * dy + (Math.random() - 0.5) * 15,
            vx: (Math.random() - 0.5) * 1.5,
            vy: (Math.random() - 0.5) * 1.5,
            color: "#f43f5e",
            size: 2.0,
            alpha: 1.0,
            life: 25,
            maxLife: 25
          });
        }
        break;
      }

      case "gravity_well": {
        const gx = bossAttackTargetPosRef.current.x;
        const gy = bossAttackTargetPosRef.current.y;
        const pullRadius = 240;

        const fdx = gx - playerPosRef.current.x;
        const fdy = gy - playerPosRef.current.y;
        const fdist = Math.sqrt(fdx * fdx + fdy * fdy) || 1;
        if (fdist < pullRadius) {
          const pullForce = (1 - fdist / pullRadius) * 2.8;
          playerPosRef.current.x += (fdx / fdist) * pullForce * (delta / 16.6);
          playerPosRef.current.y += (fdy / fdist) * pullForce * (delta / 16.6);
          
          if (fdist < 30) {
            damagePlayerFromBoss(0.8 * (delta / 16.6), "gravity_well");
          }
        }

        swarmRef.current.forEach((m) => {
          const mdx = gx - m.x;
          const mdy = gy - m.y;
          const mdist = Math.sqrt(mdx * mdx + mdy * mdy) || 1;
          if (mdist < pullRadius) {
            const pullForce = (1 - mdist / pullRadius) * 3.5;
            m.x += (mdx / mdist) * pullForce * (delta / 16.6);
            m.y += (mdy / mdist) * pullForce * (delta / 16.6);
          }
        });

        if (
          Math.random() <
          projectFrameProbability(0.3, delta)
        ) {
          const pAngle = Math.random() * Math.PI * 2;
          const pDist = 30 + Math.random() * (pullRadius - 30);
          pushVfxParticle({
            id: Math.random().toString(),
            type: ParticleType.FUSION,
            x: gx + Math.cos(pAngle) * pDist,
            y: gy + Math.sin(pAngle) * pDist,
            vx: -Math.cos(pAngle) * 3.0,
            vy: -Math.sin(pAngle) * 3.0,
            color: "#a855f7",
            size: 1.5,
            alpha: 1.0,
            life: 30,
            maxLife: 30
          });
        }
        break;
      }

      case "orbital_shards": {
        bossAttackAngleRef.current += delta;
        if (bossAttackAngleRef.current >= 350) {
          bossAttackAngleRef.current = 0;
          playEnemyShootSound();

          const startAngle = Math.atan2(playerPosRef.current.y - boss.y, playerPosRef.current.x - boss.x);
          const spreads = [-0.25, 0, 0.25];
          spreads.forEach((spread) => {
            const finalAngle = startAngle + spread;
            projectilesRef.current.push({
              id: Math.random().toString(),
              fromPlayer: false,
              x: boss.x + Math.cos(finalAngle) * 45,
              y: boss.y + Math.sin(finalAngle) * 45,
              vx: Math.cos(finalAngle) * 4.8,
              vy: Math.sin(finalAngle) * 4.8,
              damage: 12,
              size: 4,
              color: "#3b82f6",
              life: 220,
              maxLife: 220,
              affinity: "solar"
            });
          });
        }
        break;
      }

      case "blackout_sweep": {
        bossAttackAngleRef.current += 0.004 * (delta / 16.6);

        const bx = boss.x;
        const by = boss.y;
        const px = playerPosRef.current.x;
        const py = playerPosRef.current.y;
        
        const angleToPlayer = Math.atan2(py - by, px - bx);
        
        let diff = Math.abs(angleToPlayer - bossAttackAngleRef.current);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;

        if (diff > 0.35) {
          damagePlayerFromBoss(1.0 * (delta / 16.6), "blackout_sweep");
        }

        if (
          Math.random() <
          projectFrameProbability(0.4, delta)
        ) {
          const pAngle = bossAttackAngleRef.current + 0.5 + Math.random() * (Math.PI * 2 - 1.0);
          const pDist = 50 + Math.random() * 300;
          pushVfxParticle({
            id: Math.random().toString(),
            type: ParticleType.FUSION,
            x: bx + Math.cos(pAngle) * pDist,
            y: by + Math.sin(pAngle) * pDist,
            vx: (Math.random() - 0.5) * 0.8,
            vy: (Math.random() - 0.5) * 0.8,
            color: "#fb923c",
            size: 2.2,
            alpha: 1.0,
            life: 20,
            maxLife: 20
          });
        }
        break;
      }

      case "singularity_pulse": {
        bossAttackAngleRef.current += 4.5 * (delta / 16.6);
        const pulseRadius = bossAttackAngleRef.current;

        const bx = boss.x;
        const by = boss.y;
        const px = playerPosRef.current.x;
        const py = playerPosRef.current.y;
        const dist = Math.sqrt((px - bx) * (px - bx) + (py - by) * (py - by));

        if (Math.abs(dist - pulseRadius) < 18) {
          const pAngle = Math.atan2(py - by, px - bx);
          playerPosRef.current.x += Math.cos(pAngle) * 20;
          playerPosRef.current.y += Math.sin(pAngle) * 20;
          damagePlayerFromBoss(15, "singularity_pulse");
          playHeavyImpactSound();
        }

        swarmRef.current.forEach((m) => {
          const mdist = Math.sqrt((m.x - bx) * (m.x - bx) + (m.y - by) * (m.y - by));
          if (Math.abs(mdist - pulseRadius) < 18) {
            const mAngle = Math.atan2(m.y - by, m.x - bx);
            m.x += Math.cos(mAngle) * 25;
            m.y += Math.sin(mAngle) * 25;
          }
        });
        break;
      }

      case "rotating_eclipse_lanes": {
        bossAttackAngleRef.current += 0.012 * (delta / 16.6);

        const bx = boss.x;
        const by = boss.y;
        const px = playerPosRef.current.x;
        const py = playerPosRef.current.y;
        const dist = Math.sqrt((px - bx) * (px - bx) + (py - by) * (py - by));

        const angleToPlayer = Math.atan2(py - by, px - bx);

        let hitLane = false;
        for (let i = 0; i < 3; i++) {
          const laneAngle = bossAttackAngleRef.current + (i * Math.PI * 2) / 3;
          let diff = Math.abs(angleToPlayer - laneAngle);
          while (diff > Math.PI) diff = Math.PI * 2 - diff;
          if (diff < 0.12 && dist < 500) {
            hitLane = true;
          }
        }

        if (hitLane) {
          damagePlayerFromBoss(1.2 * (delta / 16.6), "rotating_eclipse_lanes");
        }
        break;
      }

      case "devourer_charge": {
        if (
          Math.random() <
          projectFrameProbability(0.4, delta)
        ) {
          pushVfxParticle({
            id: Math.random().toString(),
            type: ParticleType.FUSION,
            x: boss.x + (Math.random() - 0.5) * 30,
            y: boss.y + (Math.random() - 0.5) * 30,
            vx: -boss.vx * 0.2,
            vy: -boss.vy * 0.2,
            color: "#e11d48",
            size: 2.0,
            alpha: 1.0,
            life: 15,
            maxLife: 15
          });
        }
        break;
      }
    }
  };

  // --- PRIMARY ENGINE GAME LOOP LOGIC ---
  const gameLoop = (timestamp: number) => {
    // ES-14B: requestAnimationFrame used to re-queue the closure created when
    // the run started, freezing every React value it reads (biome, relics,
    // quality) at that moment. A stale frame now hands over to the latest one.
    if (liveGameLoopRef.current !== gameLoop) {
      liveGameLoopRef.current(timestamp);
      return;
    }
    if (!loopActiveRef.current) return;

    // ES-16D: reading the map holds the run just like the upgrade cards.
    if (readsExpeditionMap()) {
      lastTimeRef.current = timestamp;
      frameHealthRef.current = resetFrameHealthState(frameHealthRef.current);
      requestAnimationFrame(gameLoop);
      return;
    }
    if (isPausedRef.current || isUpgradeSelectionOpenRef.current) {
      lastTimeRef.current = timestamp;
      frameHealthRef.current = resetFrameHealthState(
        frameHealthRef.current,
      );
      // Lifecycle suspension may win the race before the first active frame.
      // Draw one frozen frame once the canvas exists; never advance simulation.
      if (!suspendedFrameRenderedRef.current && canvasRef.current) {
        renderCanvasScene();
        suspendedFrameRenderedRef.current = true;
      }
      requestAnimationFrame(gameLoop);
      return;
    }

    suspendedFrameRenderedRef.current = false;
    // C2: only ONE genuine DEV-only projectile moves against four actual
    // Architect QA circles. Entire normal wave/enemy/FOTON/world engine remains
    // frozen. Never invoke legacy collision, boss AI, scoring or rewards.
    if (architectQaBossRef.current !== null) {
      const qaDelta = Math.max(0, Math.min(33.2, timestamp - lastTimeRef.current));
      lastTimeRef.current = timestamp;
      const qaBoss = architectQaBossRef.current;
      const qaGuard = architectQaGuardRef.current;
      const qaGeometry = architectQaCardinalsRef.current;
      if (import.meta.env.DEV && qaGuard && qaGeometry &&
          architectEngineIdentityOwnerRef.current?.isCurrent(
            qaGuard, qaBoss, bossRef.current, enemiesRef.current,
          ) === true) {
        // C4: move the existing real FOTON, NEVER the normal engine, swarm or AI.
        const qaFotonStep = stepBlackoutArchitectDevQaFotonMovement(
          playerPosRef.current,
          keysPressedRef.current,
          touchDirectionsRef.current,
          qaDelta,
          FORMATIONS[activeFormationRef.current].speedMod,
        );
        if (qaFotonStep !== null) {
          playerPosRef.current.x = qaFotonStep.x;
          playerPosRef.current.y = qaFotonStep.y;
          // QA-only camera follow, bounded by the same world viewport geometry.
          // Original camera coordinates are restored on every QA exit.
          const qaCamera = cameraStateRef.current;
          if (Number.isFinite(qaCamera.zoom) && qaCamera.zoom > 0 &&
              Number.isFinite(qaCamera.viewportWidth) &&
              Number.isFinite(qaCamera.viewportHeight)) {
            const maxQaCamX = Math.max(0, WORLD_WIDTH - qaCamera.viewportWidth / qaCamera.zoom);
            const maxQaCamY = Math.max(0, WORLD_HEIGHT - qaCamera.viewportHeight / qaCamera.zoom);
            const targetQaCamX = Math.max(0, Math.min(maxQaCamX,
              qaFotonStep.x - qaCamera.viewportWidth / (2 * qaCamera.zoom)));
            const targetQaCamY = Math.max(0, Math.min(maxQaCamY,
              qaFotonStep.y - qaCamera.viewportHeight / (2 * qaCamera.zoom)));
            qaCamera.cameraX = Math.max(0, Math.min(maxQaCamX,
              qaCamera.cameraX + (targetQaCamX - qaCamera.cameraX) * 0.18));
            qaCamera.cameraY = Math.max(0, Math.min(maxQaCamY,
              qaCamera.cameraY + (targetQaCamY - qaCamera.cameraY) * 0.18));
          }
        }
        // C5: real physical GRID_LOCK telegraph/hazard applied only to separate
        // QA hull; never mutate global FOTON shield, scores or legacy entities.
        let qaAttackObservation:ArchitectQaDirectorAttackObservation|null=null;
        let qaAttackPattern:ArchitectQaDirectorPattern="GRID_LOCK";
        const qaGrid = architectQaGridLockRef.current;
        if (qaGrid !== null) {
          const qaGridEvent = stepBlackoutArchitectDevQaGridLock(
            architectEngineIdentityOwnerRef.current,
            qaGuard,
            qaGrid,
            architectQaGridLockRef.current,
            qaBoss,
            bossRef.current,
            enemiesRef.current,
            playerPosRef.current,
            qaDelta,
          );
          if (qaGridEvent === null || qaGridEvent.qaHullDepleted) {
            clearArchitectQaDiagnostic();
            if (qaGridEvent?.qaHullDepleted) setArchitectQaLossVisible(true);
            renderCanvasScene();
            requestAnimationFrame(gameLoop);
            return;
          }
          qaAttackObservation=qaGridEvent;
          qaAttackPattern="GRID_LOCK";
        } else if (architectQaVectorTideRef.current !== null) {
          const qaTide = architectQaVectorTideRef.current;
          const qaTideEvent = stepBlackoutArchitectDevQaVectorTide(
            architectEngineIdentityOwnerRef.current,
            qaGuard,qaTide,architectQaVectorTideRef.current,qaBoss,
            bossRef.current,enemiesRef.current,playerPosRef.current,qaDelta,
          );
          if (qaTideEvent === null || qaTideEvent.qaHullDepleted) {
            clearArchitectQaDiagnostic();
            if (qaTideEvent?.qaHullDepleted) setArchitectQaLossVisible(true);
            renderCanvasScene();
            requestAnimationFrame(gameLoop);
            return;
          }
          qaAttackObservation=qaTideEvent;
          qaAttackPattern="VECTOR_TIDE";
        } else {
          const qaWall = architectQaSectorWallRef.current;
          const qaWallEvent = stepBlackoutArchitectDevQaSectorWall(
            architectEngineIdentityOwnerRef.current,
            qaGuard,qaWall,architectQaSectorWallRef.current,qaBoss,
            bossRef.current,enemiesRef.current,playerPosRef.current,qaDelta,
          );
          if (qaWallEvent === null || qaWallEvent.qaHullDepleted) {
            clearArchitectQaDiagnostic();
            if (qaWallEvent?.qaHullDepleted) setArchitectQaLossVisible(true);
            renderCanvasScene();
            requestAnimationFrame(gameLoop);
            return;
          }
          qaAttackObservation=qaWallEvent;
          qaAttackPattern="SECTOR_WALL";
        }
        // C8 consumes real physical attack step results, and hands off only
        // after the full RECOVERY boundary. Never changes normal combat.
        const qaDirector=architectQaDirectorRef.current;
        if (qaDirector!==null) {
          const plan=stepBlackoutArchitectDevQaPatternDirector(
            architectEngineIdentityOwnerRef.current,qaGuard,qaGeometry,
            qaDirector,architectQaDirectorRef.current,qaBoss,
            bossRef.current,enemiesRef.current,qaAttackPattern,qaAttackObservation,
          );
          if (plan===null) {
            clearArchitectQaDiagnostic();
            renderCanvasScene();
            requestAnimationFrame(gameLoop);
            return;
          }
          if (plan.nextPattern!==null) {
            const next=plan.nextPattern==="GRID_LOCK"
              ? createBlackoutArchitectDevQaGridLockState(
                  architectEngineIdentityOwnerRef.current,qaGuard,qaBoss,
                  bossRef.current,enemiesRef.current,true)
              : plan.nextPattern==="VECTOR_TIDE"
              ? createBlackoutArchitectDevQaVectorTideState(
                  architectEngineIdentityOwnerRef.current,qaGuard,qaBoss,
                  bossRef.current,enemiesRef.current,true)
              : createBlackoutArchitectDevQaSectorWallState(
                  architectEngineIdentityOwnerRef.current,qaGuard,qaBoss,
                  bossRef.current,enemiesRef.current,true);
            if(next===null) {
              clearArchitectQaDiagnostic();
              renderCanvasScene();
              requestAnimationFrame(gameLoop);
              return;
            }
            next.qaHullHealth=plan.qaHullHealth;
            architectQaGridLockRef.current=null;
            architectQaVectorTideRef.current=null;
            architectQaSectorWallRef.current=null;
            if(plan.nextPattern==="GRID_LOCK")
              architectQaGridLockRef.current=next as BlackoutArchitectDevQaGridLockState;
            else if(plan.nextPattern==="VECTOR_TIDE")
              architectQaVectorTideRef.current=next as BlackoutArchitectDevQaVectorTideState;
            else architectQaSectorWallRef.current=next as BlackoutArchitectDevQaSectorWallState;
          }
        }
        const qaShot = architectQaShotRef.current;
        if (qaShot !== null) {
          qaShot.x += qaShot.vx * (qaDelta / 16.6);
          qaShot.y += qaShot.vy * (qaDelta / 16.6);
          const qaHit = resolveBlackoutArchitectDevQaCardinalImpact(
            architectEngineIdentityOwnerRef.current,
            qaGuard,
            qaGeometry,
            bossRef.current,
            enemiesRef.current,
            qaShot,
            architectQaShotRef.current,
          );
          // C3: first priority remains C2 physical cardinal collisions.
          // Core can be hurt only after all four anchors reached zero HP.
          // C13: observed real physical impact only; refresh presentation,
          // never synthesize a collision or mutate HP from the browser.
          if (import.meta.env.DEV && qaHit !== null) {
            refreshArchitectQaTouchControls(v => v + 1);
          }
          const qaCoreHit = !qaHit && qaShot.life > 0
            ? resolveBlackoutArchitectDevQaCoreImpact(
                architectEngineIdentityOwnerRef.current,
                qaGuard,
                qaGeometry,
                bossRef.current,
                enemiesRef.current,
                qaShot,
                architectQaShotRef.current,
              )
            : null;
          if (import.meta.env.DEV && qaCoreHit !== null && !qaCoreHit.coreDisabled) {
            refreshArchitectQaTouchControls(v => v + 1);
          }
          if (qaCoreHit?.coreDisabled) {
            // Owner requires health>0. Revoke immediately on zero, no legacy
            // boss cinematic, score, rewards or Campaign/Infinite transition.
            clearArchitectQaDiagnostic();
            setArchitectQaDefeatVisible(true);
          }
          if (!qaHit && !qaCoreHit && qaShot.life > 0) {
            qaShot.life = Math.max(0, qaShot.life - qaDelta);
          }
          const shotExpired = qaShot.life <= 0 ||
            !Number.isFinite(qaShot.x) || !Number.isFinite(qaShot.y) ||
            qaShot.x < 0 || qaShot.x > WORLD_WIDTH ||
            qaShot.y < 0 || qaShot.y > WORLD_HEIGHT;
          if (shotExpired) {
            const index = projectilesRef.current.indexOf(qaShot);
            if (index >= 0) projectilesRef.current.splice(index, 1);
            if (architectQaShotRef.current === qaShot) architectQaShotRef.current = null;
          }
        }
      } else {
        clearArchitectQaDiagnostic();
      }
      renderCanvasScene();
      requestAnimationFrame(gameLoop);
      return;
    }
    // rAF's frame-start timestamp may precede performance.now() captured
    // when Start/Resume queued this frame. Negative elapsed time used to
    // throw inside Combat Overdrive, aborting rendering after background.
    let delta = timestamp - lastTimeRef.current;
    lastTimeRef.current = timestamp;
    delta = nonNegativeAnimationFrameDelta(delta);

    // Clamp huge deltas when switching tabs to avoid teleportation crashes
    if (delta > 100) delta = 16.6;

    const diagnosticsActive =
      performanceDiagnosticsEnabledRef.current;
    const loopCpuStartedAt = diagnosticsActive
      ? performance.now()
      : 0;

    const frameHealth = stepFrameHealthMonitor(
      frameHealthRef.current,
      delta,
      statsRef.current?.qualityPreset ?? stats.qualityPreset,
    );
    frameHealthRef.current = frameHealth.state;

    if (
      frameHealth.completedWindow?.recommendedPreset &&
      frameHealthRecommendationShownRef.current !==
        frameHealth.completedWindow.recommendedPreset
    ) {
      frameHealthRecommendationShownRef.current =
        frameHealth.completedWindow.recommendedPreset;
      postDialogue("COMPANION", COMPANION.slower(frameHealth.completedWindow.recommendedPreset));
    }

    // Decay and apply Hit-Stop physical freezing
    if (hitStopTimerRef.current > 0) {
      hitStopTimerRef.current -= delta;
      renderCanvasScene(); // Keep rendering for visual feedback, skip physics updates
      requestAnimationFrame(gameLoop);
      return;
    }

    // Perfect Shift slow motion scales simulation time, never frame health.
    if (slowMotionMsRef.current > 0) {
      slowMotionMsRef.current -= delta;
      delta *= 0.35;
    }

    // ES-18B: one slow clock for enemies, ORBI, shots and laws alike.
    delta = stepBreath(breathRef.current, delta);
    delta *= anomalyClock(anomalyRef.current);

    // GAIA awakens: time nearly stops, nothing can hurt ENERGY, then it blooms.
    if (gaiaMomentMsRef.current > 0) {
      gaiaMomentMsRef.current -= delta;
      delta *= GAIA_TIME_SCALE;
      invincibilityTimerRef.current = Math.max(invincibilityTimerRef.current, 260);
      if (gaiaMomentMsRef.current <= 0) bloomGaia();
    }

    timeElapsedRef.current += delta;
    // UX15-C1: no segment may advance while a menu/physics freeze is active.
    // The surrounding loop already aborts on Pause/Upgrade/Hitstop. This
    // extra gate protects the scene during hidden tabs and wave breaks.
    if (worldRouteRunActiveRef.current) {
      asteriaLiveCursorRef.current = stepRouteClock(
        asteriaLiveCursorRef.current, delta, ROUTE_QA_SPEED_UNITS_PER_SECOND,
        { playing: loopActiveRef.current && waveActiveRef.current && !isPhotoMode,
          paused: isPausedRef.current, hidden: document.hidden,
          modalOpen: mobilePanel !== "closed", upgradeOpen: isUpgradeSelectionOpen,
          hitstop: hitStopTimerRef.current > 0 },
      );
    }

    // Decay disruption timer & hitstop cooldown
    if (disruptTimerRef.current > 0) {
      disruptTimerRef.current -= delta *
        projectCommandUpgradeEffects(activeRunUpgradesRef.current)
          .disruptionRecoveryMultiplier;
      disruptRecoveryRef.current = 0.35; // Lock recovery back to 0.35 during active disruption
    } else if (disruptRecoveryRef.current < 1.0) {
      // Smoothly recover from sluggish state back to 1.0 over 1 second (1000ms)
      disruptRecoveryRef.current = Math.min(1.0, disruptRecoveryRef.current + delta / 1000);
    }

    if (hitStopCooldownTimerRef.current > 0) {
      hitStopCooldownTimerRef.current -= delta;
    }

    // Update floating texts
    floatingTextsRef.current.forEach((t) => {
      t.y += t.vy * (delta / 16.6);
      t.life -= delta;
    });
    compactArrayInPlace(
      floatingTextsRef.current,
      (t) => t.life > 0,
    );

    const physicsStartedAt = diagnosticsActive
      ? performance.now()
      : 0;
    updateEnginePhysics(delta);
    const physicsFinishedAt = diagnosticsActive
      ? performance.now()
      : 0;

    const renderStartedAt = diagnosticsActive
      ? performance.now()
      : 0;
    renderCanvasScene();
    const renderFinishedAt = diagnosticsActive
      ? performance.now()
      : 0;

    // Preserve the historical 10-frame @ 60 Hz HUD sync cadence by elapsed time.
    const hudCadence = stepCadenceAccumulator(
      reactUpdateAccumulatorMsRef.current,
      delta,
    );
    reactUpdateAccumulatorMsRef.current =
      hudCadence.nextAccumulatorMs;
    if (hudCadence.shouldFlush) {
      combatResonanceRef.current = expireCombatChain(
        combatResonanceRef.current,
        timeElapsedRef.current,
      );
      const liveResonanceProjection = projectCombatResonance(
        combatResonanceRef.current,
      );
      combatOverdriveRef.current = advanceCombatOverdrive(
        combatOverdriveRef.current,
        timeElapsedRef.current,
      );
      const liveOverdriveProjection = projectCombatOverdrive(
        combatOverdriveRef.current,
        timeElapsedRef.current,
        liveResonanceProjection.overdriveReady,
      );
      setCombatResonanceView({
        chain: combatResonanceRef.current.chain,
        resonance: combatResonanceRef.current.resonance,
        ...liveResonanceProjection,
      });
      setCombatOverdriveView(liveOverdriveProjection);
      setDashView(projectPropulsionDash(propulsionDashRef.current, timeElapsedRef.current));
      setConvergenceView(projectConvergence(
        convergenceRef.current, timeElapsedRef.current, getConvergenceWaveKey(),
        swarmRef.current.length, combatResonanceRef.current.resonance,
        liveOverdriveProjection.active, (waveActiveRef.current || bossActiveRef.current) &&
        !isPausedRef.current && !bossDefeatedSequenceActiveRef.current &&
        bossIntroTimeRef.current === null && phaseTransitionTimerRef.current <= 0 &&
        architectQaBossRef.current === null, enemiesRef.current.length > 0,
      ));
      syncSwarmMusic();
      setScore(scoreRef.current);
      setShield(shieldRef.current);
      setSwarmSize(swarmRef.current.length + 1);
    }

    if (diagnosticsActive) {
      const loopCpuFinishedAt = performance.now();
      const diagnostics = stepPerformanceDiagnostics(
        performanceDiagnosticsStateRef.current,
        {
          frameMs: delta,
          loopCpuMs:
            loopCpuFinishedAt - loopCpuStartedAt,
          physicsMs:
            physicsFinishedAt - physicsStartedAt,
          renderMs:
            renderFinishedAt - renderStartedAt,
          enemies: enemiesRef.current.length,
          projectiles: projectilesRef.current.length,
          particles: particlesRef.current.length,
          swarm: swarmRef.current.length + 1,
          gaiaActive: gaiaMemberRef.current !== null,
          gaiaLevel: gaiaEvolutionRef.current.gaiaLevel,
          gaiaCompletedCycles:
            gaiaEvolutionRef.current.completedCycles,
          gaiaProgress: getGaiaProgressCount(
            gaiaEvolutionRef.current,
          ),
          gaiaRequired: GAIA_REQUIRED_ENERGY_COUNT,
          qualityPreset:
            statsRef.current?.qualityPreset ??
            stats.qualityPreset,
          frameHealthStatus:
            frameHealthRef.current.lastWindow?.status,
        },
      );
      performanceDiagnosticsStateRef.current =
        diagnostics.state;
      if (diagnostics.snapshot) {
        setPerformanceDiagnosticsSnapshot(
          diagnostics.snapshot,
        );

        const evidenceRecorder =
          performanceEvidenceRecorderRef.current;
        if (evidenceRecorder.status === "RECORDING") {
          const nextEvidenceRecorder =
            appendPerformanceEvidenceSample(
              evidenceRecorder,
              diagnostics.snapshot,
            );
          performanceEvidenceRecorderRef.current =
            nextEvidenceRecorder;
          setPerformanceEvidenceStatus(
            nextEvidenceRecorder.status,
          );
          setPerformanceEvidenceSamples(
            nextEvidenceRecorder.samples.length,
          );

          if (nextEvidenceRecorder.status === "READY") {
            postDialogue(
              "SYSTEM",
              "EVIDENCE READY · 15 s completos. F4 para exportar JSON.",
            );
          }
        }
      }
    }

    requestAnimationFrame(gameLoop);
  };

  liveGameLoopRef.current = gameLoop;

  // --- BOSS DEFEAT CINEMATIC SEQUENCE ENGINE (PART 2/2) ---
  const updateBossDefeatSequence = (delta: number) => {
    if (!bossDefeatedSequenceActiveRef.current) return;

    bossDefeatedSequenceTimerRef.current -= delta;

    // Clear active projectiles, hazard zones, and standard enemies
    projectilesRef.current = [];
    hazardZonesRef.current = [];
    compactArrayInPlace(
      enemiesRef.current,
      (enemy) => enemy.isBoss,
    );

    const boss = bossRef.current;
    if (boss) {
      boss.vx = 0;
      boss.vy = 0;

      // Slowly collapse size and fade color to dark violet
      boss.size = Math.max(5, boss.size - 0.1 * (delta / 16.6));
      boss.color = `rgba(147, 51, 234, ${Math.max(0.1, bossDefeatedSequenceTimerRef.current / 5000)})`;

      // 1. Staged Explosions: Generate spectacular random particle bursts
      if (
        Math.random() <
        projectFrameProbability(0.25, delta)
      ) {
        const angle = Math.random() * Math.PI * 2;
        const radius = Math.random() * boss.size;
        const ex = boss.x + Math.cos(angle) * radius;
        const ey = boss.y + Math.sin(angle) * radius;

        // Play random explosions
        playEnemyExplodeSound(true);
        triggerExplosion(
          particlesRef.current,
          getQualityConfig(stats.qualityPreset).maxParticles,
          ParticleType.ENEMY_DESTROYED,
          ex,
          ey,
          Math.random() < 0.5 ? "#ec4899" : "#3b82f6",
          25,
          2.5
        );
      }

      // 2. HEROIC MOMENT FEEDBACK: Make Orbi Foton leader extremely bright & ring active
      if (
        Math.random() <
        projectFrameProbability(0.20, delta)
      ) {
        playCriticalHitSound();
        const startX = playerPosRef.current.x;
        const startY = playerPosRef.current.y;
        
        // Spawn purifiers pointing towards the collapsing boss
        pushVfxParticle({
          id: Math.random().toString(),
          type: ParticleType.FUSION,
          x: startX,
          y: startY,
          vx: (boss.x - startX) * 0.05,
          vy: (boss.y - startY) * 0.05,
          color: "#fbbf24",
          size: 3.5,
          alpha: 1.0,
          life: 30,
          maxLife: 30
        });

        // Add a giant screen-shake
        screenShakeRef.current = Math.max(screenShakeRef.current, 15);
      }
    }

    // After 5 seconds, either resolve an isolated infinite rematch or
    // checkpoint the original campaign victory.
    if (bossDefeatedSequenceTimerRef.current <= 0) {
      architectEncounterSlotRef.current = revokeBlackoutArchitectDormantEncounter();
    clearArchitectQaDiagnostic();
      architectEngineIdentityOwnerRef.current?.revoke();
      bossDefeatedSequenceActiveRef.current = false;
      payBossContract();
      // ES-27A: what you left out comes out of the mirror, and flies with you.
      const freed = boss?.reverse?.energies[0];
      if (freed) {
        addSwarmMember(undefined, undefined, freed);
        postDialogue("COMPANION", COMPANION.mirrorGift(freed));
      }

      if (boss?.milestoneKind === "BOSS_REMATCH") {
        const rematchProfile = activeBossRematchProfileRef.current;
        const defeatAction = resolveBossRematchDefeatAction(
          boss.bossEncounterStage,
          rematchProfile?.raidEscalation,
        );

        if (
          defeatAction === "SPAWN_RAID_ESCALATION" &&
          rematchProfile?.raidEscalation
        ) {
          bossActiveRef.current = false;
          bossRef.current = null;
          enemiesRef.current = [];
          projectilesRef.current = [];
          hazardZonesRef.current = [];
          shieldNodesRef.current = [];
          bossCurrentAttackRef.current = null;
          bossIntroTimeRef.current = null;
          setBossAttackName(null);
          setBossIntroTime(null);
          setBossTransitionName(null);
          setBossShieldNodes(0);
          setIsCoreExposed(false);
          const raidChassis = getBossChassisProfile(
            rematchProfile.raidEscalation.chassis,
          );
          postDialogue("COMPANION", COMPANION.firstDown(raidChassis.displayName));
          spawnBoss(rematchProfile, "RAID_ESCALATION");
          return;
        }

        bossRematchGateRef.current = markRuntimeBossRematchDefeated(
          bossRematchGateRef.current,
        );
        persistInfiniteMilestoneDefeat(boss);
        activeBossRematchProfileRef.current = null;
        bossActiveRef.current = false;
        bossRef.current = null;
        enemiesRef.current = [];
        projectilesRef.current = [];
        hazardZonesRef.current = [];
        shieldNodesRef.current = [];
        bossCurrentAttackRef.current = null;
        bossIntroTimeRef.current = null;
        setBossAttackName(null);
        setBossIntroTime(null);
        setBossTransitionName(null);
        setBossShieldNodes(0);
        setIsCoreExposed(false);

        const defeatedFamily = boss.infiniteBossIdentity
          ? getInfiniteBossFamilyProfile(boss.infiniteBossIdentity)
          : null;
        const defeatedChassis = getBossChassisProfile(
          boss.bossChassis ?? "DEVOURER",
        );
        addFloatingText(
          defeatedFamily?.defeatLabel ??
            `${defeatedChassis.displayName.toUpperCase()} CLEARED`,
          playerPosRef.current.x,
          playerPosRef.current.y - 54,
          defeatedFamily?.color ?? defeatedChassis.color,
        );
        postDialogue("COMPANION", COMPANION.bossDown(defeatedFamily?.displayName ?? defeatedChassis.displayName));
        return;
      }

      // An expedition ends at home; every other victory flies on.
      if (summitRef.current) climbSummit();
      else if (expeditionRef.current) completeExpedition();
      else enterInfiniteAfterCampaignVictory();
    }
  };

  // --- ENGINE UPDATES (Movement, projectile, spawn, single-impact collision sweeps) ---
  const updateEnginePhysics = (delta: number) => {
    updateBossBreakage(delta);
    // 0. BOSS DEFEAT CINEMATIC SEQUENCE HANDLING
    if (bossDefeatedSequenceActiveRef.current) {
      updateBossDefeatSequence(delta);
      stepShockwaves(shockwavesRef.current, delta);

      // We still update screen shake and camera zoom for dramatic effect!
      if (screenShakeRef.current > 0) {
        screenShakeRef.current -= delta / 16.6;
      }
      
      // Update particles
      particlesRef.current.forEach((p) => {
        updateParticle(p, delta);
      });
      compactArrayInPlace(
        particlesRef.current,
        (particle) => particle.life > 0,
      );

      // Also update player leader flash ticks using refresh-rate-neutral cadence.
      playerFlashRef.current = decayFrameTicks(
        playerFlashRef.current,
        delta,
      );
      
      // Return early to freeze rest of physical ticks!
      return;
    }

    // Paused/modal/hit-stop and boss-cinematic frames must not advance physics trace.
    collisionTracePhysicsFrameRef.current = nextBlackoutArchitectCollisionTraceOrdinal(
      collisionTracePhysicsFrameRef.current,
    );

    const runtimeFormation = activeFormationRef.current;
    formationUseCountsRef.current[runtimeFormation] =
      (formationUseCountsRef.current[runtimeFormation] ?? 0) +
      delta;
    updateRunMaxSwarmSize();

    const frameRuntimeProjection =
      getCurrentRuntimeProjection();
    const frameMutatorEffects =
      frameRuntimeProjection.mutatorEffects;

    // 1. Invincibility timer ticks
    if (invincibilityTimerRef.current > 0) {
      invincibilityTimerRef.current -= delta;
      playerFlashRef.current = decayFrameTicks(
        playerFlashRef.current,
        delta,
      );
    }

    // 2. CAMERA AND SCREEN SHAKE UPDATES
    const cam = cameraStateRef.current;
    
    // UX02: landscape mobile expands visible WORLD width without zooming,
    // distorting hazards or changing original WORLD bounds and physics.
    cam.viewportWidth = panoramicViewport.width;
    cam.viewportHeight = panoramicViewport.height;

    // Dynamic Zoom Interpolation
    const swarmCount = swarmRef.current.length + 1; // Foton + followers
    let targetZoom = 1.0;
    if (swarmCount <= 12) {
      targetZoom = 1.08 - ((swarmCount - 1) / 11) * 0.08;
    } else if (swarmCount <= 24) {
      targetZoom = 1.00 - ((swarmCount - 12) / 12) * 0.08;
    } else if (swarmCount <= 36) {
      targetZoom = 0.92 - ((swarmCount - 24) / 12) * 0.08;
    } else if (swarmCount <= 48) {
      targetZoom = 0.84 - ((swarmCount - 36) / 12) * 0.08;
    } else {
      targetZoom = 0.78 - ((swarmCount - 48) / 12) * 0.08;
    }

    const MIN_CAMERA_ZOOM = viewportProfile.touchControlsRecommended ? HAND_MIN_ZOOM : 0.70;
    const MAX_CAMERA_ZOOM = 1.08;
    cam.targetZoom = Math.max(MIN_CAMERA_ZOOM, Math.min(MAX_CAMERA_ZOOM, targetZoom));
    const fresh = cameraFreshRef.current;
    cameraFreshRef.current = false;
    if (fresh) cam.lookAheadX = cam.lookAheadY = 0;
    cam.zoom += (cam.targetZoom - cam.zoom) * (fresh ? 1 : 0.02 * (delta / 16.6));

    // Calculate Foton center position in screen coordinates relative to camera
    const screenPx = (playerPosRef.current.x - cam.cameraX) * cam.zoom;
    const screenPy = (playerPosRef.current.y - cam.cameraY) * cam.zoom;

    // ES-24B: standing up, ENERGY flies low and the way ahead stays open.
    const tallTop = TALL_TOP + hudTop, tallThumbs = viewportProfile.touchControlsRecommended ? TALL_THUMBS : TALL_AIR;
    const climbs = tallView && isTallWorld();
    const dxScreen = screenPx - cam.viewportWidth / 2;
    const dyScreen = screenPy - (climbs ? flightLine(cam.viewportHeight, tallTop, tallThumbs) : cam.viewportHeight / 2);

    // Dead zone: 15% of screen size
    const deadZoneW = fresh ? 0 : cam.viewportWidth * (climbs ? 0.1 : 0.15);
    const deadZoneH = fresh ? 0 : cam.viewportHeight * (climbs ? 0.045 : 0.15);

    let targetCamX = cam.cameraX;
    let targetCamY = cam.cameraY;

    if (Math.abs(dxScreen) > deadZoneW) {
      const excess = dxScreen > 0 ? dxScreen - deadZoneW : dxScreen + deadZoneW;
      targetCamX += excess / cam.zoom;
    }
    if (Math.abs(dyScreen) > deadZoneH) {
      const excess = dyScreen > 0 ? dyScreen - deadZoneH : dyScreen + deadZoneH;
      targetCamY += excess / cam.zoom;
    }

    // Camera Look Ahead: advance camera in moving direction (12% max offset)
    let dirX = 0;
    let dirY = 0;
    if (keysPressedRef.current["W"] || keysPressedRef.current["ARROWUP"]) dirY -= 1;
    if (keysPressedRef.current["S"] || keysPressedRef.current["ARROWDOWN"]) dirY += 1;
    if (keysPressedRef.current["A"] || keysPressedRef.current["ARROWLEFT"]) dirX -= 1;
    if (keysPressedRef.current["D"] || keysPressedRef.current["ARROWRIGHT"]) dirX += 1;

    const touchLookVector = projectAnalogMotion(analogJoystickRef.current);
    const directionalLookVector = getTouchMovementVector(touchDirectionsRef.current);
    if (touchLookVector.x === 0 && touchLookVector.y === 0) {
      touchLookVector.x = directionalLookVector.x;
      touchLookVector.y = directionalLookVector.y;
    }
    if (dirX === 0 && dirY === 0 && (touchLookVector.x !== 0 || touchLookVector.y !== 0)) {
      dirX = touchLookVector.x;
      dirY = touchLookVector.y;
    }

    // fallback to pointer direction if dragging or moving
    if (dirX === 0 && dirY === 0 && isMouseDownRef.current) {
      const dx = pointerRef.current.x - playerPosRef.current.x;
      const dy = pointerRef.current.y - playerPosRef.current.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 15) {
        dirX = dx / dist;
        dirY = dy / dist;
      }
    }

    const lookAheadMaxX = (cam.viewportWidth * 0.12) / cam.zoom;
    const lookAheadMaxY = (cam.viewportHeight * 0.12) / cam.zoom;
    const targetLookX = dirX * lookAheadMaxX;
    const targetLookY = lookAhead(dirY, climbs) * lookAheadMaxY;

    cam.lookAheadX += (targetLookX - cam.lookAheadX) * 0.05 * (delta / 16.6);
    cam.lookAheadY += (targetLookY - cam.lookAheadY) * 0.05 * (delta / 16.6);

    // Apply lookAhead shift
    targetCamX += cam.lookAheadX;
    targetCamY += cam.lookAheadY;

    // Bounds checking: clamp camera to stay strictly within [0, WORLD_WIDTH] x [0, WORLD_HEIGHT]
    // ES-20D: upright, it may look past the border so the thumbs never cover ENERGY.
    const reachX = cameraReach(WORLD_WIDTH, cam.viewportWidth / cam.zoom);
    const reachY = tallView
      ? cameraReach(WORLD_HEIGHT, cam.viewportHeight / cam.zoom, tallTop, tallThumbs)
      : cameraReach(WORLD_HEIGHT, cam.viewportHeight / cam.zoom, hudTop / cam.zoom);

    targetCamX = clampTo(targetCamX, reachX);
    targetCamY = clampTo(targetCamY, reachY);

    // LERP Damping (smooth follow)
    const follow = fresh ? 1 : 0.08 * (delta / 16.6);
    cam.cameraX += (targetCamX - cam.cameraX) * follow;
    cam.cameraY += (targetCamY - cam.cameraY) * follow;

    cam.cameraX = clampTo(cam.cameraX, reachX);
    cam.cameraY = clampTo(cam.cameraY, reachY);

    // Apply Screen Shake context parameters
    if (screenShakeRef.current > 0) {
      screenShakeRef.current *=
        projectFrameDamping(0.9, delta);
      if (screenShakeRef.current < 0.1) {
        screenShakeRef.current = 0;
      }
      
      const shakeMode = statsRef.current?.screenShakeMode || stats.screenShakeMode || "FULL";
      const shakeMod = shakeMode === "FULL" ? 1.0 : (shakeMode === "REDUCED" ? 0.35 : 0);
      const shakeVal = screenShakeRef.current * shakeMod;

      cam.shakeX = (Math.random() - 0.5) * shakeVal;
      cam.shakeY = (Math.random() - 0.5) * shakeVal;
    } else {
      cam.shakeX = 0;
      cam.shakeY = 0;
    }

    // Keep cameraOffsetRef updated for backwards-compatible drawings
    cameraOffsetRef.current = { x: cam.shakeX, y: cam.shakeY };

    // 3. Foton movement physics (keyboard/touch share the same delta model)
    const preMotionX = playerPosRef.current.x;
    const preMotionY = playerPosRef.current.y;
    let moveX = 0;
    let moveY = 0;

    if (keysPressedRef.current["W"] || keysPressedRef.current["ARROWUP"]) moveY -= 1;
    if (keysPressedRef.current["S"] || keysPressedRef.current["ARROWDOWN"]) moveY += 1;
    if (keysPressedRef.current["A"] || keysPressedRef.current["ARROWLEFT"]) moveX -= 1;
    if (keysPressedRef.current["D"] || keysPressedRef.current["ARROWRIGHT"]) moveX += 1;

    const hasKeyboardMovement = moveX !== 0 || moveY !== 0;
    const analogMoveVector = projectAnalogMotion(analogJoystickRef.current);
    const legacyTouchMoveVector = getTouchMovementVector(touchDirectionsRef.current);
    const isAnalogEngaged = analogMoveVector.x !== 0 || analogMoveVector.y !== 0;
    const touchMoveVector = isAnalogEngaged ? analogMoveVector : legacyTouchMoveVector;
    const hasTouchMovement = touchMoveVector.x !== 0 || touchMoveVector.y !== 0;

    // Keyboard wins if both hardware and touch input are active. Otherwise held
    // touch directions feed the exact same speed/formation/disruption pipeline.
    if (!hasKeyboardMovement && hasTouchMovement) {
      moveX = touchMoveVector.x;
      moveY = touchMoveVector.y;
    }

    const pSpeedBase = PLAYER_BASE_SPEED * FORMATIONS[activeFormationRef.current].speedMod * (1.0 + (upgradesLevel.quantum_core || 0) * 0.1);
    const commandEffects = projectCommandUpgradeEffects(activeRunUpgradesRef.current);
    const biomeEffects = projectBiomeEffects(activeBiome);
    if (commandEffects.shieldRegenPerSecond > 0) {
      restoreShield(commandEffects.shieldRegenPerSecond * (delta / 1000));
    }
    const pSpeed = pSpeedBase * commandEffects.moveSpeedMultiplier * disruptRecoveryRef.current *
      (isConvergenceChanneling(convergenceRef.current) ? .70 : 1) * cargoPace(cargoAboard()) * (universeNow()?.law.pilotSpeed ?? 1);

    if (hasKeyboardMovement) {
      lastInputTypeRef.current = "KEYBOARD";
      clickToMoveTargetRef.current = null;
    } else if (hasTouchMovement) {
      lastInputTypeRef.current = "TOUCH_PAD";
      clickToMoveTargetRef.current = null;
    }

    if (moveX !== 0 || moveY !== 0) {
      const directionLength = Math.hypot(moveX, moveY);
      lastDashDirectionRef.current = { x: moveX / directionLength, y: moveY / directionLength };
    }
    // Dash replaces normal movement for each intersecting physics frame.
    // Collision/damage checks still run normally: this is NOT invulnerability.
    const dashState = propulsionDashRef.current;
    const dashStep = dashState.activatedAtMs !== null &&
      timeElapsedRef.current - delta < dashState.activeUntilMs
      ? stepPropulsionDash(
          dashState, timeElapsedRef.current, delta, playerPosRef.current,
          { width: WORLD_WIDTH, height: WORLD_HEIGHT, radius: DASH_PLAYER_RADIUS },
        ) : null;
    if (dashStep?.activeDuringFrame) {
      // Preserve the existing mutable player object identity for all combat systems.
      playerPosRef.current.x = dashStep.position.x;
      playerPosRef.current.y = dashStep.position.y;
    } else if (lastInputTypeRef.current === "KEYBOARD" || lastInputTypeRef.current === "TOUCH_PAD") {
      if (moveX !== 0 || moveY !== 0) {
        // Normalize diagonals so two held directions do not move faster.
        const len = Math.sqrt(moveX * moveX + moveY * moveY);
        // Analog magnitude controls speed; hardware keys/legacy input retain full speed.
        const intensity = !hasKeyboardMovement && isAnalogEngaged ? Math.min(1, len) : 1;
        playerPosRef.current.x += (moveX / len) * pSpeed * intensity * (delta / 16.6);
        playerPosRef.current.y += (moveY / len) * pSpeed * intensity * (delta / 16.6);
      } else {
        // No hardware/touch direction held: Foton stands still.
        lastInputTypeRef.current = "NONE";
      }
    } else if (lastInputTypeRef.current === "MOUSE_DRAG") {
      const dx = pointerRef.current.x - playerPosRef.current.x;
      const dy = pointerRef.current.y - playerPosRef.current.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 2) {
        const easeSpeed = pSpeed * 0.85;
        playerPosRef.current.x += (dx / dist) * Math.min(dist, easeSpeed) * (delta / 16.6);
        playerPosRef.current.y += (dy / dist) * Math.min(dist, easeSpeed) * (delta / 16.6);
      }
    } else if (lastInputTypeRef.current === "CLICK_TO_MOVE") {
      if (clickToMoveTargetRef.current !== null) {
        const dx = clickToMoveTargetRef.current.x - playerPosRef.current.x;
        const dy = clickToMoveTargetRef.current.y - playerPosRef.current.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > 4) {
          const easeSpeed = pSpeed;
          playerPosRef.current.x += (dx / dist) * Math.min(dist, easeSpeed) * (delta / 16.6);
          playerPosRef.current.y += (dy / dist) * Math.min(dist, easeSpeed) * (delta / 16.6);
        } else {
          // Arrived!
          clickToMoveTargetRef.current = null;
          lastInputTypeRef.current = "NONE";
        }
      }
    } else {
      // InputType is "NONE": stop immediately! Foton stands perfectly still.
    }

    // Clamp inside world boundaries (1600x960 expanded battlefield)
    playerPosRef.current.x = Math.max(16, Math.min(WORLD_WIDTH - 16, playerPosRef.current.x));
    playerPosRef.current.y = Math.max(16, Math.min(WORLD_HEIGHT - 16, playerPosRef.current.y));
    // Visual-only physical displacement includes keyboard, analog, mouse and Dash.
    energyThrusterPoseRef.current = projectEnergyThrusterPose(
      energyThrusterPoseRef.current,
      playerPosRef.current.x-preMotionX,
      playerPosRef.current.y-preMotionY,
      delta,
      dashStep?.activeDuringFrame === true,
    );
    if (dashStep?.activeDuringFrame) {
      shoveWithDash(preMotionX, preMotionY, dashState.activeUntilMs);
    }
    updateWorldLaw(
      delta,
      playerPosRef.current.x - preMotionX,
      playerPosRef.current.y - preMotionY,
      dashStep?.activeDuringFrame === true,
    );
    swimTide(delta, playerPosRef.current.x - preMotionX, playerPosRef.current.y - preMotionY, dashStep?.activeDuringFrame === true);
    const walkedX = playerPosRef.current.x - preMotionX, walkedY = playerPosRef.current.y - preMotionY;
    updateMission(delta, dashStep?.activeDuringFrame === true, walkedX, walkedY);
    updateCargo(delta);
    updateAnatomy(delta, walkedX, walkedY, dashStep?.activeDuringFrame === true);
    updateMemory(delta);
    updatePlant(delta, walkedX, walkedY, dashStep?.activeDuringFrame === true);
    updateThirdElement(delta);
    updateSignal(delta);
    updateCircuit(delta);
    updatePosts(delta);
    updatePlay(delta);
    updatePact(delta);
    updateDebt(delta, preMotionX, preMotionY, dashStep?.activeDuringFrame === true);
    updateSpace(delta);
    updateFood(delta, walkedX, walkedY, dashStep?.activeDuringFrame === true);
    updateHunt(delta);
    updateAscent(delta);
    updateLoan(delta);
    updateAnomaly(delta, Math.hypot(walkedX, walkedY));
    const gain = dashStep?.activeDuringFrame ? 0 : breathPilotGain(breathRef.current);
    if (gain > 0) {
      const pilot = playerPosRef.current;
      pilot.x = Math.max(16, Math.min(WORLD_WIDTH - 16, pilot.x + walkedX * gain));
      pilot.y = Math.max(16, Math.min(WORLD_HEIGHT - 16, pilot.y + walkedY * gain));
    }
    updateFeelings(delta, Math.hypot(playerPosRef.current.x - preMotionX, playerPosRef.current.y - preMotionY));

    // 4. Align and smooth swarm followers following Foton leader
    const mouseAngle = Math.atan2(
      pointerRef.current.y - playerPosRef.current.y,
      pointerRef.current.x - playerPosRef.current.x
    );

    formationCooldownRef.current = Math.max(
      0,
      formationCooldownRef.current - delta,
    );

    const recoilDamping =
      projectFrameDamping(0.82, delta);
    let targetingEnemyIndex: SpatialIndex<Enemy> | null =
      null;

    swarmRef.current.forEach((member, idx) => {
      // Decelerate shooting recoil and flash ticks with 60 Hz baseline parity.
      if (
        member.recoilX &&
        Math.abs(member.recoilX) > 0.05
      ) {
        member.recoilX *= recoilDamping;
      } else {
        member.recoilX = 0;
      }
      if (
        member.recoilY &&
        Math.abs(member.recoilY) > 0.05
      ) {
        member.recoilY *= recoilDamping;
      } else {
        member.recoilY = 0;
      }
      member.flashTicks = decayFrameTicks(
        member.flashTicks ?? 0,
        delta,
      );

      const offsets = calculateSwarmOffset(
        activeFormationRef.current,
        idx,
        swarmRef.current.length,
        timeElapsedRef.current,
        mouseAngle
      );
      turnOffset(offsets);

      // Apply disruption scatter/cohesion-loss (Section 3.2 - reduce brevemente la cohesion)
      let ox = offsets.x;
      let oy = offsets.y;
      if (disruptTimerRef.current > 0) {
        const scatterAmt = (disruptTimerRef.current / 2000) * 85; // Decaying noise amplitude
        ox += Math.sin(timeElapsedRef.current * 0.035 + idx * 1.5) * scatterAmt;
        oy += Math.cos(timeElapsedRef.current * 0.035 + idx * 1.5) * scatterAmt;
      }

      // --- FORMACIÓN CERCA DE BORDES (Squish offsets near world edges smoothly) ---
      const edgeDistX = Math.min(playerPosRef.current.x, WORLD_WIDTH - playerPosRef.current.x);
      const edgeDistY = Math.min(playerPosRef.current.y, WORLD_HEIGHT - playerPosRef.current.y);
      let edgeScaleX = 1.0;
      let edgeScaleY = 1.0;
      if (edgeDistX < 120) {
        edgeScaleX = 0.35 + 0.65 * (edgeDistX / 120);
      }
      if (edgeDistY < 120) {
        edgeScaleY = 0.35 + 0.65 * (edgeDistY / 120);
      }
      ox *= edgeScaleX;
      oy *= edgeScaleY;

      // --- SWARM LEASH / RECOVERY SYSTEM (Calculate distance to leader Foton) ---
      const dxToLeader = playerPosRef.current.x - member.x;
      const dyToLeader = playerPosRef.current.y - member.y;
      const distToLeader = Math.sqrt(dxToLeader * dxToLeader + dyToLeader * dyToLeader);
      member.distToLeader = distToLeader;

      const LEASH_DISTANCE_SOFT = 160;
      const LEASH_DISTANCE_HARD = 280;

      let followRate = (0.12 + (upgradesLevel.quantum_core || 0) * 0.02) * disruptRecoveryRef.current;
      if (waveActiveRef.current) {
        followRate *=
          frameMutatorEffects.formationCohesionMultiplier;
      }

      // Swarm Overscale temporary upgrade: +25% cohesion and follow recovery speed per stack
      const overscaleStacks = activeRunUpgradesRef.current.swarm_overscale || 0;
      if (overscaleStacks > 0) {
        followRate *= (1.0 + overscaleStacks * 0.25);
      }
      if (distToLeader > LEASH_DISTANCE_SOFT) {
        followRate *= commandEffects.leashMultiplier;
      }

      if (distToLeader > LEASH_DISTANCE_HARD) {
        // Hard leash recovery: rapid steering pull towards leader, minimize visual drift
        followRate *= 3.8;
        member.targetX = playerPosRef.current.x + ox * 0.15;
        member.targetY = playerPosRef.current.y + oy * 0.15;
      } else if (distToLeader > LEASH_DISTANCE_SOFT) {
        // Soft leash recovery: medium speed boost, reduced offsets to aid cohesion
        followRate *= 1.8;
        member.targetX = playerPosRef.current.x + ox * 0.55;
        member.targetY = playerPosRef.current.y + oy * 0.55;
      } else {
        member.targetX = playerPosRef.current.x + ox;
        member.targetY = playerPosRef.current.y + oy;
      }

      // ES-19C: whoever answers a signal goes there and forgets the leash.
      const guard = isPosted(postsRef.current, member.id) ?? singerAt(member.id);
      const post = guard ?? signalPost(signalRef.current, member.id, timeElapsedRef.current);
      if (post) {
        const far = Math.hypot(post.x - member.x, post.y - member.y);
        followRate = Math.min(SIGNAL_FOLLOW, far > 0 ? SIGNAL_MAX_STEP / far : SIGNAL_FOLLOW);
        member.targetX = post.x;
        member.targetY = post.y;
        member.distToLeader = 0;
      }

      // Elastic interpolation
      const dx = member.targetX - member.x;
      const dy = member.targetY - member.y;

      member.x += dx * followRate * (delta / 16.6);
      member.y += dy * followRate * (delta / 16.6);

      // Clamping strictly inside unified WORLD bounds
      member.x = Math.max(WORLD_BOUNDS.minX, Math.min(WORLD_BOUNDS.maxX, member.x));
      member.y = Math.max(WORLD_BOUNDS.minY, Math.min(WORLD_BOUNDS.maxY, member.y));
      // ES-22B: whoever stays on guard works there instead of shooting.
      // ES-25A: a Sentinel does both.
      if ((guard && !hasTrait(memoryRef.current, member.id, "SENTINEL")) || labRef.current?.puzzle?.unarmed) return;
      // ES-27B: whoever lost its instrument is mute until somebody brings it back.
      if (isMute(bossRef.current?.cacophony, member.energyId)) return;
      // ES-28A: a hushed swarm does not fire, and nobody hears it.
      if (isHushed(realmRef.current)) return;

      // Shooting logic
      member.shootCooldown -=
        (delta / 16.6) *
        getEclipseSolarCooldownRecoveryMultiplier(
          frameMutatorEffects,
          member.affinity,
        ) * anomalyFireRate(anomalyRef.current) *
        (shieldRef.current < BRAVE_SHIELD && hasTrait(memoryRef.current, member.id, "BRAVE") ? BRAVE_PACE : 1);
      if (member.shootCooldown <= 0) {
        member.shootCooldown =
          65 -
          (activeFormationRef.current === FormationType.CIRCLE
            ? 15
            : 0);

        targetingEnemyIndex ??= buildSpatialIndex(
          enemiesRef.current,
          {
            cellSize: ENEMY_SPATIAL_CELL_SIZE,
            getX: (enemy) => enemy.x,
            getY: (enemy) => enemy.y,
            getRadius: (enemy) => enemy.size,
            include: (enemy) => !enemy.isDead && enemy.corrupt?.phase !== "KNEEL",
          },
        );
        shootFromSwarm(member, targetingEnemyIndex);
      }
    });

    // 4.1. Spatial Grid Separation Pass to avoid complete overlaps and jitter (O(N) Complexity)
    const separationCellSize = 16; // separation cell radius
    const grid: Record<string, OrbiMember[]> = {};
    swarmRef.current.forEach((m) => {
      const gx = Math.floor(m.x / separationCellSize);
      const gy = Math.floor(m.y / separationCellSize);
      const key = `${gx},${gy}`;
      if (!grid[key]) grid[key] = [];
      grid[key].push(m);
    });

    swarmRef.current.forEach((member) => {
      const gx = Math.floor(member.x / separationCellSize);
      const gy = Math.floor(member.y / separationCellSize);
      
      let pushX = 0;
      let pushY = 0;
      let count = 0;

      // Check 3x3 surrounding cells
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const key = `${gx + dx},${gy + dy}`;
          const neighbors = grid[key];
          if (neighbors) {
            neighbors.forEach((other) => {
              if (other.id !== member.id) {
                const diffX = member.x - other.x;
                const diffY = member.y - other.y;
                const distSq = diffX * diffX + diffY * diffY;
                const minDist = (member.size + other.size) * 0.95; // Allow minor overlap but separate
                const minDistSq = minDist * minDist;

                if (distSq < minDistSq && distSq > 0.01) {
                  const dist = Math.sqrt(distSq);
                  const overlap = minDist - dist;
                  // Reduce separation forces for leashed followers to prioritize cohesion
                  let pushFactor = 0.25;
                  const maxLeashDist = Math.max(member.distToLeader || 0, other.distToLeader || 0);
                  if (maxLeashDist > 280) { // Hard leash limit
                    pushFactor = 0.0;
                  } else if (maxLeashDist > 160) { // Soft leash limit
                    pushFactor = 0.05;
                  }
                  pushX += (diffX / dist) * overlap * pushFactor;
                  pushY += (diffY / dist) * overlap * pushFactor;
                  count++;
                }
              }
            });
          }
        }
      }

      if (count > 0) {
        // Limit acceleration push to prevent jitter
        const maxPush = 1.8;
        const pushDistSq = pushX * pushX + pushY * pushY;
        if (pushDistSq > maxPush * maxPush) {
          const pushDist = Math.sqrt(pushDistSq);
          pushX = (pushX / pushDist) * maxPush;
          pushY = (pushY / pushDist) * maxPush;
        }
        member.x += pushX * (delta / 16.6);
        member.y += pushY * (delta / 16.6);

        // Clamping inside arena
        member.x = Math.max(WORLD_BOUNDS.minX, Math.min(WORLD_BOUNDS.maxX, member.x));
        member.y = Math.max(WORLD_BOUNDS.minY, Math.min(WORLD_BOUNDS.maxY, member.y));
      }
    });

    // 5. Spawning script & wave transition timers
    handleWaveTransitions(delta);

    const simulationRuntimeProjection =
      getCurrentRuntimeProjection();
    const simulationDescriptor =
      simulationRuntimeProjection.descriptor;
    const simulationCombatPressure =
      simulationRuntimeProjection.combatPressure;
    const simulationMutatorEffects =
      simulationRuntimeProjection.mutatorEffects;
    const simulationEnemyBudget =
      simulationRuntimeProjection.enemyBudget;
    const simulationMilestoneEncounter =
      simulationRuntimeProjection.milestoneEncounter;
    minibossGateRef.current =
      stepRuntimeMinibossGate(
        syncRuntimeMinibossGate(
          minibossGateRef.current,
          simulationDescriptor.descriptorId,
          simulationMilestoneEncounter,
        ),
        delta,
      );

    const electricalStormConfig =
      waveActiveRef.current &&
      !bossActiveRef.current &&
      simulationDescriptor.sourceMode === "INFINITE"
        ? getElectricalStormConfig(
            simulationMutatorEffects,
            simulationCombatPressure,
          )
        : null;
    const electricalStormStep =
      stepElectricalStormRuntime(
        electricalStormStateRef.current,
        delta,
        electricalStormConfig,
        playerPosRef.current,
      );
    electricalStormStateRef.current =
      electricalStormStep.state;

    if (
      electricalStormStep.telegraphStarted &&
      electricalStormStep.state.targetX !== null &&
      electricalStormStep.state.targetY !== null
    ) {
      playDroneChargeSound();
      addFloatingText(
        "⚡ GRID STRIKE LOCK",
        electricalStormStep.state.targetX,
        electricalStormStep.state.targetY - 18,
        "#67e8f9",
      );
    }

    if (
      electricalStormStep.strikeTriggered &&
      electricalStormStep.strikeTarget &&
      electricalStormConfig
    ) {
      const strikeTarget =
        electricalStormStep.strikeTarget;
      const dx =
        playerPosRef.current.x - strikeTarget.x;
      const dy =
        playerPosRef.current.y - strikeTarget.y;
      const distanceSquared = dx * dx + dy * dy;

      playDisruptorPulseSound();
      screenShakeRef.current = Math.max(
        screenShakeRef.current,
        8,
      );
      triggerExplosion(
        particlesRef.current,
        getQualityConfig(stats.qualityPreset)
          .maxParticles,
        ParticleType.BIOME_PORTAL,
        strikeTarget.x,
        strikeTarget.y,
        "#38bdf8",
        24,
        2.2,
      );

      if (
        distanceSquared <=
        electricalStormConfig.strikeRadius *
          electricalStormConfig.strikeRadius
      ) {
        damagePlayer(
          electricalStormConfig.baseDamage *
            simulationMutatorEffects
              .incomingDamageMultiplier,
        );
      } else {
        addFloatingText(
          "DODGED",
          playerPosRef.current.x,
          playerPosRef.current.y - 24,
          "#67e8f9",
        );
      }
    }

    if (waveActiveRef.current && !bossActiveRef.current && !labRef.current && !realmRef.current) {
      if (currentWaveRef.current === 1) {
        const waveDuration =
          simulationDescriptor.completionPolicy.type === "TIMEBOX"
            ? simulationDescriptor.completionPolicy.durationMs
            : 0;
        const waveElapsed = waveDuration - waveTimeRemainingRef.current;

        // Custom start pacing sequence for Wave 1:
        // - Game start (0.0s) -> visual intermission of 2.5s
        // - 2.5s–4.0s (waveElapsed 0ms to 1500ms): Spawns 1st Scout (Crawler) at 500ms
        if (waveElapsed >= 500 && waveBudgetSpawnedRef.current === 0) {
          spawnEnemy(EnemyType.CRAWLER);
        }
        // - 4.0s–8.0s (waveElapsed 1500ms to 5500ms): Spawns 3 additional enemies staggered
        else if (waveElapsed >= 2000 && waveBudgetSpawnedRef.current === 1) {
          spawnEnemy(worldRouteRunActiveRef.current ? undefined : EnemyType.CRAWLER);
        }
        else if (waveElapsed >= 3500 && waveBudgetSpawnedRef.current === 2) {
          spawnEnemy(EnemyType.CRAWLER);
        }
        else if (waveElapsed >= 5000 && waveBudgetSpawnedRef.current === 3) {
          spawnEnemy(EnemyType.CRAWLER);
        }
        // - 8.0s+ (waveElapsed >= 5500ms): Standard interval-based spawning rhythm
        else if (waveElapsed >= 5500) {
          spawnTimerRef.current += delta / 16.6;
          if (spawnTimerRef.current >= simulationDescriptor.spawn.spawnIntervalFrames) {
            spawnTimerRef.current = 0;
            if (waveBudgetSpawnedRef.current < simulationEnemyBudget) {
              spawnEnemy();
            }
          }
        }
      } else {
        // Subsequent waves: use standard interval-based spawning rhythm immediately
        spawnTimerRef.current += delta / 16.6;
        if (spawnTimerRef.current >= simulationDescriptor.spawn.spawnIntervalFrames) {
          spawnTimerRef.current = 0;
          if (waveBudgetSpawnedRef.current < simulationEnemyBudget) {
            spawnEnemy();
          }
        }
      }
    }

    updateRaiderVisits(delta);
    lookForCreatures(creaturesRef.current, delta, enemiesRef.current, playerPosRef.current);
    const quicker = (universeNow()?.law.dash ?? 1) - 1;
    if (quicker > 0 && waveActiveRef.current) recoverDash(delta * quicker);
    if (routeRef.current?.kind === "SWIFT" && waveActiveRef.current) {
      const dash = propulsionDashRef.current;
      if (dash.cooldownUntilMs > timeElapsedRef.current) {
        propulsionDashRef.current = {
          ...dash, cooldownUntilMs: Math.max(dash.activeUntilMs,
            dash.cooldownUntilMs - delta * SWIFT_DASH_RECOVERY),
        };
      }
    }

    // 6. Enemies logic & Shoot mechanics
    const hostileProjectileBudgetState = {
      count: 0,
    };
    for (const projectile of projectilesRef.current) {
      if (!projectile.fromPlayer) {
        hostileProjectileBudgetState.count += 1;
      }
    }

    const pendingCommandLinkBreak = pendingCommandLinkBreakRef.current;

    const pendingCommandLinkPulse = pendingCommandLinkPulseRef.current;

    let detachedPendingCommandLink = false;

    enemiesRef.current.forEach((enemy) => {
      if (enemy.isDead) return;

      const commandLinkPulseProjection = projectLiveCommandLinkPulseTarget(
        pendingCommandLinkPulse,
        enemy.enemyFormation,
        enemy.health,
        enemy.maxHealth,
        !enemy.isDead,
      );
      if (commandLinkPulseProjection) {
        enemy.health = commandLinkPulseProjection.resultingHealth;
      }


      if (
        shouldDetachCommandLinkMember(
          pendingCommandLinkBreak,
          enemy.enemyFormation,
        )
      ) {
        enemy.enemyFormation = undefined;
          detachedPendingCommandLink = true;
      }

      const signatureBehavior =
        enemySignatureBehaviorCacheRef.current.get(enemy);

      if (
        !enemy.isBoss &&
        simulationMutatorEffects.enemyRegenFractionPerSecond > 0 &&
        enemy.health < enemy.maxHealth
      ) {
        enemy.health = Math.min(
          enemy.maxHealth,
          enemy.health +
            enemy.maxHealth *
              simulationMutatorEffects.enemyRegenFractionPerSecond *
              (delta / 1000),
        );
      }

      // Handle white hit flash ticks with refresh-rate-neutral decay.
      enemy.flashTicks = decayFrameTicks(
        enemy.flashTicks,
        delta,
      );

      // Decelerate slowTimer if active (Hydro element effect)
      if (enemy.slowTimer !== undefined && enemy.slowTimer > 0) {
        enemy.slowTimer -= delta;
      }

      const originalSpeed = enemy.speed;
      const isSlowed = enemy.slowTimer !== undefined && enemy.slowTimer > 0;
      if (isSlowed) {
        enemy.speed = originalSpeed * 0.45; // Reduce movement speed to 45%
      }

      // ES-22A: inside a plan it neither chases nor shoots on its own.
      if (enemy.duoRole || enemy.feeding) { enemy.speed = originalSpeed; return; }
      // ES-28A: whoever has no eyes goes where it heard something, and nowhere else.
      if (enemy.ear) { enemy.speed = originalSpeed; return; }
      if (enemy.wild) { enemy.speed = originalSpeed; return; }

      // Direct tracking movement vectors
      let tx = playerPosRef.current.x;
      let ty = playerPosRef.current.y;

      if (
        enemy.type === EnemyType.BOSS_DEVOURER ||
        enemy.type === EnemyType.BOSS_TITAN ||
        enemy.type === EnemyType.BOSS_WORM ||
        enemy.type === EnemyType.BOSS_ARCHON ||
        enemy.type === EnemyType.BOSS_OMEGA ||
        enemy.type === EnemyType.BOSS_SOLFERNAX ||
        isDuelBoss(enemy.bossChassis)
      ) {
        updateBossAI(enemy, delta);
        enemy.speed = originalSpeed;
        return;
      } else if (enemy.type === EnemyType.BLACKOUT_ELITE) {
        // Handle Elite charge sequence (Section 3.3)
        if (enemy.chargeTimer !== undefined && enemy.chargeTimer > 0) {
          enemy.chargeTimer -= delta / 16.6;
          if (enemy.chargeTimer > 24) {
            // Wind-up pause phase (speed is 0)
            enemy.speed = 0;
          } else {
            // Active rapid dash displacement
            enemy.x += enemy.vx * (delta / 16.6);
            enemy.y += enemy.vy * (delta / 16.6);
            enemy.speed = 0; // bypass standard chase
          }
        } else {
          // Normal Elite chase movement (very slow)
          const dx = playerPosRef.current.x - enemy.x;
          const dy = playerPosRef.current.y - enemy.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          if (dist > 5) {
            enemy.x += (dx / dist) * enemy.speed * (delta / 16.6);
            enemy.y += (dy / dist) * enemy.speed * (delta / 16.6);
          }

          // Tick down charge cooldown
          if (enemy.pulseCooldown !== undefined) {
            enemy.pulseCooldown -= delta / 16.6;
            if (enemy.pulseCooldown <= 0) {
              // Initiate Elite charge cycle (1.0s: 36 frames telegraph + 24 frames dash)
              enemy.chargeTimer = 60;
              enemy.pulseCooldown =
                (220 + Math.random() * 150) *
                signatureBehavior.eliteChargeCooldownMultiplier; // evolved elites charge more often, same telegraph

              // Direct charge vector towards Foton leader
              const tAngle = Math.atan2(playerPosRef.current.y - enemy.y, playerPosRef.current.x - enemy.x);
              const milestoneDashMultiplier =
                enemy.milestoneMovementSpeedMultiplier ??
                1;
              enemy.vx =
                Math.cos(tAngle) *
                7.5 *
                simulationMutatorEffects.enemySpeedMultiplier *
                milestoneDashMultiplier *
                signatureBehavior.eliteChargeSpeedMultiplier;
              enemy.vy =
                Math.sin(tAngle) *
                7.5 *
                simulationMutatorEffects.enemySpeedMultiplier *
                milestoneDashMultiplier *
                signatureBehavior.eliteChargeSpeedMultiplier;

              playEliteChargeSound();
            }
          }
        }
      } else {
        // Normal enemy following vectors
        const mission = missionRef.current;
        if (mission?.kind === "REACTOR" && huntsReactor(mission, enemy.id,
          Math.hypot(tx - enemy.x, ty - enemy.y))) {
          const rx = mission.anchor.x, ry = mission.anchor.y;
          const away = Math.hypot(enemy.x - rx, enemy.y - ry) || 1;
          const edge = REACTOR_RADIUS + enemy.size * 0.5;
          tx = rx + (enemy.x - rx) / away * edge;
          ty = ry + (enemy.y - ry) / away * edge;
          // Natives keep their own brain; this only leans them towards the prize.
          if (enemy.type !== EnemyType.CRAWLER && away > edge) {
            const lean = Math.min(1.05, enemy.speed) * (delta / 16.6);
            enemy.x += (rx - enemy.x) / away * lean;
            enemy.y += (ry - enemy.y) / away * lean;
          }
        }
        // ES-28B: by night most of them want the sun of the station. ES-29B: in SIMBIA, the heart that somebody heals.
        const prize = realmPrize(realmRef.current, enemy, playerPosRef.current);
        if (prize) {
          const { x: rx, y: ry, edge } = prize, away = Math.hypot(enemy.x - rx, enemy.y - ry) || 1;
          tx = rx + (enemy.x - rx) / away * edge;
          ty = ry + (enemy.y - ry) / away * edge;
          if (enemy.type !== EnemyType.CRAWLER && away > edge) {
            const lean = Math.min(1.15, enemy.speed) * (delta / 16.6);
            enemy.x += (rx - enemy.x) / away * lean;
            enemy.y += (ry - enemy.y) / away * lean;
          }
        }
        const dx = tx - enemy.x;
        const dy = ty - enemy.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;

        if (enemy.thief || enemy.corrupt || enemy.cartographer || enemy.echo) {
          updateRaider(enemy, delta, isSlowed, hostileProjectileBudgetState);
        } else if(enemy.type===EnemyType.CALDERA_SERAPH&&enemy.calderaSeraphAttack){
          const previous=enemy.calderaSeraphAttack;
          const step=stepCalderaSeraph(previous,enemy,playerPosRef.current,
            enemy.speed,delta);
          enemy.x=Math.max(36,Math.min(WORLD_WIDTH-36,step.x));
          enemy.y=Math.max(36,Math.min(WORLD_HEIGHT-36,step.y));
          enemy.vx=step.vx;enemy.vy=step.vy;
          enemy.calderaSeraphAttack=step.attack;
          if(step.warn){
            playEliteChargeSound();
            addFloatingText("SERAFIN / TRES RUTAS DE METEOROS",
              enemy.x,enemy.y-58,"#fde68a");
          }
          if(step.fire){
            const volley=projectCalderaMeteorVolley(enemy,previous.lockedAngle);
            const count=Math.max(0,Math.min(
              SERAPH_METEOR_COUNT,volley.length,
              MAX_PROJECTILES-projectilesRef.current.length,
              (simulationCombatPressure.projectileBudget??MAX_PROJECTILES)-
                hostileProjectileBudgetState.count));
            for(let n=0;n<count;n++){
              const meteor=volley[n];
              projectilesRef.current.push({
                id:Math.random().toString(),x:meteor.x,y:meteor.y,
                vx:meteor.vx,vy:meteor.vy,damage:SERAPH_METEOR_DAMAGE,
                color:"#fbbf24",size:8,fromPlayer:false,sourceEnemyId:enemy.id,
                life:SERAPH_METEOR_LIFE_MS,maxLife:SERAPH_METEOR_LIFE_MS,
                seraphMeteorCurveDirection:meteor.curveDirection,
                seraphMeteorCurveRemainingMs:SERAPH_CURVE_MS,
              });
              hostileProjectileBudgetState.count++;
            }
            playBossShardsSound();
            addFloatingText("CALDERA / METEORITOS",enemy.x,enemy.y-60,"#fb923c");
          }
          if(step.exposed){
            playEliteChargeSound();
            addFloatingText("NUCLEO ENFRIADO // EXPUESTO",
              enemy.x,enemy.y-57,"#d9f99d");
          }
        } else if(enemy.type===EnemyType.CINDERLING&&enemy.cinderlingAttack){
          const previous=enemy.cinderlingAttack;
          const step=stepCinderling(previous,enemy,playerPosRef.current,enemy.speed,delta);
          enemy.x=Math.max(16,Math.min(WORLD_WIDTH-16,step.x));
          enemy.y=Math.max(16,Math.min(WORLD_HEIGHT-16,step.y));
          enemy.vx=step.vx;enemy.vy=step.vy;enemy.cinderlingAttack=step.attack;
          if(step.warned){
            playDroneChargeSound();
            addFloatingText("CINERITA / ZONA DE ATERRIZAJE",enemy.x,enemy.y-25,"#fef08a");
          }
          // The locked target is shown throughout MARK and LEAP. Emit exactly
          // four non-splitting bolts on the transition into BURST, never on
          // every subsequent simulation frame. The canonical projectile budget
          // and contact resolver own every spark.
          if(step.fired){
            const burst=projectCinderlingBurst(enemy.x,enemy.y,previous.lockedAngle);
            const remainingSlots=Math.max(0,Math.min(
              CINDERLING_BURST_LIMIT,
              MAX_PROJECTILES-projectilesRef.current.length,
              (simulationCombatPressure.projectileBudget??MAX_PROJECTILES)-
                hostileProjectileBudgetState.count));
            for(let n=0;n<Math.min(burst.length,remainingSlots);n++){
              const p=burst[n];
              projectilesRef.current.push({
                id:Math.random().toString(),x:p.x,y:p.y,vx:p.vx,vy:p.vy,
                damage:CINDERLING_CINDER_DAMAGE,color:"#facc15",size:4.2,
                fromPlayer:false,sourceEnemyId:enemy.id,life:CINDERLING_CINDER_LIFE_MS,
                maxLife:CINDERLING_CINDER_LIFE_MS,
              });
              hostileProjectileBudgetState.count++;
            }
            playBossShardsSound();
            addFloatingText("CINDER BURST / 4",enemy.x,enemy.y-29,"#fdba74");
          }
          if(step.cooled)
            addFloatingText("CINDER CORE EXPOSED",enemy.x,enemy.y-29,"#d9f99d");
        } else if(enemy.type===EnemyType.LAVA_DREDGER&&enemy.lavaDredgerAttack){
          const prior=enemy.lavaDredgerAttack;
          const step=stepLavaDredger(prior,enemy,playerPosRef.current,enemy.speed,delta);
          enemy.x=Math.max(30,Math.min(WORLD_WIDTH-30,step.x));
          enemy.y=Math.max(30,Math.min(WORLD_HEIGHT-30,step.y));
          enemy.vx=step.vx;enemy.vy=step.vy;enemy.lavaDredgerAttack=step.attack;
          if(step.warned){
            playBossChargeSound();
            addFloatingText("DRAGA DE LAVA // CARGA",enemy.x,enemy.y-54,"#fdba74");
          }
          if(step.charged){
            playBossShardsSound();
            addFloatingText("ESCORIA EN MOVIMIENTO",enemy.x,enemy.y-51,"#fef08a");
          }
          if(step.trail &&
             Math.hypot(enemy.x-playerPosRef.current.x,
               enemy.y-playerPosRef.current.y)>64 &&
             projectilesRef.current.length<MAX_PROJECTILES &&
             hostileProjectileBudgetState.count<
               (simulationCombatPressure.projectileBudget??MAX_PROJECTILES)){
            projectilesRef.current.push({
              id:Math.random().toString(),x:enemy.x,y:enemy.y,vx:0,vy:0,
              damage:DREDGER_TRAIL_DAMAGE,color:"#ea580c",size:16,
              fromPlayer:false,sourceEnemyId:enemy.id,life:DREDGER_TRAIL_LIFE_MS,
              maxLife:DREDGER_TRAIL_LIFE_MS,
            });
            hostileProjectileBudgetState.count++;
          }
          if(step.exposed){
            playEliteChargeSound();
            addFloatingText("FLANCOS Y REACTOR EXPUESTOS",enemy.x,enemy.y-56,"#fef08a");
          }
          if(dredgerChargeContact(step.attack,enemy,playerPosRef.current))
            damagePlayerFromBoss(DREDGER_CONTACT_DAMAGE,"lava_dredger_charge");
        } else if(enemy.type===EnemyType.SLAG_SPEAR&&enemy.slagSpearAttack){
          const prior=enemy.slagSpearAttack;
          const step=stepSlagSpear(prior,enemy,playerPosRef.current,enemy.speed,delta);
          enemy.x=Math.max(16,Math.min(WORLD_WIDTH-16,step.x));
          enemy.y=Math.max(16,Math.min(WORLD_HEIGHT-16,step.y));
          enemy.vx=step.vx;enemy.vy=step.vy;enemy.slagSpearAttack=step.attack;
          if(step.warned){
            playDroneChargeSound();
            addFloatingText("LANZAESCORIA // AVISO",enemy.x,enemy.y-34,"#fde68a");
          }
          if(step.fire && projectilesRef.current.length<MAX_PROJECTILES &&
             hostileProjectileBudgetState.count<
               (simulationCombatPressure.projectileBudget??MAX_PROJECTILES)){
            projectilesRef.current.push({
              id:Math.random().toString(),x:enemy.x,y:enemy.y,
              vx:Math.cos(prior.lockedAngle)*SLAG_LANCE_SPEED,
              vy:Math.sin(prior.lockedAngle)*SLAG_LANCE_SPEED,
              damage:SLAG_LANCE_DAMAGE,color:"#fbbf24",size:7,
              fromPlayer:false,sourceEnemyId:enemy.id,life:SLAG_LANCE_LIFE_MS,
              maxLife:SLAG_LANCE_LIFE_MS,
              slagSpearDistanceRemaining:SLAG_LANCE_DISTANCE,
            });
            hostileProjectileBudgetState.count++;
            playBossShardsSound();
          }
        } else if(enemy.type===EnemyType.EMBER_SKATER&&enemy.emberSkaterAttack){
          const previous=enemy.emberSkaterAttack;
          const step=stepEmberSkater(previous,enemy,playerPosRef.current,enemy.speed,delta);
          enemy.x=Math.max(16,Math.min(WORLD_WIDTH-16,step.x));
          enemy.y=Math.max(16,Math.min(WORLD_HEIGHT-16,step.y));
          enemy.vx=step.vx;enemy.vy=step.vy;enemy.emberSkaterAttack=step.attack;
          if(step.warned){
            playDroneChargeSound();
            addFloatingText("EMBER PATCH / WARNING",enemy.x,enemy.y-31,"#fdba74");
          }
          // Heat exists only after an announced warning; original hostile
          // projectile index, budget, lifetime and player damage remain owners.
          if(step.releaseHeat &&
             Math.hypot(previous.lockedX-playerPosRef.current.x,
               previous.lockedY-playerPosRef.current.y)>50 &&
             projectilesRef.current.length<MAX_PROJECTILES &&
             hostileProjectileBudgetState.count<
               (simulationCombatPressure.projectileBudget??MAX_PROJECTILES)){
            projectilesRef.current.push({
              id:Math.random().toString(),
              x:previous.lockedX,y:previous.lockedY,vx:0,vy:0,
              damage:EMBER_PATCH_DAMAGE,color:"#fb923c",size:EMBER_PATCH_RADIUS,
              fromPlayer:false,sourceEnemyId:enemy.id,life:EMBER_PATCH_LIFE_MS,
              maxLife:EMBER_PATCH_LIFE_MS,
            });
            hostileProjectileBudgetState.count++;
          }
        } else if (enemy.type === EnemyType.RAILCUTTER && enemy.railcutterAttack) {
          const next=stepAsteriaRailcutter(
            enemy.railcutterAttack,enemy,playerPosRef.current,
            enemy.speed,delta,
          );
          const previousPhase=enemy.railcutterAttack.phase;
          enemy.x=Math.max(16,Math.min(WORLD_WIDTH-16,next.x));
          enemy.y=Math.max(16,Math.min(WORLD_HEIGHT-16,next.y));
          enemy.vx=next.vx;
          enemy.vy=next.vy;
          enemy.railcutterAttack=next.attack;
          if(previousPhase==="APPROACH" && next.attack.phase==="AIM"){
            playDroneChargeSound();
            addFloatingText("RAIL LOCK",enemy.x,enemy.y-enemy.size-18,"#67e8f9");
          }
        } else if (enemy.type === EnemyType.SKY_SPECTER && enemy.skySpecterAttack) {
          const prior=enemy.skySpecterAttack;
          const step=stepSkySpecter(prior,enemy,playerPosRef.current,
            enemy.speed,delta,WORLD_WIDTH,WORLD_HEIGHT);
          enemy.x=Math.max(16,Math.min(WORLD_WIDTH-16,step.x));
          enemy.y=Math.max(16,Math.min(WORLD_HEIGHT-16,step.y));
          enemy.vx=step.vx;enemy.vy=step.vy;
          enemy.skySpecterAttack=step.attack;
          if(prior.phase==="CLIMB" && step.attack.phase==="LOCK"){
            playDroneChargeSound();
            addFloatingText("SKY DIVE",enemy.x,enemy.y-22,"#a5b4fc");
          }
        } else if (enemy.type === EnemyType.BEACON_PRISM && enemy.beaconPrismAttack) {
          const prior=enemy.beaconPrismAttack;
          const step=stepBeaconPrism(prior,enemy,playerPosRef.current,enemy.speed,delta);
          enemy.x=Math.max(16,Math.min(WORLD_WIDTH-16,step.x));
          enemy.y=Math.max(16,Math.min(WORLD_HEIGHT-16,step.y));
          enemy.vx=step.vx;enemy.vy=step.vy;
          enemy.beaconPrismAttack=step.attack;
          if(prior.phase==="POSITION" && step.attack.phase==="MARK"){
            playDroneChargeSound();
            addFloatingText("TRI-BEACON",enemy.x,enemy.y-23,"#fde68a");
          }
          if(step.fire){
            shootFromEnemy(enemy,hostileProjectileBudgetState,{
              x:prior.targetX,y:prior.targetY,
            });
          }
        } else if (enemy.type === EnemyType.ION_SAIL && enemy.ionSailAttack) {
          const prior=enemy.ionSailAttack;
          const step=stepIonSail(prior,enemy,playerPosRef.current,enemy.speed,delta);
          enemy.x=Math.max(16,Math.min(WORLD_WIDTH-16,step.x));
          enemy.y=Math.max(16,Math.min(WORLD_HEIGHT-16,step.y));
          enemy.vx=step.vx;enemy.vy=step.vy;
          enemy.ionSailAttack=step.attack;
          if(prior.phase==="APPROACH" && step.attack.phase==="WARN"){
            playDroneChargeSound();
            addFloatingText("ION WAKE",enemy.x,enemy.y-19,"#5eead4");
          }
          // Short-lived stationary plasma remnants use the existing hostile
          // projectile contacts/culling/budget. Never spawn directly on ENERGY.
          if(step.placeTrail &&
             Math.hypot(enemy.x-playerPosRef.current.x,
               enemy.y-playerPosRef.current.y)>55 &&
             projectilesRef.current.length<MAX_PROJECTILES &&
             hostileProjectileBudgetState.count<
                (simulationCombatPressure.projectileBudget??MAX_PROJECTILES)){
            projectilesRef.current.push({
              id:Math.random().toString(),x:enemy.x,y:enemy.y,vx:0,vy:0,
              damage:ION_SAIL_TRAIL_DAMAGE,color:"#2dd4bf",size:6,
              fromPlayer:false,sourceEnemyId:enemy.id,life:ION_SAIL_TRAIL_LIFE_MS,
              maxLife:ION_SAIL_TRAIL_LIFE_MS,
            });
            hostileProjectileBudgetState.count++;
          }
        } else if(enemy.type===EnemyType.SPAN_WARDEN && enemy.spanWardenAttack){
          const prior=enemy.spanWardenAttack;
          const step=stepSpanWarden(prior,enemy,playerPosRef.current,enemy.speed,delta);
          enemy.x=Math.max(16,Math.min(WORLD_WIDTH-16,step.x));
          enemy.y=Math.max(16,Math.min(WORLD_HEIGHT-16,step.y));
          enemy.vx=step.vx;enemy.vy=step.vy;
          enemy.spanWardenAttack=step.attack;
          if(prior.phase==="GUARD"&&step.attack.phase==="WINDUP"){
            playEliteChargeSound();
            addFloatingText("LATERAL STRIKE",enemy.x,enemy.y-37,"#fde68a");
          }
          if(prior.phase==="STRIKE"&&step.attack.phase==="EXPOSED"){
            addFloatingText("CORE EXPOSED",enemy.x,enemy.y-39,"#67e8f9");
          }
          if(step.fire){
            shootFromEnemy(enemy,hostileProjectileBudgetState,{
              x:enemy.x+prior.facingX*230,y:enemy.y+prior.facingY*230,
            });
          }
        } else if(enemy.type===EnemyType.SHADE_GEAR&&enemy.shadeGearAttack){
          const prior=enemy.shadeGearAttack;
          const crewBoost=prior.phase==="SEEK" &&
            (enemy.ferriteCommandUntilMs??0)>timeElapsedRef.current &&
            enemiesRef.current.some(e=>e.id===enemy.ferriteCommandSourceId &&
              e.type===EnemyType.FERRITE_FOREMAN&&!e.isDead);
          const next=stepShadeGear(prior,enemy,playerPosRef.current,
            enemy.speed*(crewBoost?FOREMAN_COMMAND_MOVE_SCALE:1),delta);
          enemy.x=Math.max(16,Math.min(WORLD_WIDTH-16,next.x));
          enemy.y=Math.max(16,Math.min(WORLD_HEIGHT-16,next.y));
          enemy.vx=next.vx;enemy.vy=next.vy;enemy.shadeGearAttack=next.attack;
          if(prior.phase==="SEEK"&&next.attack.phase==="SPARK"){
            playDroneChargeSound();
            addFloatingText("SHADE GEAR / SPARK",enemy.x,enemy.y-27,"#fbbf24");
          }
          if(prior.phase==="ROLL"&&next.attack.phase==="BRAKE")
            addFloatingText("RE-ROLL",enemy.x,enemy.y-26,"#fdba74");
        } else if(enemy.type===EnemyType.M9_WELDER&&enemy.m9WelderAttack){
          const prior=enemy.m9WelderAttack;
          const crewBoost=prior.phase==="POSITION" &&
            (enemy.ferriteCommandUntilMs??0)>timeElapsedRef.current &&
            enemiesRef.current.some(e=>e.id===enemy.ferriteCommandSourceId &&
              e.type===EnemyType.FERRITE_FOREMAN&&!e.isDead);
          const next=stepM9Welder(prior,enemy,playerPosRef.current,
            enemy.speed*(crewBoost?FOREMAN_COMMAND_MOVE_SCALE:1),delta);
          enemy.x=Math.max(16,Math.min(WORLD_WIDTH-16,next.x));
          enemy.y=Math.max(16,Math.min(WORLD_HEIGHT-16,next.y));
          enemy.vx=next.vx;enemy.vy=next.vy;enemy.m9WelderAttack=next.attack;
          if(prior.phase==="POSITION"&&next.attack.phase==="WARN"){
            playDroneChargeSound();
            addFloatingText("WELD LINE",enemy.x,enemy.y-28,"#fb923c");
          }
          if(next.fire)shootFromEnemy(enemy,hostileProjectileBudgetState,
            {x:prior.lockedX,y:prior.lockedY});
        } else if(enemy.type===EnemyType.FOUNDRY_CLAW&&enemy.foundryClawAttack){
          const previous=enemy.foundryClawAttack;
          const step=stepFoundryClaw(previous,enemy,playerPosRef.current,enemy.speed,delta);
          enemy.x=Math.max(16,Math.min(WORLD_WIDTH-16,step.x));
          enemy.y=Math.max(16,Math.min(WORLD_HEIGHT-16,step.y));
          enemy.vx=step.vx;enemy.vy=step.vy;
          enemy.foundryClawAttack=step.attack;
          if(previous.phase==="APPROACH"&&step.attack.phase==="ANCHOR"){
            playDroneChargeSound();
            addFloatingText("CLAW ANCHOR",enemy.x,enemy.y-28,"#fda4af");
          }
          if(step.tetherActive){
            const p=projectFoundryTetherPull(enemy,playerPosRef.current,delta);
            // Same original ENERGY coordinates/arena limits as the canonical
            // Gravity Well, always less than one world unit per frame. This
            // tug never disables controls, Dash, Overdrive or any ORBI.
            playerPosRef.current.x=Math.max(16,Math.min(WORLD_WIDTH-16,
              playerPosRef.current.x+p.x));
            playerPosRef.current.y=Math.max(16,Math.min(WORLD_HEIGHT-16,
              playerPosRef.current.y+p.y));
          }
        } else if(enemy.type===EnemyType.OXIDE_MODULATOR&&enemy.oxideModulatorAttack){
          const previous=enemy.oxideModulatorAttack;
          const step=stepOxideModulator(previous,enemy,playerPosRef.current,enemy.speed,delta);
          enemy.x=Math.max(16,Math.min(WORLD_WIDTH-16,step.x));
          enemy.y=Math.max(16,Math.min(WORLD_HEIGHT-16,step.y));
          enemy.vx=step.vx;enemy.vy=step.vy;
          enemy.oxideModulatorAttack=step.attack;
          if(previous.phase==="POSITION"&&step.attack.phase==="ARMOR"){
            playDisruptorChargeSound();
            addFloatingText("OXIDE ARMOR LINK",enemy.x,enemy.y-32,"#bef264");
          }
          if(step.armorPulse){
            // Single active Modulator maximum, bounded by existing 80 enemy
            // entities. Each pulse grants a short native damage modifier.
            for(const ally of enemiesRef.current){
              if(!ally.isDead&&shouldArmorOxideAlly(enemy,ally,
                 ally.isBoss||Boolean(ally.milestoneKind),ally===enemy)){
                ally.oxideArmorSourceId=enemy.id;
                ally.oxideArmoredUntilMs=timeElapsedRef.current+OXIDE_ARMOR_DURATION_MS;
              }
            }
          }
        } else if(enemy.type===EnemyType.FERRITE_FOREMAN&&enemy.ferriteForemanAttack){
          const previous=enemy.ferriteForemanAttack;
          const step=stepForeman(previous,enemy,playerPosRef.current,enemy.speed,delta);
          enemy.x=Math.max(16,Math.min(WORLD_WIDTH-16,step.x));
          enemy.y=Math.max(16,Math.min(WORLD_HEIGHT-16,step.y));
          enemy.vx=step.vx;enemy.vy=step.vy;enemy.ferriteForemanAttack=step.attack;
          if(previous.stage==="APPROACH"&&step.attack.stage==="COMMAND"){
            playEliteChargeSound();
            const crewIds=new Set(selectForemanCommandTargets(enemy,enemiesRef.current));
            for(const ally of enemiesRef.current){
              if(!crewIds.has(ally.id))continue;
              ally.ferriteCommandSourceId=enemy.id;
              ally.ferriteCommandUntilMs=timeElapsedRef.current+FOREMAN_COMMAND_LINK_MS;
            }
            addFloatingText("FERRITE FOREMAN",enemy.x,enemy.y-45,"#fde68a");
            if(crewIds.size) addFloatingText(`CREW LINK ${crewIds.size}/2`,enemy.x,
              enemy.y-63,"#7dd3fc");
          }
          if(previous.stage==="COMMAND"&&step.attack.stage==="WARNING"){
            playDisruptorChargeSound();
            addFloatingText("HAMMER SECTOR",enemy.x,enemy.y-48,"#fb923c");
          }
          if(previous.stage==="SHOCK"&&step.attack.stage==="EXPOSED"){
            addFloatingText("REACTOR EXPOSED",enemy.x,enemy.y-49,"#a3e635");
          }
          if(foremanSectorHit(step.attack,enemy,playerPosRef.current))
            damagePlayerFromBoss(10,"ferrite_foreman_sector");
        } else if (enemy.type === EnemyType.RIFT_HUNTER) {
          enemy.pulseCooldown -= delta / 16.6;
          if ((enemy.chargeTimer ?? 0) > 0) {
            enemy.chargeTimer = Math.max(0, (enemy.chargeTimer ?? 0) - delta);
            enemy.x += enemy.vx * (delta / 16.6);
            enemy.y += enemy.vy * (delta / 16.6);
          } else if ((enemy.lockMs ?? 0) > 0) {
            // ES-16B: it stops and shows its lane before leaping along it.
            enemy.lockMs = Math.max(0, (enemy.lockMs ?? 0) - delta);
            if (enemy.lockMs === 0) {
              const dashScale = enemy.speed * 4.8;
              enemy.vx = Math.cos(enemy.lockAngle ?? 0) * dashScale;
              enemy.vy = Math.sin(enemy.lockAngle ?? 0) * dashScale;
              enemy.chargeTimer = 420;
              enemy.pulseCooldown = 150 + Math.random() * 70;
            }
          } else if (enemy.pulseCooldown <= 0) {
            enemy.lockMs = RIFT_LOCK_MS;
            enemy.lockAngle = Math.atan2(dy, dx);
            enemy.pulseCooldown = 1;
            addFloatingText("RIFT LOCK", enemy.x, enemy.y - 20, "#fb923c");
          } else {
            enemy.x += (dx / dist) * enemy.speed * 1.15 * (delta / 16.6);
            enemy.y += (dy / dist) * enemy.speed * 1.15 * (delta / 16.6);
          }
        } else if (enemy.type === EnemyType.SIEGE_PRISM) {
          if (dist > 330) {
            enemy.x += (dx / dist) * enemy.speed * (delta / 16.6);
            enemy.y += (dy / dist) * enemy.speed * (delta / 16.6);
          } else if (dist < 250) {
            enemy.x -= (dx / dist) * enemy.speed * (delta / 16.6);
            enemy.y -= (dy / dist) * enemy.speed * (delta / 16.6);
          }
          enemy.x += Math.cos(timeElapsedRef.current * 0.0018 + enemy.y) * 0.35;
        } else if (enemy.type === EnemyType.SWARM_REAVER) {
          enemy.x += (dx / dist) * enemy.speed * 1.65 * (delta / 16.6);
          enemy.y += (dy / dist) * enemy.speed * 1.65 * (delta / 16.6);
          if (dist < 105) {
            disruptTimerRef.current = Math.max(disruptTimerRef.current, 520);
          }
        } else if (enemy.type === EnemyType.VOID_ANCHOR) {
          if (dist > 190) {
            enemy.x += (dx / dist) * enemy.speed * (delta / 16.6);
            enemy.y += (dy / dist) * enemy.speed * (delta / 16.6);
          }
          if (dist < 175) {
            disruptTimerRef.current = Math.max(disruptTimerRef.current, 280);
          }
        } else if (enemy.type === EnemyType.MINE_WEAVER) {
          const tangentX = -dy / dist;
          const tangentY = dx / dist;
          const radial = dist > 220 ? 0.55 : dist < 160 ? -0.55 : 0;
          enemy.x += ((dx / dist) * radial + tangentX * 0.8) * enemy.speed * (delta / 16.6);
          enemy.y += ((dy / dist) * radial + tangentY * 0.8) * enemy.speed * (delta / 16.6);
        } else if (enemy.type === EnemyType.MIRROR_WARDEN) {
          const tangentX = -dy / dist;
          const tangentY = dx / dist;
          const radial = dist > 210 ? 0.7 : dist < 135 ? -0.7 : 0;
          enemy.x += ((dx / dist) * radial + tangentX * 0.65) * enemy.speed * (delta / 16.6);
          enemy.y += ((dy / dist) * radial + tangentY * 0.65) * enemy.speed * (delta / 16.6);
        } else if (enemy.type === EnemyType.DRONE) {
          // Maintain high distance, strafing left and right
          if (dist > 180) {
            enemy.x += (dx / dist) * enemy.speed * (delta / 16.6);
            enemy.y += (dy / dist) * enemy.speed * (delta / 16.6);
          } else if (dist < 120) {
            // Repel
            enemy.x -= (dx / dist) * enemy.speed * (delta / 16.6);
            enemy.y -= (dy / dist) * enemy.speed * (delta / 16.6);
          }
          // Lateral drift
          enemy.x += Math.cos(timeElapsedRef.current * 0.003) * 0.8;

          // Drone shot charge sound (play once when charge begins)
          if (enemy.shootCooldown !== undefined && enemy.shootCooldown <= 35 && enemy.shootCooldown > 33.2) {
            playDroneChargeSound();
          }
        } else if (enemy.type === EnemyType.DISRUPTOR) {
          // Slide towards Player Foton
          enemy.x += (dx / dist) * enemy.speed * (delta / 16.6);
          enemy.y += (dy / dist) * enemy.speed * (delta / 16.6);

          // Disruptor pulse charge sound (play once when charge begins)
          if (enemy.shootCooldown !== undefined && enemy.shootCooldown <= 60 && enemy.shootCooldown > 58.2) {
            playDisruptorChargeSound();
          }
        } else if (enemy.type === EnemyType.PARASITE) {
          const eclipseParasiteSpeedMultiplier =
            getEclipseEnemyMovementMultiplier(
              simulationMutatorEffects,
              enemy.type,
            );
          // Twitchy lunging behavior. Evolved signature scaling only adjusts
          // the existing oscillation through the certified behavior contract.
          const lungePhase =
            timeElapsedRef.current *
              0.015 *
              signatureBehavior.parasiteLungeFrequencyMultiplier +
            enemy.x;
          const lunge =
            Math.sin(lungePhase) *
            1.5 *
            signatureBehavior.parasiteLungeAmplitudeMultiplier;
          enemy.x +=
            ((dx / dist) *
              enemy.speed *
              eclipseParasiteSpeedMultiplier +
              lunge) *
            (delta / 16.6);
          enemy.y +=
            (dy / dist) *
            enemy.speed *
            eclipseParasiteSpeedMultiplier *
            (delta / 16.6);
        } else {
          // J3B: certified enemy formation routing replaces the existing
          // direct-slither movement only for opted-in Crawler/Splitter members.
          // Hydro slow cancels formation ownership so status control remains
          // effective instead of becoming an accidental formation immunity.
          if (isSlowed && enemy.enemyFormation) {
            enemy.enemyFormation = undefined;
          }
          const formationMotion = enemy.enemyFormation
            ? projectLiveEnemyFormationMotion({
                assignment: enemy.enemyFormation,
                nowMs: timeElapsedRef.current,
                worldWidth: WORLD_WIDTH,
                worldHeight: WORLD_HEIGHT,
              })
            : null;

          if (formationMotion && !formationMotion.complete) {
            enemy.x = formationMotion.x;
            enemy.y = formationMotion.y;
          } else {
            if (formationMotion?.complete) {
              enemy.enemyFormation = undefined;
            }
            // Legacy direct slither for non-formation Crawler/Splitter/minions.
            enemy.x += (dx / dist) * enemy.speed * (delta / 16.6);
            enemy.y += (dy / dist) * enemy.speed * (delta / 16.6);
          }
        }
      }

      // Restore original speed
      enemy.speed = originalSpeed;

      // Shoot & pulse attack timers
      if (
        enemy.type !== EnemyType.SIEGE_PRISM ||
        enemy.siegeVolleyTelegraph === undefined
      ) {
        enemy.shootCooldown -=
          (delta / 16.6) *
          simulationCombatPressure.enemyAttackRateMultiplier *
          (enemy.evolvedAttackRateMultiplier ?? 1);
      }

      if (enemy.type === EnemyType.SIEGE_PRISM) {
        const siegeTargetDx = playerPosRef.current.x - enemy.x;
        const siegeTargetDy = playerPosRef.current.y - enemy.y;
        const siegeTargetDistanceSquared =
          siegeTargetDx * siegeTargetDx +
          siegeTargetDy * siegeTargetDy;
        const siegeVolley = stepLiveSiegeVolley({
          state: enemy.siegeVolleyTelegraph,
          deltaMs: delta,
          cooldownReady: enemy.shootCooldown <= 0,
          targetX: playerPosRef.current.x,
          targetY: playerPosRef.current.y,
          targetInRange:
            siegeTargetDistanceSquared > 0 &&
            siegeTargetDistanceSquared <
              LIVE_SIEGE_VOLLEY_FIRE_RANGE *
                LIVE_SIEGE_VOLLEY_FIRE_RANGE,
        });
        enemy.siegeVolleyTelegraph = siegeVolley.state;

        if (siegeVolley.telegraphStarted) {
          playEliteChargeSound();
          addFloatingText(
            "SIEGE VOLLEY",
            enemy.x,
            enemy.y - enemy.size - 14,
            "#f472b6",
          );
        }

        const lockedTargetX = siegeVolley.state?.targetX;
        const lockedTargetY = siegeVolley.state?.targetY;
        if (
          siegeVolley.commitReady &&
          lockedTargetX !== null &&
          lockedTargetX !== undefined &&
          lockedTargetY !== null &&
          lockedTargetY !== undefined
        ) {
          const shotCommitted = shootFromEnemy(
            enemy,
            hostileProjectileBudgetState,
            { x: lockedTargetX, y: lockedTargetY },
          );
          const acknowledgement =
            acknowledgeLiveSiegeVolleyShot(
              siegeVolley.state,
              shotCommitted,
            );
          enemy.siegeVolleyTelegraph = acknowledgement.state;
          if (acknowledgement.acknowledged) {
            enemy.shootCooldown = 150 + Math.random() * 70;
          }
        }
      } else if (enemy.shootCooldown <= 0) {
        if (
          enemy.type === EnemyType.DRONE ||
          enemy.type === EnemyType.MINE_WEAVER ||
          enemy.type === EnemyType.MIRROR_WARDEN ||
          enemy.type === EnemyType.VOID_ANCHOR
        ) {
          enemy.shootCooldown =
            enemy.type === EnemyType.MINE_WEAVER ? 120 + Math.random() * 60 :
            enemy.type === EnemyType.VOID_ANCHOR ? 160 + Math.random() * 80 :
            100 + Math.random() * 70;
          shootFromEnemy(
            enemy,
            hostileProjectileBudgetState,
          );
        } else if (enemy.type === EnemyType.DISRUPTOR) {
          enemy.shootCooldown = 220 + Math.random() * 120; // reset pulse timer (3.5-5.5s)
          
          // Trigger Disruptor electromagnetic pulse (Section 3.2)
          playDisruptorPulseSound();
          disruptTimerRef.current =
            2000 *
            signatureBehavior.disruptDurationMultiplier;

          // Glowing cyan ring expansion particle effect
          triggerExplosion(
            particlesRef.current,
            getQualityConfig(stats.qualityPreset).maxParticles,
            ParticleType.BIOME_PORTAL,
            enemy.x,
            enemy.y,
            "#06b6d4",
            12
          );
          screenShakeRef.current = Math.max(screenShakeRef.current, 6.5);
          addFloatingText("DISRUPTION DETECTED", playerPosRef.current.x, playerPosRef.current.y - 20, "#22d3ee");
        } else {
          // Crawler, Splitter, and minion parts don't fire projectiles
          enemy.shootCooldown = 999999;
        }
      }
    });

    updateDuo(delta, dashStep?.activeDuringFrame === true, hostileProjectileBudgetState);

    // Filter out off-screen or dead enemies
    compactArrayInPlace(
      enemiesRef.current,
      (enemy) => {
        if (enemy.isDead) return false;
        // If regular enemy wanders ridiculously far (offscreen bug), recycle
        if (
          !enemy.isBoss &&
          (
            enemy.x < -200 ||
            enemy.x > WORLD_WIDTH + 200 ||
            enemy.y < -200 ||
            enemy.y > WORLD_HEIGHT + 200
          )
        ) {
          return false;
        }
        return true;
      },
    );

    // Accumulate gaze cadence in O(1); target lookup reuses the
    // collision spatial index later in this same frame.
    fotonThreatAccumulatorMsRef.current += delta;

    if (

      pendingCommandLinkPulse &&

      pendingCommandLinkPulseRef.current === pendingCommandLinkPulse

    ) {

      pendingCommandLinkPulseRef.current = null;

    }


    if (

      detachedPendingCommandLink &&
        pendingCommandLinkBreak &&
        pendingCommandLinkBreakRef.current === pendingCommandLinkBreak
      ) {
        pendingCommandLinkBreakRef.current = null;
      }

    // 7. Projectiles coordinates. PYRA-02 lances fork exactly once after
    // a finite world-space travel distance, never via independent timers.
    const slagSplitRequests:{x:number;y:number;vx:number;vy:number}[]=[];
    projectilesRef.current.forEach((proj) => {
      if(!proj.fromPlayer && proj.life>0 &&
         proj.seraphMeteorCurveDirection!==undefined &&
         proj.seraphMeteorCurveRemainingMs!==undefined){
        const curved=advanceCalderaMeteor(proj.x,proj.y,proj.vx,proj.vy,
          proj.seraphMeteorCurveDirection,proj.seraphMeteorCurveRemainingMs,delta);
        proj.x=curved.x;proj.y=curved.y;proj.vx=curved.vx;proj.vy=curved.vy;
        proj.seraphMeteorCurveRemainingMs=curved.remainingMs;
      }else{
        proj.x += proj.vx * (delta / 16.6);
        proj.y += proj.vy * (delta / 16.6);
      }
      // A hit that is already there waits for the collision of its own frame before it ages.
      if (proj.instant) proj.instant = false;
      else proj.life -= delta;
      if(!proj.fromPlayer&&proj.life>0 &&
         proj.slagSpearDistanceRemaining!==undefined){
        proj.slagSpearDistanceRemaining-=Math.hypot(proj.vx,proj.vy)*(delta/16.6);
        if(proj.slagSpearDistanceRemaining<=0){
          proj.life=0;
          slagSplitRequests.push(...projectSlagFragments(proj.x,proj.y,proj.vx,proj.vy));
        }
      }
    });

    // Parent lance is retired before the two finite, non-forking children.
    compactArrayInPlace(
      projectilesRef.current,
      (projectile) =>
        projectile.life > 0 &&
        projectile.x >= -50 &&
        projectile.x <= WORLD_WIDTH + 50 &&
        projectile.y >= -50 &&
        projectile.y <= WORLD_HEIGHT + 50,
    );
    if(slagSplitRequests.length){
      let hostileCount=0;
      for(const active of projectilesRef.current)if(!active.fromPlayer)hostileCount++;
      const hostileMax=Math.min(MAX_PROJECTILES,
        simulationCombatPressure.projectileBudget??MAX_PROJECTILES);
      for(const shard of slagSplitRequests){
        if(hostileCount>=hostileMax||projectilesRef.current.length>=MAX_PROJECTILES)break;
        if(shard.x<0||shard.x>WORLD_WIDTH||shard.y<0||shard.y>WORLD_HEIGHT)continue;
        projectilesRef.current.push({
          id:Math.random().toString(),
          x:shard.x,y:shard.y,vx:shard.vx,vy:shard.vy,
          damage:SLAG_FRAGMENT_DAMAGE,color:"#fb923c",size:3.7,
          fromPlayer:false,life:SLAG_FRAGMENT_LIFE_MS,
          maxLife:SLAG_FRAGMENT_LIFE_MS,slagSpearFragment:true,
        });
        hostileCount++;
      }
    }

    // 8. Particles updates
    particlesRef.current.forEach((p) => {
      updateParticle(p, delta);
    });
    compactArrayInPlace(
      particlesRef.current,
      (particle) => particle.life > 0,
    );

    // 9. Resources Magnet and Collection checks
    // ES-14B harvest: between sectors everything still on the ground flies
    // home, so earned cores are never abandoned at the far side of the map.
    const harvesting = !holdsFirstSector(firstNightRef.current) &&
      (!waveActiveRef.current && !bossActiveRef.current &&
      !bossDefeatedSequenceActiveRef.current);
    resourcesRef.current.forEach((res) => {
      if (res.consumed || res.size <= 0) return;

      const fieldProfile = getResourceFieldProfile(
        simulationMutatorEffects,
        timeElapsedRef.current,
        res.id,
      );
      const environmentalFieldActive =
        waveActiveRef.current &&
        simulationDescriptor.sourceMode === "INFINITE";

      if (environmentalFieldActive) {
        res.x = Math.max(
          WORLD_BOUNDS.minX,
          Math.min(
            WORLD_BOUNDS.maxX,
            res.x +
              fieldProfile.driftXPerFrame *
                (delta / 16.6),
          ),
        );
        res.y = Math.max(
          WORLD_BOUNDS.minY,
          Math.min(
            WORLD_BOUNDS.maxY,
            res.y +
              fieldProfile.driftYPerFrame *
                (delta / 16.6),
          ),
        );
      }

      const dx = playerPosRef.current.x - res.x;
      const dy = playerPosRef.current.y - res.y;
      const distanceSquared = dx * dx + dy * dy;

      // Apply Nano Catalyst plus bounded unstable-field attraction.
      const basePullRadius =
        45 + (upgradesLevel.nano_catalyst || 0) * 18 +
        commandEffects.magnetRadiusBonus + biomeEffects.magnetRadiusBonus;
      const pullRadius =
        (harvesting ? HARVEST_PULL_RADIUS : basePullRadius) *
        (environmentalFieldActive
          ? fieldProfile.attractionRadiusMultiplier
          : 1);
      const pullSpeed =
        (harvesting ? HARVEST_PULL_SPEED : 2.8) *
        (environmentalFieldActive
          ? fieldProfile.attractionSpeedMultiplier
          : 1);

      const pullRadiusSquared =
        pullRadius * pullRadius;
      if (
        distanceSquared > 0.001 * 0.001 &&
        distanceSquared < pullRadiusSquared
      ) {
        // Exact normalization is only needed once attraction is active.
        const distance = Math.sqrt(distanceSquared);
        res.x +=
          (dx / distance) *
          pullSpeed *
          (delta / 16.6);
        res.y +=
          (dy / distance) *
          pullSpeed *
          (delta / 16.6);
      }

      // Collision pickup trigger remains unchanged and always reachable.
      if (distanceSquared < 15 * 15) {
        triggerResourceCollect(res);
      }
    });

    compactArrayInPlace(
      resourcesRef.current,
      (resource) =>
        !resource.consumed && resource.size > 0,
    ); // size <= 0 or consumed represents collected

    // UX14-B: at most six target-pinned one-frame hits through the real
    // projectile collision resolver. No parallel kill, drop or phase pipeline.
    const charge = convergenceRef.current;
    if (isConvergenceChanneling(charge)) {
      const stillValid = swarmRef.current.length >= 8 &&
        shieldRef.current > 0 && !bossDefeatedSequenceActiveRef.current &&
        bossIntroTimeRef.current === null && phaseTransitionTimerRef.current <= 0 &&
        architectQaBossRef.current === null &&
        (waveActiveRef.current || bossActiveRef.current) &&
        charge.waveKey === getConvergenceWaveKey();
      if (!stillValid) {
        convergenceRef.current = cancelConvergence(charge);
      } else if (timeElapsedRef.current >= (charge.channelUntilMs ?? Infinity)) {
        const aim = selectConvergenceTargets(playerPosRef.current, enemiesRef.current);
        if (aim && aim.targets.length > 0) {
          aim.targets.forEach((enemy, index) => {
            projectilesRef.current.push({
              id: `orbi-convergence-${charge.usedWaveKey}-${index}`,
              x: enemy.x, y: enemy.y, vx: aim.dx, vy: aim.dy,
              damage: convergenceHitDamage(swarmRef.current.length, index),
              size: 1, color: "#67e8f9", fromPlayer: true,
              life: 1, maxLife: 1, convergenceTargetId: enemy.id,
            });
          });
          convergenceRef.current = finishConvergence(
            charge, timeElapsedRef.current, playerPosRef.current, aim,
          );
          playOrbiConvergenceSound("FIRE");
          if (labRef.current) labRef.current.beamMs = 1_300;
        } else {
          convergenceRef.current = cancelConvergence(charge);
        }
      }
    }
    resolveCrossfire();
    resolveGroundStrikes();
    updateFormationRepel();
    updateStragglers(delta, frameRuntimeProjection.enemyBudget);
    stepShockwaves(shockwavesRef.current, delta);
    // 10. SINGLE-IMPACT COLLISION SWEEPS
    detectAndResolveCollisions();
  };

  // --- COLLECT RESOURCES SCRIPT ---
  const triggerResourceCollect = (res: Resource) => {
    if (res.consumed || res.size <= 0) return;
    res.consumed = true;
    res.size = 0; // Mark collected

    runResourcesCollectedRef.current += 1;
    playCrystalSound(res.type === "ENERGY");

    // Spawn tiny sparkles
    triggerExplosion(
      particlesRef.current,
      getQualityConfig(stats.qualityPreset).maxParticles,
      ParticleType.RESOURCE_PICKUP,
      res.x,
      res.y,
      res.color,
      8
    );

    if (res.type === "NANO") {
      // Harvest permanent Nano credits multiplier by sector config
      const combatPressure = getCurrentCombatPressure();
      const val = Math.round(
        res.amount *
          getBiomeConfig(activeBiome).crystalValueMultiplier *
          combatPressure.resourceValueMultiplier,
      );
      nanoCreditsRef.current += val;
      runNanoCreditsEarnedRef.current += val;
      setNanoCredits(nanoCreditsRef.current);
      scoreRef.current += 10;
    } else if (res.type === "ENERGY") {
      // Purify and boost fusion meter
      const boost = 10 * (1 + (upgradesLevel.fusion_resonator || 0) * 0.4) *
        projectCommandUpgradeEffects(activeRunUpgradesRef.current)
          .overloadGainMultiplier;
      fusionEnergyRef.current = Math.min(100, fusionEnergyRef.current + boost);
      scoreRef.current += 25;

      // H12: a canonical 3→1 recipe keeps priority over the full meter.
      if (!tryTriggerAffinityFusion() && fusionEnergyRef.current >= 100) {
        activateEnergyOverload();
      }
    } else if (res.type === "ORBI") {
      // Recruit Supplementary swarm shooter!
      addSwarmMember(
        res.orbiAffinity,
        res.orbiCombatRole,
        res.orbiEnergyId,
        getWildCoreDensity(currentWaveRef.current),
      );
      scoreRef.current += 50;
    }
  };

  const restoreShield = (amount: number) => {
    const shieldMax =
      SHIELD_MAX +
      (upgradesLevel.hydrogen_deflector || 0) * 15 +
      (activeRunUpgradesRef.current.foton_integrity || 0) * 30;
    if (shieldRef.current <= 0 || !(anomalyHeals(anomalyRef.current) || harvestingRef.current)) return;
    plantOnSpareShield(plantRef.current, shieldRef.current + amount - shieldMax);
    if (shieldRef.current >= shieldMax) return;
    shieldRef.current = Math.min(shieldMax, shieldRef.current + amount);
  };

  // --- ENERGY OVERLOAD: what purified crystals finally charge ---
  const isOverloaded = () => timeElapsedRef.current < overloadUntilMsRef.current;

  const activateEnergyOverload = () => {
    fusionEnergyRef.current = 0;
    overloadUntilMsRef.current = timeElapsedRef.current + OVERLOAD_DURATION_MS;
    reactionFieldReadyAtMsRef.current = 0;
    const { x, y } = playerPosRef.current;
    pushShockwave(shockwavesRef.current, x, y, "#67e8f9", 260, 700, 9);
    screenShakeRef.current = Math.max(screenShakeRef.current, 12);
    playEnergyOverloadSound();
    addFloatingText(
      language === "es" ? "SOBRECARGA ELEMENTAL" : "ELEMENTAL OVERLOAD",
      x, y - 46, "#67e8f9");
    postDialogue("SYSTEM", language === "es"
      ? "Sobrecarga elemental: durante 8 segundos las reacciones se encadenan sin espera."
      : "Elemental overload: for 8 seconds reactions chain without waiting.");
  };

  // --- SHOOT TRIGGER FROM SWARM FOLLOWER ---
  const shootFromSwarm = (
    member: OrbiMember,
    enemyIndex: SpatialIndex<Enemy>,
  ) => {
    if (projectilesRef.current.length >= MAX_PROJECTILES) return;

    const formationEffects = projectFormationShotEffects(activeFormationRef.current);
    const maxRange = 300 + formationEffects.rangeBonus;
    const closest = findNearestSpatialItem(
      enemyIndex,
      member.x,
      member.y,
      maxRange,
      (enemy) => !enemy.isDead,
    );
    if (!closest.item) return;
    if (realmRef.current?.id === "NULA") hearShot(realmRef.current.nula, playerPosRef.current.x, playerPosRef.current.y);

    // ES-25A: a Boss breaker looks at the boss alone, and a Hunter at whoever is already wounded.
    const trait = memoryRef.current.byId.get(member.id)?.trait;
    const chosen = trait !== "SLAYER" && trait !== "HUNTER" ? closest : findNearestSpatialItem(
      enemyIndex, member.x, member.y, maxRange,
      trait === "SLAYER" ? (enemy) => !enemy.isDead && enemy.isBoss
        : (enemy) => !enemy.isDead && !enemy.isBoss && enemy.health < enemy.maxHealth * HUNTER_WOUND);
    const nearest = chosen.item ? chosen : closest;
    const target = nearest.item ?? closest.item;
    const dx = target.x - member.x;
    const dy = target.y - member.y;
    const dist = Math.max(0.001, Math.sqrt(nearest.distanceSquared));
    const affinity = member.affinity || "solar";
    const signature =
      member.attackSignature ??
      getFallbackAttackSignatureForAffinity(affinity);
    const profile = getOrbiAttackProfile(signature);
    const gaiaScale =
      member.energyId === "GAIA"
        ? getGaiaCombatScale(member.level)
        : null;
    // GAIA keeps its own certified curve; the nine energies use EVO8's.
    const evo8Scale = getEvo8CombatScale(gaiaScale ? 1 : member.level);
    const upgradeEffects = projectShotUpgradeEffects(
      activeRunUpgradesRef.current,
      member.energyId,
    );
    const biomeEffects = projectBiomeEffects(activeBiome);
    const signatureScale = evo8Scale.signatureMultiplier;
    const supportShieldRestore =
      profile.supportShieldRestore *
      (gaiaScale?.shieldSupportMultiplier ?? 1) *
      signatureScale * biomeEffects.shieldRecoveryMultiplier;
    const formationSpeed =
      1 + FORMATIONS[activeFormationRef.current].projSpeedMod;
    const baseSpeed =
      4.5 * formationSpeed * profile.speedMultiplier *
      upgradeEffects.projectileSpeedMultiplier;
    const baseAngle = Math.atan2(dy, dx);
    const criticalChance = Math.min(0.65,
      profile.criticalChance + formationEffects.critChanceBonus +
      upgradeEffects.critChanceBonus + biomeEffects.critChanceBonus);
    const critical = criticalChance > 0 && Math.random() < criticalChance;
    const criticalDamage = Math.max(1.6, profile.criticalDamageMultiplier);
    const baseDamage = 4 * formationEffects.damageMultiplier *
      upgradeEffects.damageMultiplier * evo8Scale.damageMultiplier *
      biomeEffects.damageMultiplier * projectHeatDamage(worldLawRef.current) * cargoPower(cargoAboard()) * (universeNow()?.law.damage ?? 1);
    const primaryDamage =
      baseDamage *
      profile.damageMultiplier *
      (gaiaScale?.damageMultiplier ?? 1) *
      (critical ? criticalDamage : 1);
    const overdriveEffects = projectCombatOverdriveEffects({
      active: combatOverdriveRef.current.active,
    });
    const overdriveAdjustedDamage =
      primaryDamage * overdriveEffects.playerDamageMultiplier;

    const makeProjectile = (
      angle: number,
      damageMultiplier = 1,
      speedMultiplier = 1,
      sizeMultiplier = 1,
      echo = false,
    ): Projectile => {
      const shotOrdinal = nextBlackoutArchitectCollisionTraceOrdinal(
        collisionTracePlayerShotRef.current,
      );
      collisionTracePlayerShotRef.current = shotOrdinal;
      const projectile: Projectile = {
      id: Math.random().toString(),
      x: member.x,
      y: member.y,
      vx: Math.cos(angle) * baseSpeed * speedMultiplier,
      vy: Math.sin(angle) * baseSpeed * speedMultiplier,
      damage: overdriveAdjustedDamage * damageMultiplier,
      color: member.color,
      size: profile.projectileSize * sizeMultiplier,
      fromPlayer: true,
      orbiId: member.id,
      life: profile.lifetimeMs,
      maxLife: profile.lifetimeMs,
      affinity,
      energyId: member.energyId ?? profile.energyId,
      attackSignature: signature,
      attackShape: profile.shape,
      rotation: angle,
      pushMultiplier: profile.pushMultiplier * signatureScale,
      slowDurationMs: profile.slowDurationMs * signatureScale *
        upgradeEffects.slowMultiplier,
      splashRadius: profile.splashRadius * signatureScale *
        upgradeEffects.splashRadiusMultiplier,
      splashDamageMultiplier: profile.splashDamageMultiplier *
        upgradeEffects.splashDamageMultiplier,
      magneticPullRadius: profile.magneticPullRadius * signatureScale,
      magneticPullStrength: profile.magneticPullStrength * signatureScale,
      pierceRemaining: upgradeEffects.pierce,
      supportShieldRestore,
      isCriticalShot: echo ? false : critical,
      };
      // Flat metadata on player shots only. Never suppress a shot on exhaustion.
      if (
        collisionTraceRunEpochRef.current !== null &&
        collisionTraceRunEpochRef.current > 0 &&
        collisionTracePhysicsFrameRef.current !== null &&
        shotOrdinal !== null
      ) {
        projectile.collisionTraceRunEpoch = collisionTraceRunEpochRef.current;
        projectile.collisionTracePhysicsFrame = collisionTracePhysicsFrameRef.current;
        projectile.collisionTraceProjectileOrdinal = shotOrdinal;
      }
      if (echo) shapeCoreShot({ ...anatomyRef.current, shots: 0 }, projectile, pilotMovingRef.current);
      return projectile;
    };

    projectilesRef.current.push(makeProjectile(baseAngle));
    // ES-16C: the Heart shapes every shot of the swarm, and QUANTUM adds a twin
    // that comes back from the far side of the target.
    const leadShot = projectilesRef.current[projectilesRef.current.length - 1];
    leadShot.circuitEnergy = takeCharge(circuitRef.current, member.id, member.energyId) ?? undefined;
    if (shapeCoreShot(anatomyRef.current, leadShot, pilotMovingRef.current) &&
        projectilesRef.current.length < MAX_PROJECTILES) {
      const twin = makeProjectile(baseAngle + Math.PI, 1, 1, 1, true);
      twin.x = member.x + dx + (dx / dist) * 62;
      twin.y = member.y + dy + (dy / dist) * 62;
      projectilesRef.current.push(twin);
    }

    // QUANTUM phase echoes are bounded by the existing global projectile cap.
    if (profile.echoAngleRadians > 0) {
      for (const direction of [-1, 1]) {
        if (projectilesRef.current.length >= MAX_PROJECTILES) break;
        projectilesRef.current.push(
          makeProjectile(
            baseAngle + profile.echoAngleRadians * direction,
            profile.echoDamageMultiplier,
            0.96,
            0.82,
            true,
          ),
        );
      }
    }

    // EVO8 bodies E5 and E8 open the volley with one or two side shots.
    for (let side = 0; side < evo8Scale.sideShots; side += 1) {
      if (projectilesRef.current.length >= MAX_PROJECTILES) break;
      projectilesRef.current.push(makeProjectile(
        baseAngle + (side === 0 ? 0.16 : -0.16),
        evo8Scale.sideShotDamage, 0.98, 0.8, true));
    }

    // H2NOVA turns a small portion of each firing cycle into shield support.
    if (supportShieldRestore > 0) {
      restoreShield(supportShieldRestore);
    }

    member.shootCooldown =
      profile.cooldownFrames *
      (gaiaScale?.cooldownMultiplier ?? 1) *
      evo8Scale.cooldownMultiplier * upgradeEffects.cooldownMultiplier *
      biomeEffects.cooldownMultiplier;
    playShootSound(member.energyId, earOf(member.x));

    const recoilForce =
      Math.min(2.3, 1 + profile.speedMultiplier * 0.35);
    member.recoilX = -(dx / dist) * recoilForce;
    member.recoilY = -(dy / dist) * recoilForce;
    member.flashTicks = 3;

    const mitosisChance =
      0.1 * (upgradesLevel.mitosis_relic || 0) +
      0.25 * (activeRunUpgradesRef.current.mitotic_mitosis || 0);
    if (
      projectilesRef.current.length < MAX_PROJECTILES &&
      mitosisChance > 0 &&
      Math.random() < mitosisChance
    ) {
      const duplicate = makeProjectile(
        baseAngle + 0.025,
        0.92,
        0.95,
        0.92,
        true,
      );
      duplicate.x += 4;
      duplicate.y += 4;
      projectilesRef.current.push(duplicate);
    }
  };

  // --- SHOOT AI TRIGGER FROM ENEMY DRONE ---
  const shootFromEnemy = (
    enemy: Enemy,
    hostileBudgetState: { count: number },
    targetOverride?: { readonly x: number; readonly y: number },
  ): boolean => {
    const combatPressure = getCurrentCombatPressure();
    const signatureBehavior =
      enemySignatureBehaviorCacheRef.current.get(enemy);
    const hostileProjectileCount =
      hostileBudgetState.count;
    const hostileProjectileBudget =
      combatPressure.projectileBudget ?? MAX_PROJECTILES;
    const availableProjectileSlots = Math.max(
      0,
      Math.min(
        MAX_PROJECTILES - projectilesRef.current.length,
        hostileProjectileBudget - hostileProjectileCount,
      ),
    );

    if (availableProjectileSlots <= 0) return false;

    if (
      enemy.type === EnemyType.DRONE ||
      enemy.type === EnemyType.BOSS_DEVOURER ||
      enemy.type === EnemyType.BEACON_PRISM ||
      enemy.type === EnemyType.SPAN_WARDEN ||
      enemy.type === EnemyType.M9_WELDER ||
      enemy.type === EnemyType.SIEGE_PRISM ||
      enemy.type === EnemyType.MINE_WEAVER ||
      enemy.type === EnemyType.MIRROR_WARDEN ||
      enemy.type === EnemyType.VOID_ANCHOR
    ) {
      const targetX = targetOverride?.x ?? playerPosRef.current.x;
      const targetY = targetOverride?.y ?? playerPosRef.current.y;
      const dx = targetX - enemy.x;
      const dy = targetY - enemy.y;
      const distanceSquared = dx * dx + dy * dy;

      if (
        targetOverride !== undefined ||
        (distanceSquared > 0 && distanceSquared < 320 * 320)
      ) {
        const projectileSpeed =
          (enemy.type === EnemyType.SPAN_WARDEN ? 2.35 :
           enemy.type === EnemyType.M9_WELDER ? M9_WELDER_PROJECTILE_SPEED :
           enemy.type === EnemyType.BEACON_PRISM ? 2.65 :
            enemy.type === EnemyType.SIEGE_PRISM ? 4.0 :
            enemy.type === EnemyType.MINE_WEAVER ? 1.35 :
            enemy.type === EnemyType.VOID_ANCHOR ? 1.8 :
            enemy.type === EnemyType.MIRROR_WARDEN ? 2.7 : 2.2) *
          (enemy.evolvedProjectileSpeedMultiplier ?? 1);
        const requestedProjectileCount =
          enemy.type === EnemyType.SPAN_WARDEN ? 2 :
          enemy.type === EnemyType.M9_WELDER ? 1 :
          enemy.type === EnemyType.BEACON_PRISM ? 3 :
          enemy.type === EnemyType.SIEGE_PRISM ? 3 :
          enemy.type === EnemyType.MINE_WEAVER ? 2 :
          signatureBehavior.droneVolleyProjectileCount;
        const projectileCount = Math.min(
          requestedProjectileCount,
          availableProjectileSlots,
        );
        const baseAngle = Math.atan2(dy, dx);
        const spread =
          enemy.type === EnemyType.SPAN_WARDEN ? SPAN_WARDEN_PROJECTILE_SPREAD :
          enemy.type === EnemyType.M9_WELDER ? 0 :
          enemy.type === EnemyType.BEACON_PRISM ? .48 :
          enemy.type === EnemyType.SIEGE_PRISM ? 0.12 :
          enemy.type === EnemyType.MINE_WEAVER ? 0.38 :
          enemy.type === EnemyType.MIRROR_WARDEN ? 0.18 :
          signatureBehavior.droneVolleySpreadRadians;

        for (
          let index = 0;
          index < projectileCount;
          index += 1
        ) {
          const spreadOffset =
            projectileCount === 1
              ? 0
              : -spread / 2 +
                (spread * index) /
                  (projectileCount - 1);
          const shotAngle = baseAngle + spreadOffset;
          const vx =
            Math.cos(shotAngle) * projectileSpeed;
          const vy =
            Math.sin(shotAngle) * projectileSpeed;

          // Preserve the canonical normal/boss projectile template and
          // its historical exact 12 damage. Only the new ASTERIA Prism
          // changes its own projectile instance AFTER creation.
          const plasma = {
            id: Math.random().toString(),
            x: enemy.x,
            y: enemy.y,
            vx,
            vy,
            damage: 12,
            color: "#f43f5e",
            size: enemy.isBoss ? 5 : 3.5,
            fromPlayer: false,
            sourceEnemyId: enemy.id,
            life: 2500,
            maxLife: 2500
          };
          if (enemy.type === EnemyType.BEACON_PRISM) {
            plasma.damage = 8;
            plasma.color = "#fde68a";
          } else if(enemy.type===EnemyType.SPAN_WARDEN){
            plasma.damage=9;plasma.color="#67e8f9";
          } else if(enemy.type===EnemyType.M9_WELDER){
            plasma.damage=9;plasma.color="#fb923c";
          }
          projectilesRef.current.push(plasma);
        }

        hostileBudgetState.count += projectileCount;
        playEnemyShootSound(earOf(enemy.x));
        return projectileCount > 0;
      }
    }

    return false;
  };

  const getEnemyScoreReward = (enemy: Enemy) => {
    const baseReward = enemy.isBoss
      ? 1500
      : enemy.type === EnemyType.SPAN_WARDEN || enemy.type === EnemyType.FERRITE_FOREMAN ||
          enemy.type === EnemyType.FORMATION_CARTOGRAPHER
        ? 360
      : enemy.type === EnemyType.BLACKOUT_ELITE
        ? 250
        : enemy.isMinion
          ? 15
          : 80;

    return Math.round(
      baseReward *
        (enemy.milestoneRewardMultiplier ?? 1) *
        (enemy.evolvedRewardMultiplier ?? 1) *
        projectBiomeEffects(activeBiome).scoreMultiplier,
    );
  };

  const isCombatResonanceElite = (enemy: Enemy) =>
    enemy.type === EnemyType.BLACKOUT_ELITE ||
    enemy.type === EnemyType.SPAN_WARDEN ||
    enemy.type === EnemyType.FERRITE_FOREMAN ||
    enemy.type === EnemyType.FORMATION_CARTOGRAPHER ||
    enemy.type === EnemyType.RUN_ECHO ||
    Boolean(enemy.evolvedVariantId) ||
    enemy.milestoneKind === "MINIBOSS";

  const registerCombatDefeat = (enemy: Enemy, affinity?: OrbiAffinity) => {
    beatCreature(creaturesRef.current, enemy.type);
    // Destruction instantly severs FERRUM Oxide protection even if the
    // Modulator dies to an ORBI splash. No interval or delayed cleanup.
    if(enemy.type===EnemyType.OXIDE_MODULATOR){
      for(const ally of enemiesRef.current){
        if(ally.oxideArmorSourceId===enemy.id){
          ally.oxideArmorSourceId=undefined;
          ally.oxideArmoredUntilMs=0;
        }
      }
    }
    if (enemy.thief?.captive) rescueCaptive(enemy);
    if (enemy.echo) resolveEcho(enemy);
    releaseLastBreath(enemy);
    const commandLinkBreakIntent = enemy.enemyFormation
      ? resolveLiveCommandLinkBreakIntent(enemy.enemyFormation)
      : null;
    deed(enemy.hurtBy, "KILL");
    if (enemy.isBoss) voyageRef.current.bosses.push({
      type: enemy.type, by: swarmRef.current.find(({ id }) => id === enemy.hurtBy)?.energyId ?? null });
    if (postsRef.current.posts.length > 0) fallenRef.current.push({ x: enemy.x, y: enemy.y });
    if (realmRef.current?.id === "SIMBIA" && !enemy.wild?.harmless) realmFallenRef.current.push({ x: enemy.x, y: enemy.y });
    labNote("DEFEAT");
    if (commandLinkBreakIntent) {
      pendingCommandLinkBreakRef.current = commandLinkBreakIntent;
    }

    const resolution = registerCombatResonanceDefeat(
      combatResonanceRef.current,
      {
        occurredAtMs: timeElapsedRef.current,
        baseScore: getEnemyScoreReward(enemy),
        affinity,
        isElite: isCombatResonanceElite(enemy),
        isBoss: enemy.isBoss,
      },
    );
    combatResonanceRef.current = resolution.state;
    scoreRef.current += resolution.awardedScore * (routeRef.current?.kind === "HUNT" ? 2 : 1);
  };

  // Read J9L-A refs outside the frozen collision resolver; never alter combat.
  const observeLegacyPlayerHit = (
    projectile: Projectile,
    kind: "LEGACY_SHIELD_NODE" | "LEGACY_ENEMY",
  ): void => {
    observeBlackoutArchitectLegacyPlayerHit(
      projectile,
      collisionTraceRunEpochRef.current,
      collisionTracePhysicsFrameRef.current,
      kind,
    );
  };

  // --- DETECT SINGLE-IMPACT COLLISION SWEEPS ---
  const detectAndResolveCollisions = () => {
    const quality = getQualityConfig(stats.qualityPreset);
    const combatPressure = getCurrentCombatPressure();
    const mutatorEffects = getCurrentMutatorEffects();
    const enemyCollisionIndex = buildSpatialIndex(
      enemiesRef.current,
      {
        cellSize: ENEMY_SPATIAL_CELL_SIZE,
        getX: (enemy) => enemy.x,
        getY: (enemy) => enemy.y,
        getRadius: (enemy) => enemy.size,
        // A kneeling ORBI is asking for help: nothing may hit it.
        include: (enemy) => !enemy.isDead && enemy.corrupt?.phase !== "KNEEL",
      },
    );
    collisionEnemyIndexRef.current =
      enemyCollisionIndex;

    // Reuse the collision spatial index for low-cadence Foton gaze.
    // This avoids introducing any additional O(N) enemy scan.
    if (
      fotonThreatAccumulatorMsRef.current >=
      FOTON_THREAT_REFRESH_MS
    ) {
      fotonThreatAccumulatorMsRef.current = 0;
      const threat = selectFotonThreat(
        enemyCollisionIndex,
        bossRef.current,
        playerPosRef.current.x,
        playerPosRef.current.y,
        fotonThreatTargetRef.current,
      );
      fotonThreatTargetRef.current =
        threat?.enemy ?? null;
      fotonThreatDirectionRef.current =
        projectFotonThreatDirection(
          playerPosRef.current.x,
          playerPosRef.current.y,
          threat,
        ) ?? { x: 0, y: 0 };
    }

    // 1. PROJECTILES vs ENEMIES / PLAYER
    projectilesRef.current.forEach((proj) => {
      if (proj.life <= 0) return;

      if (proj.fromPlayer) {
        // Original ORBI fire may destroy an announced PYRA lance in flight.
        // This is projectile vs projectile only; no extra kill, loot or damage.
        if(!proj.convergenceTargetId){
          for(const hostile of projectilesRef.current){
            if(hostile.life<=0||hostile.fromPlayer||
               hostile.slagSpearDistanceRemaining===undefined)continue;
            if(!interceptSlagLance(proj,proj.size,hostile,hostile.size))continue;
            proj.life=0;hostile.life=0;
            triggerExplosion(particlesRef.current,quality.maxParticles,
              ParticleType.ENEMY_HIT,hostile.x,hostile.y,"#fb923c",7);
            addFloatingText("LANCE BREAK",hostile.x,hostile.y-19,"#fef08a");
            break;
          }
          if(proj.life<=0)return;
        }
        // First check if hitting any Boss Shield Nodes
        let hitShieldNode = false;
        for (let s = 0; s < (proj.convergenceTargetId ? 0 : shieldNodesRef.current.length); s++) {
          const node = shieldNodesRef.current[s];
          const ndx = proj.x - node.x;
          const ndy = proj.y - node.y;
          const shieldCollisionRadius = node.collisionRadius + proj.size;
          if (
            ndx * ndx + ndy * ndy <
            shieldCollisionRadius * shieldCollisionRadius
          ) {
            proj.life = 0;
            observeLegacyPlayerHit(proj, "LEGACY_SHIELD_NODE");
            hitShieldNode = true;
            node.health -= proj.damage;
            node.flashTicks = 10;
            playClickSound();
            
            addFloatingText(`${Math.round(proj.damage)}`, node.x, node.y - 12, "#3b82f6");

            if (node.health <= 0) {
              triggerExplosion(
                particlesRef.current,
                quality.maxParticles,
                ParticleType.ENEMY_DESTROYED,
                node.x,
                node.y,
                "#3b82f6",
                15,
                1.5
              );
              playHeavyImpactSound();
              const activeChassis = getBossChassisProfile(
                bossRef.current?.bossChassis ?? "DEVOURER",
              );
              const reward = activeChassis.weakpoints.destructionReward;
              if (reward) {
                scoreRef.current += reward.score;
                nanoCreditsRef.current += reward.nanoCredits;
                runNanoCreditsEarnedRef.current += reward.nanoCredits;
                setNanoCredits(nanoCreditsRef.current);
                addFloatingText(
                  `SEGMENT +${reward.score}`,
                  node.x,
                  node.y - 22,
                  activeChassis.color,
                );
              }
              shieldNodesRef.current.splice(s, 1);
              bossShieldNodesDestroyedRef.current += 1;
              setBossShieldNodes(shieldNodesRef.current.length);
              postDialogue("COMPANION", COMPANION.guardDown(activeChassis.id));
              
              // If all nodes are destroyed, trigger core exposed vulnerability window!
              if (shieldNodesRef.current.length === 0) {
                const activeChassis = getBossChassisProfile(bossRef.current?.bossChassis ?? "DEVOURER");
                coreExposedTimerRef.current = activeChassis.weakpoints.exposureDurationMs;
                setIsCoreExposed(true);
                playEliteChargeSound();
                postDialogue("COMPANION", COMPANION.coreOpen(activeChassis.id));
              }
            }
            break;
          }
        }
        if (hitShieldNode) return;

        // Player projectiles vs enemies — spatial first-hit lookup.
        const collision = findFirstCollidingSpatialItem(
          enemyCollisionIndex,
          proj.x,
          proj.y,
          proj.size + 2,
          (enemy) => !enemy.isDead &&
            !proj.pierceHitIds?.includes(enemy.id) &&
            (!proj.convergenceTargetId || enemy.id === proj.convergenceTargetId),
        );
        const enemy = collision.item;

        if (enemy && collision.entry) {
          const collisionOrder = collision.entry.order;
            // SINGLE IMPACT DETECTED! Kill projectile instantly, unless a
            // piercing lance still has enemies left to go through.
            if ((proj.pierceRemaining ?? 0) > 0 && !enemy.isBoss) {
              proj.pierceRemaining = (proj.pierceRemaining ?? 0) - 1;
              (proj.pierceHitIds ??= []).push(enemy.id);
            } else {
              proj.life = 0;
            }
            if (!proj.convergenceTargetId) observeLegacyPlayerHit(proj, "LEGACY_ENEMY");

            // Compute damage modifiers and status flags
            let damageToApply = proj.damage;
            let isCrit = !proj.convergenceTargetId && Boolean(proj.isCriticalShot);
            let isShieldBlock = false;

            if (
              enemy.type === EnemyType.BOSS_DEVOURER ||
              enemy.type === EnemyType.BOSS_TITAN ||
              enemy.type === EnemyType.BOSS_WORM ||
              enemy.type === EnemyType.BOSS_ARCHON ||
        enemy.type === EnemyType.BOSS_OMEGA ||
        enemy.type === EnemyType.BOSS_SOLFERNAX ||
              isDuelBoss(enemy.bossChassis)
            ) {
              const chassis = getBossChassisProfile(
                enemy.bossChassis ?? "DEVOURER",
              );
              if (isDuelBoss(enemy.bossChassis)) {
                const power = duelDamage(enemy, proj.energyId);
                damageToApply *= power;
                if (power > 1.3 && !proj.convergenceTargetId) isCrit = true;
              } else if(enemy.type===EnemyType.BOSS_SOLFERNAX && enemy.solfernaxAttack){
                damageToApply*=solfernaxDamageMultiplier(enemy.solfernaxAttack);
                if(enemy.solfernaxAttack.stage==="EXPOSED"&&!proj.convergenceTargetId)
                  isCrit=true;
                if(enemy.solfernaxAttack.stage==="WARNING")isShieldBlock=true;
              } else if(enemy.type===EnemyType.BOSS_OMEGA && enemy.omegaAttack){
                damageToApply*=omegaFoundryDamageMultiplier(enemy.omegaAttack);
                if(enemy.omegaAttack.stage==="EXPOSED"&&!proj.convergenceTargetId)isCrit=true;
                if(enemy.omegaAttack.stage==="WARNING")isShieldBlock=true;
              } else if(enemy.type===EnemyType.BOSS_ARCHON && enemy.archonAttack){
                damageToApply*=thresholdArchonDamageMultiplier(enemy.archonAttack);
                if(enemy.archonAttack.stage==="EXPOSED"&&!proj.convergenceTargetId)isCrit=true;
                if(enemy.archonAttack.stage==="WARNING")isShieldBlock=true;
              } else if (shieldNodesRef.current.length > 0) {
                isShieldBlock = true;
                damageToApply = proj.convergenceTargetId ? 0 :
                  damageToApply * chassis.weakpoints.protectedDamageMultiplier;
              } else if (coreExposedTimerRef.current > 0) {
                if (!proj.convergenceTargetId) isCrit = true;
                damageToApply *= chassis.weakpoints.exposedDamageMultiplier;
              }
            } else if (enemy.hollow) {
              const power = hollowDamage(enemy.hollow);
              damageToApply *= power;
              if (power < 1) isShieldBlock = true;
              else if (!proj.convergenceTargetId) isCrit = true;
            } else if (enemy.wild) {
              // ES-29: closed in its shell, under the sea, or in the open and out of breath.
              const { guard } = enemy.wild;
              damageToApply *= guard;
              if (guard < 1) isShieldBlock = true;
              else if (guard > 1.4 && !proj.convergenceTargetId) isCrit = true;
            } else if(enemy.type===EnemyType.CALDERA_SERAPH&&enemy.calderaSeraphAttack){
              const multiplier=calderaSeraphDamageMultiplier(enemy.calderaSeraphAttack);
              damageToApply*=multiplier;
              if(multiplier<1)isShieldBlock=true;
              if(multiplier>2&&!proj.convergenceTargetId)isCrit=true;
            } else if(enemy.type===EnemyType.CINDERLING&&enemy.cinderlingAttack){
              damageToApply*=cinderlingDamageMultiplier(enemy.cinderlingAttack);
              if(enemy.cinderlingAttack.stage==="COOL"&&!proj.convergenceTargetId)
                isCrit=true;
            } else if(enemy.type===EnemyType.LAVA_DREDGER&&enemy.lavaDredgerAttack){
              const multiplier=dredgerDamageMultiplier(enemy.lavaDredgerAttack,
                enemy,{x:proj.x,y:proj.y});
              damageToApply*=multiplier;
              if(multiplier<1)isShieldBlock=true;
              if(multiplier>2&&!proj.convergenceTargetId)isCrit=true;
            } else if(enemy.type===EnemyType.FERRITE_FOREMAN&&enemy.ferriteForemanAttack){
              damageToApply*=foremanDamageMultiplier(enemy.ferriteForemanAttack);
              if(enemy.ferriteForemanAttack.stage==="EXPOSED"&&!proj.convergenceTargetId)isCrit=true;
            } else if(enemy.type===EnemyType.SPAN_WARDEN&&enemy.spanWardenAttack){
              const shield=resolveSpanWardenHit(enemy.spanWardenAttack,
                proj.vx,proj.vy,proj.x-enemy.x,proj.y-enemy.y);
              damageToApply*=shield.multiplier;
              if(shield.blocked)isShieldBlock=true;
              if(shield.exposed&&!proj.convergenceTargetId)isCrit=true;
            } else if (enemy.type === EnemyType.BLACKOUT_ELITE) {
              const faceX = enemy.vx || (playerPosRef.current.x - enemy.x);
              const faceY = enemy.vy || (playerPosRef.current.y - enemy.y);
              const faceAngle = Math.atan2(faceY, faceX);
              const hitAngle = Math.atan2(proj.y - enemy.y, proj.x - enemy.x);
              let angleDiff = Math.abs(hitAngle - faceAngle);
              if (angleDiff > Math.PI) angleDiff = Math.PI * 2 - angleDiff;

              if (angleDiff < Math.PI / 4) {
                // Front shield block: 85% reduction! (Section 2.6 - resistencia frontal elevada)
                isShieldBlock = true;
                damageToApply *= 0.15;
              } else {
                // Flank/Back hit: 1.4x extra critical damage! (vulnerabilidad trasera)
                isCrit = true;
                damageToApply *= 1.4;
              }
            }

            if (enemy.echo?.phase === "REEL") {
              damageToApply *= ECHO_REEL_DAMAGE;
              if (!proj.convergenceTargetId) isCrit = true;
            }
            if (enemy.cartographer) {
              const guard = cartographerDamageMultiplier(enemy.cartographer);
              damageToApply *= guard;
              if (guard < 1) isShieldBlock = true;
              if (guard > 1 && !proj.convergenceTargetId) isCrit = true;
            }

            // Native ORBI impact resolver respects the ally's temporal
            // Oxide plating without changing formation, loot or projectiles.
            if(!enemy.isBoss && enemy.oxideArmoredUntilMs!==undefined &&
              enemy.oxideArmoredUntilMs>timeElapsedRef.current){
              damageToApply*=oxideArmorDamageMultiplier(
                enemy.oxideArmoredUntilMs,timeElapsedRef.current);
              isShieldBlock=true;
            }

            if (proj.convergenceTargetId) {
              // Never crit or cross the boss's 70%/35% phase barriers.
              isCrit = false;
              if (enemy.isBoss) {
                damageToApply = capConvergenceBossDamage(
                  damageToApply, enemy.health, enemy.maxHealth, enemy.bossPhase ?? 1,
                );
              }
            }


            // ES-14B energy reaction: amplifies THIS shot before it resolves,
            // so damage, deaths, loot and boss rules keep a single pipeline.
            const nowMs = timeElapsedRef.current;
            const overloaded = isOverloaded();
            const energyReaction = proj.convergenceTargetId || isShieldBlock
              ? null
              : resolveEnergyReaction({
                  // A wired shot brings the energy of its neighbour with it.
                  mark: proj.circuitEnergy ? { energyId: proj.circuitEnergy, atMs: nowMs } : enemy.reactionMark,
                  energyId: proj.energyId,
                  nowMs,
                  enemyReadyAtMs: enemy.reactionReadyAtMs ?? 0,
                  fieldReadyAtMs: proj.circuitEnergy || (proj.orbiId && hasTrait(memoryRef.current, proj.orbiId, "ALCHEMIST"))
                    ? 0 : reactionFieldReadyAtMsRef.current,
                  overload: overloaded,
                });
            if (energyReaction) {
              const power = overloaded ? OVERLOAD_POWER : 1;
              damageToApply *= energyReaction.damageMultiplier * power;
              if (energyReaction.radius > (proj.splashRadius ?? 0)) {
                proj.splashRadius = energyReaction.radius;
              }
              proj.splashDamageMultiplier = Math.max(
                proj.splashDamageMultiplier ?? 0, energyReaction.areaDamage);
              if (energyReaction.pull > 0) {
                proj.magneticPullRadius = Math.max(
                  proj.magneticPullRadius ?? 0, energyReaction.radius);
                proj.magneticPullStrength = Math.max(
                  proj.magneticPullStrength ?? 0, energyReaction.pull);
              }
              proj.slowDurationMs = Math.max(
                proj.slowDurationMs ?? 0, energyReaction.slowMs);
              if (energyReaction.shieldRestore > 0) {
                restoreShield(energyReaction.shieldRestore *
                  projectBiomeEffects(activeBiome).shieldRecoveryMultiplier);
              }
              enemy.reactionMark = undefined;
              enemy.reactionReadyAtMs = nowMs +
                REACTION_ENEMY_COOLDOWN_MS * (overloaded ? 0.5 : 1);
              reactionFieldReadyAtMsRef.current = nowMs + REACTION_FIELD_COOLDOWN_MS;
              presentEnergyReaction(energyReaction, enemy.x, enemy.y);
              deed(proj.orbiId, "REACTION");
              if (proj.circuitEnergy) labNote(`WIRE/${energyReaction.id}`);
            } else if (proj.energyId && proj.energyId !== "GAIA" &&
                !proj.convergenceTargetId) {
              enemy.reactionMark = { energyId: proj.energyId, atMs: nowMs };
            }
            // ES-23A: what was thrown stays behind, and what was already there answers.
            if (gasAt(spaceRef.current, enemy.x, enemy.y) === "CHARGE") damageToApply *= CHARGED_HIT;
            if (!proj.secondary && !isShieldBlock) touchSpace(spaceRef.current, proj.energyId, enemy.x, enemy.y);

            // Apply direct damage
            const commandLinkPulseSourceHealthBeforeDirectHit = enemy.health;
            enemy.health -= damageToApply;
            enemy.hurtBy = proj.orbiId;
            if (enemy.isBoss && !isShieldBlock) deed(proj.orbiId, "BOSS");
            enemy.flashTicks = 4; // Trigger flash
            spareCorrupted(enemy);

            if (enemy.isBoss) {
              setBossHp(Math.max(0, enemy.health));
              if (enemy.milestoneKind !== "BOSS_REMATCH") {
                bossDamageDealtRef.current += damageToApply;
              }
            }

            // Hit-Stop time-lag freezing (Section 6)
            // ES-14B: the freeze is reserved for hits that decide something.
            // It used to fire on every TERMO/ATON shot, up to a fifth of the
            // time, which read as dropped frames instead of weight.
            const isHeavyAffinity = proj.affinity === "nuclear" || proj.affinity === "thermal";
            const isDecisiveHit = Boolean(energyReaction) ||
              (enemy.isBoss ? isCrit : enemy.health <= 0 && (isCrit || isHeavyAffinity));
            if (isDecisiveHit && hitStopCooldownTimerRef.current <= 0) {
              const isBoss = enemy.isBoss;
              hitStopTimerRef.current = isBoss ? 60 : 40; // 60ms for boss, 40ms for standard
              hitStopCooldownTimerRef.current = 650;
              playHeavyImpactSound();
              screenShakeRef.current = Math.max(screenShakeRef.current, isBoss ? 12 : 6);
            }

            // Trigger visual and auditory combat feedback (Section 4)
            if (isShieldBlock) {
              playShieldDeflectSound();
              addFloatingText("BLOCK", enemy.x, enemy.y - 12, "#a7f3d0");
              triggerExplosion(
                particlesRef.current,
                quality.maxParticles,
                ParticleType.ENEMY_HIT,
                proj.x,
                proj.y,
                "#a7f3d0",
                4
              );
            } else if (isCrit) {
              playCriticalHitSound();
              addFloatingText("CRITICAL", enemy.x, enemy.y - 12, "#f43f5e");
              triggerExplosion(
                particlesRef.current,
                quality.maxParticles,
                ParticleType.ENEMY_HIT,
                proj.x,
                proj.y,
                "#ef4444",
                9
              );
            } else {
              playClickSound(); // short hit tick
              triggerExplosion(
                particlesRef.current,
                quality.maxParticles,
                ParticleType.ENEMY_HIT,
                proj.x,
                proj.y,
                proj.color,
                3
              );
            }

            // Apply physical pushback/displacement (Section 4.1 - pequeño desplazamiento)
            const projAngle = Math.atan2(proj.vy, proj.vx);
            const basePushFactor =
              enemy.type === EnemyType.CRAWLER
                ? 5.5
                : isCrit
                  ? 4.0
                  : 1.8;
            const signatureBehavior =
              enemySignatureBehaviorCacheRef.current.get(enemy);
            // Stationary world bosses (Archon, Omega, Solfernax) are never
            // knockback targets: authentic ORBI shots used to displace them
            // above the playable arena (y<0), silently losing targeting.
            // Keep all damage/status/projectile rules and pushback for every
            // mobile boss and regular enemy entirely unchanged.
            const pushFactor =
              isAnchoredWorldBoss(enemy.type) ? 0 :
              proj.convergenceTargetId ? 0 :
              basePushFactor *
              signatureBehavior.projectilePushbackMultiplier *
              (proj.pushMultiplier ?? 1);
            enemy.x += Math.cos(projAngle) * pushFactor;
            enemy.y += Math.sin(projAngle) * pushFactor;
            if (enemy.isBoss && pushFactor > 0) keepBossInArena(enemy);
            relocateSpatialIndexEntry(
              enemyCollisionIndex,
              collisionOrder,
              enemy.x,
              enemy.y,
              enemy.size,
            );

            if ((proj.pushMultiplier ?? 1) >= DISPLACING_PUSH && !proj.crossfire) {
              displace(enemy, timeElapsedRef.current);
            }

            // ES-16C: what the Heart adds to every ordinary hit.
            if (!proj.secondary && !proj.crossfire && !proj.convergenceTargetId) {
              const beat = landCoreHit(anatomyRef.current, enemy);
              if (beat.heal > 0) restoreShield(beat.heal);
              const twin = plantOnHit(plantRef.current, enemy, proj.damage);
              if (twin) pushSwarmImpact("twin", twin.enemy, twin.damage, "#e879f9");
              if (beat.leaps && projectilesRef.current.length < MAX_PROJECTILES) leapToNeighbour(proj, enemy);
            }

            // Signature-driven control effects. These reuse the collision
            // spatial index already built for this frame; no full enemy scan.
            if ((proj.slowDurationMs ?? 0) > 0) {
              enemy.slowTimer = Math.max(
                enemy.slowTimer ?? 0,
                proj.slowDurationMs ?? 0,
              );
            }

            if (
              (proj.magneticPullRadius ?? 0) > 0 &&
              (proj.magneticPullStrength ?? 0) > 0
            ) {
              const magneticEntries = findAllCollidingSpatialItems(
                enemyCollisionIndex,
                proj.x,
                proj.y,
                proj.magneticPullRadius ?? 0,
                (otherEnemy) => !otherEnemy.isDead,
              ).entries;
              magneticEntries.forEach(({ item: otherEnemy, order }) => {
                if (otherEnemy === enemy || otherEnemy.isBoss) return;
                const pullX = proj.x - otherEnemy.x;
                const pullY = proj.y - otherEnemy.y;
                const pullDistance =
                  Math.sqrt(pullX * pullX + pullY * pullY) || 1;
                const pullStrength = proj.magneticPullStrength ?? 0;
                otherEnemy.x += (pullX / pullDistance) * pullStrength;
                otherEnemy.y += (pullY / pullDistance) * pullStrength;
                displace(otherEnemy, timeElapsedRef.current);
                relocateSpatialIndexEntry(
                  enemyCollisionIndex,
                  order,
                  otherEnemy.x,
                  otherEnemy.y,
                  otherEnemy.size,
                );
              });
            }

            // TERMO, ATON and future GAIA synthesis attacks share one bounded
            // spatial splash traversal but carry different profile radii/power.
            if ((proj.splashRadius ?? 0) > 0) {
              const splashRadius = proj.splashRadius ?? 0;
              const splashDamage =
                damageToApply * (proj.splashDamageMultiplier ?? 0);
              
              const splashCandidates =
                findAllCollidingSpatialItems(
                  enemyCollisionIndex,
                  proj.x,
                  proj.y,
                  splashRadius,
                  (otherEnemy) =>
                    otherEnemy !== enemy &&
                    !otherEnemy.isDead,
                ).entries;

              splashCandidates.forEach(({ item: otherEnemy }) => {
                  const commandLinkPulseSourceHealthBeforeSplashHit = otherEnemy.health;
                  otherEnemy.health -= splashDamage;
                  otherEnemy.hurtBy = proj.orbiId;
                  otherEnemy.flashTicks = 4;
                  spareCorrupted(otherEnemy);
                  if (energyReaction && !otherEnemy.isBoss) {
                    if (energyReaction.slowMs > 0) {
                      otherEnemy.slowTimer = Math.max(
                        otherEnemy.slowTimer ?? 0, energyReaction.slowMs);
                    }
                    if (energyReaction.push > 0) {
                      const pushX = otherEnemy.x - enemy.x;
                      const pushY = otherEnemy.y - enemy.y;
                      const pushD = Math.hypot(pushX, pushY) || 1;
                      otherEnemy.x += (pushX / pushD) * energyReaction.push;
                      otherEnemy.y += (pushY / pushD) * energyReaction.push;
                      displace(otherEnemy, timeElapsedRef.current);
                    }
                  }

                  if (otherEnemy.isBoss) {
                    setBossHp(Math.max(0, otherEnemy.health));
                    if (
                      otherEnemy.milestoneKind !== "BOSS_REMATCH"
                    ) {
                      bossDamageDealtRef.current += splashDamage;
                    }
                  }

                  // Small visual thermal splash explosion
                  triggerExplosion(
                    particlesRef.current,
                    quality.maxParticles,
                    ParticleType.ENEMY_HIT,
                    otherEnemy.x,
                    otherEnemy.y,
                    "#ef4444",
                    3
                  );

                  // Cascading destruction check for splash-damaged targets
                  if (otherEnemy.health <= 0) {
                    otherEnemy.isDead = true;
                    runEnemiesDestroyedRef.current += 1;
                    if (
                      otherEnemy.milestoneKind === "MINIBOSS"
                    ) {
                      persistInfiniteMilestoneDefeat(
                        otherEnemy,
                      );
                    }
                    registerCombatDefeat(otherEnemy, proj.affinity);
                    const commandLinkPulseIntent = otherEnemy.enemyFormation
                      ? resolveLiveCommandLinkPulseIntent(
                          otherEnemy.enemyFormation,
                          "SPLASH_HIT",
                          splashDamage,
                          commandLinkPulseSourceHealthBeforeSplashHit,
                        )
                      : null;
                    if (commandLinkPulseIntent) {
                      pendingCommandLinkPulseRef.current = commandLinkPulseIntent;
                    }
                    
                    playEnemyExplodeSound(otherEnemy.isBoss || otherEnemy.size > 14, earOf(otherEnemy.x));

                    triggerExplosion(
                      particlesRef.current,
                      quality.maxParticles,
                      ParticleType.ENEMY_DESTROYED,
                      otherEnemy.x,
                      otherEnemy.y,
                      otherEnemy.color,
                      otherEnemy.isBoss ? 45 : 14,
                      otherEnemy.isBoss ? 3.5 : 2.0
                    );
                    // Four family-colored shards at most; existing capped pool,
                    // exact same native death, drops, score and boss cinematic.
                    const otherDeathAccent = projectWorldEnemyDeathAccent(otherEnemy);
                    if (otherDeathAccent) {
                      triggerExplosion(
                        particlesRef.current, quality.maxParticles,
                        ParticleType.ENEMY_HIT, otherEnemy.x, otherEnemy.y,
                        otherDeathAccent.color, otherDeathAccent.particles
                      );
                    }

                    if (otherEnemy.isBoss) {
                      const rematch =
                        otherEnemy.milestoneKind === "BOSS_REMATCH";
                      if (!rematch) {
                        bossSessionEndTimeRef.current = Date.now();
                      }
                      architectEncounterSlotRef.current = revokeBlackoutArchitectDormantEncounter();
    clearArchitectQaDiagnostic();
                      architectEngineIdentityOwnerRef.current?.revoke();
                      bossDefeatedSequenceActiveRef.current = true;
                      bossDefeatedSequenceTimerRef.current = 5000;
                      postDialogue("COMPANION", COMPANION.bossFalls(otherEnemy.isBoss ? otherEnemy.type : enemy.type, Boolean(rematch)));
                    } else {
                      // Only spawn drops & splits if not a minion (Section 2.4 - sin recompensa duplicada)
                      if (!otherEnemy.isMinion) {
                        spawnResource(otherEnemy.x, otherEnemy.y);
                        const currentWaveDescriptor =
                          getCurrentRuntimeDescriptor();
                        if (currentWaveDescriptor.modifiers.includes("CORE_DROP_BOOST")) {
                          spawnResource(otherEnemy.x + Math.random() * 16 - 8, otherEnemy.y + Math.random() * 16 - 8);
                        }
                        if (otherEnemy.type === EnemyType.SPLITTER) {
                          spawnSplitterMinions(otherEnemy);
                        }
                      }
                    }
                  }
              });
            }

            // Check destruction of the directly-hit enemy
            if (enemy.health <= 0) {
              enemy.isDead = true;
              if (proj.crossfire) crossfireTallyRef.current.kills += 1;
              plantOnKill(plantRef.current);
              const burst = proj.secondary ? null : burstCoreKill(anatomyRef.current, enemy);
              if (burst) groundStrikesRef.current.push(burst);
              runEnemiesDestroyedRef.current += 1;
              if (
                enemy.milestoneKind === "MINIBOSS"
              ) {
                persistInfiniteMilestoneDefeat(enemy);
              }
              const resonanceBeforeConvergenceDefeat = combatResonanceRef.current.resonance;
              registerCombatDefeat(enemy, proj.affinity);
              // Restore ONLY resonance after the authoritative kill.
              // Score, chain, drops, formations and boss outcomes stay unchanged.
              if (proj.convergenceTargetId) {
                combatResonanceRef.current = {
                  ...combatResonanceRef.current,
                  resonance: resonanceBeforeConvergenceDefeat,
                };
              }
              const commandLinkPulseIntent = enemy.enemyFormation
                ? resolveLiveCommandLinkPulseIntent(
                    enemy.enemyFormation,
                    "DIRECT_HIT",
                    damageToApply,
                    commandLinkPulseSourceHealthBeforeDirectHit,
                  )
                : null;
              if (commandLinkPulseIntent) {
                pendingCommandLinkPulseRef.current = commandLinkPulseIntent;
              }

              playEnemyExplodeSound(enemy.isBoss || enemy.size > 14, earOf(enemy.x));

              triggerExplosion(
                particlesRef.current,
                quality.maxParticles,
                ParticleType.ENEMY_DESTROYED,
                enemy.x,
                enemy.y,
                enemy.color,
                enemy.isBoss ? 45 : 14,
                enemy.isBoss ? 3.5 : 2.0
              );
              const deathAccent = projectWorldEnemyDeathAccent(enemy);
              if (deathAccent) {
                triggerExplosion(
                  particlesRef.current, quality.maxParticles,
                  ParticleType.ENEMY_HIT, enemy.x, enemy.y,
                  deathAccent.color, deathAccent.particles
                );
              }

              // Spawn drops
              if (enemy.isBoss) {
                // Start cinematic boss defeat sequence.
                const rematch =
                  enemy.milestoneKind === "BOSS_REMATCH";
                if (!rematch) {
                  bossSessionEndTimeRef.current = Date.now();
                }
                architectEncounterSlotRef.current = revokeBlackoutArchitectDormantEncounter();
    clearArchitectQaDiagnostic();
                architectEngineIdentityOwnerRef.current?.revoke();
                bossDefeatedSequenceActiveRef.current = true;
                bossDefeatedSequenceTimerRef.current = 5000;
                postDialogue("COMPANION", COMPANION.bossFalls(enemy.type, Boolean(rematch)));
              } else {
                // Only spawn resource or splits if NOT a minion (Section 2.4)
                if (!enemy.isMinion) {
                  spawnResource(enemy.x, enemy.y);
                  const cosmic = universeNow()?.law;
                  if (cosmic && Math.random() < cosmic.bounty) spawnResource(enemy.x + 14, enemy.y - 12);
                  if (cosmic && cosmic.sip > 0) restoreShield(cosmic.sip);
                  const currentWaveDescriptor =
                    getCurrentRuntimeDescriptor();
                  if (currentWaveDescriptor.modifiers.includes("CORE_DROP_BOOST")) {
                    spawnResource(enemy.x + Math.random() * 16 - 8, enemy.y + Math.random() * 16 - 8);
                  }
                  // Splitter logic
                  if (enemy.type === EnemyType.SPLITTER) {
                    spawnSplitterMinions(enemy);
                  }
                }
              }
            }
        }
      } else {
        // Guard formations answer hostile fire with their own bodies.
        if (tryFormationGuard(proj)) return;

        // Enemy projectiles vs Player core
        const dx = proj.x - playerPosRef.current.x;
        const dy = proj.y - playerPosRef.current.y;
        const playerProjectileCollisionRadius =
          16 + proj.size;

        if (
          dx * dx + dy * dy <
          playerProjectileCollisionRadius *
            playerProjectileCollisionRadius
        ) {
          proj.life = 0; // Destroy projectile
          blamedRef.current = enemiesRef.current.find(({ id }) => id === proj.sourceEnemyId)?.type ?? null;
          if (proj.color === "#3b82f6") {
            damagePlayerFromBoss(proj.damage, "orbital_shards");
          } else {
            const regularIncomingDamageMultiplier =
              bossActiveRef.current
                ? 1
                : mutatorEffects.incomingDamageMultiplier;
            damagePlayer(
              proj.damage *
                regularIncomingDamageMultiplier,
            );
          }
        }
      }
    });

    // 2. ENEMIES CONTACT DAMAGE vs PLAYER CORE
    // Reuse the live collision index instead of scanning every enemy.
    // Sorting by original array order preserves simultaneous-contact semantics.
    const playerContactCandidates =
      findAllCollidingSpatialItems(
        enemyCollisionIndex,
        playerPosRef.current.x,
        playerPosRef.current.y,
        16,
        (enemy) => !enemy.isDead,
      ).entries;

    playerContactCandidates.forEach(({ item: enemy }) => {
      // ES-29: a nest or a heart hurts nobody by being touched.
      if (enemy.wild?.harmless) return;
      // Trigger contact damage
      const isBossChassis =
        enemy.type === EnemyType.BOSS_DEVOURER ||
        enemy.type === EnemyType.BOSS_TITAN ||
        enemy.type === EnemyType.BOSS_WORM ||
        enemy.type === EnemyType.BOSS_ARCHON ||
        enemy.type === EnemyType.BOSS_OMEGA ||
        enemy.type === EnemyType.BOSS_SOLFERNAX ||
        isDuelBoss(enemy.bossChassis);
      const baseDamage = isBossChassis || enemy.hollow?.mind === "RUSH" || enemy.wild?.mind === "LUNGE" && enemy.size > 40 ? 25 : 15;
      blamedRef.current = enemy.type;
      // It ran into something, but it cannot tell what: it looks around, and the pilot can slip away.
      if (enemy.ear && !enemy.hollow && enemy.ear.mind !== "SEARCH" && invincibilityTimerRef.current <= 0) {
        Object.assign(enemy.ear, { mind: "SEARCH", leftMs: 1_600, goal: { x: enemy.x + (enemy.x - playerPosRef.current.x) * 3, y: enemy.y + (enemy.y - playerPosRef.current.y) * 3 } });
      }
      if (isBossChassis) {
        const attackType =
          bossCurrentAttackRef.current === "devourer_charge"
            ? "devourer_charge"
            : "contact_damage";
        damagePlayerFromBoss(baseDamage, attackType);
      } else {
        damagePlayer(
          baseDamage *
            combatPressure.contactDamageMultiplier *
            mutatorEffects.incomingDamageMultiplier *
            (enemy.milestoneContactDamageMultiplier ??
              1) *
            (enemy.evolvedContactDamageMultiplier ??
              1),
        );
      }
    });

    collisionEnemyIndexRef.current = null;
  };

  /** Mobile bosses may stagger under fire, but never out of the arena. */
  const keepBossInArena = (boss: Enemy) => {
    if (bossIntroTimeRef.current !== null) return;
    boss.x = Math.max(16, Math.min(WORLD_WIDTH - 16, boss.x));
    boss.y = Math.max(BOSS_CEILING, Math.min(WORLD_HEIGHT - 16, boss.y));
  };

  // --- WHAT THE ORBI REMEMBER (ES-25A) ---
  /** One more thing an ORBI did. The day it is enough, the swarm finds out who it is. */
  const deed = (id: string | undefined, what: OrbiDeed, amount = 1) => {
    if (!id || labRef.current || scoreAttackActivationRef.current) return;
    const member = swarmRef.current.find((one) => one.id === id);
    if (!member) return;
    const trait = remember(memoryRef.current, member, what, amount);
    if (!trait || !member.energyId) return;
    voyageRef.current.traits.push({ energy: member.energyId, trait });
    traitNoticesRef.current.push({ energy: member.energyId, trait, ageMs: 0, count: deedsOf(memoryRef.current, id, TRAITS[trait].deed) });
    feelAlone(feelingsRef.current, id, "JOY", timeElapsedRef.current, 3_200);
    pushShockwave(shockwavesRef.current, member.x, member.y, "#ffd166", 90, 620, 6);
    playCrystalSound();
  };

  /** A Guardian does not wait for the right formation: it leaps in front of the shot. */
  const tryGuardian = (shot: Projectile): boolean => {
    const guardian = threatens(shot, playerPosRef.current)
      ? readyGuardian(memoryRef.current, swarmRef.current, timeElapsedRef.current) : null;
    if (!guardian) return false;
    memoryRef.current.byId.get(guardian.id)!.readyAtMs = timeElapsedRef.current + GUARDIAN_REST_MS;
    guardian.x = shot.x;
    guardian.y = shot.y;
    guardian.flashTicks = 6;
    shot.life = 0;
    pushShockwave(shockwavesRef.current, shot.x, shot.y, "#ffd166", 46, 340, 4);
    playShieldDeflectSound();
    deed(guardian.id, "BLOCK");
    return true;
  };

  /** The worst moment of a sector, and who was closest to ENERGY then. */
  const updateMemory = (delta: number) => {
    const log = voyageRef.current, fighting = waveActiveRef.current || bossActiveRef.current;
    voyageClock(log, fighting ? delta : 0);
    if (fighting && shieldRef.current > 0 && shieldRef.current < log.lowest) {
      log.lowest = shieldRef.current;
      if (shieldRef.current < Math.min(BRINK_SHIELD, log.brink?.shield ?? BRINK_SHIELD)) {
        const { x, y } = playerPosRef.current;
        const near = swarmRef.current.filter(({ energyId, id }) => energyId && energyId !== "GAIA" && !isPosted(postsRef.current, id))
          .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
        if (near) log.brink = { id: near.id, shield: shieldRef.current };
      }
    }
    for (const { id } of postsRef.current.posts) deed(id, "POST", delta / 1_000);
    const notice = traitNoticesRef.current[0];
    if (!notice || firstNightRef.current || plantNoticesRef.current[0] || anatomyNoticesRef.current[0] ||
        thirdNoticeRef.current || circuitNoticeRef.current || duoNoticeMsRef.current > 0) return;
    notice.ageMs += delta;
    if (notice.ageMs >= TRAIT_NOTICE_MS) traitNoticesRef.current.shift();
  };

  /** A sector flown whole: everybody has one more, and somebody stayed when it hurt. */
  const rememberSector = () => {
    endPact();
    const log = voyageRef.current;
    if (log.brink) deed(log.brink.id, "BRINK");
    log.brink = null;
    log.sectors += 1;
    for (const { id } of [...swarmRef.current]) deed(id, "SECTOR");
  };

  // --- FORMATION VERBS (ES-14B) ---
  /** LINE absorbs a shot, V_SHAPE sends it back. One charge per ORBI. */
  const tryFormationGuard = (shot: Projectile): boolean => {
    if (tryGuardian(shot)) return true;
    const verb = FORMATION_VERBS[activeFormationRef.current];
    const cooldown = GUARD_COOLDOWN_MS[verb];
    if (cooldown === undefined) return false;
    // Lava patches, trails and mines are ground hazards, not shots.
    if (Math.hypot(shot.vx, shot.vy) < 0.6) return false;
    const now = timeElapsedRef.current;
    for (const member of swarmRef.current) {
      if ((member.guardReadyAtMs ?? 0) > now) continue;
      const dx = shot.x - member.x;
      const dy = shot.y - member.y;
      const reach = member.size + shot.size + 5;
      if (dx * dx + dy * dy > reach * reach) continue;
      member.guardReadyAtMs = now + cooldown;
      member.flashTicks = 4;
      deed(member.id, "BLOCK");
      pushShockwave(shockwavesRef.current, member.x, member.y, member.color, 30, 260, 3);
      playShieldDeflectSound();
      if (verb === "REFLECT") {
        labNote("RETURNED");
        shot.fromPlayer = true;
        shot.vx *= -1.35;
        shot.vy *= -1.35;
        shot.damage *= 1.5;
        shot.color = member.color;
        shot.energyId = member.energyId;
        shot.affinity = member.affinity;
        shot.life = Math.max(shot.life, 1200);
      } else {
        shot.life = 0;
      }
      return true;
    }
    return false;
  };

  // --- MUSIC, TOUCH AND THE GAIA MOMENT (ES-14E) ---
  const touch = (cue: HapticCue) => {
    // What the hand feels, the swarm feels too.
    const now = timeElapsedRef.current;
    if (cue === "HIT") feelTogether(feelingsRef.current, "SCARED", now, 750);
    if (cue === "LOSS") feelTogether(feelingsRef.current, "SAD", now, 2_600);
    if (cue === "TRIUMPH") feelTogether(feelingsRef.current, "JOY", now, 2_200);
    if (cue === "GAIN") feelTogether(feelingsRef.current, "JOY", now, 850);
    pulseHaptic(cue, (statsRef.current?.screenShakeMode ?? stats.screenShakeMode) !== "OFF");
  };

  const currentScene = () => worldRouteRunActiveRef.current
    ? (isFerrum(true, worldRouteThemeRef.current) ? "FERRUM"
      : isPyra(true, worldRouteThemeRef.current) ? "PYRA" : "ASTERIA")
    : runtimeProgressionRef.current.mode === "INFINITE" ? "RIFT" : "CAMPAIGN";

  /** Everything the picture of this run needs, taken before anything resets. */
  const composeRunStory = (won: boolean): ShareRun => {
    const scene = currentScene();
    const formation = activeFormationRef.current;
    return {
      victory: won,
      cameHome: expeditionRef.current?.outcome === "RETURNED",
      newRecord: scoreRef.current > (statsRef.current?.highScore ?? 0),
      score: scoreRef.current,
      sector: lastSectorFought(),
      ...(journeyRef.current?.universe ? { universe: { name: journeyRef.current.universe.name, code: journeyRef.current.universe.code } } : {}),
      ...(dailyRef.current ? { daily: { key: dailyRef.current.key, name: dailyRef.current.name } } : {}),
      ...(summitRef.current ? { summit: summitRef.current.beaten } : {}),
      ...(realmRef.current ? { realm: { id: realmRef.current.id, steps: won ? REALMS[realmRef.current.id].steps : realmSteps(realmRef.current) } } : {}),
      worldName: realmRef.current ? REALMS[realmRef.current.id].name[language] : summitRef.current ? (language === "es" ? "Cumbre de jefes" : "Boss Summit")
        : expeditionRef.current ? (language === "es" ? "Expedición" : "Expedition")
        : universeNow() ? universeNow()!.name : scene === "RIFT" ? (language === "es" ? "Enjambre infinito" : "Infinite Swarm")
        : scene === "CAMPAIGN" ? (language === "es" ? "Campaña" : "Campaign") : scene,
      formation,
      formationName: getFormationBrief(formation, language).name,
      missions: missionTallyRef.current,
      backdrop: realmRef.current ? [REALMS[realmRef.current.id].sky] : universeNow() ? [universeNow()!.sky] : scene === "FERRUM" ? ["ferrumFar", "ferrumMid"]
        : scene === "PYRA" ? ["pyraFar", "pyraMid"] : [forgedSkyId(activeBiome)],
      swarm: [...swarmRef.current]
        .sort((a, b) => b.level - a.level)
        .flatMap(({ energyId, level, evolutionStage, color }) =>
          energyId ? [{ energyId, level, stage: evolutionStage ?? 1, color }] : []),
    };
  };

  /** The band is exactly who flies with ENERGY right now. */
  const syncSwarmMusic = (force = false) => {
    const world = currentScene();
    const ensemble: Partial<Record<OrbiEnergyId, number>> = { FOTON: 1 };
    for (const member of swarmRef.current) {
      if (member.energyId && !isMute(bossRef.current?.cacophony, member.energyId) && !isHushed(realmRef.current)) {
        ensemble[member.energyId] = Math.max(ensemble[member.energyId] ?? 0, member.level);
      }
    }
    const signature = `${world}:${Object.entries(ensemble).sort().join()}`;
    if (!force && signature === musicSignatureRef.current) return;
    musicSignatureRef.current = signature;
    setMusicEnsemble(ensemble);
    setMusicWorld(world, bossActiveRef.current ? "BOSS"
      : waveActiveRef.current ? "HIGH_INTENSITY" : "EXPLORATION");
  };

  const bloomGaia = () => {
    const { x, y } = playerPosRef.current;
    groundStrikesRef.current.push({
      kind: "GAIA_BLOOM", x, y, halfWidth: 520, halfHeight: 520,
      damage: 45, healthShare: 0.6, playerDamage: 0,
    });
    for (const shot of projectilesRef.current) if (!shot.fromPlayer) shot.life = 0;
    restoreShield(60);
    activateEnergyOverload();
  };

  // --- SWARM RAIDERS (ES-14D) ---
  const say = (es: string, en: string) => (language === "es" ? es : en);

  const updateRaiderVisits = (delta: number) => {
    if (labRef.current || realmRef.current) return;
    if (!waveActiveRef.current || bossActiveRef.current ||
        scoreAttackActivationRef.current) return;
    let plan = raiderPlanRef.current;
    if (plan.sector !== currentWaveRef.current) {
      plan = raiderPlanRef.current = {
        sector: currentWaveRef.current, clockMs: 0,
        visits: planRaiderVisits(currentWaveRef.current, stolenOrbiRef.current.length > 0),
      };
      if (routeRef.current?.kind === "HUNT") {
        plan.visits.push({ kind: "THIEF", atMs: 3_500 }, { kind: "CARTOGRAPHER", atMs: 9_000 });
      }
    }
    plan.clockMs += delta;
    const echo = echoRecordRef.current;
    if (echo && plan.clockMs > 8_000 && currentWaveRef.current ===
        echoSectorFor(echo, runtimeProgressionRef.current.mode === "INFINITE")) spawnEcho(echo);
    updateHorde(delta);
    while (plan.visits.length > 0) {
      const due = plan.visits.findIndex((visit) => visit.atMs <= plan.clockMs);
      if (due < 0) return;
      const [visit] = plan.visits.splice(due, 1);
      spawnRaider(visit.kind);
    }
  };

  const spawnRaider = (kind: RaiderKind) => {
    if (enemiesRef.current.length >= MAX_ENEMIES) return;
    if (kind === "THIEF" && swarmRef.current.length < THIEF_MIN_SWARM) return;
    const pressure = getCurrentCombatPressure();
    const player = playerPosRef.current;
    // Always from the open side, so it is seen arriving.
    const side = player.x > WORLD_WIDTH / 2 ? Math.PI : 0;
    const angle = side + (Math.random() - 0.5) * 1.3;
    const x = Math.max(40, Math.min(WORLD_WIDTH - 40, player.x + Math.cos(angle) * 470));
    const y = Math.max(40, Math.min(WORLD_HEIGHT - 40, player.y + Math.sin(angle) * 300));
    const base = {
      THIEF: { type: EnemyType.ENERGY_THIEF, health: 104, speed: 1.75, size: 17, color: "#c6ff3d" },
      CORRUPT: { type: EnemyType.CORRUPTED_ORBI, health: 74, speed: 1.15, size: 14, color: "#ff2f7d" },
      CARTOGRAPHER: { type: EnemyType.FORMATION_CARTOGRAPHER, health: 100, speed: 0.95, size: 22, color: "#59efff" },
    }[kind];
    const health = base.health * pressure.enemyHealthMultiplier;
    const enemy: Enemy = {
      id: Math.random().toString(), type: base.type, x, y, vx: 0, vy: 0,
      health, maxHealth: health, speed: base.speed, size: base.size, color: base.color,
      shootCooldown: 999999, pulseCooldown: 999999, contactDamageCooldown: 0,
      isDead: false, isBoss: false, flashTicks: 0,
    };
    if (kind === "THIEF") enemy.thief = createThief();
    if (kind === "CARTOGRAPHER") enemy.cartographer = createCartographer();
    if (kind === "CORRUPT") {
      const origin = stolenOrbiRef.current.shift() ?? null;
      const topLevel = Math.max(1, ...swarmRef.current.map((member) => member.level));
      const energyId = origin?.energyId ??
        ORBI_COLLECTIBLE_ENERGY_IDS[Math.floor(Math.random() * ORBI_COLLECTIBLE_ENERGY_IDS.length)];
      enemy.corrupt = createCorrupt(energyId, origin?.level ?? Math.max(1, topLevel - 1),
        origin, Math.random() < 0.5 ? 1 : -1);
    }
    enemiesRef.current.push(enemy);
    pushShockwave(shockwavesRef.current, x, y, base.color, 120, 700, 7);
    playEliteChargeSound();
    postDialogue("COMPANION", kind === "THIEF"
      ? say("¡Un Ladrón de energía! Viene por uno de los nuestros.", "An Energy Thief! It is coming for one of ours.")
      : kind === "CARTOGRAPHER"
        ? say("Un Cartógrafo está copiando tu formación. Cámbiala para romper su escudo.",
          "A Cartographer is copying your formation. Change it to break its shield.")
        : enemy.corrupt?.origin
          ? say(`¡Es ${enemy.corrupt.origin.name}! Lo corrompieron. Derríbalo y acércate para purificarlo.`,
            `It is ${enemy.corrupt.origin.name}! They corrupted it. Bring it down and move close to purify it.`)
          : say("Un ORBI corrupto. Derríbalo y acércate: todavía se puede salvar.",
            "A corrupted ORBI. Bring it down and move close: it can still be saved."));
  };

  // --- THE ECHO OF YOUR LAST DEFEAT (ES-14F) ---
  const spawnEcho = (record: EchoRecord) => {
    if (enemiesRef.current.length >= MAX_ENEMIES) return;
    // Its record stays saved until it is beaten, not until it appears.
    echoRecordRef.current = null;
    const player = playerPosRef.current;
    const side = player.x > WORLD_WIDTH / 2 ? -1 : 1;
    const x = Math.max(60, Math.min(WORLD_WIDTH - 60, player.x + side * 360));
    const y = Math.max(70, Math.min(WORLD_HEIGHT - 70, player.y - 60));
    const health = 300 * getCurrentCombatPressure().enemyHealthMultiplier;
    enemiesRef.current.push({
      id: Math.random().toString(), type: EnemyType.RUN_ECHO, x, y, vx: 0, vy: 0,
      health, maxHealth: health, speed: 1.55, size: 25, color: "#ff2f7d",
      shootCooldown: 999999, pulseCooldown: 999999, contactDamageCooldown: 0,
      isDead: false, isBoss: false, flashTicks: 0, echo: createEcho(record),
    });
    playBossArrivalSound();
    screenShakeRef.current = Math.max(screenShakeRef.current, 14);
    touch("LOSS");
    pushShockwave(shockwavesRef.current, x, y, "#ff2f7d", 260, 1_100, 14);
    addFloatingText(say("TU ECO HA VUELTO", "YOUR ECHO RETURNS"), player.x, player.y - 60, "#ff8ab3");
    postDialogue("COMPANION", say(
      `Conozco ese enjambre: es el nuestro, el que cayó en el sector ${record.sector}. Vamos a traerlo de vuelta.`,
      `I know that swarm: it is ours, the one that fell in sector ${record.sector}. Let us bring it home.`));
  };

  const updateEcho = (enemy: Enemy, delta: number, slowed: boolean, budget: { count: number }) => {
    const state = enemy.echo;
    if (!state) return;
    const player = playerPosRef.current;
    const step = stepEcho(state, enemy, player, delta, enemy.speed * (slowed ? 0.6 : 1));
    enemy.x = step.x;
    enemy.y = step.y;
    if (step.windup) playBossChargeSound();
    if (step.dashed) playPropulsionDashSound();
    if (step.fire !== null && projectilesRef.current.length < MAX_PROJECTILES &&
        budget.count < (getCurrentCombatPressure().projectileBudget ?? MAX_PROJECTILES)) {
      const orb = state.record.orbs[step.fire];
      const from = echoOrbPosition(state, step.fire, enemy, player, timeElapsedRef.current);
      const angle = Math.atan2(player.y - from.y, player.x - from.x);
      projectilesRef.current.push({
        id: Math.random().toString(), x: from.x, y: from.y,
        vx: Math.cos(angle) * 2.7, vy: Math.sin(angle) * 2.7,
        damage: 5 + orb.level * 0.8, color: "#ff2f7d", size: 5, fromPlayer: false,
        life: 2_600, maxLife: 2_600,
      });
      budget.count += 1;
    }
    for (const orb of shedEchoOrbs(state, enemy.health / enemy.maxHealth)) {
      const energy = getCollectibleEnergyDefinition(orb.energyId);
      pushShockwave(shockwavesRef.current, enemy.x, enemy.y, energy.color, 80, 460, 6);
      addFloatingText(say("LIBERADO", "FREED"), enemy.x, enemy.y - 44, energy.color);
      spawnResource(enemy.x + (Math.random() - 0.5) * 70, enemy.y + (Math.random() - 0.5) * 70, "ENERGY");
    }
  };

  /** Beating your echo closes that story: its best ORBI comes home with you. */
  const resolveEcho = (enemy: Enemy) => {
    const record = enemy.echo?.record;
    if (!record) return;
    saveEchoRecord(null);
    raiderTallyRef.current.echoes += 1;
    const best = record.orbs[0];
    const energy = getCollectibleEnergyDefinition(best.energyId);
    const home = forgeMember(best.energyId, best.level, enemy.x, enemy.y);
    joinSwarm(home, enemy.x, enemy.y);
    deed(home.id, "RESCUED");
    voyageRef.current.echo = best.energyId;
    scoreRef.current += 1_500;
    restoreShield(40);
    playVictorySound();
    touch("TRIUMPH");
    pushShockwave(shockwavesRef.current, enemy.x, enemy.y, "#fde68a", 330, 1_100, 16);
    addFloatingText(say("TE SUPERASTE", "YOU SURPASSED YOURSELF"), enemy.x, enemy.y - 56, "#fde68a");
    postDialogue("COMPANION", say(
      `Tu eco se deshizo. ${energy.displayName} E${best.level} recuerda quién era y vuelve contigo.`,
      `Your echo is gone. ${energy.displayName} E${best.level} remembers who it was and returns with you.`));
  };

  /** A recruit that arrives with experience, already counted by the doctrine. */
  const forgeMember = (energyId: OrbiEnergyId, level: number, x: number, y: number): OrbiMember => {
    const energy = getCollectibleEnergyDefinition(energyId);
    const stage = getEvo8VisualStage(level);
    const member: OrbiMember = {
      id: Math.random().toString(), type: OrbiType.BEAM,
      name: `${energy.displayName}-${swarmRef.current.length + 1}`,
      x, y, targetX: x, targetY: y, color: energy.color, shootCooldown: 40,
      size: Math.min(10.5, 5 + (stage - 1) * 1.5 + (level - 1) * 0.15),
      affinity: energy.affinity, combatRole: energy.combatRole, energyId: energy.id,
      attackSignature: energy.attackSignature, personality: "Bold",
      evolutionStage: stage, level, xp: acquisitionsForLevel(level) - 1, matchingCoresAtLevel: 0,
    };
    swarmDoctrineRef.current = registerSwarmDoctrineMember(
      swarmDoctrineRef.current, member.id, level);
    return member;
  };

  // --- PORTALS BETWEEN SECTORS (ES-14F) ---
  // --- WHAT THE SWARM FEELS (ES-15B) ---
  const updateFeelings = (delta: number, moved: number) => {
    const feelings = feelingsRef.current;
    const { x, y } = playerPosRef.current;
    feelings.fierce = projectCombatOverdrive(combatOverdriveRef.current, timeElapsedRef.current, true).active;
    feelings.weak = shieldRef.current > 0 && shieldRef.current < 25;
    feelings.resting = !waveActiveRef.current && !bossActiveRef.current;
    feelings.idleMs = feelings.resting && moved < 0.3 ? feelings.idleMs + delta : 0;
    // They look at what matters: the boss, the gates, the goal or the closest threat.
    const gate = portalsRef.current.portals[0];
    let look: { x: number; y: number } | null = bossActiveRef.current ? bossRef.current
      : gate && feelings.resting ? portalsRef.current.portals.reduce((near, item) =>
        Math.hypot(item.x - x, item.y - y) < Math.hypot(near.x - x, near.y - y) ? item : near, gate) : null;
    if (!look && missionRef.current && waveActiveRef.current) look = projectMissionGoal(missionRef.current, x, y);
    if (!look) {
      let best = 300;
      for (const enemy of enemiesRef.current) {
        const distance = Math.hypot(enemy.x - x, enemy.y - y);
        if (!enemy.isDead && distance < best) { best = distance; look = enemy; }
      }
    }
    feelings.look = look ? { x: look.x, y: look.y } : null;
  };

  // --- ONE MISSION PER SECTOR (ES-15A) ---
  /** A mission well under way is never cut by the clock: up to 15 seconds more. */
  const runsMissionOvertime = (mode: string, delta: number) => {
    const mission = missionRef.current;
    if (mode !== "CAMPAIGN" || !mission || !holdsSectorOpen(mission) ||
        projectMissionProgress(mission) < 0.35 || missionOvertimeMsRef.current >= 15_000) return false;
    missionOvertimeMsRef.current += delta;
    return true;
  };

  const rewardMission = (mission: MissionState, x: number, y: number) => {
    missionTallyRef.current += 1;
    scoreRef.current += 300 + currentWaveRef.current * 60;
    restoreShield(20);
    spawnResource(x, y, "ORBI");
    playEnergyOverloadSound();
    touch("TRIUMPH");
    pushShockwave(shockwavesRef.current, x, y, "#fde047", 420, 900, 14);
    addFloatingText(language === "es" ? "MISIÓN CUMPLIDA" : "MISSION COMPLETE",
      playerPosRef.current.x, playerPosRef.current.y - 58, "#fde047");
    if (mission.kind === "ZONES") {
      // The pulse everybody was holding out for.
      groundStrikesRef.current.push({ kind: "MISSION_PULSE", x, y, halfWidth: 1_100, halfHeight: 1_100,
        damage: 60, healthShare: 0.85, playerDamage: 0 });
    }
    if (missionTallyRef.current % MISSIONS_PER_UPGRADE === 0) {
      addFloatingText(language === "es" ? "+1 MEJORA" : "+1 UPGRADE",
        playerPosRef.current.x, playerPosRef.current.y - 82, "#86efac");
      if (isUpgradeSelectionOpenRef.current) pendingUpgradePicksRef.current += 1;
      else triggerUpgradeSelection();
    }
  };

  /** The sector is over: a standing reactor is a mission done. */
  const settleMission = () => {
    const mission = missionRef.current;
    missionOvertimeMsRef.current = 0;
    if (!mission || mission.outcome !== "ACTIVE") return;
    if (closeMission(mission) === "DONE") rewardMission(mission, playerPosRef.current.x, playerPosRef.current.y - 60);
    else addFloatingText(language === "es" ? "MISIÓN INCOMPLETA" : "MISSION UNFINISHED",
      playerPosRef.current.x, playerPosRef.current.y - 58, "#94a3b8");
  };

  // --- PLANS OF TWO (ES-22A) ---
  const updateDuo = (delta: number, dashing: boolean, budget: { count: number }) => {
    const duo = duoRef.current, infinite = runtimeProgressionRef.current.mode === "INFINITE";
    const { x, y } = playerPosRef.current;
    const step = stepDuo(duo, {
      deltaMs: delta, sector: currentWaveRef.current, pilot: { x, y, dashing }, enemies: enemiesRef.current,
      open: waveActiveRef.current && !bossActiveRef.current && !firstNightRef.current && !scoreAttackActivationRef.current &&
        !isFeasting(foodRef.current) && !realmRef.current && (labRef.current ? Boolean(labRef.current.puzzle?.plan) || (!labRef.current.puzzle && labRef.current.visitors === "PLAN")
          : infinite || currentWaveRef.current >= DUO_FIRST_SECTOR),
      isBusy: (enemy) => enemy.feeding === true || projectEnemyOmens(enemy, playerPosRef.current).length > 0,
    });
    duoNoticeMsRef.current = Math.max(0, duoNoticeMsRef.current - delta);
    if (step.started) {
      playEliteChargeSound();
      if (!labRef.current && !knowsDuo()) { learnDuo(); duoNoticeMsRef.current = DUO_NOTICE_MS; }
    }
    if (step.brokenAt) {
      const { x: bx, y: by, id } = step.brokenAt;
      labNote("PLAN");
      pushShockwave(shockwavesRef.current, bx, by, "#ffd166", 190, 520, 9);
      triggerExplosion(particlesRef.current, getQualityConfig(stats.qualityPreset).maxParticles,
        ParticleType.FORMATION_CHANGE, bx, by, DUO_PLANS[id].color, 16);
      addFloatingText(language === "es" ? "Plan roto" : "Plan broken", bx, by - 34, "#ffd166");
      spawnResource(bx, by, "NANO");
      playShieldDeflectSound();
      touch("GAIN");
    }
    for (const { foe, angles } of step.volleys) {
      for (const angle of angles) {
        if (projectilesRef.current.length >= MAX_PROJECTILES) break;
        projectilesRef.current.push({
          id: Math.random().toString(), x: foe.x, y: foe.y, vx: Math.cos(angle) * 2.9, vy: Math.sin(angle) * 2.9,
          damage: 9, color: "#fb7185", size: 4, fromPlayer: false, sourceEnemyId: foe.id, life: 2_300, maxLife: 2_300,
        });
        budget.count += 1;
      }
      playEnemyShootSound(earOf(foe.x));
    }
    if (step.burst) {
      pushShockwave(shockwavesRef.current, step.burst.x, step.burst.y, DUO_PLANS.OVERLOAD.color, 210, 560, 10);
      playHeavyImpactSound();
    }
    if (step.bite) damagePlayer(10);
  };

  // --- LIVE CARGO (ES-21D) ---
  const cargoAboard = () => {
    const mission = missionRef.current;
    return mission?.kind === "HAUL" && mission.outcome === "ACTIVE"
      ? mission.nodes.filter((item) => item.carried && item.cargo) as { x: number; y: number; cargo: CargoKind }[] : [];
  };

  const updateCargo = (delta: number) => {
    const hold = cargoHoldRef.current;
    const step = stepCargo(hold, {
      deltaMs: waveActiveRef.current ? delta : 0, carried: cargoAboard(), pilot: playerPosRef.current,
      foes: enemiesRef.current, items: resourcesRef.current,
    });
    if (step.bolted) playShieldDeflectSound();
    for (const { foe, damage } of step.impacts) pushSwarmImpact("cargo", foe, damage, CARGO.STORM.color);
    if (step.harm > 0 && shieldRef.current > CARGO_MERCY) {
      // A price, never a blow: it breaks no chain, drops nothing and cannot end the run.
      shieldRef.current = Math.max(CARGO_MERCY, shieldRef.current - step.harm);
      setShield(shieldRef.current);
      addFloatingText(`-${step.harm.toLocaleString(language)}`, playerPosRef.current.x, playerPosRef.current.y - 38, "#fca5a5");
    }
  };

  const updateMission = (delta: number, dashing: boolean, movedX: number, movedY: number) => {
    const wasHit = missionHitRef.current;
    missionHitRef.current = false;
    if (scoreAttackActivationRef.current || bossActiveRef.current || !waveActiveRef.current) return;
    const sector = currentWaveRef.current;
    const infinite = runtimeProgressionRef.current.mode === "INFINITE";
    const key = `${infinite ? "I" : "C"}${sector}`;
    const player = playerPosRef.current;
    if (missionRef.current?.key !== key && !labRef.current && !realmRef.current) {
      if (infinite) settleMission();
      const kind = expeditionRef.current ? missionOfSector(expeditionRef.current, sector)
        : planMission(currentScene(), sector, infinite);
      missionRef.current = kind ? createMission(kind, sector, key, player) : null;
      missionOvertimeMsRef.current = 0;
      if (kind) playRecruitSound();
    }
    const mission = missionRef.current;
    if (!mission || mission.outcome !== "ACTIVE") return;
    if (realmBannerMsRef.current > 0) mission.ageMs = 0;
    const events = stepMission(mission, {
      deltaMs: delta, x: player.x, y: player.y, dashing, movedX, movedY, wasHit, enemies: enemiesRef.current,
      helpers: signalHelpersRef.current, helperShare: HELPER_SHARE,
    });
    const particleLimit = getQualityConfig(stats.qualityPreset).maxParticles;
    for (const event of events) {
      switch (event.type) {
        case "NODE_DONE":
          playCrystalSound();
          touch("GAIN");
          pushShockwave(shockwavesRef.current, event.x, event.y,
            mission.kind === "CAGES" ? "#f472b6" : "#7dd3fc", 200, 620, 9);
          triggerExplosion(particlesRef.current, particleLimit, ParticleType.FORMATION_CHANGE,
            event.x, event.y, mission.kind === "CAGES" ? "#f472b6" : "#fde047", 18);
          if (mission.kind === "CAGES") spawnResource(event.x, event.y, "ORBI");
          if (mission.kind === "CAGES" || mission.kind === "SPARKS") {
            // Each catch gives the Dash back, so one leads to the next.
            propulsionDashRef.current = { ...propulsionDashRef.current,
              cooldownUntilMs: Math.max(propulsionDashRef.current.activeUntilMs, timeElapsedRef.current) };
          }
          if (mission.kind === "SPARKS") {
            for (const side of [-1, 1]) spawnResource(event.x + side * 26, event.y, "NANO");
          }
          break;
        case "PICKED":
          playCrystalSound();
          touch("GAIN");
          if (event.cargo) tellCargo(cargoHoldRef.current, event.cargo);
          break;
        case "THROWN": {
          if (!event.cargo) break;
          const { color } = CARGO[event.cargo];
          const burst = burstCargo(cargoHoldRef.current, event.cargo, event, enemiesRef.current);
          for (const { foe, damage } of burst.impacts) pushSwarmImpact("cargo", foe, damage, color);
          pushShockwave(shockwavesRef.current, event.x, event.y, color, 240, 560, 10);
          screenShakeRef.current = Math.max(screenShakeRef.current, 9);
          playHeavyImpactSound();
          touch("IMPACT");
          if (event.delivered) labNote("THROW_IN");
          if (event.delivered) addFloatingText(language === "es" ? "Directo al portal" : "Straight into the portal", event.x, event.y - 60, "#86efac");
          break;
        }
        case "DROPPED":
          playDamageSound();
          addFloatingText(language === "es" ? "CRISTAL PERDIDO" : "CRYSTAL DROPPED",
            event.x, event.y - 30, "#7dd3fc");
          break;
        case "UNDER_ATTACK":
          playDroneChargeSound();
          addFloatingText(language === "es" ? "ATACAN EL SOL" : "SUN UNDER ATTACK",
            event.x, event.y - 104, "#fca5a5");
          break;
        case "PULSE":
          groundStrikesRef.current.push({ kind: "MISSION_PULSE", x: event.x, y: event.y,
            halfWidth: event.radius, halfHeight: event.radius,
            damage: 10 + sector, healthShare: 0.08, playerDamage: 0 });
          break;
        case "COLD":
          addFloatingText(language === "es" ? "FRÍO: VUELVE A LA LUZ" : "COLD: BACK TO THE LIGHT",
            event.x, event.y - 46, "#7dd3fc");
          if (shieldRef.current > 25) damagePlayer(4);
          break;
        case "FAILED":
          playEnemyExplodeSound(true);
          touch("LOSS");
          screenShakeRef.current = Math.max(screenShakeRef.current, 14);
          pushShockwave(shockwavesRef.current, event.x, event.y, "#f87171", 360, 800, 14);
          addFloatingText(language === "es" ? "EL SOL SE APAGÓ" : "THE SUN WENT OUT",
            event.x, event.y - 104, "#f87171");
          break;
        case "COMPLETE": rewardMission(mission, event.x, event.y); break;
        default: break;
      }
    }
  };

  // --- THE FIRST NIGHT (ES-14H) ---
  const updateFirstNight = (delta: number) => {
    const night = firstNightRef.current;
    if (!night) return;
    const freedBefore = swarmRef.current.length;
    const beat = stepFirstNight(night, freedBefore, delta);
    if (!beat) return;
    const { x, y } = playerPosRef.current;
    if (beat === "SEEK") {
      for (const light of placeFirstLights(x, y)) spawnResource(light.x, light.y, "ORBI");
    } else if (beat === "DAWN") {
      // Anything still out there comes along: the night never leaves debts.
      for (let left = night.startSwarm + FIRST_NIGHT_LIGHTS - swarmRef.current.length; left > 0; left -= 1) {
        addSwarmMember();
      }
      resourcesRef.current = [];
      floatingTextsRef.current = [];
      rememberFirstNight();
      playEnergyOverloadSound();
      touch("TRIUMPH");
      for (const [color, reach, life, width] of [
        ["#fef9c3", 420, 900, 18], ["#7dd3fc", 900, 1_700, 10],
      ] as const) pushShockwave(shockwavesRef.current, x, y, color, reach, life, width);
    } else if (beat === "ONE" || beat === "TWO") {
      pushShockwave(shockwavesRef.current, x, y, "#7dd3fc", 260, 700, 8);
    } else if (beat === "OVER") {
      firstNightRef.current = null;
    }
  };

  // --- BOSSES COME APART (ES-14G) ---
  const updateBossBreakage = (delta: number) => {
    const boss = bossActiveRef.current && !architectQaBossRef.current ? bossRef.current : null;
    const dyingMs = bossDefeatedSequenceActiveRef.current
      ? bossDefeatedSequenceTimerRef.current : null;
    const torn = stepBossBreakage(bossBreakRef.current, boss,
      boss ? getBossHeading(boss, timeElapsedRef.current) : 0, dyingMs, delta);
    const particleLimit = getQualityConfig(stats.qualityPreset).maxParticles;
    for (const chunk of torn) {
      playEnemyExplodeSound(true);
      touch("IMPACT");
      pushShockwave(shockwavesRef.current, chunk.x, chunk.y, "#ffb27a", chunk.size * 2.4, 520, 9);
      triggerExplosion(particlesRef.current, particleLimit, ParticleType.ENEMY_DESTROYED,
        chunk.x, chunk.y, "#ff9a4a", 26, 2.6);
      screenShakeRef.current = Math.max(screenShakeRef.current, dyingMs === null ? 13 : 9);
      if (dyingMs === null) {
        woundQuarry(boss?.brokenPlates ?? 0);
        // What it had swallowed comes back out: one ORBI core per piece.
        spawnResource(chunk.x, chunk.y, "ORBI");
        addFloatingText(language === "es" ? "PIEZA ARRANCADA" : "PIECE TORN OFF",
          chunk.x, chunk.y - 34, "#ffd9a0");
      }
    }
    if (boss && dyingMs !== null && dyingMs <= CORE_BURST_MS && !boss.coreBurst) {
      boss.coreBurst = true;
      playEnergyOverloadSound();
      playEnemyExplodeSound(true);
      touch("TRIUMPH");
      for (const [color, reach, life, width] of [
        ["#ffffff", 340, 620, 26], ["#fde047", 620, 1_000, 16], ["#7dd3fc", 900, 1_300, 10],
      ] as const) pushShockwave(shockwavesRef.current, boss.x, boss.y, color, reach, life, width);
      for (const color of ["#ffffff", "#fde047", "#ff7a2e"]) {
        triggerExplosion(particlesRef.current, particleLimit, ParticleType.ENEMY_DESTROYED,
          boss.x, boss.y, color, 44, 4.6);
      }
      screenShakeRef.current = Math.max(screenShakeRef.current, 26);
    }
  };

  /** Where something is heard: a little to the side it happens on. */
  const earOf = (x: number): number => {
    const camera = cameraStateRef.current;
    const half = camera.viewportWidth / camera.zoom / 2;
    return Math.max(-0.7, Math.min(0.7, (x - camera.cameraX - half) / half * 0.7));
  };

  const cameraView = () => {
    const camera = cameraStateRef.current;
    const width = camera.viewportWidth / camera.zoom;
    // On touch screens the action buttons cover the right-hand strip.
    const thumbs = viewportProfile.touchControlsRecommended && !tallView ? width * 0.14 : 0;
    // Upright, they stand below, and only the arena can hold a gate.
    const below = tallView && viewportProfile.touchControlsRecommended ? TALL_THUMBS / camera.zoom : 0;
    const bottom = camera.cameraY + camera.viewportHeight / camera.zoom - below;
    return {
      left: camera.cameraX, top: Math.max(0, camera.cameraY + hudTop / camera.zoom),
      right: camera.cameraX + width - thumbs,
      bottom: tallView ? Math.min(WORLD_HEIGHT, bottom) : bottom,
    };
  };

  /** Pays the route that just ended and opens the next three gates. */
  const settleSectorRoute = () => {
    if (scoreAttackActivationRef.current) return;
    const sector = currentWaveRef.current;
    const route = routeRef.current;
    const trip = expeditionRef.current;
    if (trip && !closesStop(sector - 1)) {
      // A stop has two sectors: its threat stays and pays at the end.
      if (route) route.sector = sector;
      return;
    }
    if (route && route.sector < sector) {
      routeRef.current = null;
      const { x, y } = playerPosRef.current;
      if (route.kind === "ARMOR") {
        for (let index = 0; index < 3; index += 1) {
          spawnResource(Math.max(40, Math.min(WORLD_WIDTH - 40, x + (index - 1) * 70)),
            Math.max(40, y - 60), "ORBI");
        }
      }
      if (route.kind === "ANOMALY") payAnomaly();
      if (route.kind === "HORDE") {
        pendingUpgradePicksRef.current += 1;
        if (!isUpgradeSelectionOpenRef.current) {
          pendingUpgradePicksRef.current -= 1;
          triggerUpgradeSelection();
        }
      }
    }
    if (trip) {
      closeExpeditionStop(trip, sector - 1);
      return;
    }
    const nextIsBoss = runtimeProgressionRef.current.mode !== "INFINITE" &&
      sector === BOSS_WAVE_NUMBER;
    if (!routeRef.current && opensPortals(sector, nextIsBoss)) {
      const infinite = runtimeProgressionRef.current.mode === "INFINITE";
      portalsRef.current = openPortals(
        sector, playerPosRef.current.x, playerPosRef.current.y, cameraView(),
        offerAnomaly(sector, anomalySeedRef.current, {
          mutators: infinite ? getCurrentRuntimeDescriptor().modifiers as InfiniteMutator[] : [],
          law: projectWorldLaw(worldRouteRunActiveRef.current, worldRouteThemeRef.current),
          mission: planMission(currentScene(), sector, infinite),
        }));
    }
  };

  const updatePortals = (delta: number) => {
    const { x, y } = playerPosRef.current;
    keepPortalsInView(portalsRef.current, cameraView(), delta);
    const kind = stepPortals(portalsRef.current, x, y, delta);
    if (!kind) return;
    const signed = portalsRef.current.anomaly ?? null;
    const offer = gateOffer({ kind, anomaly: signed ?? undefined });
    routeRef.current = { kind, sector: currentWaveRef.current, hordeMs: 0 };
    if (signed) anomalyRef.current = createAnomaly(signed.id, currentWaveRef.current);
    if (kind === "CALM") restoreShield(40);
    playEnergyOverloadSound();
    touch("GAIN");
    pushShockwave(shockwavesRef.current, x, y, offer.color, 260, 800, 12);
    addFloatingText(offer.name[language], x, y - 54, offer.color);
    // The choice is made: no need to wait out the whole break.
    waveBreakTimerRef.current = Math.min(waveBreakTimerRef.current, 2_200);
  };

  // --- ANOMALIES (ES-19D) ---
  /** The runaway orbit turns every place of the formation around ENERGY. */
  const turnOffset = (offset: { x: number; y: number }) => {
    const { angle } = anomalyRef.current;
    if (angle === 0) return;
    const { x, y } = offset;
    offset.x = x * Math.cos(angle) - y * Math.sin(angle);
    offset.y = x * Math.sin(angle) + y * Math.cos(angle);
  };

  const updateAnomaly = (delta: number, moved: number) => {
    if (labRef.current || realmRef.current) return;
    const today = dailyRuleAt(dailyRef.current, currentWaveRef.current) ?? visitAt(universeNow(), currentWaveRef.current);
    if (today && waveActiveRef.current && !bossActiveRef.current && anomalyRef.current.sector !== currentWaveRef.current) {
      surviveAnomaly();
      anomalyRef.current = createAnomaly(today, currentWaveRef.current);
    }
    const anomaly = anomalyRef.current;
    if (!anomaly.id) return;
    const fighting = waveActiveRef.current && !bossActiveRef.current;
    if (bossActiveRef.current || (fighting && anomaly.sector !== currentWaveRef.current)) {
      surviveAnomaly();
      anomalyRef.current = createAnomaly();
      return;
    }
    // Between the gate and the sector the rule waits, but its sky is already here.
    if (!fighting) { anomaly.ageMs = Math.min(1_000, anomaly.ageMs + delta); return; }
    const step = stepAnomaly(anomaly, {
      deltaMs: delta, nowMs: timeElapsedRef.current, pilot: playerPosRef.current, moved,
      members: swarmRef.current, enemies: enemiesRef.current, shots: projectilesRef.current, items: resourcesRef.current,
    });
    for (const { enemy, damage } of step.impacts) pushSwarmImpact("beam", enemy, damage, "#c084fc");
    if (step.shift) {
      const forms = [FormationType.LINE, FormationType.CIRCLE, FormationType.DELTA, FormationType.SHIELD, FormationType.V_SHAPE];
      const next = forms[(forms.indexOf(activeFormationRef.current) + 1) % forms.length];
      // Not the pilot's change: it earns no Perfect Shift and spends no cooldown.
      activeFormationRef.current = next;
      setActiveFormation(next);
      addFloatingText(getFormationBrief(next, language).name, playerPosRef.current.x, playerPosRef.current.y - 48, "#67e8f9");
      playClickSound();
    }
  };

  /** What a fallen enemy leaves in this universe: a slow shot, or a little shield. */
  const releaseLastBreath = (fallen: Enemy) => {
    const anomaly = anomalyRef.current;
    if (!anomalyHeals(anomaly)) {
      harvestingRef.current = true;
      restoreShield(HARVEST_HEAL);
      harvestingRef.current = false;
    }
    const shot = lastBreath(anomaly, fallen, playerPosRef.current);
    if (!shot || projectilesRef.current.length >= MAX_PROJECTILES) return;
    projectilesRef.current.push({
      ...shot, id: `breath-${timeElapsedRef.current}`, color: "#f0abfc", size: 5.5,
      fromPlayer: false, life: 4_200, maxLife: 4_200,
    });
  };

  /** A whole sector under another rule is worth a star. */
  const surviveAnomaly = () => {
    if (anomalyRef.current.id) note(`ANOMALIES/${anomalyRef.current.id}`);
  };

  const payAnomaly = () => {
    surviveAnomaly();
    const signed = anomalyRef.current.id ? ANOMALY_BY_ID.get(anomalyRef.current.id)! : null;
    anomalyRef.current = createAnomaly();
    if (!signed) return;
    const { x, y } = playerPosRef.current;
    if (signed.reward === "UPGRADES") {
      pendingUpgradePicksRef.current += ANOMALY_UPGRADES;
      if (!isUpgradeSelectionOpenRef.current) {
        pendingUpgradePicksRef.current -= 1;
        triggerUpgradeSelection();
      }
    } else if (signed.reward === "CORES") {
      for (let index = 0; index < ANOMALY_CORES; index += 1) {
        spawnResource(Math.max(40, Math.min(WORLD_WIDTH - 40, x + (index - (ANOMALY_CORES - 1) / 2) * 58)),
          Math.max(40, y - 60), "ORBI");
      }
    } else {
      nanoCreditsRef.current += ANOMALY_CREDITS;
      runNanoCreditsEarnedRef.current += ANOMALY_CREDITS;
      setNanoCredits(nanoCreditsRef.current);
      addFloatingText(`+${ANOMALY_CREDITS} Nano`, x, y - 64, "#fde68a");
    }
  };

  /** The horde route adds bodies without touching the sector's own budget. */
  const updateHorde = (delta: number) => {
    const route = routeRef.current;
    if (route?.kind !== "HORDE" || route.sector !== currentWaveRef.current) return;
    route.hordeMs += delta;
    if (route.hordeMs < HORDE_INTERVAL_MS || waveTimeRemainingRef.current < 4_000 &&
        runtimeProgressionRef.current.mode !== "INFINITE") return;
    route.hordeMs = 0;
    const budget = getCurrentRuntimeProjection().enemyBudget;
    if (waveBudgetSpawnedRef.current >= budget) return;
    const before = waveBudgetSpawnedRef.current;
    spawnEnemy(EnemyType.CRAWLER);
    waveBudgetSpawnedRef.current = before;
  };

  const updateRaider = (
    enemy: Enemy, delta: number, slowed: boolean, budget: { count: number },
  ) => {
    if (enemy.echo) {
      updateEcho(enemy, delta, slowed, budget);
      return;
    }
    const player = playerPosRef.current;
    if (enemy.thief) {
      const members = swarmRef.current;
      const step = stepThief(enemy.thief, enemy, player,
        // Who was taken once never lets it happen again.
        members.filter((member) => member.energyId !== "GAIA" && !hasTrait(memoryRef.current, member.id, "SURVIVOR")), delta, slowed);
      enemy.x = step.x;
      enemy.y = step.y;
      if (step.latched) playDroneChargeSound();
      if (step.grabbed) {
        const at = members.findIndex((member) => member.id === step.grabbed);
        if (at >= 0) {
          const [captive] = members.splice(at, 1);
          enemy.thief.captive = captive;
          raiderTallyRef.current.stolen += 1;
          if (captive.energyId) voyageRef.current.taken.push(captive.energyId);
          playDamageSound();
          touch("LOSS");
          screenShakeRef.current = Math.max(screenShakeRef.current, 10);
          pushShockwave(shockwavesRef.current, enemy.x, enemy.y, captive.color, 90, 520, 7);
          addFloatingText(say(`SE LLEVAN A ${captive.name}`, `${captive.name} WAS TAKEN`),
            player.x, player.y - 52, "#c6ff3d");
        }
      }
      if (step.escaped) {
        enemy.isDead = true;
        pushShockwave(shockwavesRef.current, enemy.x, enemy.y, "#c6ff3d", 150, 700, 10);
        if (enemy.thief.captive) {
          stolenOrbiRef.current.push(enemy.thief.captive);
          raiderTallyRef.current.escaped += 1;
          postDialogue("COMPANION", say(
            `Se escapó con ${enemy.thief.captive.name}. Volverá corrupto: habrá que purificarlo.`,
            `It escaped with ${enemy.thief.captive.name}. It will return corrupted, and we will purify it.`));
          enemy.thief.captive = null;
        }
      }
      return;
    }
    if (enemy.cartographer) {
      const state = enemy.cartographer;
      const step = stepCartographer(state, enemy, player,
        activeFormationRef.current, delta, enemy.speed);
      enemy.x = step.x;
      enemy.y = step.y;
      if (step.copied) playDisruptorChargeSound();
      if (step.broken) {
        raiderTallyRef.current.mapsBroken += 1;
        playCriticalHitSound();
        screenShakeRef.current = Math.max(screenShakeRef.current, 9);
        pushShockwave(shockwavesRef.current, enemy.x, enemy.y, "#fde047", 130, 560, 10);
        triggerExplosion(particlesRef.current,
          getQualityConfig(stats.qualityPreset).maxParticles,
          ParticleType.FUSION, enemy.x, enemy.y, "#59efff", 18, 3);
      }
      if (step.volley) {
        const limit = getCurrentCombatPressure().projectileBudget ?? MAX_PROJECTILES;
        for (const from of projectHolograms(state, enemy, player, timeElapsedRef.current)) {
          if (projectilesRef.current.length >= MAX_PROJECTILES || budget.count >= limit) break;
          const angle = Math.atan2(player.y - from.y, player.x - from.x);
          projectilesRef.current.push({
            id: Math.random().toString(), x: from.x, y: from.y,
            vx: Math.cos(angle) * 2.6, vy: Math.sin(angle) * 2.6,
            damage: 7, color: "#59efff", size: 4.5, fromPlayer: false,
            life: 2_600, maxLife: 2_600,
          });
          budget.count += 1;
        }
        playEnemyShootSound();
      }
      return;
    }
    const corrupt = enemy.corrupt;
    if (!corrupt) return;
    const step = stepCorrupt(corrupt, enemy, player, delta, enemy.speed * (slowed ? 0.5 : 1));
    enemy.x = step.x;
    enemy.y = step.y;
    if (step.fire && projectilesRef.current.length < MAX_PROJECTILES) {
      const angle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
      projectilesRef.current.push({
        id: Math.random().toString(), x: enemy.x, y: enemy.y,
        vx: Math.cos(angle) * 2.5, vy: Math.sin(angle) * 2.5,
        damage: 6 + corrupt.level, color: "#ff2f7d", size: 5.5, fromPlayer: false,
        life: 2_400, maxLife: 2_400,
      });
      budget.count += 1;
      playEnemyShootSound();
    }
    if (step.relapsed) {
      enemy.health = enemy.maxHealth * 0.6;
      addFloatingText(say("SE LEVANTA", "IT RISES AGAIN"), enemy.x, enemy.y - 30, "#ff5c9a");
    }
    if (step.faded) {
      enemy.isDead = true;
      spawnResource(enemy.x, enemy.y, "ENERGY");
    }
    if (step.purified) purifyCorrupted(enemy);
  };

  /** Defeat never kills a corrupted ORBI: it kneels and waits for help. */
  const spareCorrupted = (enemy: Enemy) => {
    if (asksTruce(enemy)) return;
    // ES-23C: whoever came only to measure you runs away before falling.
    if (enemy.fleesAt !== undefined) enemy.health = Math.max(enemy.health, enemy.fleesAt);
    if (!enemy.corrupt || enemy.health > 0) return;
    enemy.health = 1;
    if (enemy.corrupt.phase === "KNEEL") return;
    kneelCorrupt(enemy.corrupt);
    playShieldDeflectSound();
    pushShockwave(shockwavesRef.current, enemy.x, enemy.y, "#f0abfc",
      CORRUPT_PURIFY_RANGE, 620, 8);
  };

  const joinSwarm = (member: OrbiMember, x: number, y: number) => {
    member.x = x;
    member.y = y;
    member.shootCooldown = 20;
    member.flashTicks = 8;
    swarmRef.current.push(member);
    feelAlone(feelingsRef.current, member.id, "JOY", timeElapsedRef.current, 1_900);
    updateRunMaxSwarmSize();
  };

  const purifyCorrupted = (enemy: Enemy) => {
    const corrupt = enemy.corrupt;
    if (!corrupt) return;
    enemy.isDead = true;
    raiderTallyRef.current.purified += 1;
    beatCreature(creaturesRef.current, enemy.type);
    touch("GAIN");
    const energy = getCollectibleEnergyDefinition(corrupt.energyId);
    const level = purifiedLevel(corrupt);
    const room = swarmRef.current.length <
      getSwarmDoctrineCapacity(swarmDoctrineRef.current) - (gaiaMemberRef.current ? 0 : 1);
    if (corrupt.origin || room) {
      const stage = getEvo8VisualStage(level);
      const member = corrupt.origin ?? forgeMember(corrupt.energyId, level, enemy.x, enemy.y);
      member.level = level;
      member.evolutionStage = stage;
      member.matchingCoresAtLevel = 0;
      member.xp = acquisitionsForLevel(level) - 1;
      member.size = Math.min(10.5, 5 + (stage - 1) * 1.5 + (level - 1) * 0.15);
      joinSwarm(member, enemy.x, enemy.y);
      deed(member.id, "RESCUED");
      voyageRef.current.purified.push(corrupt.energyId);
      if (corrupt.origin) {
        swarmDoctrineRef.current = registerSwarmDoctrineLevel(
          swarmDoctrineRef.current, member.id, level);
      }
      // Someone coming home is not a new acquisition.
      if (!corrupt.origin) {
        trackGaiaEnergyAcquisition(energy.id);
        runOrbiAcquiredRef.current += 1;
      }
    } else {
      addSwarmMember(undefined, undefined, energy.id, 3);
    }
    scoreRef.current += 400;
    restoreShield(15);
    combatResonanceRef.current = {
      ...combatResonanceRef.current,
      resonance: Math.min(100, combatResonanceRef.current.resonance + 20),
    };
    playVictorySound();
    pushShockwave(shockwavesRef.current, enemy.x, enemy.y, energy.color, 210, 900, 14);
    triggerExplosion(particlesRef.current,
      getQualityConfig(stats.qualityPreset).maxParticles,
      ParticleType.SWARM_RECRUIT, enemy.x, enemy.y, energy.color, 30, 3.8);
    addFloatingText(`${energy.displayName} E${level} ${say("PURIFICADO", "PURIFIED")}`,
      enemy.x, enemy.y - 40, "#bbf7d0");
    postDialogue("COMPANION", say(
      `${energy.displayName} vuelve a ser libre y pelea a tu lado en nivel E${level}.`,
      `${energy.displayName} is free again and fights beside you at level E${level}.`));
  };

  const rescueCaptive = (enemy: Enemy) => {
    const captive = enemy.thief?.captive;
    if (!enemy.thief || !captive) return;
    enemy.thief.captive = null;
    raiderTallyRef.current.rescued += 1;
    touch("GAIN");
    joinSwarm(captive, enemy.x, enemy.y);
    deed(captive.id, "RESCUED");
    if (captive.energyId) voyageRef.current.rescued.push(captive.energyId);
    scoreRef.current += 250;
    restoreShield(8);
    playRecruitSound();
    pushShockwave(shockwavesRef.current, enemy.x, enemy.y, captive.color, 150, 640, 10);
    addFloatingText(`${captive.name} ${say("RESCATADO", "RESCUED")}`,
      enemy.x, enemy.y - 34, "#bbf7d0");
  };

  /** Scene changes never cost an ORBI. */
  const returnEveryCaptive = () => {
    for (const enemy of enemiesRef.current) {
      if (enemy.thief?.captive) {
        joinSwarm(enemy.thief.captive, playerPosRef.current.x, playerPosRef.current.y);
        enemy.thief.captive = null;
      }
      if (enemy.corrupt?.origin) stolenOrbiRef.current.push(enemy.corrupt.origin);
    }
  };

  // --- WORLD LAWS (ES-14D) ---
  /** Moves every body under the law of the current world, once per step. */
  const updateWorldLaw = (
    delta: number, inputX: number, inputY: number, dashing: boolean,
  ) => {
    const lawId = projectWorldLaw(worldRouteRunActiveRef.current, worldRouteThemeRef.current);
    let law = worldLawRef.current;
    if (law.law !== lawId || law.sector !== currentWaveRef.current) {
      const heat = law.law === lawId ? law.heat : 0;
      law = worldLawRef.current = createWorldLaw(lawId, currentWaveRef.current);
      law.heat = heat;
    }
    if (law.law === "NONE" || bossIntroTimeRef.current !== null ||
        (!waveActiveRef.current && !bossActiveRef.current)) return;
    const player = playerPosRef.current;
    const step = stepWorldLaw(law, {
      deltaMs: delta, playerX: player.x, playerY: player.y, inputX, inputY, dashing,
      bossActive: bossActiveRef.current,
      attuned: swarmRef.current.some((member) =>
        member.energyId !== undefined && LAW_AFFINITY[lawId].includes(member.energyId)),
      prey: law.law === "HEAT" && law.taming.active
        ? enemiesRef.current.filter((enemy) => !enemy.isDead) : undefined,
    });
    player.x = Math.max(16, Math.min(WORLD_WIDTH - 16, player.x + step.shift.x));
    player.y = Math.max(16, Math.min(WORLD_HEIGHT - 16, player.y + step.shift.y));
    groundStrikesRef.current.push(...step.strikes);
    // The world leaves its mark too: lava stays burning and a meteorite charges what it breaks.
    for (const { kind, x, y } of step.strikes) {
      if (kind === "VENT") floodSpace(spaceRef.current, "FIRE", x, y, 62);
      else if (kind === "PRESS") floodSpace(spaceRef.current, "CHARGE", x, y, 62);
    }

    const frames = delta / 16.6;
    if (law.law !== "HEAT") {
      for (const enemy of enemiesRef.current) {
        if (enemy.isDead || enemy.isBoss) continue;
        const drift = projectLawDrift(law, enemy.x, enemy.y, false);
        if (law.law === "GRAVITY" && !law.taming.active && !stepWellGrip(
          enemy.wellGrip ??= { heldMs: 0, freeMs: 0 }, drift.x !== 0 || drift.y !== 0, delta)) continue;
        const grip = enemy.size > 20 ? 0.55 : 1;
        enemy.x += drift.x * grip * frames;
        enemy.y += drift.y * grip * frames;
        if (law.taming.active && Math.abs(drift.x) + Math.abs(drift.y) > 2.2) {
          displace(enemy, timeElapsedRef.current);
        }
      }
      for (const resource of resourcesRef.current) {
        const drift = projectLawDrift(law, resource.x, resource.y, false);
        resource.x = Math.max(24, Math.min(WORLD_WIDTH - 24, resource.x + drift.x * 0.6 * frames));
        resource.y = Math.max(24, Math.min(WORLD_HEIGHT - 24, resource.y + drift.y * 0.6 * frames));
      }
    }
    if (law.law === "GRAVITY") {
      for (const shot of projectilesRef.current) {
        const well = shot.slingshot || shot.convergenceTargetId
          ? null : findSlingshotWell(law, shot.x, shot.y);
        if (!well) continue;
        shot.slingshot = true;
        if (!shot.fromPlayer) continue;
        shot.damage *= SLINGSHOT_DAMAGE;
        shot.vx *= SLINGSHOT_SPEED;
        shot.vy *= SLINGSHOT_SPEED;
      }
    }
    if (law.law === "HEAT") {
      const dash = propulsionDashRef.current;
      const recovered = projectHeatDashRecovery(law) * delta;
      if (recovered > 0 && dash.cooldownUntilMs > timeElapsedRef.current) {
        propulsionDashRef.current = {
          ...dash,
          cooldownUntilMs: Math.max(dash.activeUntilMs, dash.cooldownUntilMs - recovered),
        };
      }
    }
    for (const signal of step.signals) {
      switch (signal) {
        case "BELT_WARNING": playDisruptorChargeSound(); break;
        case "BELT_REVERSED": playBossPulseSound(); break;
        case "PRESS_WARNING": playDroneChargeSound(); break;
        case "VENT_WARNING": playDroneChargeSound(); break;
        case "HOT":
          playEliteChargeSound();
          addFloatingText(language === "es" ? "AL ROJO VIVO" : "RED HOT",
            player.x, player.y - 46, "#fb923c");
          break;
        case "OVERHEAT_BURN":
          addFloatingText(language === "es" ? "SOBRECALOR" : "OVERHEAT",
            player.x, player.y - 46, "#f87171");
          // Heat hurts and hurries, but never lands the final blow.
          if (shieldRef.current > HEAT_BURN_DAMAGE * 4) damagePlayer(HEAT_BURN_DAMAGE);
          break;
        case "HEAT_RELEASED":
          playEnergyOverloadSound();
          break;
        case "TAMED":
          lawsTamedRef.current += 1;
          note(`LAWS/${lawId}`);
          playEnergyOverloadSound();
          touch("GAIN");
          pushShockwave(shockwavesRef.current, player.x, player.y, TAMED_GOLD, 210, 620, 9);
          addFloatingText(WORLD_LAW_TEXT[lawId as Exclude<typeof lawId, "NONE">].tamed[language],
            player.x, player.y - 58, TAMED_GOLD);
          break;
        case "TAME_ENDED": playShieldDeflectSound(); break;
        default: break;
      }
    }
  };

  // --- SWARM ANATOMY (ES-16C) ---
  const recoverDash = (recoveredMs: number) => {
    const dash = propulsionDashRef.current;
    if (dash.cooldownUntilMs <= timeElapsedRef.current) return;
    propulsionDashRef.current = {
      ...dash, cooldownUntilMs: Math.max(dash.activeUntilMs, dash.cooldownUntilMs - recoveredMs),
    };
  };

  /** HYDRO in the Heart: the hit carries on to whoever is next to the victim. */
  const leapToNeighbour = (shot: Projectile, victim: Enemy) => {
    let next: Enemy | null = null;
    let gap = 190;
    for (const enemy of enemiesRef.current) {
      if (enemy === victim || enemy.isDead) continue;
      const distance = Math.hypot(enemy.x - victim.x, enemy.y - victim.y);
      if (distance < gap) { gap = distance; next = enemy; }
    }
    if (!next) return;
    projectilesRef.current.push({
      ...shot, id: `leap-${shot.id}`, x: victim.x, y: victim.y,
      vx: (next.x - victim.x) / (gap || 1) * 11, vy: (next.y - victim.y) / (gap || 1) * 11,
      damage: shot.damage * 0.65, life: 420, maxLife: 420, color: "#38bdf8", secondary: true,
      pierceRemaining: 0, pierceHitIds: [victim.id], isCriticalShot: false, supportShieldRestore: 0,
    });
  };

  /** An impact with no shot to see: burns, twins and beams. */
  const pushSwarmImpact = (kind: string, enemy: { id: string; x: number; y: number }, damage: number, color: string) => {
    if (projectilesRef.current.length >= MAX_PROJECTILES) return;
    projectilesRef.current.push({
      id: `${kind}-${enemy.id}`, x: enemy.x, y: enemy.y, vx: 0.01, vy: 0.01, damage,
      color, size: 1, fromPlayer: true, life: 1, maxLife: 1, instant: true, pushMultiplier: 0, secondary: true,
    });
  };

  /** ES-18A: the rule of the power plant the swarm forms right now. */
  const updatePlant = (delta: number, movedX: number, movedY: number, dashing: boolean) => {
    const plant = plantRef.current;
    const notice = plantNoticesRef.current[0];
    if (notice) {
      notice.ageMs += delta;
      if (notice.ageMs >= PLANT_NOTICE_MS) plantNoticesRef.current.shift();
    }
    const player = playerPosRef.current;
    const step = stepPlant(plant, anatomyRef.current, {
      deltaMs: waveActiveRef.current || bossActiveRef.current ? delta : 0,
      nowMs: timeElapsedRef.current, x: player.x, y: player.y, movedX, movedY, dashing,
      shield: shieldRef.current,
      shieldMax: SHIELD_MAX + (upgradesLevel.hydrogen_deflector || 0) * 15 +
        (activeRunUpgradesRef.current.foton_integrity || 0) * 30,
      enemies: enemiesRef.current, shots: projectilesRef.current, items: resourcesRef.current,
    });
    if (step.lit) {
      plantsToldRef.current.add(step.lit.id);
      note(`PLANTS/${step.lit.id}`);
      plantNoticesRef.current = [{ plant: step.lit, kind: "LIT", ageMs: 0 }];
      anatomyNoticesRef.current = [];
      pushShockwave(shockwavesRef.current, player.x, player.y, step.lit.color, 210, 700, 9);
      playEnergyOverloadSound();
    } else if (!plant.id && !labRef.current?.puzzle && plantNoticesRef.current.length === 0 && anatomyNoticesRef.current.length === 0) {
      // The first time a whole trio is on board, say so once.
      const ready = buildablePlants(new Set(swarmRef.current.map((member) => member.energyId ?? "")))
        .find(({ id }) => !plantsToldRef.current.has(id));
      if (ready && plantsToldRef.current.size < 3) {
        plantsToldRef.current.add(ready.id);
        plantNoticesRef.current = [{ plant: ready, kind: "READY", ageMs: 0 }];
      }
    }
    groundStrikesRef.current.push(...step.strikes);
    for (const { enemy, damage } of step.impacts) pushSwarmImpact("beam", enemy, damage, "#ffb347");
    for (const [index, shot] of step.shots.entries()) {
      if (projectilesRef.current.length >= MAX_PROJECTILES) break;
      projectilesRef.current.push({
        ...shot, id: `ring-${timeElapsedRef.current}-${index}`, color: "#ff9df5", size: 6,
        fromPlayer: true, life: 1_100, maxLife: 1_100, energyId: "MAGNE", affinity: "magnetic", secondary: true,
      });
    }
    for (const flash of step.flashes) {
      pushShockwave(shockwavesRef.current, flash.x, flash.y, "#fff7d6", flash.radius, 320, 5);
    }
    if (step.heal > 0) {
      restoreShield(step.heal);
      addFloatingText(`+${Math.round(step.heal)}`, player.x, player.y - 46, "#67e8f9");
      playEnergyOverloadSound();
    }
    if (step.boosted && !dashing) {
      player.x = Math.max(16, Math.min(WORLD_WIDTH - 16, player.x + movedX * 0.24));
      player.y = Math.max(16, Math.min(WORLD_HEIGHT - 16, player.y + movedY * 0.24));
    }
    if (step.leak > 0) damagePlayer(step.leak);
  };

  // --- LOGBOOK (ES-19F) ---
  /** Writes a finding the first time in the pilot's life. It changes nothing in combat. */
  const note = (id: FindingId): boolean => {
    if (labRef.current) { labNote(id); return false; }
    const finding = noteFinding(logbookRef.current, id, dayKey(new Date()));
    if (!finding) return false;
    runFindingsRef.current.push(finding);
    const { x, y } = playerPosRef.current;
    addFloatingText(language === "es" ? "★ A la bitácora" : "★ To the logbook", x, y - 72, "#fef3c7");
    return true;
  };

  // --- SIGNAL AND VOCATION (ES-19C) ---
  const sendSignal = (x: number, y: number) => {
    if (!loopActiveRef.current || isPausedRef.current || swarmRef.current.length === 0 ||
        isConvergenceChanneling(convergenceRef.current) ||
        !(waveActiveRef.current || bossActiveRef.current)) return;
    const player = playerPosRef.current;
    const answer = giveSignal(signalRef.current, x, y, player,
      swarmRef.current.filter(({ id }) => !isPosted(postsRef.current, id))
        .map((member) => hasTrait(memoryRef.current, member.id, "MESSENGER") ? { ...member, anyCalling: true } : member), {
      mission: waveActiveRef.current ? missionRef.current : null,
      enemies: enemiesRef.current, items: resourcesRef.current,
    });
    if (answer.kind === "RECALL") {
      addFloatingText(language === "es" ? "Volved" : "Come back", player.x, player.y - 52, "#fde68a");
      recallGuards();
    } else if (answer.kind === "NOBODY") {
      const { energies, color } = CALLINGS[answer.calling];
      const list = energies.slice(0, 2).join(language === "es" ? " o " : " or ");
      addFloatingText(language === "es" ? `Aquí hace falta ${list}` : `This needs ${list}`, x, y - 24, color);
      return;
    } else {
      pushShockwave(shockwavesRef.current, signalRef.current.mark!.x, signalRef.current.mark!.y,
        CALLINGS[answer.calling].color, 70, 380, 4);
      for (const id of signalRef.current.crew) deed(id, "SIGNAL");
      signalHintMsRef.current = SIGNAL_NOTICE_MS;
      rememberSignal();
    }
    playCrystalSound();
  };

  /** The keyboard has no pointer: the signal goes to what matters most. */
  const sendSignalFromKeyboard = () => {
    const player = playerPosRef.current;
    const goal = missionRef.current && waveActiveRef.current
      ? projectMissionGoal(missionRef.current, player.x, player.y) : null;
    const foe = enemiesRef.current.filter((enemy) => !enemy.isDead)
      .sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y))[0];
    const aim = lastInputTypeRef.current === "MOUSE_DRAG" || lastInputTypeRef.current === "CLICK_TO_MOVE"
      ? pointerRef.current : goal ?? foe;
    if (aim) sendSignal(aim.x, aim.y);
  };

  const updateSignal = (delta: number) => {
    const signal = signalRef.current;
    if (isConvergenceChanneling(convergenceRef.current) && signal.mark) signal.mark.ageMs = 1e9;
    const step = stepSignal(signal, {
      deltaMs: delta, pilot: playerPosRef.current, members: swarmRef.current,
      enemies: enemiesRef.current, shots: projectilesRef.current, items: resourcesRef.current,
    });
    signalHelpersRef.current = step.helpers;
    groundStrikesRef.current.push(...step.strikes);
    for (const { x, y } of step.stopped) pushShockwave(shockwavesRef.current, x, y, "#bae6fd", 28, 260, 4);
    if (signalHintMsRef.current >= 0) signalHintMsRef.current += delta;
    else if (swarmRef.current.length >= 4 && currentWaveRef.current >= 2 && waveActiveRef.current &&
      !firstNightRef.current && plantNoticesRef.current.length === 0 && anatomyNoticesRef.current.length === 0 &&
      !thirdNoticeRef.current && (missionRef.current?.ageMs ?? 9e9) > 6_000 && !labRef.current && !realmRef.current && !knowsSignal()) {
      signalHintMsRef.current = 0;
    }
  };

  // --- ORBI ON GUARD (ES-22B) ---
  const welcomeBack = (post: OrbiPost) => {
    pushShockwave(shockwavesRef.current, post.x, post.y, "#fef3c7", 70, 360, 4);
    playRecruitSound();
  };
  const recallGuards = () => { for (const post of recallPosts(postsRef.current)) welcomeBack(post); };

  /** Leaves an ORBI at a point, or calls back the one that is there. */
  const postLimit = () => realmPosts(realmRef.current, MAX_POSTS);
  const holdAt = (x: number, y: number) => {
    if (!loopActiveRef.current || isPausedRef.current || firstNightRef.current || isConvergenceChanneling(convergenceRef.current) ||
        !(waveActiveRef.current || bossActiveRef.current)) return;
    if (realmRef.current?.id === "NULA") { singHere(realmRef.current.nula, x, y); return; }
    const answer = holdPoint(postsRef.current, x, y, swarmRef.current, postLimit());
    if (answer.kind === "RETURNED") { welcomeBack(answer.post); return; }
    if (answer.kind !== "PLANTED") {
      addFloatingText(answer.kind === "FULL"
        ? language === "es" ? `Ya hay ${postLimit()} de guardia` : `${postLimit()} are already on guard`
        : language === "es" ? "Necesitas más ORBI contigo" : "You need more ORBI with you", x, y - 26, "#fca5a5");
      return;
    }
    // The press that started it had already marked the point: the guard replaces that order.
    signalRef.current.mark = null;
    signalRef.current.crew = [];
    const { post } = answer, { color } = getCollectibleEnergyDefinition(post.energy);
    learnPosts();
    postNoticeMsRef.current = 0;
    pushShockwave(shockwavesRef.current, post.x, post.y, color, 120, 520, 7);
    addFloatingText(POSTS[post.energy].name[language], post.x, post.y - 62, color);
    playCrystalSound();
    touch("GAIN");
  };

  const updatePosts = (delta: number) => {
    const hold = holdRef.current;
    if (hold && (hold.heldMs += delta) >= HOLD_MS) {
      const at = worldAt(hold.clientX, hold.clientY);
      holdRef.current = null;
      if (at) holdAt(at.x, at.y);
    }
    const guards = postsRef.current, fighting = waveActiveRef.current || bossActiveRef.current;
    if (guards.posts.length > 0 && (!fighting || bossDefeatedSequenceActiveRef.current ||
        isConvergenceChanneling(convergenceRef.current))) recallGuards();
    postNoticeMsRef.current = Math.max(0, postNoticeMsRef.current - delta);
    if (fighting && swarmRef.current.length >= 6 && currentWaveRef.current >= 2 && postNoticeMsRef.current === 0 &&
        !firstNightRef.current && !circuitNoticeRef.current && !anatomyNoticesRef.current[0] && !plantNoticesRef.current[0] &&
        !thirdNoticeRef.current && duoNoticeMsRef.current === 0 && !cargoHoldRef.current.notice &&
        (missionRef.current?.ageMs ?? 9e9) > 9_000 && knowsSignal() && !labRef.current && !realmRef.current && !knowsPosts()) {
      learnPosts();
      postNoticeMsRef.current = POST_NOTICE_MS;
    }
    if (guards.posts.length === 0) { fallenRef.current = []; return; }
    const step = stepPosts(guards, {
      deltaMs: delta, pilot: playerPosRef.current, members: swarmRef.current, foes: enemiesRef.current,
      shots: projectilesRef.current, items: resourcesRef.current, fallen: fallenRef.current,
    });
    fallenRef.current = [];
    for (const { foe, damage, post } of step.impacts) {
      if (!post) labNote("LINE");
      pushSwarmImpact("guard", foe, damage, post ? getCollectibleEnergyDefinition(post.energy).color : "#e0f2fe");
    }
    groundStrikesRef.current.push(...step.strikes);
    if (step.strikes.length > 0) playHeavyImpactSound();
    if (step.shield > 0) restoreShield(step.shield);
    if (step.dash) { recoverDash(9_000); playShieldDeflectSound(); }
    step.back.forEach(welcomeBack);
  };

  // --- LIVING SPACE (ES-23A) ---
  const CARGO_GAS: Readonly<Record<string, Gas>> = { STORM: "CHARGE", FROST: "FROST", EMBER: "FIRE" };
  const updateSpace = (delta: number) => {
    const space = spaceRef.current, pilot = playerPosRef.current, fighting = waveActiveRef.current || bossActiveRef.current;
    for (const burst of cargoHoldRef.current.bursts) {
      const gas = CARGO_GAS[burst.kind];
      if (burst.ageMs === 0 && gas) floodSpace(space, gas, burst.x, burst.y, 100);
    }
    // A guard keeps filling its corner with its own energy.
    if (Math.floor(timeElapsedRef.current / 1_500) !== Math.floor((timeElapsedRef.current - delta) / 1_500)) {
      for (const post of postsRef.current.posts) touchSpace(space, post.energy, post.x, post.y, 1.4);
    }
    const step = stepLivingSpace(space, { deltaMs: delta, pilot, foes: enemiesRef.current });
    dragShots(space, projectilesRef.current, delta);
    for (const { foe, damage, gas } of step.impacts) pushSwarmImpact("space", foe, damage, gas === "FIRE" ? "#ff8a3c" : "#e0f2fe");
    for (const foe of step.chilled) foe.slowTimer = Math.max(foe.slowTimer ?? 0, 180);
    if (step.pilot === "CHARGE") recoverDash(delta * 0.8);
    else if (step.pilot === "MIST" || step.pilot === "FROST") {
      const law = worldLawRef.current;
      if (law.law === "HEAT" && law.heat > 0) law.heat = Math.max(0, law.heat - COOLING * delta / 1_000);
    }
    for (const { mix, x, y, cells } of step.events) {
      const named = spaceNamedRef.current[mix.id] ?? 0;
      spaceNamedRef.current[mix.id] = named + 1;
      if (note(`SPACE/${mix.id}`) || named < 2) addFloatingText(mix.name[language].toUpperCase(), x, y - 40, mix.color);
      playThirdElementSound({ DISCHARGE: "TEMPEST", FREEZE: "SUPERCONDUCTOR", WILDFIRE: "FIRESTORM", BLAST: "FUEL_CELL", SHATTER: "SONIC" }[mix.id]);
      if (mix.id === "FREEZE" || mix.id === "WILDFIRE") continue;
      pushShockwave(shockwavesRef.current, x, y, mix.color, 60 + Math.min(30, cells.length) * 5, 420, 5);
      screenShakeRef.current = Math.max(screenShakeRef.current, 4);
    }
    spaceNoticeMsRef.current = Math.max(0, spaceNoticeMsRef.current - delta);
    if (fighting && spaceNoticeMsRef.current === 0 && visibleCells(space) >= 8 && !firstNightRef.current && !circuitNoticeRef.current &&
        !anatomyNoticesRef.current[0] && !plantNoticesRef.current[0] && !thirdNoticeRef.current && duoNoticeMsRef.current === 0 &&
        postNoticeMsRef.current === 0 && !cargoHoldRef.current.notice && (missionRef.current?.ageMs ?? 9e9) > 9_000 &&
        !labRef.current && !realmRef.current && !knowsSpace()) {
      learnSpace();
      spaceNoticeMsRef.current = SPACE_NOTICE_MS;
    }
  };

  // --- FOOD CHAIN (ES-23B) ---
  const tellFood = (kind: FoodNotice["kind"], share = 0) => {
    const { law } = foodRef.current;
    if (law) foodNoticeRef.current = { kind, law, share, ageMs: 0 };
  };
  const answerFood = (event: FoodEvent) => {
    const food = foodRef.current, tally = foodTallyRef.current;
    if (!food.law) return;
    const { color, guest } = FOODS[food.law];
    if (event.type === "OPEN") {
      tally.open += 1;
      for (let index = 0; index < GUESTS; index += 1) {
        const before = enemiesRef.current.length;
        spawnEnemy(guest);
        const enemy = enemiesRef.current[before];
        if (enemy) seatGuest(food, enemy, index);
      }
      playDroneChargeSound();
      pushShockwave(shockwavesRef.current, food.x, food.y, color, 170, 900, 7);
      if (!knowsFood()) { learnFood(); tellFood("EATING"); }
    } else if (event.type === "CUT") {
      tally.cut += 1;
      playShieldDeflectSound();
      touch("GAIN");
      pushShockwave(shockwavesRef.current, event.x, event.y, color, 90, 420, 6);
      addFloatingText(language === "es" ? "SIN ALIMENTO" : "FOOD CUT", event.x, event.y - 34, color);
      if (event.enemy) {
        // Torn from the table, it comes to its senses empty and slow.
        event.enemy.health *= 0.65;
        event.enemy.slowTimer = Math.max(event.enemy.slowTimer ?? 0, 1_600);
        displace(event.enemy, timeElapsedRef.current);
      }
    } else if (event.type === "FED") {
      tally.fed += 1;
      enemiesRef.current = enemiesRef.current.filter((enemy) => enemy !== event.enemy);
    } else if (event.cut > 0) playEnergyOverloadSound();
  };
  const updateFood = (delta: number, movedX: number, movedY: number, dashing: boolean) => {
    const food = foodRef.current, law = worldLawRef.current, sector = currentWaveRef.current, notice = foodNoticeRef.current;
    if (notice && (notice.ageMs += delta) >= FOOD_NOTICE_MS) foodNoticeRef.current = null;
    if (labRef.current || realmRef.current || scoreAttackActivationRef.current) return;
    if (!waveActiveRef.current || bossActiveRef.current) {
      if (isFeasting(food)) {
        // The sector ended: whoever was still at the table goes away with it.
        enemiesRef.current = enemiesRef.current.filter((enemy) => !enemy.feeding);
        const closed = endFeast(food);
        if (closed) answerFood(closed);
      }
      return;
    }
    if (food.sector !== sector || food.law === null && servesFood(law.law, sector)) {
      const share = hungerOf(food, sector);
      if (share > 0) { tellFood("HUNGRY", share); playVictorySound(); }
      openFoodChain(food, law.law, sector);
    }
    foodTallyRef.current.thin += weighEnemies(food, sector, enemiesRef.current);
    const events = stepFoodChain(food, {
      deltaMs: delta, enemies: enemiesRef.current,
      pilot: { x: playerPosRef.current.x, y: playerPosRef.current.y, movedX, movedY, dashing },
      avoid: [...law.wells, ...law.presses, ...(law.taming.caldera ? [law.taming.caldera] : []),
        ...(missionRef.current?.nodes.filter((node) => !node.done) ?? [])],
    });
    events.forEach(answerFood);
  };

  // --- THE SWARM IS A CIRCUIT (ES-21B) ---
  const updateCircuit = (delta: number) => {
    const circuit = circuitRef.current;
    syncCircuit(circuit, swarmRef.current, activeFormationRef.current);
    stepCircuit(circuit, swarmRef.current, waveActiveRef.current || bossActiveRef.current ? delta : 0);
    const notice = circuitNoticeRef.current;
    if (notice) {
      if ((notice.ageMs += delta) >= CIRCUIT_NOTICE_MS) circuitNoticeRef.current = null;
      return;
    }
    const ready = circuit.wires.find((wire) => wire.charge >= 1);
    if (ready && !firstNightRef.current && !plantNoticesRef.current[0] && !anatomyNoticesRef.current[0] &&
        !thirdNoticeRef.current && (missionRef.current?.ageMs ?? 9e9) > 6_000 && !labRef.current && !realmRef.current && !knowsCircuit()) {
      learnCircuit();
      circuitNoticeRef.current = { wire: { ...ready }, ageMs: 0 };
    }
  };

  // --- THIRD ELEMENT (ES-19B) ---
  const leaveNebula = (from: EnergyReactionId, x: number, y: number) => {
    const third = thirdRef.current;
    const owned = new Set(swarmRef.current.map((member) => member.energyId ?? ""));
    if (!leaveCloud(third, from, x, y, owned) || labRef.current?.puzzle || thirdHintsRef.current >= 2 || thirdFoundRef.current.size > 0 ||
        Object.keys(logbookRef.current.found).filter((id) => id.startsWith("CHAINS/")).length > 2) return;
    const waits = third.clouds[third.clouds.length - 1].waits[0];
    thirdHintsRef.current += 1;
    thirdNoticeRef.current = {
      chain: THIRD_ELEMENTS.find((item) => item.from === from && item.with === waits)!, found: false, ageMs: 0,
    };
  };

  const updateThirdElement = (delta: number) => {
    const notice = thirdNoticeRef.current;
    if (notice && (notice.ageMs += delta) >= THIRD_NOTICE_MS) thirdNoticeRef.current = null;
    const step = stepThirdElement(thirdRef.current, {
      deltaMs: waveActiveRef.current || bossActiveRef.current ? delta : 0, nowMs: timeElapsedRef.current,
      x: playerPosRef.current.x, y: playerPosRef.current.y,
      members: swarmRef.current, enemies: enemiesRef.current, shots: projectilesRef.current,
    });
    for (const { chain, x, y } of step.started) {
      const name = chain.name[language === "es" ? "es" : "en"].toUpperCase();
      thirdFoundRef.current.add(chain.id);
      if (note(`CHAINS/${chain.id}`)) {
        thirdNoticeRef.current = { chain, found: true, ageMs: 0 };
        plantNoticesRef.current = [];
        anatomyNoticesRef.current = [];
      } else addFloatingText(name, x, y - 46, chain.color);
      pushShockwave(shockwavesRef.current, x, y, chain.color, 130, 520, 7);
      screenShakeRef.current = Math.max(screenShakeRef.current, 7);
      playThirdElementSound(chain.from);
    }
    groundStrikesRef.current.push(...step.strikes);
    for (const { enemy, damage } of step.impacts) pushSwarmImpact("beam", enemy, damage, "#fde68a");
    for (const [index, shot] of step.shots.entries()) {
      if (projectilesRef.current.length >= MAX_PROJECTILES) break;
      projectilesRef.current.push({
        ...shot, id: `fan-${timeElapsedRef.current}-${index}`, color: "#fef08a", size: 5,
        fromPlayer: true, life: 900, maxLife: 900, energyId: "FOTON", affinity: "solar", secondary: true,
      });
    }
    if (step.heal > 0) restoreShield(step.heal);
  };

  const lightPlant = (id: PlantId) => {
    const anatomy = anatomyRef.current;
    if (!wirePlant(anatomy, id)) return;
    syncAnatomy(anatomy, swarmRef.current);
    anatomyNoticesRef.current = [];
    setAnatomyPlaces({ ...anatomy.places });
  };

  const updateAnatomy = (delta: number, movedX: number, movedY: number, dashing: boolean) => {
    const anatomy = anatomyRef.current;
    const seated = syncAnatomy(anatomy, swarmRef.current);
    if (seated.length > 0) {
      // A puzzle is about one thing: who sits where is not told over it.
      if (!labRef.current?.puzzle) anatomyNoticesRef.current.push(...seated.map((item) => ({ ...item, ageMs: 0 })));
      setAnatomyPlaces({ ...anatomy.places });
    }
    const notice = anatomyNoticesRef.current[0];
    if (notice) {
      notice.ageMs += delta;
      if (notice.ageMs >= NOTICE_MS) anatomyNoticesRef.current.shift();
    }
    const moved = Math.hypot(movedX, movedY);
    pilotMovingRef.current = moved / (delta / 16.6) > 1.7;
    if (!waveActiveRef.current && !bossActiveRef.current) return;
    const player = playerPosRef.current;
    const step = stepAnatomy(anatomy, {
      deltaMs: delta, nowMs: timeElapsedRef.current, x: player.x, y: player.y, moved, dashing,
      enemies: enemiesRef.current, shots: projectilesRef.current, items: resourcesRef.current,
    });
    groundStrikesRef.current.push(...step.strikes);
    if (step.heal > 0) restoreShield(step.heal);
    if (step.dashRecoveryMs > 0) recoverDash(step.dashRecoveryMs);
    if (step.boosted && !dashing) {
      player.x = Math.max(16, Math.min(WORLD_WIDTH - 16, player.x + movedX * 0.24));
      player.y = Math.max(16, Math.min(WORLD_HEIGHT - 16, player.y + movedY * 0.24));
    }
    for (const { enemy, damage } of step.impacts) pushSwarmImpact("burn", enemy, damage, "#ff7a1f");
    for (const shot of step.ghosts) {
      if (projectilesRef.current.length >= MAX_PROJECTILES) break;
      projectilesRef.current.push({
        ...shot, id: `ghost-${timeElapsedRef.current}`, color: "#c084fc", size: 4.4,
        fromPlayer: true, life: 900, maxLife: 900, energyId: "QUANTUM", affinity: "quantum", secondary: true,
      });
    }
    for (const guard of step.guards) {
      pushShockwave(shockwavesRef.current, guard.x, guard.y, "#e0f2fe", 34, 260, 4);
      playShieldDeflectSound();
    }
  };

  const cycleAnatomy = (place: AnatomyPlace) => {
    const anatomy = anatomyRef.current;
    const energy = nextSeatEnergy(anatomy, place, swarmRef.current);
    if (!energy || !seatEnergy(anatomy, place, energy)) return;
    syncAnatomy(anatomy, swarmRef.current);
    anatomyNoticesRef.current = [{ place, energy, ageMs: 0 }];
    setAnatomyPlaces({ ...anatomy.places });
  };

  // --- PRESAGIO AND CROSSFIRE (ES-16B) ---
  /** Everything about to happen, boss included, in the shared language. */
  const collectOmens = (): Omen[] => {
    const omens: Omen[] = realmRef.current ? realmOmens(realmRef.current, enemiesRef.current) : [];
    for (const enemy of enemiesRef.current) {
      omens.push(...projectEnemyOmens(enemy, playerPosRef.current));
    }
    omens.push(...projectDuoOmens(duoRef.current));
    const boss = bossRef.current;
    if (boss && !boss.isDead && bossActiveRef.current) {
      omens.push(...projectBossOmens({
        attackId: bossCurrentAttackRef.current,
        telegraphMs: bossAttackTelegraphRef.current,
        telegraphTotalMs: BLACKOUT_DEVOURER_CANON.attacks.find(
          (attack) => attack.id === bossCurrentAttackRef.current)?.telegraphDuration ?? 1200,
        angle: bossAttackAngleRef.current, target: bossAttackTargetPosRef.current, boss,
      }));
      omens.push(...blowOmens(duelBlows(boss), boss.id));
    }
    return omens;
  };

  /** The Dash throws aside whoever it crosses: the pilot's own way to displace. */
  const shoveWithDash = (fromX: number, fromY: number, dashId: number) => {
    const { x, y } = playerPosRef.current;
    const travel = Math.hypot(x - fromX, y - fromY);
    if (travel < 1) return;
    const ux = (x - fromX) / travel, uy = (y - fromY) / travel;
    for (const enemy of enemiesRef.current) {
      if (enemy.isDead || enemy.isBoss || enemy.shovedByDash === dashId) continue;
      const push = projectDashShove(enemy, x, y, ux, uy);
      if (!push) continue;
      enemy.shovedByDash = dashId;
      ramHolder(duoRef.current, enemy);
      enemy.x = Math.max(16, Math.min(WORLD_WIDTH - 16, enemy.x + push.x));
      enemy.y = Math.max(16, Math.min(WORLD_HEIGHT - 16, enemy.y + push.y));
      displace(enemy, timeElapsedRef.current);
    }
  };

  /** Hands the victim an ordinary impact: death, loot and score stay in the pipeline. */
  const strikeWithCrossfire = (victim: Enemy, hostileDamage: number) => {
    const now = timeElapsedRef.current;
    victim.crossfireReadyAtMs = now + CROSSFIRE_COOLDOWN_MS;
    victim.crossfireHitAtMs = now;
    crossfireTallyRef.current.hits += 1;
    labNote("CROSSFIRE");
    scoreRef.current += CROSSFIRE_SCORE;
    combatResonanceRef.current = {
      ...combatResonanceRef.current,
      resonance: Math.min(100, combatResonanceRef.current.resonance + CROSSFIRE_RESONANCE),
    };
    addFloatingText(language === "es" ? "FUEGO CRUZADO" : "CROSSFIRE", victim.x, victim.y - victim.size - 16, TAMED_GOLD);
    pushShockwave(shockwavesRef.current, victim.x, victim.y, TAMED_GOLD, 62, 300, 6);
    return {
      id: `crossfire-${victim.id}`, x: victim.x, y: victim.y, vx: 0.01, vy: 0.01,
      damage: projectCrossfireDamage(victim, hostileDamage), color: TAMED_GOLD, size: 1,
      fromPlayer: true, life: 1, maxLife: 1, pushMultiplier: 0, crossfire: true,
    };
  };

  /** Enemy shots, charges and boss attacks also hurt whoever the pilot displaced. */
  const resolveCrossfire = () => {
    const now = timeElapsedRef.current;
    const victims = enemiesRef.current.filter((enemy) => isDisplaced(enemy, now));
    if (victims.length === 0) return;
    for (const shot of projectilesRef.current) {
      if (shot.fromPlayer || shot.life <= 0) continue;
      const victim = victims.find((enemy) => enemy.id !== shot.sourceEnemyId &&
        canCatchCrossfire(enemy, now) &&
        Math.hypot(enemy.x - shot.x, enemy.y - shot.y) < enemy.size + shot.size + 3);
      if (!victim) continue;
      // The hostile shot itself becomes the impact, so budgets never grow.
      Object.assign(shot, strikeWithCrossfire(victim, shot.damage), {
        id: shot.id, slagSpearDistanceRemaining: undefined, seraphMeteorCurveDirection: undefined,
      });
    }
    const room = () => projectilesRef.current.length < MAX_PROJECTILES;
    for (const attacker of enemiesRef.current) {
      if (attacker.isDead || attacker.isBoss || !isRushing(attacker)) continue;
      for (const victim of victims) {
        if (victim === attacker || !room() || !canCatchCrossfire(victim, now) ||
            Math.hypot(victim.x - attacker.x, victim.y - attacker.y) > victim.size + attacker.size + 6) continue;
        projectilesRef.current.push(strikeWithCrossfire(victim, 15));
      }
    }
    if (!bossActiveRef.current) return;
    for (const omen of collectOmens()) {
      if (!omen.active || omen.soft || omen.shape === "SHELTER") continue;
      for (const victim of victims) {
        if (!room() || !canCatchCrossfire(victim, now) ||
            !isInsideOmen(omen, victim.x, victim.y, victim.size)) continue;
        projectilesRef.current.push(strikeWithCrossfire(victim, 18));
      }
    }
  };

  /** Presses, vents and heat rings land through the normal impact pipeline. */
  const resolveGroundStrikes = () => {
    const strikes = groundStrikesRef.current;
    if (strikes.length === 0) return;
    const player = playerPosRef.current;
    for (const strike of strikes) {
      const own = strike.kind === "ANATOMY";
      const heat = strike.kind === "HEAT_RING" || strike.kind === "GAIA_BLOOM" ||
        strike.kind === "MISSION_PULSE" || strike.kind === "WELL_BURST";
      const color = own ? "#f0abfc" : strike.kind === "PRESS" ? "#fbbf24" : strike.kind === "MISSION_PULSE" ? "#fde68a"
        : strike.kind === "WELL_BURST" ? TAMED_GOLD
        : strike.kind === "GAIA_BLOOM" ? "#a3e635" : strike.kind === "SPLASH" ? "#8fe0ff" : strike.kind === "SPORE" ? "#c7ff52" : "#ff7a1f";
      pushShockwave(shockwavesRef.current, strike.x, strike.y, color,
        strike.halfWidth * (heat ? 1 : 1.5), heat ? 480 : 380, heat ? 14 : 8);
      // The swarm's own bursts are frequent: they glow, but never shake the camera.
      const near = !own && Math.hypot(strike.x - player.x, strike.y - player.y) < 420;
      if (near) {
        touch("IMPACT");
        screenShakeRef.current = Math.max(screenShakeRef.current, heat ? 7 : 9);
        if (strike.kind === "PRESS") playHeavyImpactSound();
        if (strike.kind === "VENT") playBossShardsSound();
      }
      triggerExplosion(particlesRef.current,
        getQualityConfig(stats.qualityPreset).maxParticles,
        ParticleType.ENEMY_DESTROYED, strike.x, strike.y, color,
        near ? (heat ? 26 : 16) : 6, heat ? 4.2 : 3);
      let hits = 0;
      for (const enemy of enemiesRef.current) {
        if (enemy.isDead || hits >= 16 || strike.damage + strike.healthShare <= 0 ||
            projectilesRef.current.length >= MAX_PROJECTILES) continue;
        if (!isInsideStrike(strike, enemy.x, enemy.y, enemy.size)) continue;
        hits += 1;
        const dx = enemy.x - strike.x;
        const dy = enemy.y - strike.y;
        const distance = Math.hypot(dx, dy) || 1;
        projectilesRef.current.push({
          id: `ground-${strike.kind}-${enemy.id}`,
          x: enemy.x, y: enemy.y, vx: dx / distance, vy: dy / distance,
          damage: enemy.isBoss ? strike.damage
            : strike.damage + enemy.maxHealth * strike.healthShare,
          color, size: 1, fromPlayer: true, life: 1, maxLife: 1,
          pushMultiplier: heat ? 4 : 1, secondary: own,
        });
      }
      if (strike.playerDamage > 0 && isInsideStrike(strike, player.x, player.y, 14)) {
        damagePlayer(strike.playerDamage);
      }
    }
    strikes.length = 0;
  };

  /** DELTA pushes the nearby crowd away with a periodic orbital pulse. */
  const updateFormationRepel = () => {
    if (FORMATION_VERBS[activeFormationRef.current] !== "REPEL") return;
    const now = timeElapsedRef.current;
    if (now < repelReadyAtMsRef.current) return;
    const { x, y } = playerPosRef.current;
    let touched = false;
    for (const enemy of enemiesRef.current) {
      if (enemy.isDead || enemy.isBoss) continue;
      const dx = enemy.x - x;
      const dy = enemy.y - y;
      const distance = Math.hypot(dx, dy) || 1;
      if (distance > REPEL_RADIUS + enemy.size) continue;
      touched = true;
      const force = REPEL_FORCE * (1.25 - distance / (REPEL_RADIUS * 2));
      enemy.x = Math.max(16, Math.min(WORLD_WIDTH - 16, enemy.x + (dx / distance) * force));
      enemy.y = Math.max(16, Math.min(WORLD_HEIGHT - 16, enemy.y + (dy / distance) * force));
      displace(enemy, now);
      // Never lethal here: kills always go through the impact pipeline.
      enemy.health = Math.max(1, enemy.health - REPEL_DAMAGE);
      enemy.flashTicks = 4;
    }
    if (!touched) return;
    repelReadyAtMsRef.current = now + REPEL_INTERVAL_MS;
    pushShockwave(shockwavesRef.current, x, y, "#a78bfa", REPEL_RADIUS, 420, 6);
    playDisruptorPulseSound();
  };

  /**
   * The last one or two hostiles close in instead of circling out of range.
   * Infinite sectors end when the field is clear, and hunting a lone native
   * across the map was the least fun way to finish one.
   */
  const updateStragglers = (delta: number, enemyBudget: number) => {
    const pending = !waveActiveRef.current || bossActiveRef.current ||
      waveBudgetSpawnedRef.current < enemyBudget ||
      countLivingEnemies(enemiesRef.current) > 2;
    stragglerMsRef.current = pending ? 0 : stragglerMsRef.current + delta;
    if (stragglerMsRef.current < STRAGGLER_GRACE_MS) return;
    for (const enemy of enemiesRef.current) {
      if (enemy.isDead || enemy.isBoss) continue;
      const dx = playerPosRef.current.x - enemy.x;
      const dy = playerPosRef.current.y - enemy.y;
      const distance = Math.hypot(dx, dy) || 1;
      if (distance < 210) continue;
      const step = 1.5 * (delta / 16.6);
      enemy.x += (dx / distance) * step;
      enemy.y += (dy / distance) * step;
    }
  };

  const presentEnergyReaction = (
    energyReaction: NonNullable<ReturnType<typeof resolveEnergyReaction>>,
    x: number,
    y: number,
  ) => {
    leaveNebula(energyReaction.id, x, y);
    note(`REACTIONS/${energyReaction.id}`);
    const first = !discoveredReactionsRef.current.has(energyReaction.id);
    discoveredReactionsRef.current.add(energyReaction.id);
    const label = energyReaction.name[language === "es" ? "es" : "en"];
    pushShockwave(shockwavesRef.current, x, y, energyReaction.color,
      Math.max(46, energyReaction.radius), 460, first ? 8 : 5);
    triggerExplosion(
      particlesRef.current,
      getQualityConfig(stats.qualityPreset).maxParticles,
      ParticleType.FUSION, x, y, energyReaction.color, first ? 22 : 12, 2.6);
    addFloatingText(first ? `${label}!` : label, x, y - 30, energyReaction.color);
    playEnergyReactionSound(energyReaction.id);
    screenShakeRef.current = Math.max(screenShakeRef.current, first ? 10 : 5);
    if (first) {
      postDialogue("SYSTEM", language === "es"
        ? `Reacción descubierta: ${label} (${energyReaction.pair.join(" + ")}).`
        : `Reaction discovered: ${label} (${energyReaction.pair.join(" + ")}).`);
    }
  };

  // --- SPAWN SPLITTED ENEMY PARTS ---
  const spawnMinionSplit = (x: number, y: number, size: number) => {
    if (enemiesRef.current.length >= MAX_ENEMIES) return;
    const combatPressure = getCurrentCombatPressure();
    const mutatorEffects = getCurrentMutatorEffects();
    const splitHealthMultiplier =
      combatPressure.sourceMode === "INFINITE"
        ? combatPressure.enemyHealthMultiplier
        : 1;
    const splitSpeedMultiplier =
      combatPressure.sourceMode === "INFINITE"
        ? combatPressure.enemyMovementSpeedMultiplier *
          mutatorEffects.enemySpeedMultiplier
        : 1;
    const minion: Enemy = {
      id: Math.random().toString(),
      type: EnemyType.CRAWLER,
      x,
      y,
      vx: 0,
      vy: 0,
      health: 12 * splitHealthMultiplier,
      maxHealth: 12 * splitHealthMultiplier,
      speed: 1.1 * splitSpeedMultiplier,
      size,
      color: "#22c55e",
      shootCooldown: 120,
      pulseCooldown: 0,
      contactDamageCooldown: 0,
      isDead: false,
      isBoss: false,
      flashTicks: 0
    };
    enemiesRef.current.push(minion);

    if (collisionEnemyIndexRef.current) {
      insertSpatialIndexEntry(
        collisionEnemyIndexRef.current,
        minion,
        enemiesRef.current.length - 1,
        minion.x,
        minion.y,
        minion.size,
      );
    }
  };

  const spawnSplitterMinions = (enemy: Enemy) => {
    const minionSize = enemy.size * 0.7;
    spawnMinionSplit(
      enemy.x - 10,
      enemy.y,
      minionSize,
    );
    spawnMinionSplit(
      enemy.x + 10,
      enemy.y,
      minionSize,
    );

    const signatureBehavior =
      enemySignatureBehaviorCacheRef.current.get(enemy);
    if (signatureBehavior.splitterExtraMinions < 1) {
      return;
    }

    const descriptor = getCurrentRuntimeDescriptor();
    const livingEnemyCount =
      countLivingEnemies(
        enemiesRef.current,
      );
    const effectiveEnemyCap = Math.min(
      MAX_ENEMIES,
      descriptor.spawn.maxConcurrentEnemies,
    );

    if (livingEnemyCount < effectiveEnemyCap) {
      spawnMinionSplit(
        enemy.x,
        enemy.y + 10,
        minionSize,
      );
    }
  };

  // --- DAMAGE PLAYER FROM BOSS SPECIFIC TELEMETRY ---
  const damagePlayerFromBoss = (dmg: number, attackType: string) => {
    if (invincibilityTimerRef.current > 0) return;

    const rematch = isActiveBossRematch();
    if (
      !rematch &&
      bossAttacksHitByTypeRef.current &&
      bossAttacksHitByTypeRef.current[attackType] !== undefined
    ) {
      bossAttacksHitByTypeRef.current[attackType]++;
    }

    const damageMultiplier =
      rematch
        ? (bossRef.current?.milestoneDamageMultiplier ?? 1)
        : BOSS_FEROCITY;
    dmg *= contractDamage(bossContractRef.current, attackType);
    damagePlayer(dmg * damageMultiplier);
  };

  /** Only for pilots who never got past sector 3; Score Attack stays equal for all. */
  const newcomerMercy = () => scoreAttackActivationRef.current ||
      runtimeProgressionRef.current.mode === "INFINITE" ? 1
      : projectNewcomerDamage(statsRef.current?.bestWave ?? 4, currentWaveRef.current);

  /** ES-18A: a star of the Star Cell takes a whole blow and goes out. */
  const starTakesBlow = () => {
    const nova = plantOnBlow(plantRef.current, playerPosRef.current.x, playerPosRef.current.y);
    if (!nova) return false;
    groundStrikesRef.current.push(nova);
    invincibilityTimerRef.current = 620;
    playShieldDeflectSound();
    return true;
  };

  /** ES-18B: what a Perfect Shift leaves behind. */
  const gainBreath = () => {
    earnBreath(breathRef.current);
    chargeAll(circuitRef.current);
    setBreathCharges(breathRef.current.charges);
    addFloatingText(language === "es" ? "+1 RESPIRO" : "+1 BREATH",
      playerPosRef.current.x, playerPosRef.current.y - 62, "#c7d2fe");
  };

  // --- DAMAGE PLAYER CORE ENGINE ---
  const damagePlayer = (dmg: number) => {
    if (invincibilityTimerRef.current > 0) return;

    if (isPerfectShift(timeElapsedRef.current, lastFormationChangeMsRef.current)) {
      const { x, y } = playerPosRef.current;
      lastFormationChangeMsRef.current = null;
      invincibilityTimerRef.current = PERFECT_SHIFT_GRACE_MS;
      labNote("PERFECT");
      slowMotionMsRef.current = 420;
      gainBreath();
      combatResonanceRef.current = {
        ...combatResonanceRef.current,
        resonance: Math.min(100,
          combatResonanceRef.current.resonance + PERFECT_SHIFT_RESONANCE),
      };
      pushShockwave(shockwavesRef.current, x, y, "#fef08a", 190, 620, 9);
      playCriticalHitSound();
      addFloatingText(language === "es" ? "CAMBIO PERFECTO" : "PERFECT SHIFT",
        x, y - 44, "#fef08a");
      return;
    }

    // Apply shield reduction adjusted for active formation defense multipliers
    const defenseMod = FORMATIONS[activeFormationRef.current].shieldMod; // e.g. +0.25 (which means -25% damage taken)
    const multiplier = Math.max(0.4, 1.0 - defenseMod);
    const gaiaDefenseMultiplier = gaiaMemberRef.current
      ? getGaiaCombatScale(
          gaiaMemberRef.current.level,
        ).incomingDamageMultiplier
      : 1;
    if (starTakesBlow()) return;
    const halo = absorbHaloBlow(anatomyRef.current,
      dmg * multiplier * gaiaDefenseMultiplier * newcomerMercy() * (universeNow()?.law.hurt ?? 1),
      playerPosRef.current.x, playerPosRef.current.y);
    if (halo.nova) groundStrikesRef.current.push(halo.nova);
    if (halo.dashRecoveryMs > 0) recoverDash(halo.dashRecoveryMs);
    if (halo.damage <= 0) {
      // The Halo took the whole blow: nothing breaks, nothing shakes.
      const { x, y } = playerPosRef.current;
      invincibilityTimerRef.current = halo.phased ? 620 : 260;
      pushShockwave(shockwavesRef.current, x, y, halo.phased ? "#c4b5fd" : "#67e8f9", 74, 360, 5);
      playShieldDeflectSound();
      if (halo.phased) addFloatingText(language === "es" ? "FASE" : "PHASED", x, y - 40, "#c4b5fd");
      return;
    }
    const finalDamage = halo.damage;

    combatResonanceRef.current = applyCombatResonanceDamageBreak(
      combatResonanceRef.current,
    );
    shieldRef.current = Math.max(labRef.current ? LAB_SHIELD_FLOOR : 0, shieldRef.current - finalDamage);
    voyageRef.current.hurtBy = blamedRef.current;
    voyageRef.current.blows += 1;
    blamedRef.current = null;
    missionHitRef.current = true;
    setShield(shieldRef.current);

    if (
      bossActiveRef.current &&
      !isActiveBossRematch()
    ) {
      bossDamageTakenRef.current += finalDamage;
    }

    // Apply Screen shake
    screenShakeRef.current = 12;

    playDamageSound();
    touch("HIT");

    // Spawn warning rings
    triggerExplosion(
      particlesRef.current,
      getQualityConfig(stats.qualityPreset).maxParticles,
      ParticleType.PLAYER_DAMAGE,
      playerPosRef.current.x,
      playerPosRef.current.y,
      "#ef4444",
      15
    );

    // Trigger invincibility cooldown frames
    invincibilityTimerRef.current = PLAYER_HIT_COOLDOWN;
    playerFlashRef.current = 60; // flash frames

    postDialogue("COMPANION", COMPANION.hit());

    // Check Core Collapse GameOver
    if (shieldRef.current <= 0) {
      triggerGameOver(false);
    }
  };

  // --- RENDER TACTICAL RADAR MINIMAP OVERLAY ---
  const drawTacticalMinimap = (ctx: CanvasRenderingContext2D, mode: "FULL" | "COMPACT" | "OFF") => {
    const cam = cameraStateRef.current;
    
    // Position minimap in the top right corner of the actual viewport
    const pad = 12;
    const size = radarSize(mode, viewportProfile.touchControlsRecommended);
    const rx = cam.viewportWidth - size - pad;
    const ry = pad + hudTop;

    ctx.save();
    
    // Draw high-tech outer frame & backplate
    ctx.fillStyle = "rgba(10, 15, 30, 0.75)";
    ctx.strokeStyle = "rgba(6, 182, 212, 0.4)";
    ctx.lineWidth = 1.5;
    
    if (mode === "COMPACT") {
      // circular radar styling
      ctx.beginPath();
      ctx.arc(rx + size / 2, ry + size / 2, size / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Draw grid circular rings
      ctx.strokeStyle = "rgba(6, 182, 212, 0.15)";
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.arc(rx + size / 2, ry + size / 2, size / 3, 0, Math.PI * 2);
      ctx.arc(rx + size / 2, ry + size / 2, size / 6, 0, Math.PI * 2);
      ctx.stroke();

      // Analog sweep line animation effect
      const sweepAngle = (timeElapsedRef.current * 0.002) % (Math.PI * 2);
      ctx.strokeStyle = "rgba(6, 182, 212, 0.25)";
      ctx.beginPath();
      ctx.moveTo(rx + size / 2, ry + size / 2);
      ctx.lineTo(
        rx + size / 2 + Math.cos(sweepAngle) * (size / 2),
        ry + size / 2 + Math.sin(sweepAngle) * (size / 2)
      );
      ctx.stroke();

      // Compact radar: local coordinates centered on the player (Foton)
      // Radius representing 320 world units
      const radiusWorld = 320;
      const radiusWorldSquared =
        radiusWorld * radiusWorld;
      const scale = (size / 2) / radiusWorld;
      const px = playerPosRef.current.x;
      const py = playerPosRef.current.y;
      const cx = rx + size / 2;
      const cy = ry + size / 2;

      // Draw player center
      ctx.fillStyle = "#22d3ee"; // cian
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fill();

      const goal = missionRef.current && waveActiveRef.current
        ? projectMissionGoal(missionRef.current, px, py) : null;
      if (goal) {
        const reach = Math.min(size / 2 - 6, Math.hypot(goal.x - px, goal.y - py) * scale);
        const bearing = Math.atan2(goal.y - py, goal.x - px);
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.arc(cx + Math.cos(bearing) * reach, cy + Math.sin(bearing) * reach,
          3.4 + Math.sin(timeElapsedRef.current * 0.008), 0, Math.PI * 2);
        ctx.fill();
      }

      const food = foodRef.current;
      if (isFeasting(food) && food.law) {
        const reach = Math.min(size / 2 - 6, Math.hypot(food.x - px, food.y - py) * scale), bearing = Math.atan2(food.y - py, food.x - px);
        ctx.fillStyle = FOODS[food.law].color;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(bearing) * reach, cy + Math.sin(bearing) * reach, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw allies Orbi followers
      ctx.fillStyle = "#10b981"; // green
      swarmRef.current.forEach((m) => {
        const dx = m.x - px;
        const dy = m.y - py;
        const distanceSquared = dx * dx + dy * dy;
        if (distanceSquared < radiusWorldSquared) {
          ctx.beginPath();
          ctx.arc(cx + dx * scale, cy + dy * scale, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Draw enemies with distinctive types
      enemiesRef.current.forEach((e) => {
        const dx = e.x - px;
        const dy = e.y - py;
        const distanceSquared = dx * dx + dy * dy;
        if (distanceSquared < radiusWorldSquared) {
          ctx.beginPath();
          if (e.isBoss) {
            // Big pulsating boss icon
            const pulse = 3.5 + Math.sin(timeElapsedRef.current * 0.08) * 1.5;
            ctx.fillStyle = "#ec4899"; // pink/magenta boss
            ctx.arc(cx + dx * scale, cy + dy * scale, pulse, 0, Math.PI * 2);
          } else if (e.type === EnemyType.DISRUPTOR) {
            ctx.fillStyle = "#06b6d4"; // cyan disruptor
            ctx.arc(cx + dx * scale, cy + dy * scale, 3, 0, Math.PI * 2);
          } else if (e.type === EnemyType.BLACKOUT_ELITE) {
            ctx.fillStyle = "#f43f5e"; // rose elite
            ctx.arc(cx + dx * scale, cy + dy * scale, 2.5, 0, Math.PI * 2);
          } else {
            ctx.fillStyle = "#ef4444"; // red default
            ctx.arc(cx + dx * scale, cy + dy * scale, 1.8, 0, Math.PI * 2);
          }
          ctx.fill();
        }
      });

      // Draw cores / pickups
      resourcesRef.current.forEach((res) => {
        if (res.consumed || res.size <= 0) return;
        const dx = res.x - px;
        const dy = res.y - py;
        const distanceSquared = dx * dx + dy * dy;
        if (distanceSquared < radiusWorldSquared) {
          ctx.beginPath();
          let color = "#eab308"; // yellow quantum
          if (res.orbiAffinity === "solar") color = "#f97316"; // orange solar
          else if (res.orbiAffinity === "hydro") color = "#3b82f6"; // blue hydro
          ctx.fillStyle = color;
          ctx.arc(cx + dx * scale, cy + dy * scale, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    } else {
      // FULL mode: square frame representing the complete 1600x960 battlefield
      ctx.beginPath();
      ctx.roundRect(rx, ry, size, size, 6);
      ctx.fill();
      ctx.stroke();

      // Scale factors for full map
      const scaleX = size / WORLD_WIDTH;
      const scaleY = size / WORLD_HEIGHT;

      // Draw faint boundary lines
      ctx.strokeStyle = "rgba(6, 182, 212, 0.08)";
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(rx + size / 2, ry);
      ctx.lineTo(rx + size / 2, ry + size);
      ctx.moveTo(rx, ry + size / 2);
      ctx.lineTo(rx + size, ry + size / 2);
      ctx.stroke();

      // Draw planets
      ctx.fillStyle = "rgba(100, 116, 139, 0.4)";
      const bgPlanets = (backgroundRenderer as any).planets || [];
      bgPlanets.forEach((p: any) => {
        ctx.beginPath();
        ctx.arc(rx + p.x * scaleX, ry + p.y * scaleY, p.size * 0.12, 0, Math.PI * 2);
        ctx.fill();
      });

      // Draw allies Orbi followers
      ctx.fillStyle = "#10b981"; // green
      swarmRef.current.forEach((m) => {
        ctx.beginPath();
        ctx.arc(rx + m.x * scaleX, ry + m.y * scaleY, 1.2, 0, Math.PI * 2);
        ctx.fill();
      });

      // Draw enemies
      enemiesRef.current.forEach((e) => {
        // ES-28A: in the dark of NULA only whoever is moving towards a sound can be placed.
        if (e.ear && e.ear.mind !== "HUNT") return;
        ctx.beginPath();
        if (e.isBoss) {
          const pulse = 4 + Math.sin(timeElapsedRef.current * 0.08) * 2;
          ctx.fillStyle = "#ec4899";
          ctx.arc(rx + e.x * scaleX, ry + e.y * scaleY, pulse, 0, Math.PI * 2);
        } else if (e.type === EnemyType.DISRUPTOR) {
          ctx.fillStyle = "#06b6d4";
          ctx.arc(rx + e.x * scaleX, ry + e.y * scaleY, 3, 0, Math.PI * 2);
        } else if (e.type === EnemyType.BLACKOUT_ELITE) {
          ctx.fillStyle = "#f43f5e";
          ctx.arc(rx + e.x * scaleX, ry + e.y * scaleY, 2.5, 0, Math.PI * 2);
        } else {
          ctx.fillStyle = "#ef4444";
          ctx.arc(rx + e.x * scaleX, ry + e.y * scaleY, 1.8, 0, Math.PI * 2);
        }
        ctx.fill();
      });

      // Draw cores / pickups
      resourcesRef.current.forEach((res) => {
        if (res.consumed || res.size <= 0) return;
        ctx.beginPath();
        let color = "#eab308";
        if (res.orbiAffinity === "solar") color = "#f97316";
        else if (res.orbiAffinity === "hydro") color = "#3b82f6";
        ctx.fillStyle = color;
        ctx.arc(rx + res.x * scaleX, ry + res.y * scaleY, 1.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // Draw camera viewport boundaries
      ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
      ctx.lineWidth = 0.8;
      ctx.strokeRect(
        rx + cam.cameraX * scaleX,
        ry + cam.cameraY * scaleY,
        (cam.viewportWidth / cam.zoom) * scaleX,
        (cam.viewportHeight / cam.zoom) * scaleY
      );

      // Draw player (Foton)
      ctx.fillStyle = "#22d3ee"; // cian
      ctx.beginPath();
      ctx.arc(rx + playerPosRef.current.x * scaleX, ry + playerPosRef.current.y * scaleY, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Add high-tech text indicator
    ctx.fillStyle = "rgba(6, 182, 212, 0.65)";
    ctx.font = `700 7px ${COMBAT_FONT}`;
    ctx.textAlign = "left";
    if (mode === "FULL") ctx.fillText("RADAR", rx + 5, ry + size - 5);

    ctx.restore();
  };

  // --- RENDER CURRENT GAME SCENE DIRECTLY INTO CANVAS ---
  /** ES-17C: a picture that fails costs one frame, never the whole run. */
  const renderCanvasScene = () => {
    try {
      paintCanvasScene();
    } catch (error) {
      if (import.meta.env.MODE === "sim") throw error;
      const ctx = canvasRef.current?.getContext("2d");
      for (let level = 0; ctx && level < 32; level += 1) ctx.restore();
      if (paintFailureRef.current === String(error)) return;
      paintFailureRef.current = String(error);
      console.error("ORBI frame skipped", error);
    }
  };

  const paintCanvasScene = () => {
    if (import.meta.env.MODE === "sim" &&
        (window as unknown as { __ORBI_SIM_SKIP_RENDER__?: boolean }).__ORBI_SIM_SKIP_RENDER__) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    setSoftGlow(ctx, stats.qualityPreset !== "ULTRA");

    // C13: genuine DEV-only READ-ONLY browser targeting evidence. Reading the
    // current authenticated owner, actual world geometry and camera never
    // admits a boss, sets HP, fires shots or modifies a simulation reference.
    const qaOwner = architectEngineIdentityOwnerRef.current;
    const qaGuard = architectQaGuardRef.current;
    const qaBoss = architectQaBossRef.current;
    const qaGeom = architectQaCardinalsRef.current;
    if (import.meta.env.DEV && qaOwner && qaGuard && qaBoss && qaGeom &&
        qaGeom.boss === qaBoss && qaGeom.guard === qaGuard &&
        qaOwner.isCurrent(qaGuard, qaBoss, bossRef.current, enemiesRef.current)) {
      const cam = cameraStateRef.current;
      canvas.dataset.architectQaReadout = JSON.stringify({
        boss: {x:qaBoss.x,y:qaBoss.y,health:qaBoss.health,maxHealth:qaBoss.maxHealth},
        anchors:qaGeom.anchors.map(a=>({id:a.id,x:a.x,y:a.y,
          radius:a.radius,health:a.health,maxHealth:a.maxHealth})),
        foton: {x:playerPosRef.current.x,y:playerPosRef.current.y},
        shotActive: architectQaShotRef.current !== null,
        lastQaPointerType: architectQaLastPointerTypeRef.current,
        camera: {x:cam.cameraX,y:cam.cameraY,zoom:cam.zoom,
          width:cam.viewportWidth,height:cam.viewportHeight},
      });
    } else {
      delete canvas.dataset.architectQaReadout;
    }

    // UX02: actual backing store and camera share one logical viewport.
    // Equal world-units-per-pixel on both axes prevents stretched geometry.
    const backingScaleX = canvas.width / panoramicViewport.width;
    const backingScaleY = canvas.height / panoramicViewport.height;
    ctx.setTransform(backingScaleX, 0, 0, backingScaleY, 0, 0);
    setFigures(projectFigures(Math.min(panoramicViewport.width, panoramicViewport.height), viewportProfile.touchControlsRecommended));

    // UX15-C1: first opt-in playable ASTERIA environment. The authentic
    // live ENERGY GLB, 30-ORBI formation, enemies, loot, attacks and legacy
    // camera are drawn on top by the unchanged combat renderer below.
    // We deliberately keep physics in the 1600x960 arena until the real
    // origin-rebase/camera integration is certified in UX15-C2/D.
    const asteriaCombatVisualActive = worldRouteRunActiveRef.current;
    const backdropCamera = cameraStateRef.current;
    const backdropView: BackdropView = {
      panX: backdropCamera.cameraX /
        Math.max(1, WORLD_WIDTH - backdropCamera.viewportWidth / backdropCamera.zoom),
      panY: backdropCamera.cameraY /
        Math.max(1, WORLD_HEIGHT - backdropCamera.viewportHeight / backdropCamera.zoom),
      time: timeElapsedRef.current,
    };
    // ES-24B: held upright there is one sky that never ends, whatever the world.
    const cosmos = realmRef.current ? null : universeNow();
    const climbedSky = tallView && isTallWorld() && !realmRef.current && drawAscentSky(ctx, ascentPlace(), {
      width: panoramicViewport.width, height: panoramicViewport.height, panX: Math.max(0, Math.min(1, backdropView.panX)),
      climbed: ascentRef.current.climbed, pace: ascentRef.current.pace, time: timeElapsedRef.current,
      danger: bossActiveRef.current, lite: stats.qualityPreset === "LOW", planets: true,
      thumbs: viewportProfile.touchControlsRecommended ? TALL_THUMBS : 0,
    }) || (cosmos !== null && drawUniverseSky(ctx, cosmos, panoramicViewport.width, panoramicViewport.height, backdropView, stats.qualityPreset === "LOW"));
    if (cosmos && climbedSky) gradeUniverse(ctx, cosmos, panoramicViewport.width, panoramicViewport.height);
    if (asteriaCombatVisualActive) {
      const backdropFrame = projectBackdropFrame(panoramicViewport.width, panoramicViewport.height);
      ctx.save();
      ctx.translate(backdropFrame.x, backdropFrame.y);
      ctx.scale(backdropFrame.scale, backdropFrame.scale);
      const ferrumActive=isFerrum(worldRouteRunActiveRef.current,worldRouteThemeRef.current);
      const pyraActive=isPyra(worldRouteRunActiveRef.current,worldRouteThemeRef.current);
      if(pyraActive){
        if(!climbedSky)drawPyraWorld(ctx,projectRouteDistance(asteriaLiveCursorRef.current),
          backdropFrame.width,asteriaLiveCursorRef.current.segmentOrdinal,backdropView);
        canvas.dataset.ux15Visual="pyra-magma-canvas";
        const pyraScene=pyraSceneAt(asteriaLiveCursorRef.current.segmentOrdinal);
        canvas.dataset.ux15Scene=pyraScene;
        canvas.dataset.pyraLandmark=PYRA_LANDMARK_IDENTITIES[pyraScene];
        canvas.dataset.ux15World=PYRA_WORLD_ID;
      }else if(ferrumActive){
        if(!climbedSky)drawFerrumWorld(ctx,projectRouteDistance(asteriaLiveCursorRef.current),
          backdropFrame.width,asteriaLiveCursorRef.current.segmentOrdinal,backdropView);
        canvas.dataset.ux15Visual="ferrum-industrial-canvas";
        canvas.dataset.ux15Scene=ferrumSceneAt(asteriaLiveCursorRef.current.segmentOrdinal);
        canvas.dataset.ux15World=FERRUM_WORLD_ID;
      }else{
        const asteriaPremiumReady = climbedSky || drawAsteriaPremiumWorld(
          ctx, asteriaLiveCursorRef.current, backdropFrame.width, false);
        if (asteriaPremiumReady && !climbedSky) {
          drawAsteriaAtmosphere(ctx, backdropFrame.width, backdropView);
        }
        if (!asteriaPremiumReady) {
          // The drawn stand-in is only for a panorama that never came.
          if (isAsteriaPremiumArriving(asteriaLiveCursorRef.current)) {
            drawQuietStars(ctx, backdropFrame.width, backdropView, "#0b1c33");
          } else drawWorldRouteQaScene(ctx, asteriaLiveCursorRef.current,
            { manualX: 0, y: 240 }, backdropFrame.width, false);
        }
        canvas.dataset.ux15Visual = asteriaPremiumReady ? "premium-webp" : "fallback-canvas";
        canvas.dataset.ux15Scene=getAsteriaPremiumScene(
          asteriaLiveCursorRef.current.segmentOrdinal).kind;
        canvas.dataset.ux15World="ASTERIA_ORBITAL";
      }
      ctx.restore();
      canvas.dataset.ux15RouteDistance = String(
        Math.floor(projectRouteDistance(asteriaLiveCursorRef.current)));
      canvas.dataset.ux15Segment = String(asteriaLiveCursorRef.current.segmentOrdinal);
      canvas.dataset.ux15LiveCombat = "true";
      // Read-only evidence from the ACTUAL campaign actors. No QA spawner.
      let worldRailcutter:Enemy|undefined;
      let railcutterActiveCount=0;
      for(const actor of enemiesRef.current){
        if(actor.type===EnemyType.RAILCUTTER && !actor.isDead){
          railcutterActiveCount++;
          worldRailcutter??=actor;
        }
      }
      canvas.dataset.wbe01RailcutterScope = "WORLD_ROUTE_ONLY";
      canvas.dataset.wbe01RailcutterCount = String(railcutterActiveCount);
      canvas.dataset.wbe01RailcutterPhase =
        worldRailcutter?.railcutterAttack?.phase??"NONE";
      let sky=0,beacons=0,sails=0,wardens=0,gear=0,welders=0,claws=0,oxides=0;
      for(const actor of enemiesRef.current){
        if(actor.isDead)continue;
        if(actor.type===EnemyType.SKY_SPECTER)sky++;
        else if(actor.type===EnemyType.BEACON_PRISM)beacons++;
        else if(actor.type===EnemyType.ION_SAIL)sails++;
        else if(actor.type===EnemyType.SPAN_WARDEN)wardens++;
        else if(actor.type===EnemyType.SHADE_GEAR)gear++;
        else if(actor.type===EnemyType.M9_WELDER)welders++;
        else if(actor.type===EnemyType.FOUNDRY_CLAW)claws++;
        else if(actor.type===EnemyType.OXIDE_MODULATOR)oxides++;
      }
      canvas.dataset.wbe01AsteriaExclusiveCounts =
        sky+","+beacons+","+sails;
      canvas.dataset.wbe01SpanWardenCount=String(wardens);
      canvas.dataset.wbe01SpanWardenPhase=enemiesRef.current.find(e=>
        e.type===EnemyType.SPAN_WARDEN&&!e.isDead)?.spanWardenAttack?.phase??"NONE";
      if(pyraActive){
        let skaters=0,lancers=0,dredgers=0,cinderlings=0,seraphs=0;
        for(const actor of enemiesRef.current){
          if(actor.isDead)continue;
          if(actor.type===EnemyType.EMBER_SKATER)skaters++;
          else if(actor.type===EnemyType.SLAG_SPEAR)lancers++;
          else if(actor.type===EnemyType.LAVA_DREDGER)dredgers++;
          else if(actor.type===EnemyType.CINDERLING)cinderlings++;
          else if(actor.type===EnemyType.CALDERA_SERAPH)seraphs++;
        }
        canvas.dataset.pyraEmberSkaterCount=String(skaters);
        canvas.dataset.pyraSlagSpearCount=String(lancers);
        canvas.dataset.pyraLavaDredgerCount=String(dredgers);
        canvas.dataset.pyraCinderlingCount=String(cinderlings);
        canvas.dataset.pyraCalderaSeraphCount=String(seraphs);
      }else{
        delete canvas.dataset.pyraLandmark;
        delete canvas.dataset.pyraEmberSkaterCount;
        delete canvas.dataset.pyraSlagSpearCount;
        delete canvas.dataset.pyraLavaDredgerCount;
        delete canvas.dataset.pyraCinderlingCount;
        delete canvas.dataset.pyraCalderaSeraphCount;
      }
      // ES-14C: outside the PYRA branch, because victory now crosses worlds.
      // Read-only, CI-exclusive view of the genuine Campaign bossRef.
      if (import.meta.env.MODE === "pyra-e2e") {
        const liveBoss = bossRef.current?.type === EnemyType.BOSS_SOLFERNAX
          ? bossRef.current : null;
        canvas.dataset.pyraE2eBossId = liveBoss?.id ?? "NONE";
        canvas.dataset.pyraE2eBossStage =
          liveBoss?.solfernaxAttack?.stage ?? "NONE";
        canvas.dataset.pyraE2eBossPhase =
          String(liveBoss?.solfernaxAttack?.phase ?? 0);
        canvas.dataset.pyraE2eBossHealth =
          String(liveBoss?.health ?? 0);
        canvas.dataset.pyraE2eBossMaxHealth =
          String(liveBoss?.maxHealth ?? 0);
        canvas.dataset.pyraE2eBossIntro =
          String(liveBoss !== null && bossIntroTimeRef.current !== null);
        canvas.dataset.pyraE2eCinematic =
          String(bossDefeatedSequenceActiveRef.current);
        canvas.dataset.pyraE2eRuntimeMode =
          runtimeProgressionRef.current.mode;
        canvas.dataset.pyraE2eWave = String(currentWaveRef.current);
        canvas.dataset.pyraE2eSwarmSize = String(swarmRef.current.length);
        canvas.dataset.pyraE2eShield = String(shieldRef.current);
        canvas.dataset.pyraE2eShots =
          String(collisionTracePlayerShotRef.current);
        canvas.dataset.pyraE2eDamageDealt = String(bossDamageDealtRef.current);
        canvas.dataset.pyraE2eDefeats =
          String(runEnemiesDestroyedRef.current);
        canvas.dataset.pyraE2eVictoryCommitted =
          String(runCommitLedgerRef.current.campaignVictoryCommitted);
        canvas.dataset.pyraE2eVictoryCount =
          String(statsRef.current?.totalVictories ?? 0);
        // Diagnostic readouts: why the original swarm stops acquiring targets.
        canvas.dataset.pyraE2eBossX = String(liveBoss?.x ?? 0);
        canvas.dataset.pyraE2eBossY = String(liveBoss?.y ?? 0);
        canvas.dataset.pyraE2ePlayerX = String(playerPosRef.current.x);
        canvas.dataset.pyraE2ePlayerY = String(playerPosRef.current.y);
        canvas.dataset.pyraE2eWaveActive = String(waveActiveRef.current);
        canvas.dataset.pyraE2eBossInEnemies = String(
          Boolean(liveBoss && enemiesRef.current.includes(liveBoss))
        );
        canvas.dataset.pyraE2eNearestFollower = String(
          liveBoss && swarmRef.current.length
            ? Math.min(...swarmRef.current.map(m =>
                Math.hypot(m.x-liveBoss.x,m.y-liveBoss.y)))
            : -1
        );
        canvas.dataset.pyraE2eMinCooldown = String(
          swarmRef.current.length
            ? Math.min(...swarmRef.current.map(m => m.shootCooldown))
            : -1
        );
      }
      if(ferrumActive){
        canvas.dataset.ferrumShadeGearCount=String(gear);
        canvas.dataset.ferrumWelderCount=String(welders);
        canvas.dataset.ferrumFoundryClawCount=String(claws);
        canvas.dataset.ferrumOxideModulatorCount=String(oxides);
      }else{
        delete canvas.dataset.ferrumShadeGearCount;
        delete canvas.dataset.ferrumWelderCount;
        delete canvas.dataset.ferrumFoundryClawCount;
        delete canvas.dataset.ferrumOxideModulatorCount;
      }
    } else {
      delete canvas.dataset.pyraLandmark;
      delete canvas.dataset.pyraEmberSkaterCount;
      delete canvas.dataset.pyraSlagSpearCount;
      delete canvas.dataset.pyraLavaDredgerCount;
      delete canvas.dataset.pyraCinderlingCount;
      delete canvas.dataset.pyraCalderaSeraphCount;
      delete canvas.dataset.wbe01RailcutterScope;
      delete canvas.dataset.wbe01RailcutterCount;
      delete canvas.dataset.wbe01RailcutterPhase;
      delete canvas.dataset.wbe01AsteriaExclusiveCounts;
      delete canvas.dataset.wbe01SpanWardenCount;
      delete canvas.dataset.wbe01SpanWardenPhase;
      delete canvas.dataset.ux15World;
      delete canvas.dataset.ux15Visual;
      delete canvas.dataset.ux15Scene;
      delete canvas.dataset.ux15RouteDistance;
      delete canvas.dataset.ux15Segment;
      delete canvas.dataset.ux15LiveCombat;
      delete canvas.dataset.ferrumShadeGearCount;
      delete canvas.dataset.ferrumWelderCount;
      delete canvas.dataset.ferrumFoundryClawCount;
      delete canvas.dataset.ferrumOxideModulatorCount;
      // Stable existing background for all default and other-mode sessions.
      const quality = getQualityConfig(stats.qualityPreset);
      const realmSky = realmRef.current !== null && drawRealmSky(ctx, realmRef.current,
        cameraStateRef.current.viewportWidth, cameraStateRef.current.viewportHeight, backdropView);
      if (!climbedSky && !realmSky && (!quality.drawNebula || !drawForgedSpace(ctx, activeBiome,
        cameraStateRef.current.viewportWidth, cameraStateRef.current.viewportHeight,
        backdropView, quality.drawPlanets, bossActiveRef.current))) backgroundRenderer.render(
        ctx,
        timeElapsedRef.current,
        activeBiome,
        cameraStateRef.current.cameraX,
        cameraStateRef.current.cameraY,
        cameraStateRef.current.zoom,
        quality.drawNebula,
        quality.drawPlanets,
        quality.drawCosmicWhale &&
          runtimeProgressionRef.current.mode === "INFINITE",
        bossActiveRef.current,
        cameraStateRef.current.viewportWidth,
        cameraStateRef.current.viewportHeight
      );
    }

    const liveOverdriveRenderProjection = projectCombatOverdrive(
      combatOverdriveRef.current,
      timeElapsedRef.current,
      projectCombatResonance(combatResonanceRef.current).overdriveReady,
    );
    const liveOverdrivePresentation = projectCombatOverdrivePresentation({
      active: liveOverdriveRenderProjection.active,
      remainingRatio: liveOverdriveRenderProjection.remainingRatio,
      qualityPreset: statsRef.current?.qualityPreset ?? stats.qualityPreset,
    });
    drawCombatOverdriveFieldOverlay(
      ctx,
      liveOverdrivePresentation,
      cameraStateRef.current.viewportWidth,
      cameraStateRef.current.viewportHeight,
    );

    // Apply camera transformation context and screen shake translation
    ctx.save();
    
    // 1. Apply Screen Shake first
    ctx.translate(cameraOffsetRef.current.x, cameraOffsetRef.current.y);

    // 2. Scale and pan according to camera zoom and coordinates
    ctx.scale(cameraStateRef.current.zoom, cameraStateRef.current.zoom);
    ctx.translate(-cameraStateRef.current.cameraX, -cameraStateRef.current.cameraY);

    // ES-14C: ENERGY lights the space around it, stronger in Overload.
    drawGlow(ctx, playerPosRef.current.x, playerPosRef.current.y,
      isOverloaded() ? 190 : 120, isOverloaded() ? "#67e8f9" : "#ffcf7a",
      isOverloaded() ? 0.42 : 0.24);

    const lawCamera = cameraStateRef.current;
    drawWorldLawFloor(ctx, worldLawRef.current, timeElapsedRef.current, {
      left: lawCamera.cameraX - 20, top: lawCamera.cameraY - 20,
      right: lawCamera.cameraX + lawCamera.viewportWidth / lawCamera.zoom + 20,
      bottom: lawCamera.cameraY + lawCamera.viewportHeight / lawCamera.zoom + 20,
    }, stats.qualityPreset === "LOW");
    if (waveActiveRef.current || bossActiveRef.current) {
      drawLawTaming(ctx, worldLawRef.current, playerPosRef.current, timeElapsedRef.current, {
        left: lawCamera.cameraX - 20, top: lawCamera.cameraY - 20,
        right: lawCamera.cameraX + lawCamera.viewportWidth / lawCamera.zoom + 20,
        bottom: lawCamera.cameraY + lawCamera.viewportHeight / lawCamera.zoom + 20,
      }, stats.qualityPreset === "LOW");
    }

    drawLivingSpace(ctx, spaceRef.current, {
      left: lawCamera.cameraX, top: lawCamera.cameraY,
      right: lawCamera.cameraX + lawCamera.viewportWidth / lawCamera.zoom,
      bottom: lawCamera.cameraY + lawCamera.viewportHeight / lawCamera.zoom,
    }, timeElapsedRef.current, stats.qualityPreset === "LOW", stats.flashIntensity === "REDUCED");
    drawSectorPortals(ctx, portalsRef.current, timeElapsedRef.current, language);
    const mission = missionRef.current;
    const showsMission = mission !== null && !bossActiveRef.current &&
      (waveActiveRef.current || mission.outcome === "DONE");
    const nightView = {
      left: lawCamera.cameraX, top: lawCamera.cameraY,
      right: lawCamera.cameraX + lawCamera.viewportWidth / lawCamera.zoom,
      bottom: lawCamera.cameraY + lawCamera.viewportHeight / lawCamera.zoom,
    };
    if (mission && showsMission) {
      drawMissionNight(ctx, mission, nightView);
      drawMission(ctx, mission, playerPosRef.current, timeElapsedRef.current);
      drawCargo(ctx, cargoHoldRef.current, cargoAboard(), playerPosRef.current, timeElapsedRef.current, stats.qualityPreset === "LOW");
    }
    if (firstNightRef.current) {
      drawFirstNightShade(ctx, firstNightRef.current, playerPosRef.current.x, playerPosRef.current.y,
        nightView, resourcesRef.current, timeElapsedRef.current);
    }

    // Under the fighters and the warnings: both have to stay readable.
    drawBreath(ctx, breathRef.current, playerPosRef.current, nightView, stats.qualityPreset === "LOW");
    drawAnatomy(ctx, anatomyRef.current, playerPosRef.current, timeElapsedRef.current,
      stats.qualityPreset === "LOW");
    drawTrail(ctx, logbookRef.current.trail, trailPointsRef.current, playerPosRef.current,
      timeElapsedRef.current, stats.qualityPreset === "LOW");
    drawAnomaly(ctx, anomalyRef.current, nightView, playerPosRef.current, timeElapsedRef.current, language,
      smallScreen, stats.qualityPreset === "LOW");
    if (bossActiveRef.current && !isPhotoMode) drawLoanCharge(ctx, summitRef.current?.loan ?? null, playerPosRef.current, timeElapsedRef.current);
    drawLoan(ctx, summitRef.current?.loan ?? null, bossRef.current, timeElapsedRef.current, stats.qualityPreset === "LOW");
    if (bossRef.current && isDuelBoss(bossRef.current.bossChassis) && !bossDefeatedSequenceActiveRef.current) {
      drawBlows(ctx, duelBlows(bossRef.current), projectFlashAccessibility(stats.flashIntensity).mode === "REDUCED", stats.qualityPreset === "LOW");
    }
    if (realmRef.current) drawRealmGround(ctx, realmRef.current, nightView, timeElapsedRef.current, stats.qualityPreset === "LOW");
    drawPosts(ctx, postsRef.current, playerPosRef.current, timeElapsedRef.current, stats.qualityPreset === "LOW");
    drawPactOffer(ctx, pactRef.current, swarmRef.current, timeElapsedRef.current, stats.screenShakeMode === "OFF", stats.qualityPreset === "LOW");
    drawDebt(ctx, debtRef.current, debtorRef.current, playerPosRef.current, nightView, timeElapsedRef.current,
      { language, compact: smallScreen, still: stats.screenShakeMode === "OFF" });
    if (collectorRef.current && !collectorRef.current.isDead) drawCollector(ctx, collectorRef.current, nightView, timeElapsedRef.current, language === "es", smallScreen);
    drawFoodChain(ctx, foodRef.current, playerPosRef.current, nightView, timeElapsedRef.current, stats.qualityPreset === "LOW", language);
    drawCircuit(ctx, circuitRef.current, swarmRef.current, playerPosRef.current, timeElapsedRef.current,
      stats.qualityPreset === "LOW");
    drawSignal(ctx, signalRef.current, playerPosRef.current, swarmRef.current, language,
      viewportProfile.touchControlsRecommended, timeElapsedRef.current, stats.qualityPreset === "LOW");
    drawThirdElement(ctx, thirdRef.current, nightView, timeElapsedRef.current,
      stats.qualityPreset === "LOW", stats.flashIntensity === "REDUCED");
    drawPlant(ctx, plantRef.current, anatomyRef.current, playerPosRef.current, timeElapsedRef.current,
      stats.qualityPreset === "LOW");
    // ES-16B: danger is written on the ground, before anything stands on it.
    drawOmens(ctx, rankOmens(collectOmens(), playerPosRef.current), timeElapsedRef.current,
      stats.qualityPreset === "LOW");

    const hold = holdRef.current;
    if (hold && hold.heldMs > 120) {
      const at = worldAt(hold.clientX, hold.clientY);
      if (at) drawHold(ctx, at, hold.heldMs / HOLD_MS, postsRef.current);
    }

    // 2. Draw resources
    drawResources(ctx, resourcesRef.current, timeElapsedRef.current, playerPosRef.current, stats.coreLabelsMode);

    // 3. Draw active shooter projectiles
    drawProjectilesList(ctx, projectilesRef.current);
    drawShockwaves(ctx, shockwavesRef.current);

    const flashProfile =
      projectFlashAccessibility(
        statsRef.current?.flashIntensity ??
          stats.flashIntensity,
      );

    drawBossChunks(ctx, bossBreakRef.current, timeElapsedRef.current, paintForgedBossBody);

    // 4. Draw enemies
    drawEnemiesList(
      ctx,
      enemiesRef.current,
      timeElapsedRef.current,
      playerPosRef.current,
      flashProfile,
    );
    drawDuo(ctx, duoRef.current, timeElapsedRef.current, language, smallScreen, stats.qualityPreset === "LOW", nightView);
    // C1: DEV-only camera-space presentation of four engine-owned QA circles.
    // NO collision, HP mutation, global actor scan, attack or projectile consume.
    const qaCardinals = architectQaCardinalsRef.current;
    if (import.meta.env.DEV && qaCardinals !== null &&
        qaCardinals.boss === architectQaBossRef.current &&
        qaCardinals.boss === bossRef.current &&
        qaCardinals.guard === architectQaGuardRef.current &&
        !qaCardinals.boss.isDead) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.font = "bold 9px monospace";
      ctx.lineWidth = 2;
      for (const anchor of qaCardinals.anchors) {
        ctx.beginPath();
        ctx.arc(anchor.x, anchor.y, anchor.radius, 0, Math.PI * 2);
        ctx.fillStyle = "#082f49";
        ctx.strokeStyle = "#67e8f9";
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#e0f2fe";
        ctx.fillText(anchor.id + " " + Math.round(anchor.health) + "/" + anchor.maxHealth,
          anchor.x, anchor.y + anchor.radius + 12);
      }
      ctx.restore();
    }
    // C5 GRID_LOCK: draw two physical world-space lanes in the same camera
    // context as FOTON and the C1 cardinal circles, only in authenticated QA.
    const liveQaGrid = architectQaGridLockRef.current;
    if (import.meta.env.DEV && liveQaGrid !== null &&
        liveQaGrid.boss === architectQaBossRef.current &&
        liveQaGrid.boss === bossRef.current &&
        liveQaGrid.guard === architectQaGuardRef.current &&
        (liveQaGrid.phase === "TELEGRAPH" || liveQaGrid.phase === "ACTIVE")) {
      const gridCfg = BLACKOUT_ARCHITECT_DEV_QA_GRID_LOCK_CONFIG;
      const gridBoss = liveQaGrid.boss;
      ctx.save();
      ctx.fillStyle = liveQaGrid.phase === "ACTIVE"
        ? "rgba(248, 113, 113, 0.28)" : "rgba(250, 204, 21, 0.14)";
      ctx.strokeStyle = liveQaGrid.phase === "ACTIVE" ? "#f87171" : "#facc15";
      ctx.lineWidth = 1.4;
      ctx.fillRect(gridBoss.x - gridCfg.halfWidth, gridBoss.y - gridCfg.extent,
        gridCfg.halfWidth * 2, gridCfg.extent * 2);
      ctx.strokeRect(gridBoss.x - gridCfg.halfWidth, gridBoss.y - gridCfg.extent,
        gridCfg.halfWidth * 2, gridCfg.extent * 2);
      ctx.fillRect(gridBoss.x - gridCfg.extent, gridBoss.y - gridCfg.halfWidth,
        gridCfg.extent * 2, gridCfg.halfWidth * 2);
      ctx.strokeRect(gridBoss.x - gridCfg.extent, gridBoss.y - gridCfg.halfWidth,
        gridCfg.extent * 2, gridCfg.halfWidth * 2);
      ctx.restore();
    }
    // C6: six real deterministic world-space hazards, exclusive of GRID_LOCK.
    const qaTideDraw = architectQaVectorTideRef.current;
    if (import.meta.env.DEV && qaTideDraw !== null &&
        qaTideDraw.boss === architectQaBossRef.current &&
        qaTideDraw.boss === bossRef.current &&
        qaTideDraw.guard === architectQaGuardRef.current) {
      const c = BLACKOUT_ARCHITECT_DEV_QA_VECTOR_TIDE_CONFIG;
      ctx.save();
      if (qaTideDraw.phase === "TELEGRAPH") {
        ctx.strokeStyle = "#22d3ee";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5,4]);
        for (const bolt of qaTideDraw.bolts) {
          ctx.beginPath();
          ctx.moveTo(qaTideDraw.boss.x,qaTideDraw.boss.y);
          ctx.lineTo(qaTideDraw.boss.x + bolt.vx * c.activeMs,
            qaTideDraw.boss.y + bolt.vy * c.activeMs);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      } else if (qaTideDraw.phase === "ACTIVE") {
        ctx.fillStyle = "#a78bfa";
        ctx.strokeStyle = "#e9d5ff";
        ctx.lineWidth = 2;
        for (const bolt of qaTideDraw.bolts) {
          if (bolt.spent) continue;
          ctx.beginPath();
          ctx.arc(bolt.x,bolt.y,c.projectileRadius,0,Math.PI*2);
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    // C7: eight moving tangent wall segments drawn in authenticated world-space.
    const qaWallDraw = architectQaSectorWallRef.current;
    if (import.meta.env.DEV && qaWallDraw !== null &&
        qaWallDraw.boss === architectQaBossRef.current &&
        qaWallDraw.boss === bossRef.current &&
        qaWallDraw.guard === architectQaGuardRef.current &&
        (qaWallDraw.phase === "TELEGRAPH" || qaWallDraw.phase === "ACTIVE")) {
      const w = BLACKOUT_ARCHITECT_DEV_QA_SECTOR_WALL_CONFIG;
      ctx.save();
      ctx.lineWidth = w.segmentHalfWidth * 2;
      ctx.strokeStyle = qaWallDraw.phase === "ACTIVE" ? "#fb7185" : "#fbbf24";
      ctx.globalAlpha = qaWallDraw.phase === "ACTIVE" ? 0.78 : 0.38;
      if (qaWallDraw.phase === "TELEGRAPH") ctx.setLineDash([8,6]);
      for (const wall of qaWallDraw.segments) {
        const tangentX = -wall.directionY * w.segmentHalfLength;
        const tangentY = wall.directionX * w.segmentHalfLength;
        ctx.beginPath();
        ctx.moveTo(wall.x - tangentX,wall.y - tangentY);
        ctx.lineTo(wall.x + tangentX,wall.y + tangentY);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();
    }
    if (bossRef.current?.bossChassis === "WORM_SEGMENTS") {
      drawWormSegmentChain(
        ctx,
        bossRef.current,
        shieldNodesRef.current,
        timeElapsedRef.current,
      );
    }

    // 5. Draw active Particles
    particlesRef.current.forEach((p) => {
      drawParticle(ctx, p);
    });

    // J2D-B: bounded collective Overdrive field, drawn directly with no particles.
    drawCombatOverdriveSwarmHalo(
      ctx,
      liveOverdrivePresentation,
      playerPosRef.current,
    );

    // ES-28: the dark covers everything but the pilot, its swarm and what has to be read in it.
    if (realmRef.current && realmShade(realmRef.current) > 0) {
      drawRealmDark(ctx, realmRef.current, nightView, playerPosRef.current, postsRef.current.posts, enemiesRef.current, stats.qualityPreset === "LOW");
      if (realmRef.current.id === "NULA") drawOmens(ctx, rankOmens(realmOmens(realmRef.current, enemiesRef.current), playerPosRef.current), timeElapsedRef.current, stats.qualityPreset === "LOW");
    }
    if (realmRef.current && !isPhotoMode) drawRealmSigns(ctx, realmRef.current, enemiesRef.current, playerPosRef.current, nightView, timeElapsedRef.current, {
      language, compact: smallScreen, soft: flashProfile.mode === "REDUCED", lite: stats.qualityPreset === "LOW",
      thumbs: tallView && viewportProfile.touchControlsRecommended ? TALL_THUMBS / lawCamera.zoom : 0,
    });
    // The GAIA scene plays behind ENERGY and its swarm, in front of the world.
    if (gaiaMomentMsRef.current > 0) {
      drawGaiaMoment(ctx, gaiaMomentMsRef.current, playerPosRef.current.x, playerPosRef.current.y,
        timeElapsedRef.current, language === "es" ? "GAIA despierta" : "GAIA awakens",
        flashProfile.mode === "REDUCED", lawCamera.cameraY);
    }
    // 6. Draw swarm shooters
    drawSwarmRoster(
      ctx,
      swarmRef.current,
      timeElapsedRef.current,
      flashProfile,
      !waveActiveRef.current && !bossActiveRef.current,
      feelingsRef.current,
      stats.screenShakeMode === "OFF",
      (id) => traitOf(memoryRef.current, id) !== null,
    );
    if (bossRef.current && !bossDefeatedSequenceActiveRef.current) {
      const { reverse, cacophony } = bossRef.current, still = stats.screenShakeMode === "OFF";
      if (reverse) drawReflections(ctx, bossRef.current, reverse, timeElapsedRef.current, still, stats.qualityPreset === "LOW");
      if (cacophony) drawOrchestra(ctx, bossRef.current, cacophony, swarmRef.current, timeElapsedRef.current,
        { language, compact: smallScreen, soft: flashProfile.mode === "REDUCED", lite: stats.qualityPreset === "LOW" });
    }
    if (pactRef.current.hero) drawPactHero(ctx, pactRef.current.hero, timeElapsedRef.current,
      { still: stats.screenShakeMode === "OFF", soft: flashProfile.mode === "REDUCED", lite: stats.qualityPreset === "LOW" });

    // UX12: two independent RCS jets are rendered behind the ENERGY leader,
    // opposite the real displacement, while target gaze is retained.
    drawEnergyThrusterJets(ctx,playerPosRef.current,energyThrusterPoseRef.current,
      timeElapsedRef.current,
      projectPropulsionDash(propulsionDashRef.current,timeElapsedRef.current).active);

    // 7. Draw reactive tactical Foton leader.
    const fotonShieldMax =
      SHIELD_MAX +
      (upgradesLevel.hydrogen_deflector || 0) * 15 +
      (activeRunUpgradesRef.current.foton_integrity || 0) *
        30;
    const fotonShieldRatio =
      shieldRef.current /
      Math.max(1, fotonShieldMax);

    drawFoton(
      ctx,
      playerPosRef.current,
      playerFlashRef.current,
      timeElapsedRef.current,
      pointerRef.current,
      (stats.bossVictories || 0) > 0,
      flashProfile,
      fotonShieldRatio,
      stats.qualityPreset,
      isPausedRef.current,
      fotonThreatDirectionRef.current,
      runOrbiAcquiredRef.current,
      energyThrusterPoseRef.current.bankRadians,
    );
    drawDisplacedMarks(ctx, enemiesRef.current, timeElapsedRef.current);
    // ES-20D: a photograph has no arrows, no radar and no instructions.
    if (!isPhotoMode) drawRaiderGuides(ctx, enemiesRef.current, timeElapsedRef.current, {
      left: lawCamera.cameraX, top: lawCamera.cameraY,
      right: lawCamera.cameraX + lawCamera.viewportWidth / lawCamera.zoom,
      bottom: lawCamera.cameraY + lawCamera.viewportHeight / lawCamera.zoom,
    });
    if (mission && showsMission && waveActiveRef.current && !isPhotoMode) {
      drawMissionCue(ctx, mission, playerPosRef.current, timeElapsedRef.current, language,
        smallScreen);
      drawMissionGuide(ctx, mission, playerPosRef.current, nightView, timeElapsedRef.current,
        viewportProfile.touchControlsRecommended && !tallView ? (nightView.right - nightView.left) * 0.14 : 0,
        tallView && viewportProfile.touchControlsRecommended ? TALL_THUMBS / lawCamera.zoom : 0);
    }
    const radar = radarReach(statsRef.current?.minimapMode || stats.minimapMode || "COMPACT", viewportProfile.touchControlsRecommended) / lawCamera.zoom;
    // Upright, words stay above the thumbs.
    const wordView = {
      ...nightView, top: nightView.top + hudTop / lawCamera.zoom,
      bottom: tallView && viewportProfile.touchControlsRecommended
        ? nightView.top + noticeFloor(lawCamera.viewportHeight, hudTop, smallScreen) / lawCamera.zoom : nightView.bottom,
    };
    // Lying down in the hand, a notice fits between the stick and the buttons.
    const noticeInset = viewportProfile.touchControlsRecommended && !tallView ? (nightView.right - nightView.left) * 0.2 : 0;
    const noticeView = { ...wordView, left: wordView.left + noticeInset, right: wordView.right - noticeInset };
    if (firstNightRef.current && !isPhotoMode) {
      drawFirstNightWords(ctx, firstNightRef.current, wordView, language,
        viewportProfile.touchControlsRecommended, radar);
    }
    if (isPhotoMode) {
      // Nothing is announced.
    } else if (anomalyRef.current.id && anomalyRef.current.ageMs < ANOMALY_NOTICE_MS) {
      drawAnomalyNotice(ctx, anomalyRef.current, noticeView, language, smallScreen);
    } else if (playNoticeRef.current) {
      const { title, text, color, ageMs } = playNoticeRef.current;
      writeSwarmNotice(ctx, noticeView, smallScreen, ageMs, DEBT_NOTICE_MS, title, text, color);
    } else if (pactRef.current.notice) {
      drawPactNotice(ctx, pactRef.current, noticeView, language, smallScreen);
    } else if (postNoticeMsRef.current > 0) {
      drawPostNotice(ctx, noticeView, language, smallScreen, viewportProfile.touchControlsRecommended,
        POST_NOTICE_MS - postNoticeMsRef.current);
    } else if (foodNoticeRef.current) {
      drawFoodNotice(ctx, foodNoticeRef.current, noticeView, language, smallScreen);
    } else if (spaceNoticeMsRef.current > 0) {
      drawSpaceNotice(ctx, noticeView, language, smallScreen, SPACE_NOTICE_MS - spaceNoticeMsRef.current);
    } else if (duoNoticeMsRef.current > 0) {
      drawDuoNotice(ctx, noticeView, language, smallScreen, DUO_NOTICE_MS - duoNoticeMsRef.current);
    } else if (cargoHoldRef.current.notice) {
      drawCargoNotice(ctx, cargoHoldRef.current, noticeView, language, smallScreen);
    } else if (plantNoticesRef.current[0]) {
      drawPlantNotice(ctx, plantNoticesRef.current[0], noticeView, language,
        smallScreen);
    } else if (signalHintMsRef.current >= 0 && signalHintMsRef.current < SIGNAL_NOTICE_MS) {
      drawSignalNotice(ctx, noticeView, language, smallScreen,
        viewportProfile.touchControlsRecommended, signalHintMsRef.current);
    } else if (thirdNoticeRef.current) {
      drawThirdNotice(ctx, thirdNoticeRef.current, noticeView, language,
        smallScreen);
    } else if (circuitNoticeRef.current) {
      drawCircuitNotice(ctx, circuitNoticeRef.current.wire, noticeView, language, smallScreen,
        circuitNoticeRef.current.ageMs);
    } else if (anatomyNoticesRef.current[0]) {
      drawAnatomyNotice(ctx, anatomyNoticesRef.current[0], noticeView, language,
        smallScreen);
    } else if (traitNoticesRef.current[0]?.ageMs) {
      const { title, text } = traitNoticeText(traitNoticesRef.current[0], language);
      writeSwarmNotice(ctx, noticeView, smallScreen, traitNoticesRef.current[0].ageMs, TRAIT_NOTICE_MS, title, text, "#ffd166");
    }
    drawWorldLawOverlay(ctx, worldLawRef.current, timeElapsedRef.current);
    if (relicFallRef.current && !drawRelicFall(ctx, relicFallRef.current,
      playerPosRef.current, timeElapsedRef.current)) relicFallRef.current = null;
    // One thing is said at a time: the hint waits for the name of the place.
    if (lawsTamedRef.current === 0 && waveActiveRef.current && !bossActiveRef.current && !isPhotoMode && realmBannerMsRef.current <= 0) {
      drawLawTamingHint(ctx, worldLawRef.current, playerPosRef.current, wordView, language,
        smallScreen, radar);
    }
    if (!isPhotoMode) drawHeatGauge(ctx, worldLawRef.current,
      playerPosRef.current.x, playerPosRef.current.y, timeElapsedRef.current);
    drawOverloadMeter(
      ctx, playerPosRef.current.x, playerPosRef.current.y,
      fusionEnergyRef.current / 100,
      (overloadUntilMsRef.current - timeElapsedRef.current) / OVERLOAD_DURATION_MS,
      timeElapsedRef.current,
    );
    // World-space charge filaments and short electric stroke over ENERGY.
    drawOrbiConvergence(
      ctx, convergenceRef.current, timeElapsedRef.current,
      playerPosRef.current, swarmRef.current, flashProfile.mode === "REDUCED",
    );

    // UX11-E: bounded propulsion streaks, no Dyson rings, no gameplay immunity.
    // UX11-E: draw the EXACT certified three-streak Dash presentation.
    // Refactored into shared UX12 renderer, no change in geometry or timing.
    drawEnergyDashStreaks(
      ctx,playerPosRef.current,propulsionDashRef.current.direction,
      projectPropulsionDash(propulsionDashRef.current,timeElapsedRef.current).active,
    );

    // 8. Draw active floating text feedback (such as CRITICAL or BLOCK)
    if (!isPhotoMode) drawCombatTexts(ctx, floatingTextsRef.current, cameraStateRef.current.cameraY +
      (hudTop + (bossActiveRef.current ? 58 : tallView && missionRef.current ? TALL_TOP : 14)) / cameraStateRef.current.zoom,
      { left: nightView.left + 6, right: nightView.right - 6 });

    ctx.restore(); // Restore camera transformation matrix context

    // 9. Infinite reduced-visibility field: battlefield only.
    // HUD and tactical radar render after this overlay and stay readable.
    if (waveActiveRef.current) {
      const renderRuntimeProjection =
        getCurrentRuntimeProjection();
      const renderDescriptor =
        renderRuntimeProjection.descriptor;
      const renderMutatorEffects =
        renderRuntimeProjection.mutatorEffects;
      const visibilityProfile =
        getReducedVisibilityOverlayProfile(
          renderMutatorEffects,
          cameraStateRef.current.viewportWidth,
          cameraStateRef.current.viewportHeight,
        );

      if (
        renderDescriptor.sourceMode === "INFINITE" &&
        visibilityProfile
      ) {
        const playerScreenX =
          (playerPosRef.current.x -
            cameraStateRef.current.cameraX) *
            cameraStateRef.current.zoom +
          cameraOffsetRef.current.x;
        const playerScreenY =
          (playerPosRef.current.y -
            cameraStateRef.current.cameraY) *
            cameraStateRef.current.zoom +
          cameraOffsetRef.current.y;

        ctx.save();
        const fog = ctx.createRadialGradient(
          playerScreenX,
          playerScreenY,
          visibilityProfile.innerRadius,
          playerScreenX,
          playerScreenY,
          visibilityProfile.outerRadius,
        );
        fog.addColorStop(0, "rgba(2, 6, 23, 0)");
        fog.addColorStop(
          1,
          `rgba(2, 6, 23, ${visibilityProfile.outerAlpha})`,
        );
        ctx.fillStyle = fog;
        ctx.fillRect(
          0,
          0,
          cameraStateRef.current.viewportWidth,
          cameraStateRef.current.viewportHeight,
        );
        ctx.restore();
      }
    }

    // 10. Electrical-storm telegraph renders above visibility fog.
    const stormState =
      electricalStormStateRef.current;
    if (
      stormState.phase === "TELEGRAPH" &&
      stormState.targetX !== null &&
      stormState.targetY !== null
    ) {
      const stormRuntimeProjection =
        getCurrentRuntimeProjection();
      const stormDescriptor =
        stormRuntimeProjection.descriptor;
      const stormEffects =
        stormRuntimeProjection.mutatorEffects;
      const stormPressure =
        stormRuntimeProjection.combatPressure;
      const stormConfig =
        stormDescriptor.sourceMode === "INFINITE"
          ? getElectricalStormConfig(
              stormEffects,
              stormPressure,
            )
          : null;

      if (stormConfig) {
        const targetScreenX =
          (stormState.targetX -
            cameraStateRef.current.cameraX) *
            cameraStateRef.current.zoom +
          cameraOffsetRef.current.x;
        const targetScreenY =
          (stormState.targetY -
            cameraStateRef.current.cameraY) *
            cameraStateRef.current.zoom +
          cameraOffsetRef.current.y;
        const strikeRadiusPx =
          stormConfig.strikeRadius *
          cameraStateRef.current.zoom;
        const telegraphProgress = Math.max(
          0,
          Math.min(
            1,
            1 -
              stormState.remainingMs /
                stormConfig.telegraphMs,
          ),
        );
        const warningRadius =
          strikeRadiusPx *
          (1.35 - telegraphProgress * 0.35);

        ctx.save();
        ctx.fillStyle = "rgba(56, 189, 248, 0.10)";
        ctx.strokeStyle = "rgba(103, 232, 249, 0.95)";
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(
          targetScreenX,
          targetScreenY,
          strikeRadiusPx,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(
          targetScreenX,
          targetScreenY,
          warningRadius,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
        ctx.restore();
      }
    }

    // 11. Milestone miniboss telegraph stays visible above environmental fog.
    if (
      minibossGateRef.current.phase ===
      "TELEGRAPH"
    ) {
      const pulse =
        0.7 +
        Math.sin(timeElapsedRef.current * 0.012) *
          0.3;
      ctx.save();
      ctx.textAlign = "center";
      ctx.lineJoin = "round";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(3, 6, 18, 0.7)";
      const middle = cameraStateRef.current.viewportWidth / 2;
      const warden = localizeCombatText("⚠ BLACKOUT WARDEN INBOUND", language);
      const advice = language === "es" ? "Su frente está blindado: ve por los lados" : "Its front is armored: go for the sides";
      ctx.font = `900 17px ${COMBAT_FONT}`;
      ctx.strokeText(warden, middle, 56 + hudTop);
      ctx.fillStyle = `rgba(251, 191, 36, ${pulse})`;
      ctx.fillText(warden, middle, 56 + hudTop);
      ctx.font = `600 10px ${COMBAT_FONT}`;
      ctx.strokeText(advice, middle, 71 + hudTop);
      ctx.fillStyle = "rgba(255, 240, 200, 0.95)";
      ctx.fillText(advice, middle, 71 + hudTop);
      ctx.restore();
    }

    // DEV C3: independent Architect core and four-anchor QA status, in canvas
    // screen coordinates, never the legacy BossHudOverlay or production HUD.
    const liveQaCore = architectQaBossRef.current;
    const liveQaGeometry = architectQaCardinalsRef.current;
    if (import.meta.env.DEV && liveQaCore !== null && liveQaGeometry !== null &&
        bossRef.current === liveQaCore &&
        liveQaGeometry.boss === liveQaCore) {
      const livingCardinals = liveQaGeometry.anchors.filter(a => a.health > 0).length;
      ctx.save();
      ctx.fillStyle = "rgba(2, 6, 23, 0.88)";
      ctx.fillRect(8, CANVAS_HEIGHT - 46, 278, 36);
      ctx.fillStyle = livingCardinals > 0 ? "#67e8f9" : "#fbbf24";
      ctx.textAlign = "left";
      ctx.font = "bold 10px monospace";
      ctx.fillText("ARCHITECT QA CORE  " +
        Math.ceil(liveQaCore.health) + "/" + liveQaCore.maxHealth,
        16, CANVAS_HEIGHT - 30);
      ctx.font = "bold 9px monospace";
      ctx.fillText(livingCardinals > 0
          ? "CARDINAL ANCHORS LEFT: " + livingCardinals + "/4"
          : "ALL ANCHORS DOWN — CORE VULNERABLE",
        16, CANVAS_HEIGHT - 17);
      ctx.restore();
    }

    // C5 GRID_LOCK QA presentation: isolated player hull and actual hazard stage.
    const qaGridStatus = architectQaGridLockRef.current;
    if (import.meta.env.DEV && qaGridStatus !== null &&
        qaGridStatus.boss === architectQaBossRef.current &&
        qaGridStatus.boss === bossRef.current) {
      ctx.save();
      ctx.fillStyle = "rgba(2, 6, 23, 0.90)";
      ctx.fillRect(8, CANVAS_HEIGHT - 85, 288, 34);
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "left";
      ctx.fillStyle = qaGridStatus.phase === "ACTIVE" ? "#fca5a5" : "#fde68a";
      ctx.fillText("GRID_LOCK " + qaGridStatus.phase + " — " +
        Math.ceil(qaGridStatus.remainingMs) + "ms", 16, CANVAS_HEIGHT - 71);
      ctx.fillStyle = "#a5f3fc";
      ctx.fillText("QA FOTON HULL: " + qaGridStatus.qaHullHealth + "/100", 16, CANVAS_HEIGHT - 57);
      ctx.restore();
    }

    // C6 separate DEV QA VECTOR_TIDE hull/status: grid and tide never run together.
    const tideStatus = architectQaVectorTideRef.current;
    if (import.meta.env.DEV && tideStatus !== null &&
        tideStatus.boss === architectQaBossRef.current &&
        tideStatus.boss === bossRef.current) {
      ctx.save();
      ctx.fillStyle = "rgba(2, 6, 23, 0.90)";
      ctx.fillRect(8,CANVAS_HEIGHT-85,288,34);
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "left";
      ctx.fillStyle = tideStatus.phase === "ACTIVE" ? "#c4b5fd" : "#67e8f9";
      ctx.fillText("VECTOR_TIDE " + tideStatus.phase + " — " +
        Math.ceil(tideStatus.remainingMs) + "ms",16,CANVAS_HEIGHT-71);
      ctx.fillText("QA FOTON HULL: " + tideStatus.qaHullHealth + "/100",
        16,CANVAS_HEIGHT-57);
      ctx.restore();
    }

    // C7 QA-only wall phase/hull status independent of other attack HUDs.
    const wallStatus = architectQaSectorWallRef.current;
    if (import.meta.env.DEV && wallStatus !== null &&
        wallStatus.boss === architectQaBossRef.current &&
        wallStatus.boss === bossRef.current) {
      ctx.save();
      ctx.fillStyle = "rgba(2, 6, 23, 0.90)";
      ctx.fillRect(8,CANVAS_HEIGHT-85,288,34);
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "left";
      ctx.fillStyle = wallStatus.phase === "ACTIVE" ? "#fda4af" : "#fcd34d";
      ctx.fillText("SECTOR_WALL " + wallStatus.phase + " — " +
        Math.ceil(wallStatus.remainingMs) + "ms",16,CANVAS_HEIGHT-71);
      ctx.fillText("QA FOTON HULL: " + wallStatus.qaHullHealth + "/100",
        16,CANVAS_HEIGHT-57);
      ctx.restore();
    }

    const qaDirectorDraw=architectQaDirectorRef.current;
    if(import.meta.env.DEV && qaDirectorDraw!==null &&
       qaDirectorDraw.boss===architectQaBossRef.current &&
       qaDirectorDraw.guard===architectQaGuardRef.current) {
      ctx.save();
      ctx.fillStyle="rgba(2, 6, 23, 0.91)";
      ctx.fillRect(8,CANVAS_HEIGHT-129,288,35);
      ctx.font="bold 10px monospace";
      ctx.textAlign="left";
      ctx.fillStyle="#67e8f9";
      ctx.fillText("QA DIRECTOR PHASE "+qaDirectorDraw.phase+
        " / "+qaDirectorDraw.pattern,16,CANVAS_HEIGHT-115);
      ctx.fillText("SHARED QA HULL: "+qaDirectorDraw.qaHullHealth+"/100",
        16,CANVAS_HEIGHT-100);
      ctx.restore();
    }

    // C9: real authenticated source-of-truth QA battle status only in Vite DEV.
    // Read-only projection; never call normal combat UI or touch global systems.
    const qaBattleHud=import.meta.env.DEV
      ? projectBlackoutArchitectDevQaBattleHud(
          architectEngineIdentityOwnerRef.current,architectQaGuardRef.current,
          architectQaCardinalsRef.current,architectQaBossRef.current,
          bossRef.current,enemiesRef.current,
          architectQaGridLockRef.current,architectQaVectorTideRef.current,
          architectQaSectorWallRef.current,
          architectQaGridLockRef.current??architectQaVectorTideRef.current??
            architectQaSectorWallRef.current,
          architectQaDirectorRef.current,true)
      : null;
    if (qaBattleHud!==null) {
      const n=qaBattleHud.anchors[0],e=qaBattleHud.anchors[1],
        south=qaBattleHud.anchors[2],w=qaBattleHud.anchors[3];
      const hp=(a:typeof n)=>Math.ceil(a.health)+"/"+a.maxHealth;
      const left=8,top=CANVAS_HEIGHT-253;
      ctx.save();
      ctx.fillStyle="rgba(2,6,23,0.94)";
      ctx.fillRect(left,top,288,115);
      ctx.strokeStyle=qaBattleHud.attackPhase==="ACTIVE"?"#fb7185":"#22d3ee";
      ctx.lineWidth=1;
      ctx.strokeRect(left+0.5,top+0.5,287,114);
      ctx.textAlign="left";
      ctx.font="bold 10px monospace";
      ctx.fillStyle="#f8fafc";
      ctx.fillText("ARCHITECT QA  P"+qaBattleHud.directorPhase+
        "  "+(qaBattleHud.directorEnabled?"AUTO":"MANUAL"),16,top+15);
      ctx.font="bold 9px monospace";
      ctx.fillStyle="#67e8f9";
      ctx.fillText("N "+hp(n)+"   E "+hp(e),16,top+29);
      ctx.fillText("S "+hp(south)+"   W "+hp(w),16,top+42);
      ctx.fillStyle=qaBattleHud.coreExposed?"#fbbf24":"#94a3b8";
      ctx.fillText((qaBattleHud.coreExposed?"CORE EXPOSED ":"CORE LOCKED  ")+
        Math.ceil(qaBattleHud.coreHealth)+"/"+qaBattleHud.coreMaxHealth,
        16,top+56);
      ctx.fillStyle=qaBattleHud.attackPhase==="ACTIVE"?"#fda4af":"#fde68a";
      ctx.fillText(qaBattleHud.attack+" "+qaBattleHud.attackPhase+
        " "+Math.ceil(qaBattleHud.remainingMs)+"ms",16,top+70);
      ctx.fillStyle="#a5f3fc";
      ctx.fillText(qaBattleHud.directorEnabled?
        "F7 MANUAL  F8 LOCKED  F9 EXIT":
        "F7 AUTO  F8 PATTERN  F9 EXIT",16,top+85);
      ctx.fillText("MOVE: WASD / ARROWS / TOUCH",16,top+100);
      ctx.restore();
    }

    // ES-30: one thing is announced at a time. The mission waits for the name of the universe.
    if (missionRef.current && waveActiveRef.current && !bossActiveRef.current && !isPhotoMode) {
      drawMissionWords(ctx, missionRef.current, {
        left: 0, top: hudTop, right: cameraStateRef.current.viewportWidth,
        bottom: cameraStateRef.current.viewportHeight,
      }, language, smallScreen, missionOvertimeMsRef.current > 0,
      // On large screens the sector card already carries the order.
      viewportProfile.touchControlsRecommended || runtimeProgressionRef.current.mode === "INFINITE",
      radarReach(statsRef.current?.minimapMode || stats.minimapMode || "COMPACT", viewportProfile.touchControlsRecommended), playerPosRef.current);
    }

    const loan = summitRef.current?.loan;
    if (loan && !isPhotoMode && !bossDefeatedSequenceActiveRef.current) {
      drawLoanTag(ctx, loan, nameOfAttack(loan.id, language), 14, hudTop + 12 + (smallScreen ? 20 : 17), smallScreen);
    }
    if (anomalyRef.current.id && waveActiveRef.current && !bossActiveRef.current && !isPhotoMode) {
      const touchy = smallScreen;
      const under = missionRef.current?.outcome === "ACTIVE" ? (62 + (missionOvertimeMsRef.current > 0 ? 18 : 0)) * (touchy ? 1.22 : 1) : 0;
      drawAnomalyTag(ctx, anomalyRef.current, 14, hudTop + 12 + under + (touchy ? 20 : 17), language, touchy);
    }

    if (tallView && isTallWorld() && waveActiveRef.current && !bossActiveRef.current && !isPhotoMode && !summitRef.current && !labRef.current && !realmRef.current) {
      const under = hudTop + TALL_TOP + 34, floor = cameraStateRef.current.viewportHeight -
        (viewportProfile.touchControlsRecommended ? TALL_THUMBS : TALL_AIR) - 26;
      drawClimbGauge(ctx, {
        top: under, bottom: Math.min(floor, under + 300), share: sectorClimb(waveTimeRemainingRef.current, waveDurationRef.current),
        sector: currentWaveRef.current, bossNext: currentWaveRef.current + 1 === BOSS_WAVE_NUMBER && runtimeProgressionRef.current.mode !== "INFINITE",
        time: timeElapsedRef.current,
      });
    }

    // 12. Draw a tactical minimap (radar overlay) in the top-right corner if mode is not OFF
    const minimapMode = statsRef.current?.minimapMode || stats.minimapMode || "COMPACT";
    if (minimapMode !== "OFF" && !isPhotoMode) {
      drawTacticalMinimap(ctx, minimapMode);
    }
  };

  // --- TOUCH AND COORDINATE POINTER MAPS ---
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isPaused || !isPlaying) return;
    initAudio();
    
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const cam = cameraStateRef.current;
    
    // Convert screen event coordinates to logical canvas pixels
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    
    // Scale from actual browser CSS pixels to logical canvas pixels
    const canvasScaleX = cam.viewportWidth / rect.width;
    const canvasScaleY = cam.viewportHeight / rect.height;
    
    const logicalX = clickX * canvasScaleX;
    const logicalY = clickY * canvasScaleY;

    // Convert from logical canvas pixels to real world coordinate pixels using camera transformation
    const worldX = cam.cameraX + logicalX / cam.zoom;
    const worldY = cam.cameraY + logicalY / cam.zoom;

    // C2: explicit developer-only QA single shot, real projectile motion and
    // cardinal hit resolution. The legacy pointer/movement behavior is bypassed.
    if (import.meta.env.DEV && architectQaBossRef.current !== null) {
      const qaBoss = architectQaBossRef.current;
      const qaGuard = architectQaGuardRef.current;
      const qaGeometry = architectQaCardinalsRef.current;
      const origin = playerPosRef.current;
      const dx = worldX - origin.x;
      const dy = worldY - origin.y;
      const distance = Math.hypot(dx, dy);
      if (!qaGuard || !qaGeometry || qaGeometry.boss !== qaBoss ||
          !Number.isFinite(distance) || distance <= 0 ||
          architectQaShotRef.current !== null ||
          projectilesRef.current.length >= MAX_PROJECTILES ||
          architectEngineIdentityOwnerRef.current?.isCurrent(
            qaGuard, qaBoss, bossRef.current, enemiesRef.current,
          ) !== true) return;
      const ordinal = nextBlackoutArchitectCollisionTraceOrdinal(
        collisionTracePlayerShotRef.current,
      );
      if (ordinal === null) return;
      collisionTracePlayerShotRef.current = ordinal;
      const speed = 6;
      const shot: Projectile = {
        id: "architect_qa_" + ordinal,
        x: origin.x,
        y: origin.y,
        vx: (dx / distance) * speed,
        vy: (dy / distance) * speed,
        size: 4,
        damage: 20,
        color: "#67e8f9",
        fromPlayer: true,
        life: 1600,
        maxLife: 1600,
      };
      projectilesRef.current.push(shot);
      architectQaShotRef.current = shot;
      architectQaLastPointerTypeRef.current =
        e.pointerType === "touch" ? "touch" : e.pointerType === "pen" ? "pen" : "mouse";
      return;
    }

    // ES-22B: if the second button stays down, the mark turns into a guard.
    if (e.pointerType === "mouse" && e.button === 2) holdRef.current = { clientX: e.clientX, clientY: e.clientY, heldMs: 0 };
    // ES-19C: the second button marks a point for the swarm instead of walking there.
    if (e.pointerType === "mouse" && e.button === 2) { sendSignal(worldX, worldY); return; }
    if (e.pointerType !== "mouse" && viewportProfile.touchControlsRecommended) holdRef.current = { clientX: e.clientX, clientY: e.clientY, heldMs: 0 };

    isMouseDownRef.current = true;
    mouseDownPosRef.current = { x: e.clientX, y: e.clientY, time: Date.now() };

    // Initially target this point
    pointerRef.current = { x: worldX, y: worldY };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || isPaused || !isPlaying) return;

    const rect = canvas.getBoundingClientRect();
    const cam = cameraStateRef.current;

    const scaleX = cam.viewportWidth / rect.width;
    const scaleY = cam.viewportHeight / rect.height;

    const logicalX = (e.clientX - rect.left) * scaleX;
    const logicalY = (e.clientY - rect.top) * scaleY;

    const worldX = cam.cameraX + logicalX / cam.zoom;
    const worldY = cam.cameraY + logicalY / cam.zoom;

    pointerRef.current = { x: worldX, y: worldY };
    const hold = holdRef.current;
    if (hold && Math.hypot(e.clientX - hold.clientX, e.clientY - hold.clientY) > 16) holdRef.current = null;

    if (isMouseDownRef.current) {
      const dx = e.clientX - mouseDownPosRef.current.x;
      const dy = e.clientY - mouseDownPosRef.current.y;
      const distanceSquared = dx * dx + dy * dy;
      
      // If dragged more than 8 pixels, or mouse held down, trigger drag
      if (
        distanceSquared > 8 * 8 ||
        Date.now() - mouseDownPosRef.current.time > 150
      ) {
        lastInputTypeRef.current = "MOUSE_DRAG";
        clickToMoveTargetRef.current = null;
      }
    }
  };

  /** The point of space under a point of the screen. */
  const worldAt = (clientX: number, clientY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect(), cam = cameraStateRef.current;
    if (!rect || rect.width === 0 || rect.height === 0) return null;
    return {
      x: cam.cameraX + (clientX - rect.left) * cam.viewportWidth / rect.width / cam.zoom,
      y: cam.cameraY + (clientY - rect.top) * cam.viewportHeight / rect.height / cam.zoom,
    };
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    holdRef.current = null;
    if (!isPlaying || isPaused) return;
    // C13: a genuine QA projectile pointer release must NEVER become a normal
    // click-to-move command. Normal mode input remains unchanged.
    if (import.meta.env.DEV && architectQaBossRef.current !== null) {
      isMouseDownRef.current = false;
      return;
    }
    isMouseDownRef.current = false;
    if (e.pointerType === "mouse" && e.button === 2) return;
    
    const duration = Date.now() - mouseDownPosRef.current.time;
    const dx = e.clientX - mouseDownPosRef.current.x;
    const dy = e.clientY - mouseDownPosRef.current.y;
    const distanceSquared = dx * dx + dy * dy;

    if (
      duration < 200 &&
      distanceSquared < 10 * 10
    ) {
      // ES-19C: with a joystick on screen, a tap in space is an order to the swarm.
      const orders = e.pointerType !== "mouse" && viewportProfile.touchControlsRecommended;
      // It's a click-to-move tap!
      if (!orders) lastInputTypeRef.current = "CLICK_TO_MOVE";
      
      // Calculate destination coordinates
      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const cam = cameraStateRef.current;
        const scaleX = cam.viewportWidth / rect.width;
        const scaleY = cam.viewportHeight / rect.height;
        const logicalX = (e.clientX - rect.left) * scaleX;
        const logicalY = (e.clientY - rect.top) * scaleY;
        const worldX = cam.cameraX + logicalX / cam.zoom;
        const worldY = cam.cameraY + logicalY / cam.zoom;

        if (orders) { sendSignal(worldX, worldY); return; }
        clickToMoveTargetRef.current = { x: worldX, y: worldY };
        pointerRef.current = { x: worldX, y: worldY };
      }
    } else {
      // Released a drag: stop immediately!
      if (lastInputTypeRef.current === "MOUSE_DRAG") {
        lastInputTypeRef.current = "NONE";
        pointerRef.current = { x: playerPosRef.current.x, y: playerPosRef.current.y };
      }
    }
  };

  // --- MOBILE / ANDROID HELD-DIRECTION INPUT ---
  // ES-14A — `npm run sim` only. MODE is a compile-time constant, so normal
  // web/Android builds drop this block entirely (see check-sim-isolation).
  // It exposes live refs to a bot; it never changes rules, HP or rewards.
  if (import.meta.env.MODE === "sim") {
    (window as unknown as { __ORBI_SIM__?: Record<string, unknown> }).__ORBI_SIM__ = {
      playerPosRef, swarmRef, enemiesRef, projectilesRef, resourcesRef,
      shieldRef, scoreRef, currentWaveRef, waveActiveRef, keysPressedRef,
      isPausedRef, isUpgradeSelectionOpenRef, activeRunUpgradesRef,
      activeFormationRef, bossRef, bossActiveRef, bossIntroTimeRef, arriveInWorld, runEnemiesDestroyedRef,
      runtimeProgressionRef, timeElapsedRef, invincibilityTimerRef,
      loopActiveRef, combatResonanceRef, fusionEnergyRef,
      triggerUpgradeSelection, relicFallRef, logbookRef, runFindingsRef, trailPointsRef, expeditionRef, startExpeditionGame, startDailyGame, dailyRef, dailyDrawRef, upgradeChoices, travelTo, defendFromMap, returnFromExpedition, readsExpeditionMap,
      worldLawRef, lawsTamedRef, crossfireTallyRef, collectOmens, anatomyRef, seatEnergy, anomalyRef, startAnomaly: (id: AnomalyId, sector: number) => { anomalyRef.current = createAnomaly(id, sector); }, signalRef, sendSignal, thirdRef, thirdFoundRef, circuitRef, circuitNoticeRef, cargoHoldRef, duoRef, duoNoticeMsRef, postsRef, holdAt, pactRef, handlePact, danceRef, handlePlay, debtRef, debtorRef, collectorRef, asksTruce, postNoticeMsRef, spaceRef, spaceNamedRef, touchSpace, floodSpace, foodRef, foodTallyRef, huntRef, memoryRef, voyageRef, prowlsAt, ascentRef, arena: () => ({ width: WORLD_WIDTH, height: WORLD_HEIGHT }), summitRef, startSummitGame, takeLoan, realmRef, startRealmGame, journeyRef, startUniverseGame, labRef, startLab, labPuzzles: LAB_PUZZLES, propulsionDashRef, handleConvergenceActivation, plantRef, lightPlant, breathRef, handleBreath, bossContractRef, contractOfferRef, signBossContract, bossCurrentAttackRef, damagePlayer, lastFormationChangeMsRef, powerPlants: POWER_PLANTS, projectTamingGoal, handleDashActivation, gaiaMomentMsRef, spawnRaider, stolenOrbiRef, raiderTallyRef,
      portalsRef, routeRef, echoRecordRef, spawnEcho, settleSectorRoute, waveBreakTimerRef, triggerGameOver, bossDefeatedSequenceActiveRef, bossDefeatedSequenceTimerRef, missionRef, missionTallyRef, projectMissionGoal, feelingsRef, feelTogether, cameraStateRef,
      isGameOver, victory, activeThreatIntel, activeBiome,
      addSwarmMember, shootFromSwarm, selectUpgradeByIndex, setPausedState,
      setActiveThreatIntel, triggerFormationChange, handleOverdriveActivation,
      startCampaignGame, startWorldRouteGame, startFerrumWorldRouteGame,
      startPyraWorldRouteGame, startInfiniteGame,
      // Walks the session to a later sector, through the same steps a pilot would.
      jumpInfinite: (sector: number) => {
        const runtime = runtimeProgressionRef.current;
        if (runtime.mode !== "INFINITE") return;
        let { session } = runtime;
        while (session.currentSector < sector) session = advanceInfiniteSession(session);
        runtimeProgressionRef.current = createInfiniteRuntimeState(session);
        currentWaveRef.current = sector;
        enterInfiniteWorld(sector);
      },
      createEnemyIndex: (items: Enemy[]) => buildSpatialIndex(items, {
        cellSize: ENEMY_SPATIAL_CELL_SIZE,
        getX: (enemy) => enemy.x,
        getY: (enemy) => enemy.y,
        getRadius: (enemy) => enemy.size,
        include: (enemy) => !enemy.isDead,
      }),
    };
  }

  const setMobileAnalogVector = (vector: AnalogVector) => {
    if (!isPlaying || isPausedRef.current || isGameOver || isUpgradeSelectionOpenRef.current) {
      analogJoystickRef.current = { x: 0, y: 0 };
      return;
    }
    analogJoystickRef.current = projectAnalogMotion(vector);
  };

  // ES-20E: a controller speaks the words of the keyboard, so every rule of a key is a rule of its button.
  useGamepad({
    fighting: () => isPlaying && !isPausedRef.current && !isGameOver && !isPhotoMode && !isUpgradeSelectionOpenRef.current &&
      !contractOfferRef.current && !activeThreatIntel && mobilePanel === "closed" && bossIntroTimeRef.current === null && !readsExpeditionMap(),
    onVector: setMobileAnalogVector,
    onFormation: (step) => triggerFormationChange(cycleFormation(activeFormationRef.current, step)),
  });

  const getFormationMostUsed = (): RunArchiveEntry["mostUsedFormation"] => {
    let best: RunArchiveEntry["mostUsedFormation"] = "none";
    let max = 0;
    for (const [f, count] of Object.entries(formationUseCountsRef.current)) {
      if (count > max) {
        max = count;
        best = f as RunArchiveEntry["mostUsedFormation"];
      }
    }
    return best;
  };

  const getBestOrbiType = () => {
    let bestStage = 1;
    swarmRef.current.forEach(m => {
      if (m.evolutionStage && m.evolutionStage > bestStage) {
        bestStage = m.evolutionStage;
      }
    });
    return `STAGE ${bestStage}`;
  };

  const getBossResult = () => {
    if (
      victory ||
      runCommitLedgerRef.current.campaignVictoryCommitted
    ) {
      return "DEFEATED";
    }
    if (currentWave === 10) return "SURVIVED PHASE 1";
    return "NOT ENCOUNTERED";
  };

  const currentThreatDescriptor =
    getCurrentRuntimeDescriptor();

  const sectorKey = `waves.${currentThreatDescriptor.sector}`;
  /** What to call this place when it is not a sector: a duel of the Summit, or the laboratory. */
  const realm = realmRef.current, realmSpec = realm && REALMS[realm.id];
  const placeName = realm ? realm.id !== "NIGHT" ? realm.id : language === "es" ? `Noche ${realm.night.night} de ${NIGHTS}` : `Night ${realm.night.night} of ${NIGHTS}`
    : summitRef.current ? duelName(summitRef.current) : labRef.current ? (language === "es" ? "Laboratorio" : "Laboratory") : undefined;
  const placeTitle = realm ? realm.id === "NULA" ? NULA_SECTORS[Math.max(0, realm.nula.stage - 1)].name[language] : realm.id === "MAREA" ? TIDE_SEAS[Math.max(0, realm.tide.stage - 1)].name[language] : realmSpec!.line[language]
    : summitRef.current ? duelRival(summitRef.current) : labRef.current
    ? labRef.current.puzzle?.title[language] ?? (language === "es" ? "Espacio libre" : "Free space") : undefined;
  const placeGoal = labRef.current ? labRef.current.puzzle?.goal[language] ?? (language === "es"
    ? "Prueba lo que quieras: aquí nadie cae" : "Try whatever you like: nobody falls here") : undefined;
  const sectorBrief = realm ? { title: `${placeName} · ${placeTitle}`, advice: realmSpec!.rule[language] } : labRef.current ? { title: `${placeName} · ${placeTitle}`, advice: placeGoal! }
    : summitRef.current
    ? { title: `${duelName(summitRef.current)} · ${duelRival(summitRef.current)}`, advice: language === "es"
        ? "Mira dónde avisa cada ataque y castiga el núcleo cuando quede expuesto. El ataque prestado se lanza solo."
        : "Watch where each attack warns and punish the core when it is exposed. The attack on loan fires by itself." }
    : universeNow()
    ? { title: `${universeNow()!.name} · ${depthIn(currentWaveRef.current)} ${language === "es" ? "de" : "of"} ${UNIVERSE_SPAN}`, advice: universeNow()!.law.rule[language] }
    : currentThreatDescriptor.sourceMode === "INFINITE"
    ? { title: `Sector ${currentThreatDescriptor.sector}`, advice: language === "es"
        ? "Más allá del Devorador cada mundo vuelve con otras reglas. Mira la ley y la anomalía bajo la misión."
        : "Beyond the Devourer every world returns with other rules. Watch the law and the anomaly below the mission." }
    : { title: `Sector ${currentWave} · ${translate(`${sectorKey}.name`)}`, advice: translate(`${sectorKey}.tacticalAdvice`) };

  // C10 only PROJECTS touch eligibility; the same old guarded callbacks do all actions.
  const qaTouchBoss = architectQaBossRef.current;
  const qaTouchGuard = architectQaGuardRef.current;
  const qaTouchAccess = import.meta.env.DEV
    ? projectBlackoutArchitectDevQaTouchAccess({
        explicitDev: true,
        isPlaying,
        inCampaign: runtimeProgressionRef.current.mode === "CAMPAIGN",
        isWaveBreak,
        isPaused,
        isGameOver,
        isPhotoMode,
        isUpgradeSelectionOpen,
        normalEncounterBusy: waveActiveRef.current || bossActiveRef.current ||
          bossDefeatedSequenceActiveRef.current ||
          (!architectQaVisible &&
            (bossRef.current !== null || enemiesRef.current.length !== 0)),
        qaActive: architectQaVisible,
        guardCurrent: qaTouchBoss !== null && qaTouchGuard !== null &&
          architectEngineIdentityOwnerRef.current?.isCurrent(
            qaTouchGuard, qaTouchBoss, bossRef.current, enemiesRef.current,
          ) === true,
        directorActive: architectQaDirectorRef.current !== null,
      })
    : null;

  return (
    <div
      className="orbi-game-root w-full min-h-screen bg-slate-950 flex flex-col items-center justify-center overflow-x-hidden relative select-none"
      data-viewport-class={viewportProfile.className}
      data-viewport-orientation={viewportProfile.orientation}
      data-shell-density={viewportProfile.shellDensity}
      data-auxiliary-decks={viewportProfile.auxiliaryDeckMode}
      data-touch-controls={
        viewportProfile.touchControlsRecommended
          ? "recommended"
          : "fallback"
      }
      data-short-landscape={
        viewportProfile.shortLandscape
          ? "true"
          : "false"
      }
      data-photo-mode={isPhotoMode ? "true" : "false"}
      data-selected-game-mode={worldRouteSelected ? "WORLD_ROUTE" : presentationMode}
      data-immersive-landscape={isPlaying && immersiveLandscapeMode ? "true" : "false"}
      data-web-immersive={isPlaying && immersiveWebLandscape ? "true" : "false"}
      data-mobile-panel={isPlaying && immersiveLandscapeMode ? mobilePanel : "closed"}
      data-photo-filter={photoFilterId}
    >
      
      {/* INITIAL START SCREEN MENUS */}
      {!isPlaying && (
        <StartScreen
          stats={stats}
          onStartGame={startCampaignGame}
          onStartWorldRoute={startWorldRouteGame}
          onStartFerrumRoute={startFerrumWorldRouteGame}
          onStartPyraRoute={startPyraWorldRouteGame}
          onStartInfinite={startInfiniteGame}
          onStartExpedition={startExpeditionGame}
          onStartDaily={startDailyGame}
          onStartNula={() => startRealmGame("NULA")}
          onStartNight={() => startRealmGame("NIGHT")}
          onStartMarea={() => startRealmGame("MAREA")}
          onStartSimbia={() => startRealmGame("SIMBIA")}
          onStartUniverse={startUniverseGame}
          onStartSummit={startSummitGame}
          onOpenLab={() => setLabMapOpen(true)}
          onStartScoreAttack={() => {
            void startGameWithMode("SCORE_ATTACK");
          }}
          onResetStats={() => {
            // Starting from scratch forgets the records, not how this pilot likes to play.
            const defaults = {
              ...resetGameStats(),
              audioMuted: stats.audioMuted, musicEnabled: stats.musicEnabled, soundEffectsEnabled: stats.soundEffectsEnabled,
              qualityPreset: stats.qualityPreset, screenShakeMode: stats.screenShakeMode, flashIntensity: stats.flashIntensity,
              coreLabelsMode: stats.coreLabelsMode, bossLabelsMode: stats.bossLabelsMode,
            };
            saveGameStats(defaults);
            clearLogbook();
            clearBestiary();
            clearNexus();
            clearPlay();
            creaturesRef.current = createCreatureWatch();
            setStats(defaults);
            setHighScore(0);
            setUpgradesLevel({
              hydrogen_deflector: 0,
              quantum_core: 0,
              fusion_resonator: 0,
              nano_catalyst: 0,
              mitosis_relic: 0
            });
            postDialogue("COMPANION", COMPANION.fresh());
          }}
          onToggleMute={toggleMute}
          onToggleMusic={toggleMusic}
          onToggleEffects={toggleEffects}
          onChangeSettings={changeSettings}
        />
      )}

      {!isPlaying && labMapOpen && (
        <LabMap language={language} last={labLastRef.current.at} free={labLastRef.current.free} onEnter={startLab}
          onEnterFree={(crew, visitors) => startLab("FREE", { crew, visitors })} onLeave={() => setLabMapOpen(false)} />
      )}

      {/* PAUSE MENU DRAWERS */}
      {isPlaying && isPaused && !isPhotoMode && mobilePanel === "closed" && !activeThreatIntel && (
        <PauseMenu
          asksRestart={pauseAsksRestart}
          anatomy={anatomyPlaces}
          onCycleAnatomy={cycleAnatomy}
          ownedEnergies={swarmRef.current.map((member) => member.energyId ?? "")}
          onLightPlant={lightPlant}
          heroes={heroesOf(memoryRef.current, swarmRef.current)}
          onResume={togglePause}
          onRestart={restartRun}
          onEnterPhotoMode={enterPhotoMode}
          onExitToMenu={exitToMenu}
          audioMuted={audioMuted}
          musicEnabled={stats.musicEnabled !== false}
          soundEffectsEnabled={stats.soundEffectsEnabled !== false}
          onToggleMute={toggleMute}
          onToggleMusic={toggleMusic}
          onToggleEffects={toggleEffects}
          stats={stats}
          onChangeSettings={changeSettings}
          sector={currentWave}
          place={placeName}
          score={score}
        />
      )}

      {isPhotoMode && photoHintVisible && (
        <PhotoModeOverlay
          activeFilterId={photoFilterId}
          visible={true}
          onPick={pickPhotoFilter}
          onSave={savePhoto}
          saved={photoSaved}
          shares={viewportProfile.touchControlsRecommended}
          onExit={exitPhotoMode}
        />
      )}
      {/* WEB UX01B: even after the temporary photo toolbar fades out,
          desktop players must never be trapped in a blank battlefield. */}
      {isPhotoMode && !photoHintVisible && immersiveWebLandscape && (
        <WebPhotoReturn onExit={exitPhotoMode} />
      )}

      {/* GAMEOVER / VICTORY SUMMARY BOARDS */}
      {isGameOver && (
        <ResultScreen
          presentationMode={presentationMode}
          victory={victory}
          score={score}
          highScore={highScore}
          scoreAttackBestScore={stats.scoreAttackBestScore}
          waveReached={lastSectorFought()}
          maxSwarmSize={runMaxSwarmSizeRef.current}
          enemiesDestroyed={runEnemiesDestroyedRef.current}
          nanoCreditsGained={runNanoCreditsEarnedRef.current}
          bestInfiniteSector={stats.bestInfiniteSector}
          bestInfiniteWave={stats.bestInfiniteWave}
          infiniteMinibossesDefeated={stats.infiniteMinibossesDefeated}
          infiniteBossRematchesDefeated={stats.infiniteBossRematchesDefeated}
          recentRunArchive={stats.recentRunArchive}
          onRestart={restartRun}
          onExitToMenu={() => {
            setIsPlaying(false);
            setIsGameOver(false);
            setPresentationMode("CAMPAIGN");
            worldRouteRunActiveRef.current = false;
            setWorldRouteSelected(false);
            expeditionRef.current = null;
            summitRef.current = null;
            realmRef.current = null;
          }}
          activeRunUpgrades={activeRunUpgrades}
          strongestAffinity={getStrongestAffinity()}
          formationMostUsed={getFormationMostUsed()}
          bestOrbiType={getBestOrbiType()}
          bossResult={getBossResult()}
          wasRerollUsed={wasRerollUsed}
          runDuration={runEndTimeRef.current > 0 ? runEndTimeRef.current - runStartTimeRef.current : Date.now() - runStartTimeRef.current}
          followersRemaining={swarmRef.current.length}
          bossDamageDealt={bossDamageDealtRef.current}
          shieldNodesDestroyed={bossShieldNodesDestroyedRef.current}
          damageTaken={bossDamageTakenRef.current}
          phaseReached={bossMaxPhaseReachedRef.current}
          shareRun={runStory}
          homecoming={homecoming}
          dailyResult={dailyResult}
          findings={runFindingsRef.current}
          creatures={creaturesRef.current.news}
          echoSector={echoSector}
          expedition={expeditionRef.current}
          trophies={trophies}
          realm={realmRef.current} realmRecord={realmRecord}
          summit={summitRef.current} summitRecord={summitRecord} summitMs={timeElapsedRef.current}
          firstVictoryUnlocked={victory && !(stats.bossVictories && stats.bossVictories > 0)}
        />
      )}

      {isPlaying && !isGameOver && !isUpgradeSelectionOpen && readsExpeditionMap() && expeditionRef.current && (
        <ExpeditionMap expedition={expeditionRef.current} language={language} day={dailyRef.current}
          onTravel={travelTo} onDefend={defendFromMap} onReturn={returnFromExpedition} onLeave={exitToMenu} />
      )}

      {isPlaying && jumps > 0 && <HyperJump key={jumps} quiet={stats.flashIntensity === "REDUCED"} />}

      {/* MID-RUN UPGRADE CARD SELECTION SELECTOR POPUP OVERLAY */}
      {contractOffer && !isGameOver && (
        <BossContractScreen bossName={contractOffer.bossName} foe={getBossChassisProfile(contractOffer.chassis).enemyType} color={contractOffer.color}
          clauses={contractOffer.clauses} language={language} onSign={signBossContract} />
      )}

      {isPlaying && !isGameOver && summitRef.current && choosesLoan(summitRef.current) && (
        <SummitClimb key={summitRef.current.duel} summit={summitRef.current} language={language} onTake={takeLoan} />
      )}

      {isUpgradeSelectionOpen && !contractOffer && !choosesLoan(summitRef.current) && (
        <UpgradeSelector
          choices={upgradeChoices}
          onSelect={selectUpgrade}
          onReroll={handleReroll}
          rerollsRemaining={rerollsRemaining}
          activeRunUpgrades={activeRunUpgrades}
        />
      )}

      {/* CINEMATIC WAVE INTRODUCTION BANNER OVERLAY */}
      {waveIntroConfig && waveIntroText && !realmBanner && !isGameOver && !isPhotoMode && !isPaused && !readsExpeditionMap() && !isUpgradeSelectionOpen && (
        <div className="orbi-wave-intro fixed inset-0 z-40 pointer-events-none select-none" aria-live="polite">
          {/* ES-20B: the name of the place written over space, never a card over the fight. */}
          <div className="orbi-wave-intro-card" style={{ "--tone": waveIntroConfig.introColor } as React.CSSProperties}>
            <span>
              {summitRef.current ? duelName(summitRef.current)
                : expeditionRef.current
                ? `${language === "es" ? "Parada" : "Stop"} ${stopOfSector(currentWave)} ${language === "es" ? "de" : "of"} ${EXPEDITION_STOPS}`
                : `Sector ${currentWave}`}
              {waveIntroText.modifier && <em>{waveIntroText.modifier}</em>}
            </span>
            {/* ES-23C: at the end of a trip waits someone with a name. */}
            <h2>{expeditionRef.current && currentWave === BOSS_WAVE_NUMBER ? expeditionRef.current.quarry.name : waveIntroText.title}</h2>
            {waveIntroMission ? (
              <p className="orbi-wave-intro-mission" data-testid="orbi-sector-mission">
                <strong>{waveIntroMission.title[language]}</strong> {waveIntroMission.how[language]}
              </p>
            ) : waveIntroLaw ? (
              <p className="orbi-wave-intro-mission" data-testid="orbi-world-law">
                <strong>{waveIntroLaw.name[language]}</strong> {waveIntroLaw.rule[language]}
              </p>
            ) : (
              <p className="orbi-wave-intro-advice">{waveIntroText.advice}</p>
            )}
          </div>
        </div>
      )}

      {/* ES-28: the name of the place, or of the hour, written over space in the same way. */}
      {realmBanner && isPlaying && !isGameOver && !isPhotoMode && !isPaused && !isUpgradeSelectionOpen && (
        <div data-told="true" className="orbi-wave-intro fixed inset-0 z-40 pointer-events-none select-none" aria-live="polite" data-testid="orbi-realm-banner">
          <div className="orbi-wave-intro-card" style={{ "--tone": realmBanner.color } as React.CSSProperties}>
            <span>{realmBanner.over}</span>
            <h2>{realmBanner.title}</h2>
            <p className="orbi-wave-intro-advice">{realmBanner.text}</p>
          </div>
        </div>
      )}

      {/* CORE ACTIVE HUD IN-GAME BAR */}
      {isPlaying && (
        <div className="orbi-game-shell w-full mx-auto space-y-2.5 animate-fadeIn flex flex-col flex-1 justify-center">
          
          {/* MAIN GAME WORKSPACE GRID (Section 3: layout-workspace) */}
          <div className="orbi-game-workspace w-full items-start">
            
            {/* COLUMN 1: TACTICAL RAIL (Left Column) */}
            <div className={`orbi-tactical-rail ${isLeftPanelCollapsed ? "orbi-side-deck--collapsed overflow-hidden" : "orbi-side-deck--expanded"} flex flex-col gap-3 transition-all duration-300 shrink-0 bg-slate-950/70 border border-slate-900 rounded-xl p-3 shadow-xl backdrop-blur-md text-white`}>
              
              <div className="flex justify-between items-center border-b border-slate-900 pb-2">
                {!isLeftPanelCollapsed ? (
                  <span className="text-sm font-bold">{language === "es" ? "Táctica" : "Tactics"}</span>
                ) : (
                  <span className="text-xs font-bold">{language === "es" ? "Tác" : "Tac"}</span>
                )}
                <button
                  onClick={() => { setIsLeftPanelCollapsed(!isLeftPanelCollapsed); playClickSound(); }}
                  className="p-1 hover:bg-slate-900 rounded text-slate-400 hover:text-white transition font-mono"
                  title={isLeftPanelCollapsed ? (language === "es" ? "Abrir Táctica" : "Open Tactics") : (language === "es" ? "Cerrar Táctica" : "Close Tactics")}
                >
                  {isLeftPanelCollapsed ? "»" : "«"}
                </button>
              </div>

              {(!isLeftPanelCollapsed || mobilePanel === "tactica") && (
                <div className="orbi-side-deck-content orbi-tactical-premium-content">
                  <BattleTactics language={language} active={activeFormation} onFormation={triggerFormationChange}
                    upgrades={activeRunUpgrades} place={sectorBrief}
                    crew={swarmRef.current.map(({ energyId }) => energyId)} />
                </div>
              )}
            </div>

            {/* COLUMN 2: BATTLEFIELD CORE (Center Column) */}
            <div className="orbi-battlefield flex-1 flex flex-col gap-2">
              <GameHud
                presentationMode={presentationMode}
                score={score}
                shield={shield}
                shieldMax={SHIELD_MAX + (upgradesLevel.hydrogen_deflector || 0) * 15 + (activeRunUpgrades.foton_integrity || 0) * 30}
                swarmSize={swarmSize}
                currentWave={currentWave}
                placeName={placeName}
                placeTitle={placeTitle}
                placeGoal={placeGoal}
                waveName={waveName}
                isWaveBreak={isWaveBreak}
                waveBreakTimeLeft={waveBreakTimeLeft}
                audioMuted={audioMuted}
                musicEnabled={stats.musicEnabled !== false}
                onToggleMusic={toggleMusic}
                isPaused={isPaused}
                nanoCredits={nanoCredits}
                combatChain={combatResonanceView.chain}
                combatResonance={combatResonanceView.resonance}
                combatResonanceTier={combatResonanceView.tier}
                combatScoreMultiplier={combatResonanceView.scoreMultiplier}
                combatOverdriveActive={combatOverdriveView.active}
                combatOverdriveCanActivate={combatOverdriveView.canActivate}
                combatOverdriveActionEnabled={
                  combatOverdriveView.canActivate &&
                  !isPaused &&
                  !isGameOver &&
                  !isPhotoMode &&
                  !isUpgradeSelectionOpen
                }
                combatOverdriveRemainingMs={combatOverdriveView.remainingMs}
                combatOverdriveReentryLocked={combatOverdriveView.reentryLocked}
                combatOverdriveReentryRemainingMs={combatOverdriveView.reentryRemainingMs}
                onActivateOverdrive={handleOverdriveActivation}
                dashActive={dashView.active}
                dashCanActivate={dashView.canActivate && !isPaused && !isGameOver && !isPhotoMode && !isUpgradeSelectionOpen}
                dashCooldownRemainingMs={dashView.cooldownRemainingMs}
                onActivateDash={handleDashActivation}
                convergence={convergenceView}
                onActivateConvergence={handleConvergenceActivation}
                play={danceView}
                onPlay={handlePlay}
                onTogglePause={mobilePanel !== "closed" ? () => changeImmersivePanel("closed") : togglePause}
                onToggleMute={toggleMute}
                immersive={immersiveLandscapeMode}
                webImmersive={immersiveWebLandscape}
                webFullscreen={browserFullscreen}
                webFullscreenAvailable={browserFullscreenAvailable}
                onToggleWebFullscreen={immersiveWebLandscape ? toggleBrowserFullscreen : undefined}
                mobilePanel={mobilePanel}
                onMobilePanelChange={changeImmersivePanel}
              />

              {/* C10: deliberate touch/keyboard buttons OUTSIDE the Canvas firing surface. */}
              {qaTouchAccess !== null && (
                <div
                  role="group"
                  aria-label="Blackout Architect developer QA touch controls"
                  data-testid="architect-qa-touch-dock"
                  data-qa-pattern={architectQaGridLockRef.current !== null ? "GRID_LOCK" :
                    architectQaVectorTideRef.current !== null ? "VECTOR_TIDE" :
                    architectQaSectorWallRef.current !== null ? "SECTOR_WALL" : "NONE"}
                  data-qa-director={architectQaDirectorRef.current !== null ? "AUTO" : "MANUAL"}
                  className="w-full flex flex-wrap items-center justify-center gap-2 rounded-md border border-cyan-500/30 bg-slate-950/95 px-2 py-1.5 text-[10px] font-mono text-cyan-100"
                >
                  <span className="font-bold text-cyan-300">DEV ARCHITECT QA</span>
                  <button
                    type="button"
                    aria-label={qaTouchAccess.qaToggleLabel + " Blackout Architect QA"}
                    aria-pressed={architectQaVisible}
                    disabled={!qaTouchAccess.qaToggleEnabled}
                    className="min-h-[40px] rounded border border-cyan-500/60 px-3 py-2 font-bold touch-manipulation disabled:opacity-35"
                    onPointerDown={e => e.stopPropagation()}
                    onPointerUp={e => e.stopPropagation()}
                    onClick={e => {
                      e.preventDefault(); e.stopPropagation();
                      toggleArchitectQaDiagnostic();
                    }}
                  >{qaTouchAccess.qaToggleLabel}</button>
                  <button
                    type="button"
                    aria-label={qaTouchAccess.directorToggleLabel + " QA pattern director"}
                    aria-pressed={qaTouchAccess.directorToggleLabel === "DISABLE AUTO"}
                    disabled={!qaTouchAccess.directorToggleEnabled}
                    className="min-h-[40px] rounded border border-cyan-500/60 px-3 py-2 font-bold touch-manipulation disabled:opacity-35"
                    onPointerDown={e => e.stopPropagation()}
                    onPointerUp={e => e.stopPropagation()}
                    onClick={e => {
                      e.preventDefault(); e.stopPropagation();
                      toggleArchitectQaPatternDirector();
                    }}
                  >{qaTouchAccess.directorToggleLabel}</button>
                  <button
                    type="button"
                    aria-label="Select next QA attack pattern"
                    disabled={!qaTouchAccess.patternNextEnabled}
                    className="min-h-[40px] rounded border border-cyan-500/60 px-3 py-2 font-bold touch-manipulation disabled:opacity-35"
                    onPointerDown={e => e.stopPropagation()}
                    onPointerUp={e => e.stopPropagation()}
                    onClick={e => {
                      e.preventDefault(); e.stopPropagation();
                      toggleArchitectQaAttackSelection();
                    }}
                  >{qaTouchAccess.patternNextLabel}</button>
                </div>
              )}

              {/* C12: actual DEV QA messages in normal flow, never covering the physical Canvas. */}
                {import.meta.env.DEV && architectQaLossVisible && !architectQaVisible && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="w-full min-w-0 max-w-full rounded-md border border-rose-500/60 bg-slate-950/90 px-2 py-1.5 text-[10px] leading-snug font-bold tracking-wide break-words text-rose-200"
                  >
                    DEV QA FAILED — ARCHITECT ATTACK HULL 0 HP · NO GLOBAL GAME OVER · Ctrl+Alt+Shift+F9 to retry
                  </div>
                )}

                {import.meta.env.DEV && architectQaDefeatVisible && !architectQaVisible && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="w-full min-w-0 max-w-full rounded-md border border-amber-500/60 bg-slate-950/90 px-2 py-1.5 text-[10px] leading-snug font-bold tracking-wide break-words text-amber-200"
                  >
                    DEV QA COMPLETE — ARCHITECT CORE 0 HP · NO REWARDS · Ctrl+Alt+Shift+F9 restarts QA
                  </div>
                )}

                {import.meta.env.DEV && architectQaVisible && (
                  <div
                    role="status"
                    aria-live="polite"
                    data-testid="architect-qa-status"
                    className="w-full min-w-0 max-w-full rounded-md border border-cyan-500/60 bg-slate-950/90 px-2 py-1.5 text-[10px] leading-snug font-bold tracking-wide break-words text-cyan-200"
                  >
                    DEV QA — ARCHITECT ANCHOR HITS · WAVES/AI FROZEN · CLICK TO FIRE · Ctrl+Alt+Shift+F9 exits
                    <div className="mt-1 text-cyan-100/80">WASD / ARROWS / TOUCH — MOVE FOTON · Single-shot QA targeting</div>
                  </div>
                )}

              {/* CANVAS INTERACTIVE PORT */}
              <div className="w-full flex flex-col items-center justify-center relative bg-slate-950 border border-slate-900 rounded-lg overflow-hidden p-1">
                <EnergySwarmCanvas
                  canvasRef={canvasRef}
                  logicalWidth={panoramicViewport.width}
                  logicalHeight={panoramicViewport.height}
                  isPaused={isPaused && !isPhotoMode}
                  activeBiome={activeBiome}
                  activeFormation={activeFormation}
                  playerPos={playerPosRef.current}
                  playerFlash={playerFlashRef.current}
                  flashIntensity={stats.flashIntensity || "FULL"}
                  cameraOffset={cameraOffsetRef.current}
                  drawNebula={getQualityConfig(stats.qualityPreset).drawNebula}
                  drawPlanets={getQualityConfig(stats.qualityPreset).drawPlanets}
                  maxDpr={getQualityConfig(stats.qualityPreset).maxDPR}
                  qualityPreset={stats.qualityPreset}
                  screenShake={screenShakeRef.current}
                  swarm={swarmRef.current}
                  enemies={enemiesRef.current}
                  projectiles={projectilesRef.current}
                  resources={resourcesRef.current}
                  particles={particlesRef.current}
                  bossActive={bossActiveRef.current}
                  onPointerMove={handlePointerMove}
                  onPointerDown={handlePointerDown}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={() => { holdRef.current = null; }}
                  time={timeElapsedRef.current}
                />

                {performanceDiagnosticsEnabled && (
                  <PerformanceDiagnosticsOverlay
                    snapshot={performanceDiagnosticsSnapshot}
                    evidenceStatus={performanceEvidenceStatus}
                    evidenceSamples={performanceEvidenceSamples}
                    evidenceTargetSamples={
                      PERFORMANCE_EVIDENCE_TARGET_SAMPLES
                    }
                  />
                )}

                {/* IMMERSIVE BOSS HUD OVERLAY */}
                {bossActiveRef.current && bossRef.current && !bossRef.current.isDead && (
                  <BossHudOverlay
                    bossPhase={bossPhase}
                    bossHp={bossHp}
                    bossMaxHp={bossMaxHp}
                    bossIntroTime={bossIntroTime}
                    bossTransitionName={bossTransitionName}
                    bossAttackName={bossAttackName}
                    bossNextAttackName={bossNextAttackName}
                    bossShieldNodes={bossShieldNodes}
                    isCoreExposed={isCoreExposed}
                    bossLabelsMode={stats.bossLabelsMode || "FULL"}
                    bossChassis={bossRef.current?.bossChassis ?? "DEVOURER"}
                    quarry={expeditionRef.current && { name: expeditionRef.current.quarry.name, broken: bossRef.current?.brokenPlates ?? 0 }}
                    fleesInS={huntSeconds}
                    infiniteBossIdentity={bossRef.current?.infiniteBossIdentity}
                    onSkipIntro={skipBossIntro}
                  />
                )}

                {realmRef.current && !isPaused && !isPhotoMode && !isGameOver && !isUpgradeSelectionOpen && mobilePanel === "closed" && (
                  <RealmHud run={realmRef.current} language={language} />
                )}
                {labRef.current && !isPaused && !isPhotoMode && mobilePanel === "closed" && (
                  <LabHud key={labRef.current.puzzle?.id ?? "FREE"} lab={labRef.current} language={language}
                    onAgain={() => enterLab(labRef.current!)} onNext={startLab} onMap={leaveLab} />
                )}
                {!isPaused && !isGameOver && !isPhotoMode && !isUpgradeSelectionOpen && (
                  <BreathButton charges={breathCharges} language={language}
                    touch={viewportProfile.touchControlsRecommended} onRelease={handleBreath} />
                )}
                {!isPaused && !isGameOver && !isPhotoMode && !isUpgradeSelectionOpen && (
                  realmRef.current?.id === "NULA" ? <HushButton run={realmRef.current} language={language}
                    touch={viewportProfile.touchControlsRecommended} onHush={handlePact} />
                  : <PactButton offer={pactView.offer} levels={pactView.levels} language={language}
                    touch={viewportProfile.touchControlsRecommended} onSeal={handlePact} />
                )}
                {/* MOBILE / ANDROID THUMB-ZONE CONTROLS */}
                <MobileTouchOverlay onVectorChange={setMobileAnalogVector}
                  onDash={handleDashActivation} dashActive={dashView.active}
                  dashReady={dashView.canActivate} dashCooldownRemainingMs={dashView.cooldownRemainingMs}
                  onOverdrive={handleOverdriveActivation}
                  onPlay={handlePlay} play={danceView}
                  onConvergence={handleConvergenceActivation}
                  convergenceReady={convergenceView.canActivate}
                  convergenceChanneling={convergenceView.channeling}
                  convergenceUsedThisWave={convergenceView.usedThisWave}
                  convergenceCooldownRemainingMs={convergenceView.cooldownRemainingMs}
                  overdriveCharge={combatResonanceView.resonance}
            overdriveReady={combatOverdriveView.canActivate}
                  overdriveActive={combatOverdriveView.active}
                  overdriveRemainingMs={combatOverdriveView.active ? combatOverdriveView.remainingMs : combatOverdriveView.reentryRemainingMs}
                  disabled={isPaused || isGameOver || isUpgradeSelectionOpen || isPhotoMode} />
                <MobileFormationCarousel
                  activeFormation={activeFormation}
                  onChangeFormation={triggerFormationChange}
                  disabled={isPaused || isGameOver || isUpgradeSelectionOpen}
                />
                <OrientationHint
                  enabled={
                    viewportProfile.landscapeAdvisoryRecommended && !immersiveLandscapeMode
                  }
                />
              </div>
            </div>

            {/* COLUMN 3: LOGISTICS DECK (Right Column) */}
            <div className={`orbi-logistics-deck ${isRightPanelCollapsed ? "orbi-side-deck--collapsed overflow-hidden" : "orbi-side-deck--expanded"} flex flex-col gap-2 transition-all duration-300 shrink-0`}>
              
              <div className="flex justify-between items-center bg-slate-950/70 border border-slate-900 rounded-lg p-2 text-white">
                {!isRightPanelCollapsed ? (
                  <span className="text-sm font-bold">{language === "es" ? "Equipo" : "Team"}</span>
                ) : (
                  <span className="text-xs font-bold">{language === "es" ? "Eq" : "Team"}</span>
                )}
                <button
                  onClick={() => { setIsRightPanelCollapsed(!isRightPanelCollapsed); playClickSound(); }}
                  className="p-1 hover:bg-slate-900 rounded text-slate-400 hover:text-white transition font-mono"
                  title={isRightPanelCollapsed ? (language === "es" ? "Abrir Equipo" : "Open Team") : (language === "es" ? "Cerrar Equipo" : "Close Team")}
                >
                  {isRightPanelCollapsed ? "«" : "»"}
                </button>
              </div>

              {!isRightPanelCollapsed && (
                <div className="orbi-side-deck-content animate-fadeIn">
                  <CompanionPanel
                    doctrineCapacity={getSwarmDoctrineCapacity(swarmDoctrineRef.current)}
                    stats={stats}
                    swarm={swarmRef.current}
                    dialogueLog={dialogueLog}
                    upgradesLevel={upgradesLevel}
                    nanoCredits={nanoCredits}
                    onBuyUpgrade={handleBuyUpgrade}
                  />
                </div>
              )}
            </div>

          </div>
        </div>
      )}

      {/* THREAT INTEL SYSTEM DIAGNOSTIC OVERLAY */}
      {activeThreatIntel && (
        <div
          className="orbi-threat-intel-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="threat-intel-title"
          aria-describedby="threat-intel-description"
          style={{ "--foe": foePortraitTone(activeThreatIntel) } as React.CSSProperties}
        >
          {/* ES-20B: whoever arrives is met in person, not on a form. */}
          <div className="orbi-threat-intel-dialog">
            <FoePortrait type={activeThreatIntel} />
            <div className="orbi-threat-intel-words">
              <div className="orbi-threat-intel-heading">
                <span>{language === "es" ? "Alguien nuevo se acerca" : "Someone new approaches"}</span>
                <h3 id="threat-intel-title">{threatIntelText?.name}</h3>
                <p id="threat-intel-description">{threatIntelText?.description}</p>
              </div>
              <div className="orbi-threat-intel-details">
                <p data-kind="warning">
                  <strong>{language === "es" ? "Así avisa" : "How it warns you"}</strong>
                  {threatIntelText?.telegraph}
                </p>
                <p data-kind="answer">
                  <strong>{language === "es" ? "Así se vence" : "How to beat it"}</strong>
                  {threatIntelText?.counter}
                </p>
              </div>
              <button type="button"
                autoFocus
                onClick={() => {
                  setActiveThreatIntel(null);
                  setPausedState(false);
                  playClickSound();
                }}
                className="orbi-threat-intel-continue"
              >
                {language === "es" ? "A pelear" : "Let's fight"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* UX12: gameplay shows game brand only; creator credits stay in Acerca de ORBI. */}
      {isPlaying && <div className="orbi-brand-footer" data-testid="orbi-game-brand">
        <img className="orbi-ux12-hud-logo" src={import.meta.env.BASE_URL + "ux12/orbi-energy-swarm-hud.svg"} alt="ORBI ENERGY SWARM" />
      </div>}

    </div>
  );
};
export default EnergySwarmGame;
