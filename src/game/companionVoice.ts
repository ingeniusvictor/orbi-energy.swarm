/**
 * ES-20C — what LUX-8 says during a run, in both languages and in one voice.
 * Short, close and useful: what is happening and what can be done about it.
 */
import { getActiveLanguage } from "../i18n";
import { localizeBossText } from "./combatText";
import type { RealmId } from "./realm";
import { EnemyType, type BossChassisId } from "./types";

const say = (es: string, en: string): string => (getActiveLanguage() === "es" ? es : en);
const boss = (name: string): string => localizeBossText(name, getActiveLanguage());

const QUALITY: Readonly<Record<string, readonly [string, string]>> = {
  LOW: ["Baja", "Low"], MEDIUM: ["Media", "Medium"], HIGH: ["Alta", "High"], ULTRA: ["Ultra", "Ultra"] };

export const COMPANION = {
  ready: () => say("Aquí LUX-8. ENERGY está listo para volar.", "LUX-8 here. ENERGY is ready to fly."),
  start: () => say("Vamos. Reúne los primeros ORBI: ellos disparan por ti.", "Let us go. Gather the first ORBI: they shoot for you."),
  upgraded: () => say("Tu enjambre ya vuela con esa mejora.", "Your swarm already flies with that upgrade."),
  noUpgrades: () => say("Ya tienes todas las mejoras de esta partida.", "You already have every upgrade of this run."),
  formation: (name: string) => say(`Formación nueva: ${name}.`, `New formation: ${name}.`),
  installed: () => say("Instalado. Ya lo llevas puesto.", "Installed. You are already wearing it."),
  slower: (preset: string) => say(`Si notas que va lento, prueba la calidad ${QUALITY[preset]?.[0] ?? preset} en Ajustes.`,
    `If it feels slow, try ${QUALITY[preset]?.[1] ?? preset} quality in Settings.`),
  hit: () => say("¡Cuidado! Ese golpe llegó a ENERGY.", "Watch out! That one reached ENERGY."),

  gaiaNeedsRoom: () => say("GAIA está lista, pero no cabe. Sube de nivel a un ORBI para hacerle sitio.", "GAIA is ready but there is no room. Raise an ORBI to make space."),
  gaiaAwake: () => say("GAIA despertó. Las nueve energías vuelan juntas: ataca y te protege.", "GAIA is awake. All nine energies fly together: it strikes and protects you."),
  gaiaLevel: (level: number) => say(`GAIA sube al nivel ${level}.`, `GAIA reaches level ${level}.`),
  gaiaStores: (done: number, total: number) => say(`GAIA guarda fuerza: ${done} de ${total} vueltas.`, `GAIA stores strength: ${done} of ${total} rounds.`),
  moreRoom: (name: string, room: number) => say(`${name} creció: ahora caben ${room} ORBI.`, `${name} has grown: there is room for ${room} ORBI.`),
  grew: (name: string, level: number, newBody: boolean) => say(
    `${name} sube al nivel ${level}${newBody ? " y cambia de cuerpo" : ""}.`, `${name} reaches level ${level}${newBody ? " and changes its body" : ""}.`),
  joined: (name: string) => say(`${name} se une al enjambre.`, `${name} joins the swarm.`),
  freed: (name: string) => say(`Liberaste a ${name}. Vuela contigo.`, `You freed ${name}. It flies with you.`),
  fused: (name: string) => say(`Tres se hicieron uno: ${name}.`, `Three became one: ${name}.`),

  won: () => say("El Devorador cayó. Mira cuánta luz.", "The Devourer has fallen. Look at all that light."),
  lost: () => say("Perdimos el enjambre. Lo que descubriste sigue contigo.", "We lost the swarm. What you discovered stays with you."),
  summitTop: () => say("Los cuatro cayeron. Desde aquí se ve todo.", "All four have fallen. You can see everything from here."),
  onwards: () => say("El Devorador cayó, pero el viaje sigue.", "The Devourer has fallen, but the voyage goes on."),
  infinite: (sector: number, wave: number, waves: number) => say(
    `El viaje Infinito está abierto: sector ${sector}, oleada ${wave} de ${waves}.`, `The Infinite voyage is open: sector ${sector}, wave ${wave} of ${waves}.`),
  nextInfinite: (sector: number, wave: number, waves: number) => say(
    `Respira. Sigue el sector ${sector}, oleada ${wave} de ${waves}.`, `Take a breath. Next, sector ${sector}, wave ${wave} of ${waves}.`),
  worldEaten: (name: string, eaten: number) => say(
    eaten === 1 ? `Miro atrás y ${name} ya no está. El Devorador nos sigue.` : `${name} se apagó. El Devorador ya se tragó ${eaten} mundos.`,
    eaten === 1 ? `I look back and ${name} is gone. The Devourer is following us.` : `${name} went dark. The Devourer has swallowed ${eaten} worlds.`),
  nextSector: (sector: number) => say(`Oleada superada. Nos espera el sector ${sector}.`, `Wave cleared. Sector ${sector} awaits.`),
  sector: (sector: number | string, name: string) => typeof sector === "string" ? `${sector}: ${name}.` : say(`Sector ${sector}: ${name}.`, `Sector ${sector}: ${name}.`),

  bossNear: (world: "PYRA" | "FERRUM" | "ASTERIA" | null) =>
    world === "PYRA" ? say("Solfernax despierta en el núcleo. Quédate en los pasillos que marca.", "Solfernax wakes in the core. Keep to the lanes it marks.")
    : world === "FERRUM" ? say("La Fundición Omega viene hacia nosotros con sus pistones encendidos.", "The Omega Foundry is walking towards us, pistons running.")
    : world === "ASTERIA" ? say("El Arconte del Umbral despierta entre sus anillos.", "The Threshold Archon wakes among its rings.")
    : say("El Devorador Blackout está cerca. Se siente cómo se apaga todo.", "The Blackout Devourer is near. You can feel everything go dark."),
  warden: () => say("Un Guardián Blackout. Su frente está blindado: ve por los lados.", "A Blackout Warden. Its front is armored: go for the sides."),
  bossReturns: (name: string) => say(`${boss(name)} vuelve, y más fuerte.`, `${boss(name)} returns, and stronger.`),
  raid: (name: string, parts: number) => say(`${boss(name)} entra. Rompe sus ${parts} protecciones para abrir el núcleo.`, `${boss(name)} enters. Break its ${parts} guards to open the core.`),
  bossEnters: (kind: "SOLFERNAX" | "ARCHON" | "OMEGA" | "DEVOURER") =>
    kind === "SOLFERNAX" ? say("Solfernax. Cuando se enfríe después de atacar, golpéalo.", "Solfernax. When it cools after an attack, strike.")
    : kind === "ARCHON" ? say("El Arconte del Umbral. Sal de las líneas que dibuja y golpea cuando se abra.", "The Threshold Archon. Leave the lines it draws and strike when it opens.")
    : kind === "OMEGA" ? say("La Fundición Omega. Golpea el reactor cuando se abra.", "The Omega Foundry. Hit the reactor when it opens.")
    : say("El Devorador Blackout. Primero rompe los nodos que lo rodean.", "The Blackout Devourer. First break the nodes around it."),
  huntNear: (name: string, broken: number) => broken > 0
    ? say(`Es ${name}, y todavía le falta lo que le arrancamos. Quítale más antes de que huya.`, `It is ${name}, still missing what we tore off. Take more before it runs.`)
    : say(`Es ${name}. No vino a morir: rómpele piezas antes de que huya.`, `It is ${name}. It did not come to die: tear pieces off before it runs.`),
  huntFled: (name: string, torn: number) => torn > 0
    ? say(`${name} huye. Lo que le rompimos no le vuelve a crecer.`, `${name} runs away. What we broke will not grow back.`)
    : say(`${name} se fue entero. Volverá.`, `${name} left in one piece. It will be back.`),
  huntLast: (name: string, broken: number) => broken > 0
    ? say(`${name} ya no tiene a dónde huir, y le ${broken === 1 ? "falta una pieza" : `faltan ${broken} piezas`}.`, `${name} has nowhere left to run, and it is missing ${broken === 1 ? "one piece" : `${broken} pieces`}.`)
    : say(`${name} ya no tiene a dónde huir.`, `${name} has nowhere left to run.`),
  huntWon: (name: string) => say(`${name} cayó. Ya habrá otro.`, `${name} has fallen. There will be another.`),
  fight: (name: string) => say(`Ahora sí: contra ${boss(name)}.`, `Here we go: against ${boss(name)}.`),
  guardsUp: (chassis: BossChassisId) =>
    chassis === "WORM_SEGMENTS" ? say("El Gusano tiene seis segmentos. Empieza por los de adelante.", "The Worm has six segments. Start with the front ones.")
    : chassis === "TITAN_CORE" ? say("Cuatro anclajes protegen al Titán. Rómpelos para abrir su núcleo.", "Four anchors protect the Titan. Break them to open its core.")
    : say("Tres nodos protegen al Devorador. Rómpelos.", "Three nodes protect the Devourer. Break them."),
  guardDown: (chassis: BossChassisId) =>
    chassis === "WORM_SEGMENTS" ? say("Un segmento menos.", "One segment less.")
    : chassis === "TITAN_CORE" ? say("Un anclaje menos.", "One anchor less.") : say("Un nodo menos.", "One node less."),
  coreOpen: (chassis: BossChassisId) =>
    chassis === "WORM_SEGMENTS" ? say("¡El corazón del Gusano está a la vista!", "The heart of the Worm is in sight!")
    : chassis === "TITAN_CORE" ? say("¡El núcleo del Titán está abierto!", "The core of the Titan is open!")
    : say("¡El núcleo del Devorador está abierto! Todo contra él.", "The Devourer's core is open! Everything on it."),
  hunters: () => say("El Devorador llama refuerzos. Despéjalos y vuelve al núcleo.", "The Devourer calls for help. Clear them and go back to the core."),
  bossAttack: (attack: string) => say(`Viene: ${boss(attack)}. Muévete.`, `Incoming: ${boss(attack)}. Move.`),
  robbed: (energies: readonly string[]) => {
    const list = (and: string) => energies.length < 2 ? energies.join() : `${energies.slice(0, -1).join(", ")} ${and} ${energies[energies.length - 1]}`;
    return say(`Se llevó los instrumentos de ${list("y")}. Sin ellos no disparan: tócalos para recuperarlos.`,
      `It took the instruments of ${list("and")}. Without them they cannot shoot: touch them to take them back.`);
  },
  mirrorGift: (energy: string) => say(`${energy} sale del espejo y se une a ti.`, `${energy} steps out of the mirror and joins you.`),
  realmWon: (realm: RealmId) => realm === "NULA"
    ? say("Escucha: NULA vuelve a sonar.", "Listen: NULA sounds again.")
    : realm === "MAREA" ? say("La Resaca cayó. El mar vuelve a ser solo mar.", "The Undertow has fallen. The sea is only the sea again.")
    : realm === "SIMBIA" ? say("Escucha cómo late.", "Listen to how it beats.") : say("Tres noches, y el sol sigue aquí.", "Three nights, and the sun is still here."),
  firstDown: (next: string) => say(`Uno menos. Ahora entra ${boss(next)}.`, `One down. Now ${boss(next)} enters.`),
  bossDown: (name: string) => say(`${boss(name)} ha caído.`, `${boss(name)} has fallen.`),
  bossFalls: (type: EnemyType, rematch: boolean) =>
    rematch ? say("Se derrumba otra vez. Quédate cerca y remata.", "It crumbles once more. Stay close and finish it.")
    : type === EnemyType.BOSS_ARCHON ? say("El Arconte cayó. Los anillos se abren y ASTERIA respira.", "The Archon has fallen. The rings open and ASTERIA breathes.")
    : type === EnemyType.BOSS_SOLFERNAX ? say("Solfernax se enfría. PYRA vuelve a tener su calor.", "Solfernax cools down. PYRA has its warmth back.")
    : type === EnemyType.BOSS_REVERSE ? say("El espejo se rompe. Lo que dejaste atrás vuelve a tener luz.", "The mirror breaks. What you left behind has light again.")
    : type === EnemyType.BOSS_CACOPHONY ? say("Por fin, silencio. Tu orquesta vuelve a sonar entera.", "Silence at last. Your orchestra plays whole again.")
    : type === EnemyType.BOSS_OMEGA ? say("La Fundición Omega se detiene. FERRUM descansa.", "The Omega Foundry stops. FERRUM rests.")
    : say("El Devorador se deshace. Toda la luz que se comió está volviendo.", "The Devourer comes apart. All the light it ate is coming back."),
  fresh: () => say("Empezamos de cero. Todo está por descubrir.", "A fresh start. Everything is yet to be discovered."),
} as const;
