/**
 * ES-14C — battlefield messages in one language and without pile-ups.
 * Call sites mix English and Spanish; both directions are resolved here so
 * the engine's own wording (asserted by its contracts) does not change.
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
  ["GAIA SYNTHESIS COMPLETE", "SÍNTESIS DE GAIA COMPLETA"],
  ["GAIA SYNC", "SINCRONÍA GAIA"],
  ["ACQUIRED:", "MEJORA:"],
  ["FORMATION:", "FORMACIÓN:"],
  ["RECRUITED:", "NUEVO ALIADO:"],
  ["FUSION:", "FUSIÓN:"],
  ["INBOUND", "EN CAMINO"],
  ["EVOLUTION", "EVOLUCIÓN"],
  ["NO SLOT", "SIN ESPACIO"],
  ["NO SLOT", "SIN SLOT"],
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
  ["ASSEMBLY", "ENSAMBLAJE"],
  ["HUNTER WAVE INCOMING", "OLEADA CAZADORA EN CAMINO"],
  ["HUNTER WAVE", "OLEADA CAZADORA"],
  ["SUPPORT VECTOR", "REFUERZOS"],
  ["WARNING:", "CUIDADO:"],
  ["PREPARING", "PREPARA"],
  ["CLEARED", "DERROTADO"],
  ["DODGED", "ESQUIVADO"],
  ["SERAPH / THREE METEOR ROUTES", "SERAFIN / TRES RUTAS DE METEOROS"],
  ["CALDERA / METEORS", "CALDERA / METEORITOS"],
  ["CINDERLING / LANDING ZONE", "CINERITA / ZONA DE ATERRIZAJE"],
  ["CINDER BURST / 4", "ESTALLIDO DE CENIZA"],
  ["LAVA DREDGER // CHARGE", "DRAGA DE LAVA // CARGA"],
  ["MOVING SLAG", "ESCORIA EN MOVIMIENTO"],
  ["SLAG SPEAR // WARNING", "LANZAESCORIA // AVISO"],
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
  ["CREW LINK", "CUADRILLA"],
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

export const localizeCombatText = (text: string, language: string): string => {
  // "TERMO CORE · 2/3" and "CORE TERMO · SIN SLOT" name the energy itself.
  const core = /^(\S+) CORE( ·.*)$/.exec(text) ?? /^CORE (\S+)( ·.*)$/.exec(text);
  if (core) {
    const rest = language === "es" ? core[2].replace("SIN SLOT", "SIN ESPACIO")
      : core[2].replace("SIN SLOT", "NO SLOT").replace("MÁX", "MAX");
    return language === "es" ? `NÚCLEO ${core[1]}${rest}` : `${core[1]} CORE${rest}`;
  }
  // "WARNING: GRAVITY WELL" carries the name of a boss attack.
  const warning = /^WARNING: (.+)$/.exec(text);
  if (warning && language === "es") return `CUIDADO: ${BOSS_ES_UPPER.get(warning[1]) ?? warning[1]}`;
  const source = language === "es" ? 0 : 1;
  const target = language === "es" ? 1 : 0;
  for (const pair of language === "es" ? FROM_EN : FROM_ES) {
    const at = text.indexOf(pair[source]);
    if (at < 0) continue;
    // Whole words only: "GATES" must not rewrite the inside of another word.
    const before = text[at - 1], after = text[at + pair[source].length];
    if ((before && /[A-ZÁÉÍÓÚÑ]/.test(before)) || (after && /[A-ZÁÉÍÓÚÑ]/.test(after))) continue;
    return text.slice(0, at) + pair[target] + text.slice(at + pair[source].length);
  }
  return text;
};

export const MAX_COMBAT_TEXTS = 14;
const SAME_TEXT_RADIUS = 90;
const LINE_HEIGHT = 11;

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
  let line = y;
  for (let tries = 0; tries < 5; tries += 1) {
    const clash = texts.some((shown) =>
      Math.abs(shown.y - line) < LINE_HEIGHT && Math.abs(shown.x - x) < 80);
    if (!clash) break;
    line -= LINE_HEIGHT;
  }
  if (texts.length >= MAX_COMBAT_TEXTS) texts.shift();
  const important = text.length > 9;
  const life = important ? 1250 : 700;
  texts.push({ id: Math.random().toString(), text, x, y: line, color,
    life, maxLife: life, vy: important ? -0.4 : -0.65 });
};

export const drawCombatTexts = (
  ctx: CanvasRenderingContext2D, texts: readonly CombatText[],
  /** World Y below which nothing is covered by the HUD. */
  minY = Number.NEGATIVE_INFINITY,
): void => {
  if (texts.length === 0) return;
  ctx.save();
  ctx.shadowBlur = 0;
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  for (const item of texts) {
    const age = 1 - Math.max(0, item.life) / item.maxLife;
    const pop = age < 0.1 ? 0.7 + age * 3 : 1;
    ctx.globalAlpha = Math.max(0, Math.min(1, (1 - age) * 2.6));
    ctx.font = `800 ${(item.text.length > 9 ? 9.5 : 8.5) * pop}px ui-sans-serif, system-ui, sans-serif`;
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = "rgba(3,6,18,0.82)";
    const y = Math.max(item.y, minY);
    ctx.strokeText(item.text, item.x, y);
    ctx.fillStyle = item.color;
    ctx.fillText(item.text, item.x, y);
  }
  ctx.restore();
};

const BOSS_ES: Readonly<Record<string, string>> = {
  "Solfernax": "Solfernax",
  "Omega Foundry": "Factoría Omega",
  "Threshold Archon": "Arconte del Umbral",
  "Quantum Titan": "Titán Cuántico",
  "Rift Worm": "Gusano de la Grieta",
  "Blackout Devourer": "Devorador Blackout",
  "BLACKOUT DEVOURER": "DEVORADOR BLACKOUT",
  "Blackout Devourer Ascendant": "Devorador Ascendente",
  "Null Architect": "Arquitecto Nulo",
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

export const localizeBossText = (text: string, language: string): string =>
  language === "es" ? BOSS_ES[text] ?? text : text;
