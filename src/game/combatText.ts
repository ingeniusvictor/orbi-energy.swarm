/**
 * ES-14C — battlefield messages in one language and without pile-ups.
 * Call sites mix English and Spanish; both directions are resolved here so
 * the engine's own wording (asserted by its contracts) does not change.
 * ES-20C — and in one voice: what reaches the screen is said, not shouted.
 */
export interface CombatText {
  id: string;
  text: string;
  x: number;
  y: number;
  color: string;
  life: number;
  maxLife: number;
  vy: number;
}

const PAIRS: readonly (readonly [en: string, es: string])[] = [
  ["COOLDOWN ACTIVE", "AÚN NO ESTÁ LISTA"],
  ["⚡ GRID STRIKE LOCK", "⚡ RAYO FIJADO"],
  ["GAIA SYNTHESIS COMPLETE", "SÍNTESIS DE GAIA COMPLETA"],
  ["INBOUND", "EN CAMINO"],
  ["EVOLUTION", "EVOLUCIÓN"],
  ["SPAN WARDEN", "GUARDIÁN DEL VANO"],
  ["THERMAL GATES", "COMPUERTAS TÉRMICAS"],
  ["CORE COLLAPSE", "COLAPSO DEL NÚCLEO"],
  ["VENTS", "RESPIRADEROS"],
  ["GATES", "COMPUERTAS"],
  ["COLLAPSE INCOMING", "COLAPSO ANUNCIADO"],
  ["REACTOR COOLED / EXPOSED", "REACTOR ENFRIADO / EXPUESTO"],
  ["CORE COOLED // EXPOSED", "NUCLEO ENFRIADO // EXPUESTO"],
  ["CINDER CORE EXPOSED", "CENIZA EXPUESTA"],
  ["REACTOR EXPOSED", "REACTOR EXPUESTO"],
  ["CORE EXPOSED", "NÚCLEO EXPUESTO"],
  ["CORE EXPOSED", "NUCLEO EXPUESTO"],
  ["FLANKS AND REACTOR EXPOSED", "FLANCOS Y REACTOR EXPUESTOS"],
  ["RING OVERLOAD", "SOBRECARGA DE ANILLOS"],
  ["TELESCOPIC SWEEP", "BARRIDO TELESCÓPICO"],
  ["THREE BEACONS", "TRES BALIZAS"],
  ["TRI-BEACON", "TRES BALIZAS"],
  ["GEAR PRODUCTION", "FÁBRICA DE ENGRANAJES"],
  ["GEARS INBOUND", "ENGRANAJES EN CAMINO"],
  ["REACTOR SWEEP", "BARRIDO DEL REACTOR"],
  ["PISTON ARMS", "BRAZOS DE PISTÓN"],
  ["CONVEYORS", "CORRIENTES"],
  ["HUNTER WAVE INCOMING", "OLEADA CAZADORA EN CAMINO"],
  ["HUNTER WAVE", "OLEADA CAZADORA"],
  ["DODGED", "ESQUIVADO"],
  ["THREE METEORS", "SERAFIN / TRES RUTAS DE METEOROS"],
  ["METEORS FALLING", "CALDERA / METEORITOS"],
  ["IT LANDS HERE", "CINERITA / ZONA DE ATERRIZAJE"],
  ["CINDER BURST / 4", "ESTALLIDO DE CENIZA"],
  ["IT WILL CHARGE", "DRAGA DE LAVA // CARGA"],
  ["MOVING SLAG", "ESCORIA EN MOVIMIENTO"],
  ["SPEAR READY", "LANZAESCORIA // AVISO"],
  ["EMBER PATCH / WARNING", "BRASAS EN EL SUELO"],
  ["RAIL LOCK", "RIEL FIJADO"],
  ["SKY DIVE", "PICADA"],
  ["ION WAKE", "ESTELA IÓNICA"],
  ["LATERAL STRIKE", "GOLPE LATERAL"],
  ["SHADE GEAR / SPARK", "CHISPAS"],
  ["RE-ROLL", "NUEVO IMPULSO"],
  ["WELD LINE", "LÍNEA DE SOLDADURA"],
  ["CLAW ANCHOR", "GARRA ANCLADA"],
  ["OXIDE ARMOR LINK", "ARMADURA DE ÓXIDO"],
  ["FERRITE FOREMAN", "CAPATAZ DE FERRITA"],
  ["HAMMER SECTOR", "MARTILLO"],
  ["RIFT LOCK", "GRIETA FIJADA"],
  ["SIEGE VOLLEY", "ANDANADA DE ASEDIO"],
  ["DISRUPTION DETECTED", "INTERFERENCIA"],
  ["LANCE BREAK", "LANZA ROTA"],
  ["SEGMENT", "SEGMENTO"],
  ["INFINITE LINK // SECTOR", "ENLACE INFINITO // SECTOR"],
  ["WAVE", "OLEADA"],
  ["BLOCK", "BLOQUEO"],
  ["CRITICAL", "CRÍTICO"],
];
// Longest first, so "HUNTER WAVE INCOMING" wins over "WAVE".
const byLength = (index: 0 | 1) =>
  [...PAIRS].sort((a, b) => b[index].length - a[index].length);
