/**
 * ES-14C — the sector card and the enemy file, each in the pilot's language.
 * The ten sector translations already lived in i18n but nothing read them, and
 * the enemy file existed only in Spanish.
 */
import { t } from "../i18n";
import type { SupportedLanguage } from "../i18n/types";
import { EnemyType, type WaveConfig } from "./types";

type Pair = Readonly<Record<SupportedLanguage, string>>;
const pair = (es: string, en: string): Pair => ({ es, en });

const LEVELS: Readonly<Record<string, Pair>> = {
  LOW: pair("BAJO", "LOW"),
  MEDIUM: pair("MEDIO", "MEDIUM"),
  HIGH: pair("ALTO", "HIGH"),
  CRITICAL: pair("CRÍTICO", "CRITICAL"),
};

const MODIFIERS: Readonly<Record<string, Pair>> = {
  PARASITE_SPEED_SURGE: pair("PARÁSITOS VELOCES", "PARASITE SPEED SURGE"),
  DRONE_TARGETING_DENSITY: pair("MÁS DRONES APUNTANDO", "DENSE DRONE TARGETING"),
  MULTI_DIRECTIONAL_SPAWN: pair("LLEGAN DE TODOS LADOS", "MULTI-DIRECTIONAL SPAWN"),
  ELITE_SUPPORT: pair("APOYO DE ÉLITE", "ELITE SUPPORT"),
  DISRUPTION_INTENSITY: pair("PULSOS INTENSOS", "DISRUPTION INTENSITY"),
  BLACKOUT_HAZARD_ZONES: pair("POZOS BLACKOUT", "BLACKOUT HAZARD ZONES"),
  CORE_DROP_BOOST: pair("MÁS NÚCLEOS ORBI", "CORE DROP BOOST"),
  FINAL_SIEGE: pair("ASEDIO FINAL", "FINAL SIEGE"),
};

/** The three world bosses, and the two of the duels, replace the Campaign card of sector 10. */
const WORLD_BOSSES: Readonly<Record<string, { name: Pair; subtitle: Pair; advice: Pair }>> = {
  "Threshold Archon": {
    name: pair("Arconte del Umbral", "Threshold Archon"),
    subtitle: pair("ASTERIA // Guardián del Umbral Orbital", "ASTERIA // Guardian of the Orbital Threshold"),
    advice: pair(
      "Esquiva los rayos anunciados, cruza entre las balizas y ataca el núcleo cuando quede expuesto.",
      "Dodge announced beams, cross between beacon lanes and focus the core once it is exposed."),
  },
  "Omega Foundry": {
    name: pair("Fundición Omega", "Omega Foundry"),
    subtitle: pair("FERRUM // La fábrica que camina", "FERRUM // Walking Assembly Sovereign"),
    advice: pair(
      "Evita los pistones, destruye los engranajes y cruza entre las corrientes.",
      "Avoid the pistons, destroy the gears and cross between the currents."),
  },
  Solfernax: {
    name: pair("Solfernax", "Solfernax"),
    subtitle: pair("PYRA // Soberano del Núcleo Magmático", "PYRA // Sovereign of the Magma Core"),
    advice: pair(
      "Esquiva las rutas anunciadas, usa los pasillos centrales y ataca el reactor cuando se enfríe.",
      "Dodge announced routes, use the central lanes and hit the reactor once it cools."),
  },
  "The Reverse": {
    name: pair("El Reverso", "The Reverse"),
    subtitle: pair("Hecho con las energías que dejaste fuera", "Made of the energies you left out"),
    advice: pair(
      "Ataca con las energías que no llevas. Esquiva lo que dibuja y golpéalo cuando quede deslumbrado.",
      "It attacks with the energies you do not carry. Dodge what it draws and strike when it is dazzled."),
  },
  "The Cacophony": {
    name: pair("La Cacofonía", "The Cacophony"),
    subtitle: pair("Toca tu orquesta contra ti", "It plays your orchestra against you"),
    advice: pair(
      "Roba instrumentos y ataca al compás. Tócalos para recuperarlos: cada uno apaga un ataque.",
      "It steals instruments and strikes on the beat. Touch them to take them back: each one ends an attack."),
  },
};

