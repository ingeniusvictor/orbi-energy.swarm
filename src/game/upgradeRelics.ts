/**
 * ES-17B — every upgrade is a celestial body.
 *
 * What the pilot reads before choosing: the body, one number before and after,
 * and one short line. The numbers are the ones the engine applies; a test
 * compares them with runUpgradeEffects.
 */
import type { UpgradeCategory } from "./upgrades";

type Bilingual = Readonly<Record<"es" | "en", string>>;
type Language = "es" | "en";

export interface UpgradeRelic {
  /** Place in public/assets/forged/relics.webp, three per row. */
  cell: number;
  body: Bilingual;
  metric: Bilingual;
  extra: Bilingual;
  /** What the pilot has with this many levels. */
  value: (stacks: number, language: Language) => string;
}

export const RELIC_COLUMNS = 3;
export const RELIC_ROWS = 5;
export const RELIC_CELL = 320;

const decimal = (value: number, language: Language) => {
  const text = String(Math.round(value * 10) / 10);
  return language === "es" ? text.replace(".", ",") : text;
};
const percent = (step: number) => (stacks: number, language: Language) =>
  `+${stacks * step}${language === "es" ? " %" : "%"}`;

export const UPGRADE_RELICS: Readonly<Record<string, UpgradeRelic>> = {
  solar_overcharge: {
    cell: 0, value: percent(25),
    body: { es: "Estrella", en: "Star" },
    metric: { es: "Daño de FOTON", en: "FOTON damage" },
    extra: { es: "Su lanza atraviesa a un enemigo más", en: "Its lance pierces one more enemy" },
  },
  hydro_regenesis: {
    cell: 1, value: (stacks, language) => `+${decimal(stacks * 0.6, language)}`,
    body: { es: "Mundo océano", en: "Ocean world" },
    metric: { es: "Escudo por segundo", en: "Shield per second" },
    extra: { es: "HYDRO frena a los enemigos 20 % más", en: "HYDRO slows enemies 20% more" },
  },
  wind_acceleration: {
    cell: 2, value: percent(20),
    body: { es: "Cometa", en: "Comet" },
    metric: { es: "Cadencia de AERO", en: "AERO fire rate" },
    extra: { es: "Sus disparos vuelan 25 % más rápido", en: "Its shots fly 25% faster" },
  },
  thermal_expansion: {
    cell: 3, value: percent(30),
    body: { es: "Supernova", en: "Supernova" },
    metric: { es: "Explosiones de TERMO", en: "TERMO blast size" },
    extra: { es: "Y dañan 20 % más a su alrededor", en: "And they hurt 20% more around them" },
  },
  nuclear_density: {
    cell: 4, value: percent(25),
    body: { es: "Púlsar", en: "Pulsar" },
    metric: { es: "Daño pesado", en: "Heavy damage" },
    extra: { es: "Para ATON, KINETRIX y MAGNE", en: "For ATON, KINETRIX and MAGNE" },
  },
  quantum_fracture: {
    cell: 5, value: percent(8),
    body: { es: "Planeta roto", en: "Shattered planet" },
    metric: { es: "Golpe crítico", en: "Critical hit" },
    extra: { es: "Para todo el enjambre", en: "For the whole swarm" },
  },
  foton_integrity: {
    cell: 6, value: (stacks) => `+${stacks * 30}`,
    body: { es: "Mundo escudado", en: "Shielded world" },
    metric: { es: "Escudo máximo", en: "Maximum shield" },
    extra: { es: "Y recuperas 50 de escudo ahora", en: "And you recover 50 shield now" },
  },
  swarm_cohesion: {
    cell: 7, value: percent(30),
    body: { es: "Cúmulo", en: "Cluster" },
    metric: { es: "Regreso de los ORBI", en: "ORBI return speed" },
    extra: { es: "La dispersión dura la mitad", en: "Disruption lasts half as long" },
  },
  formation_synchronizer: {
    cell: 8,
    value: (stacks, language) => `${decimal(Math.max(500, 1500 * (1 - 0.4 * stacks)) / 1000, language)} s`,
    body: { es: "Sistema en armonía", en: "System in harmony" },
    metric: { es: "Espera entre formaciones", en: "Wait between formations" },
    extra: { es: "Cambias de forma mucho antes", en: "You change shape much sooner" },
  },
  core_magnetism: {
    cell: 9, value: (stacks) => `+${stacks * 100}`,
    body: { es: "Agujero negro", en: "Black hole" },
    metric: { es: "Alcance del imán", en: "Magnet reach" },
    extra: { es: "Energías y cristales vienen a ti", en: "Energies and crystals come to you" },
  },
  fusion_resonance: {
    cell: 10, value: percent(25),
    body: { es: "Estrellas gemelas", en: "Twin stars" },
    metric: { es: "Carga de la Sobrecarga", en: "Overload charge" },
    extra: { es: "Con cada cristal que recoges", en: "With every crystal you pick up" },
  },
  command_velocity: {
    cell: 11, value: percent(15),
    body: { es: "Nave insignia", en: "Flagship" },
    metric: { es: "Velocidad de ENERGY", en: "ENERGY speed" },
    extra: { es: "Llegas antes a todas partes", en: "You get everywhere sooner" },
  },
  mitotic_mitosis: {
    cell: 12, value: percent(25),
    body: { es: "Mundos gemelos", en: "Twin worlds" },
    metric: { es: "Disparos que se duplican", en: "Shots that split in two" },
    extra: { es: "Vale para cada ORBI", en: "Works for every ORBI" },
  },
  swarm_overscale: {
    cell: 13, value: percent(25),
    body: { es: "Galaxia", en: "Galaxy" },
    metric: { es: "Rapidez al seguirte", en: "Speed following you" },
    extra: { es: "Nadie se queda atrás", en: "Nobody is left behind" },
  },
};

/** One tone per category, shared by the screen and the light that ENERGY absorbs. */
export const RELIC_TONES: Readonly<Record<UpgradeCategory, string>> = {
  OFFENSE: "#ff7a5c", DEFENSE: "#4fc3ff", SWARM: "#ffcf4d", TACTICAL: "#4fe0a8", FUSION: "#b592ff",
};

export const ABSORB_MS = 900;

/** The chosen body spirals into ENERGY: the fight resumes with it inside. */
export const projectRelicFall = (ageMs: number): { x: number; y: number; scale: number; alpha: number; turn: number } => {
  const t = Math.max(0, Math.min(1, ageMs / ABSORB_MS));
  const near = (1 - t) ** 1.6;
  const angle = -Math.PI / 2 + t * t * Math.PI * 2.2;
  return {
    x: Math.cos(angle) * 128 * near, y: Math.sin(angle) * 128 * near,
    scale: 0.12 + 0.88 * near, alpha: Math.min(1, (1 - t) * 5), turn: t * t * 5,
  };
};