const FROM_EN = byLength(0);
const FROM_ES = byLength(1);

/** Names keep their capitals; everything else is spoken. */
const NAMES: ReadonlySet<string> = new Set(["FOTON", "HYDRO", "AERO", "TERMO", "MAGNE", "ATON", "KINETRIX", "H2NOVA", "QUANTUM",
  "GAIA", "ENERGY", "ORBI", "ASTERIA", "FERRUM", "PYRA", "II", "III"]);
const PROPER: Readonly<Record<string, string>> = { BLACKOUT: "Blackout", SOLFERNAX: "Solfernax", OMEGA: "Omega", INFINITO: "Infinito" };
/** Lines that deserve better than a change of case: the enemy is in sight, so its name is not needed. */
const SPOKEN: Readonly<Record<string, string>> = {
  "SERAFIN / TRES RUTAS DE METEOROS": "Tres meteoros", "CALDERA / METEORITOS": "Caen meteoros",
  "CINERITA / ZONA DE ATERRIZAJE": "Caerá aquí", "DRAGA DE LAVA // CARGA": "Va a embestir", "LANZAESCORIA // AVISO": "Lanza lista",
  "REACTOR ENFRIADO / EXPUESTO": "Reactor abierto: golpea", "REACTOR COOLED / EXPOSED": "Reactor open: strike",
  "NUCLEO ENFRIADO // EXPUESTO": "Núcleo abierto: golpea", "CORE COOLED // EXPOSED": "Core open: strike",
  "REACTOR EXPUESTO": "Reactor abierto: golpea", "REACTOR EXPOSED": "Reactor open: strike",
  "NÚCLEO EXPUESTO": "Núcleo abierto: golpea", "NUCLEO EXPUESTO": "Núcleo abierto: golpea", "CORE EXPOSED": "Core open: strike",
  "FLANCOS Y REACTOR EXPUESTOS": "Reactor abierto: golpea", "FLANKS AND REACTOR EXPOSED": "Reactor open: strike",
  "CENIZA EXPUESTA": "Se enfría: golpea", "CINDER CORE EXPOSED": "It cools: strike",
  "ESTALLIDO DE CENIZA": "Brasas en cruz", "CINDER BURST / 4": "Embers in a cross",
  "⚡ GRID STRIKE LOCK": "⚡ Lightning here", "⚡ RAYO FIJADO": "⚡ Caerá un rayo aquí",
  "RIEL FIJADO": "Va a embestir", "RAIL LOCK": "It will charge", "GRIETA FIJADA": "Va a saltar", "RIFT LOCK": "It will leap",
  "SKY DIVE": "It dives", CHISPAS: "Va a rodar", "SHADE GEAR / SPARK": "It will roll", "NUEVO IMPULSO": "Rueda otra vez", "RE-ROLL": "It rolls again",
  "LÍNEA DE SOLDADURA": "Apunta", "WELD LINE": "It takes aim", "GARRA ANCLADA": "Va a tirar de ti", "CLAW ANCHOR": "It will pull you",
  "ARMADURA DE ÓXIDO": "Protege a los suyos", "OXIDE ARMOR LINK": "It shields the others", MARTILLO: "Va a golpear", "HAMMER SECTOR": "It will strike",
  "ANDANADA DE ASEDIO": "Va a disparar", "SIEGE VOLLEY": "It will fire", INTERFERENCIA: "Enjambre desordenado", "DISRUPTION DETECTED": "Swarm scattered",
  "LATERAL STRIKE": "Side strike", "BRASAS EN EL SUELO": "Brasas aquí", "EMBER PATCH / WARNING": "Embers here", "COOLDOWN ACTIVE": "Not ready yet",
};