export interface WaveIntroText {
  title: string;
  subtitle: string;
  advice: string;
  level: string;
  modifier: string | null;
  formation: string;
}

export const describeWaveIntro = (config: WaveConfig, language: SupportedLanguage): WaveIntroText => {
  const boss = WORLD_BOSSES[config.displayName];
  const key = `waves.${config.waveNumber}`;
  const modifier = config.environmentalModifier;
  return {
    title: boss ? boss.name[language] : t(`${key}.name`),
    subtitle: boss ? boss.subtitle[language] : t(`${key}.subtitle`),
    advice: boss ? boss.advice[language] : t(`${key}.tacticalAdvice`),
    level: LEVELS[config.warningLevel]?.[language] ?? config.warningLevel,
    modifier: modifier ? MODIFIERS[modifier]?.[language] ?? modifier.replace(/_/g, " ") : null,
    formation: t(`formations.${config.recommendedFormation}.name`),
  };
};

export interface ThreatIntelText { name: string; description: string; telegraph: string; counter: string }
type IntelEntry = Readonly<Record<keyof ThreatIntelText, Pair>>;

export const DEVOURER: IntelEntry = {
  name: pair("Devorador Blackout", "Blackout Devourer"),
  description: pair(
    "Un coloso que se alimenta de energía. Barre la arena con rayos y pozos de gravedad.",
    "A colossus that feeds on energy. It sweeps the arena with beams and gravity wells."),
  telegraph: pair(
    "Sus anillos se abren y brillan en rosa antes de cada ataque.",
    "Its rings open and glow pink before every attack."),
  counter: pair(
    "Destruye sus nodos orbitales. Con el núcleo expuesto, Círculo Colector hace el mayor daño.",
    "Destroy its orbital nodes. Once the core is exposed, Collector Circle deals the most damage."),
};

/** Also read by the creature log (bestiary.ts). */
export const INTEL: Partial<Record<EnemyType, IntelEntry>> = {
  [EnemyType.DRONE]: {
    name: pair("Dron de Asalto", "Assault Drone"),
    description: pair(
      "Enemigo ágil que apunta a distancia y dispara ráfagas de plasma.",
      "An agile enemy that aims from afar and fires plasma bursts."),
    telegraph: pair(
      "Una línea violeta intermitente apunta hacia ENERGY antes del disparo.",
      "A flickering violet line points at ENERGY before the shot."),
    counter: pair(
      "Guardia Cruzada le devuelve sus disparos. Escudo Protector lo alcanza desde lejos.",
      "Cross Guard sends its shots back. Protective Shield reaches it from afar."),
  },
  [EnemyType.DISRUPTOR]: {
    name: pair("Emisor Disruptor", "Disruptor Emitter"),
    description: pair(
      "Máquina pesada que emite pulsos y dispersa a tus ORBI.",
      "A heavy machine whose pulses scatter your ORBI."),
    telegraph: pair(
      "Un anillo cian se expande antes de la descarga.",
      "A cyan ring expands before the discharge."),
    counter: pair(
      "Sal del anillo antes de la descarga y atácalo desde lejos.",
      "Leave the ring before the discharge and attack from range."),
  },
  [EnemyType.BLACKOUT_ELITE]: {
    name: pair("Acorazado Blackout", "Blackout Elite"),
    description: pair(
      "Unidad blindada que embiste de frente a gran velocidad.",
      "An armored unit that charges head-on at high speed."),
    telegraph: pair(
      "Una línea roja marca su ruta antes de la embestida.",
      "A red line marks its path before the charge."),
    counter: pair(
      "Hazte a un lado con el Dash y ataca por la espalda, donde no tiene blindaje.",
      "Dash aside and strike from behind, where it has no armor."),
  },
};

export const describeThreatIntel = (type: EnemyType, language: SupportedLanguage): ThreatIntelText => {
  const entry = INTEL[type] ?? DEVOURER;
  return {
    name: entry.name[language],
    description: entry.description[language],
    telegraph: entry.telegraph[language],
    counter: entry.counter[language],
  };
};