export const calmText = (text: string): string => {
  const spoken = SPOKEN[text];
  if (spoken) return spoken;
  // "MAGNE-8" is how the engine counts them; here it is simply MAGNE.
  text = text.replace(/\b([A-Z0-9]+)-\d+\b/g, (whole, name: string) => NAMES.has(name) ? name : whole);
  if (/[a-zà-ÿ]/.test(text)) return text;
  const words = text.replace(/ \/\/ | \/ /g, ": ").replace(/[A-ZÀ-ÝÑ0-9]+/g, (word) =>
    NAMES.has(word) ? word : PROPER[word] ?? word.toLowerCase());
  return words.replace(/^([^A-Za-zÀ-ÿ0-9]*)([a-zà-ÿ])/, (_, lead: string, first: string) => lead + first.toUpperCase());
};

export const localizeCombatText = (text: string, language: string): string => {
  const es = language === "es";
  // "TERMO CORE · 2/3" and "CORE TERMO · SIN SLOT" name the energy itself.
  const core = /^(\S+) CORE · (.*)$/.exec(text) ?? /^CORE (\S+) · (.*)$/.exec(text);
  if (core) {
    if (core[2] === "SIN SLOT") return es ? `${core[1]}: no cabe otro` : `${core[1]}: no room`;
    return core[2] === "E8/MÁX" ? (es ? `${core[1]} al máximo` : `${core[1]} at its best`) : `${core[1]} ${core[2]}`;
  }
  // "MAGNE-8 E2" is an ORBI that has just grown.
  const grown = /^([A-Z0-9]+)-\d+ E(\d)/.exec(text);
  if (grown) return es ? `${grown[1]} sube al nivel ${grown[2]}` : `${grown[1]} reaches level ${grown[2]}`;
  const gaia = /^GAIA SYNC (\d+)\/(\d+)$/.exec(text);
  if (gaia) return es ? `GAIA: ${gaia[1]} de ${gaia[2]}` : `GAIA: ${gaia[1]} of ${gaia[2]}`;
  const grew = /^GAIA ASCENSION · E(\d)$/.exec(text);
  if (grew) return es ? `GAIA sube al nivel ${grew[1]}` : `GAIA reaches level ${grew[1]}`;
  const essence = /^GAIA ESSENCE · (.+)$/.exec(text);
  if (essence) return es ? `GAIA guarda fuerza ${essence[1]}` : `GAIA stores strength ${essence[1]}`;
  const coming = /^⚠ (.+) INBOUND$/.exec(text);
  if (coming) return es ? `Se acerca: ${bossName(coming[1], es)}` : `${bossName(coming[1], es)} is coming`;
  const beaten = /^(.+?) (?:CLEARED|PURGED|COLLAPSED|SILENCED)$/.exec(text);
  if (beaten) return es ? `${bossName(beaten[1], es)} ha caído` : `${bossName(beaten[1], es)} has fallen`;
  if (/ \/\/ SUPPORT VECTOR$/.test(text)) return es ? "Llegan refuerzos" : "Reinforcements arrive";
  if (/^CREW LINK /.test(text)) return es ? "Acelera a sus máquinas" : "It rallies its machines";
  const built = /^ASSEMBLY \+(\d+)/.exec(text);
  if (built) return es ? `+${built[1]} engranajes` : `+${built[1]} gears`;
  const acquired = /^(?:ACQUIRED|FORMATION): (.+)$/.exec(text);
  if (acquired) return calmText(acquired[1]);
  const ally = /^(?:RECRUITED|FUSION): ([A-Z0-9]+)/.exec(text);
  if (ally) return es ? `${ally[1]} se une a ti` : `${ally[1]} joins you`;
  // "WARNING: GRAVITY WELL" carries the name of a boss attack.
  const warning = /^(?:WARNING:|PREPARING) (.+)$/.exec(text);
  if (warning) return calmText(es ? BOSS_ES_UPPER.get(warning[1]) ?? warning[1] : warning[1]);
  const source = es ? 0 : 1;
  const target = es ? 1 : 0;
  for (const pair of es ? FROM_EN : FROM_ES) {
    const at = text.indexOf(pair[source]);
    if (at < 0) continue;
    // Whole words only: "GATES" must not rewrite the inside of another word.
    const before = text[at - 1], after = text[at + pair[source].length];
    if ((before && /[A-ZÁÉÍÓÚÑ]/.test(before)) || (after && /[A-ZÁÉÍÓÚÑ]/.test(after))) continue;
    return calmText(text.slice(0, at) + pair[target] + text.slice(at + pair[source].length));
  }
  return calmText(text);
};

export const MAX_COMBAT_TEXTS = 14;
/** The game's own letter, also on the battlefield. */
export const COMBAT_FONT = "Inter, ui-sans-serif, system-ui, sans-serif";
const SAME_TEXT_RADIUS = 90;
const LINE_HEIGHT = 13;

/** Refreshes a repeated message in place and stacks different ones. */
export const pushCombatText = (
  texts: CombatText[], text: string, x: number, y: number, color: string,
): void => {
  for (const shown of texts) {
    if (shown.text === text && Math.abs(shown.x - x) < SAME_TEXT_RADIUS &&
        Math.abs(shown.y - y) < SAME_TEXT_RADIUS) {
      shown.life = Math.max(shown.life, shown.maxLife * 0.7);
      return;
    }
  }
  let line = y, column = x;
  for (let tries = 0; tries < 6; tries += 1) {
    const clash = texts.find((shown) =>
      Math.abs(shown.y - line) < LINE_HEIGHT && Math.abs(shown.x - x) < 80);
    if (!clash) break;
    // One tidy column instead of a scattered pile.
    column = clash.x;
    line = Math.min(line, clash.y) - LINE_HEIGHT;
  }
  if (texts.length >= MAX_COMBAT_TEXTS) texts.shift();
  const important = text.length > 9;
  const life = important ? 1250 : 700;
  texts.push({ id: Math.random().toString(), text, x: column, y: line, color,
    life, maxLife: life, vy: important ? -0.4 : -0.65 });
};

export const drawCombatTexts = (
  ctx: CanvasRenderingContext2D, texts: readonly CombatText[],
  /** World Y below which nothing is covered by the HUD. */
  minY = Number.NEGATIVE_INFINITY,
  /** World X on both sides of the screen: no word is cut by the edge. */
  sides?: { left: number; right: number },
): void => {
  if (texts.length === 0) return;
  ctx.save();
  ctx.shadowBlur = 0;
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  const placed: { x: number; y: number; half: number }[] = [];
  for (const item of texts) {
    const age = 1 - Math.max(0, item.life) / item.maxLife;
    const pop = age < 0.1 ? 0.7 + age * 3 : 1;
    ctx.globalAlpha = Math.max(0, Math.min(1, (1 - age) * 2.6));
    ctx.font = `800 ${(item.text.length > 9 ? 10 : 8.5) * pop}px ${COMBAT_FONT}`;
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = "rgba(3,6,18,0.82)";
    // Older words keep their place; newer ones step up until nobody is covered.
    let y = Math.max(item.y, minY);
    const half = item.text.length * 2.9;
    const x = sides && sides.right - sides.left > half * 2
      ? Math.max(sides.left + half, Math.min(sides.right - half, item.x)) : item.x;
    // Against the top there is no room to step up: they step down.
    const step = y - LINE_HEIGHT < minY ? LINE_HEIGHT : -LINE_HEIGHT;
    for (let tries = 0; tries < placed.length; tries += 1) {
      const under = placed.find((one) => Math.abs(one.y - y) < LINE_HEIGHT - 1 && Math.abs(one.x - x) < one.half + half);
      if (!under) break;
      y = under.y + step;
    }
    placed.push({ x, y, half });
    ctx.strokeText(item.text, x, y);
    ctx.fillStyle = item.color;
    ctx.fillText(item.text, x, y);
  }
  ctx.restore();
};

const BOSS_ES: Readonly<Record<string, string>> = {
  "Solfernax": "Solfernax",
  "The Reverse": "El Reverso",
  "The Cacophony": "La Cacofonía",
  "Omega Foundry": "Fundición Omega",
  "Threshold Archon": "Arconte del Umbral",
  "Quantum Titan": "Titán Cuántico",
  "Rift Worm": "Gusano de la Grieta",
  "Blackout Devourer": "Devorador Blackout",
  "Blackout Devourer Ascendant": "Devorador Ascendente",
  "Null Architect": "Arquitecto Nulo",
  "Blackout Warden": "Guardián Blackout",
  "Rift Matriarch": "Matriarca de la Grieta",
  "Siege Cathedral": "Catedral de Asedio",
  "MOLTEN CORE": "NÚCLEO FUNDIDO",
  "UPPER REACTOR": "REACTOR SUPERIOR",
  "ORBITAL RINGS": "ANILLOS ORBITALES",
  "SHIELD NODES": "NODOS DE ESCUDO",
  "CORE SEGMENTS": "SEGMENTOS DEL NÚCLEO",
  "WORM SEGMENTS": "SEGMENTOS",
  "Devourer Beam": "Rayo devorador",
  "Gravity Well": "Pozo de gravedad",
  "Orbital Shards": "Esquirlas orbitales",
  "Blackout Sweep": "Barrido de apagón",
  "Singularity Pulse": "Pulso singular",
  "Rotating Eclipse Lanes": "Carriles de eclipse",
  "Devourer Charge": "Embestida",
  "Telescopic Rail Sweep": "Barrido telescópico",
  "Tri-Beacon Safe Corridors": "Tres balizas",
  "Orbital Ring Overload": "Sobrecarga de anillos",
  "EXTENDABLE PISTON ARMS": "BRAZOS DE PISTÓN",
  "GEAR ASSEMBLY LINE": "LÍNEA DE ENGRANAJES",
  "CONVEYOR REACTOR SWEEP": "BARRIDO DEL REACTOR",
  "MOLTEN DIRECTIONAL VENTS": "RESPIRADEROS FUNDIDOS",
  "ALTERNATING THERMAL GATES": "COMPUERTAS ALTERNAS",
  "CONTROLLED CALDERA COLLAPSE": "COLAPSO DE LA CALDERA",
  "PHASE 2: RIFT COIL": "FASE 2: ESPIRAL DE LA GRIETA",
  "PHASE 2: SEGMENT FORTRESS": "FASE 2: FORTALEZA SEGMENTADA",
  "PHASE 2: COLLAPSE ENGINE": "FASE 2: MOTOR DE COLAPSO",
  "PHASE 3: RIFT HEART": "FASE 3: CORAZÓN DE LA GRIETA",
  "PHASE 3: QUANTUM CORE": "FASE 3: NÚCLEO CUÁNTICO",
  "PHASE 3: SINGULARITY CROWN": "FASE 3: CORONA SINGULAR",
};

const BOSS_ES_UPPER = new Map(Object.entries(BOSS_ES)
  .map(([en, es]) => [en.toUpperCase(), es.toUpperCase()] as const));

const NAME_OF = new Map(Object.entries({ ...BOSS_ES, "Devourer Ascendant": "Devorador Ascendente" })
  .map(([en, es]) => [en.toUpperCase(), { en, es }] as const));
const bossName = (shouted: string, es: boolean): string => {
  const known = NAME_OF.get(shouted);
  return known ? (es ? known.es : known.en) : calmText(shouted);
};

export const localizeBossText = (text: string, language: string): string =>
  language === "es" ? BOSS_ES[text] ?? text : text;

/** Foes that have mutated, by the name that floats over them. */
const MUTANTS: Readonly<Record<string, readonly [es: string, en: string]>> = {
  BULWARK_CRAWLER: ["Reptador blindado", "Armored Crawler"], PHASE_PARASITE: ["Parásito de fase", "Phase Parasite"],
  LANCE_DRONE: ["Dron lancero", "Lance Drone"], BROOD_SPLITTER: ["Divisor madre", "Brood Splitter"],
  NULL_DISRUPTOR: ["Disruptor nulo", "Null Disruptor"], OVERDRIVE_ELITE: ["Acorazado veloz", "Overdrive Elite"],
};
export const mutantName = (id: string, language: string): string =>
  MUTANTS[id]?.[language === "es" ? 0 : 1] ?? calmText(id.replace(/_/g, " "));

/** The name of an attack is already written under the boss: there is no need to say it twice. */
const ANNOUNCED: ReadonlySet<string> = new Set(["RESPIRADEROS", "COMPUERTAS", "COLAPSO ANUNCIADO", "TELESCOPIC SWEEP", "THREE BEACONS",
  "RING OVERLOAD", "PISTON ARMS", "GEARS INBOUND", "CONVEYORS", "REACTOR ENFRIADO / EXPUESTO", "REACTOR EXPUESTO", "NUCLEO EXPUESTO"]);
export const isBossAnnouncement = (text: string): boolean => ANNOUNCED.has(text) || /^(?:WARNING:|PREPARING) /.test(text);
