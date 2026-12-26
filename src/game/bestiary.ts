/**
 * ES-20D — CRIATURAS.
 *
 * Who lives in each corner of this universe, how it announces its attack and how
 * it is beaten. A creature is a shadow until it has been met. The texts describe
 * what the combat code does; nothing in combat reads this file.
 */
import { DEVOURER, INTEL } from "./briefingText";
import { EnemyType } from "./types";

type Bilingual = Readonly<Record<"es" | "en", string>>;
export type HomeId = "BLACKOUT" | "HUNTERS" | "ASTERIA" | "FERRUM" | "PYRA" | "RIFTS" | "SUMMIT" | "NULA" | "MAREA" | "SIMBIA";

export interface Creature {
  type: EnemyType;
  name: Bilingual;
  /** What it does. */
  nature: Bilingual;
  /** How it can be seen coming. */
  sign: Bilingual;
  /** What works against it. */
  answer: Bilingual;
  boss: boolean;
}
export interface Home {
  id: HomeId;
  name: Bilingual;
  /** Where its creatures can be found. */
  where: Bilingual;
  color: string;
  /** Forged sky shown behind them. */
  sky: string;
  creatures: readonly Creature[];
}

const both = (es: string, en: string): Bilingual => ({ es, en });
type Lines = readonly [es: string, en: string];
const being = (type: EnemyType, name: Lines, nature: Lines, sign: Lines, answer: Lines, boss = false): Creature =>
  ({ type, name: both(...name), nature: both(...nature), sign: both(...sign), answer: both(...answer), boss });
/** Those that already had a page in the encounter screen keep its words. */
const known = (type: EnemyType): Creature => {
  const entry = INTEL[type] ?? DEVOURER;
  return { type, name: entry.name, nature: entry.description, sign: entry.telegraph, answer: entry.counter, boss: type === EnemyType.BOSS_DEVOURER };
};

export const HOMES: readonly Home[] = [
  {
    id: "BLACKOUT", name: both("Blackout", "Blackout"), where: both("Campaña, Score Attack e Infinito", "Campaign, Score Attack and Infinite"),
    color: "#d8a4ff", sky: "space-quantum-nexus",
    creatures: [
      being(EnemyType.CRAWLER, ["Reptador", "Crawler"],
        ["Va derecho hacia ENERGY y casi nunca viene solo.", "It heads straight for ENERGY and rarely comes alone."],
        ["No avisa: solo hace daño si te toca.", "No warning: it only hurts if it touches you."],
        ["Delta Convergente empuja a todo el grupo a la vez.", "Convergent Delta shoves the whole group at once."]),
      being(EnemyType.PARASITE, ["Parásito", "Parasite"],
        ["Pequeño y rápido. Se acerca a tirones, sin línea fija.", "Small and fast. It closes in by jerks, never in a straight line."],
        ["Tiembla de lado a lado mientras avanza.", "It shakes from side to side as it moves."],
        ["Aguanta muy poco. Déjalo venir hacia el enjambre.", "It can take very little. Let it come to the swarm."]),
      known(EnemyType.DRONE),
      being(EnemyType.SPLITTER, ["Divisor", "Splitter"],
        ["Cuando cae, se parte en dos más pequeños.", "When it falls, it breaks into two smaller ones."],
        ["No dispara: persigue.", "It does not shoot: it chases."],
        ["Rómpelo lejos de ti y ten espacio para las dos mitades.", "Break it far from you and leave room for both halves."]),
      known(EnemyType.DISRUPTOR),
      known(EnemyType.BLACKOUT_ELITE),
      known(EnemyType.BOSS_DEVOURER),
    ],
  },
  {
    id: "HUNTERS", name: both("Cazadores", "Hunters"), where: both("Campaña e Infinito, desde el sector 3", "Campaign and Infinite, from sector 3"),
    color: "#c6ff3d", sky: "space-acid-swamp",
    creatures: [
      being(EnemyType.ENERGY_THIEF, ["Ladrón de energía", "Energy Thief"],
        ["Se engancha a uno de tus ORBI y huye con él.", "It hooks one of your ORBI and runs away with it."],
        ["Tarda casi un segundo en soltarlo del enjambre.", "It needs almost a second to pull it off the swarm."],
        ["Muévete rápido para sacudirlo. Si huye, alcánzalo: es más lento que tú.", "Move fast to shake it off. If it flees, chase it: it is slower than you."]),
      being(EnemyType.CORRUPTED_ORBI, ["ORBI corrupto", "Corrupted ORBI"],
        ["Un ORBI robado que pelea con su propia energía.", "A stolen ORBI that fights with its own energy."],
        ["Gira a tu alrededor y dispara cada dos segundos.", "It circles you and shoots every two seconds."],
        ["Véncelo y quédate cerca: se purifica y vuelve un nivel más fuerte.", "Beat it and stay close: it is purified and returns one level stronger."]),
      being(EnemyType.FORMATION_CARTOGRAPHER, ["Cartógrafo", "Cartographer"],
        ["Copia tu formación y se esconde detrás de ella. Así casi no recibe daño.", "It copies your formation and hides behind it. That way it takes almost no damage."],
        ["Sus hologramas ocupan el lugar de tus ORBI.", "Its holograms stand where your ORBI would."],
        ["Cambia de formación: su escudo se rompe y recibe más del doble de daño.", "Change formation: its shield breaks and it takes more than double damage."]),
    ],
  },
  {
    id: "ASTERIA", name: both("ASTERIA", "ASTERIA"), where: both("Travesía de mundos, Expedición e Infinito", "World voyage, Expedition and Infinite"),
    color: "#7dd3fc", sky: "space-deep-water",
    creatures: [
      being(EnemyType.RAILCUTTER, ["Cortarrieles", "Railcutter"],
        ["Apunta y embiste en línea recta.", "It takes aim and charges in a straight line."],
        ["Se detiene y marca su camino antes de salir.", "It stops and marks its path before leaving."],
        ["Hazte a un lado. Después descansa y queda quieto.", "Step aside. Then it rests and stays still."]),
      being(EnemyType.SKY_SPECTER, ["Espectro del cielo", "Skydive Specter"],
        ["Rodea a ENERGY por arriba o por abajo y se lanza en picada.", "It circles above or below ENERGY and dives."],
        ["Se queda inmóvil un momento, mirando hacia ti.", "It hangs still for a moment, facing you."],
        ["No corrige el rumbo: muévete cuando se quede quieto.", "It does not correct its course: move when it goes still."]),
      being(EnemyType.BEACON_PRISM, ["Prisma faro", "Beacon Prism"],
        ["Mantiene la distancia y lanza tres disparos en abanico.", "It keeps its distance and fires three shots in a fan."],
        ["Marca el punto donde estabas.", "It marks the spot where you were."],
        ["Sal del punto marcado y pasa entre los disparos.", "Leave the marked spot and slip between the shots."]),
      being(EnemyType.ION_SAIL, ["Vela iónica", "Ion Sail"],
        ["Cruza la zona y deja una estela que quema.", "It sweeps across and leaves a trail that burns."],
        ["Se detiene cerca y elige una dirección.", "It stops nearby and picks a direction."],
        ["Apártate de su línea y no cruces la estela.", "Leave its line and do not cross the trail."]),
      being(EnemyType.SPAN_WARDEN, ["Guardián del puente", "Span Warden"],
        ["Su escudo detiene casi todo lo que llega de frente.", "Its shield stops almost everything that comes from the front."],
        ["Carga dos disparos muy abiertos.", "It charges two shots, wide apart."],
        ["Rodéalo, o espera: después de disparar baja el escudo.", "Go around it, or wait: after shooting it lowers the shield."]),
      being(EnemyType.BOSS_ARCHON, ["Arconte del Umbral", "Threshold Archon"],
        ["Guarda la puerta de ASTERIA con rayos, balizas y anillos.", "It guards ASTERIA's gate with beams, beacons and rings."],
        ["Dibuja cada ataque antes de lanzarlo. Entre las líneas hay paso.", "It draws every attack before launching it. There is a way between the lines."],
        ["Tras cada ataque su núcleo se abre: es el momento de golpear.", "After every attack its core opens: that is the time to strike."], true),
    ],
  },
  {
    id: "FERRUM", name: both("FERRUM", "FERRUM"), where: both("Travesía de mundos, Expedición e Infinito", "World voyage, Expedition and Infinite"),
    color: "#fbbf24", sky: "space-cyber-void",
    creatures: [
      being(EnemyType.SHADE_GEAR, ["Engranaje sombra", "Shade Gear"],
        ["Rueda hacia ti, frena y vuelve a rodar.", "It rolls at you, brakes and rolls again."],
        ["Echa chispas antes de la primera vuelta.", "It throws sparks before the first run."],
        ["Esquiva dos veces, no una. Luego se queda sin fuerza.", "Dodge twice, not once. Then it runs out of strength."]),
      being(EnemyType.M9_WELDER, ["Soldador M-9", "M-9 Welder"],
        ["Busca media distancia y dispara un arco a donde estabas.", "It looks for mid range and fires an arc at where you were."],
        ["Se detiene y marca el lugar un segundo antes.", "It stops and marks the place one second before."],
        ["Sal del lugar marcado. Tarda en volver a cargar.", "Leave the marked place. It is slow to recharge."]),
      being(EnemyType.FOUNDRY_CLAW, ["Garra de fundición", "Foundry Claw"],
        ["Lanza un cable y tira de ENERGY hacia ella.", "It throws a cable and pulls ENERGY towards it."],
        ["Se ancla antes de lanzar.", "It anchors itself before throwing."],
        ["Aléjate más de lo que mide el cable, o rómpela mientras tira.", "Get farther than the cable reaches, or break it while it pulls."]),
      being(EnemyType.OXIDE_MODULATOR, ["Modulador de óxido", "Oxide Modulator"],
        ["Cubre de óxido a sus vecinos: reciben un tercio menos de daño.", "It coats its neighbours in oxide: they take a third less damage."],
        ["Los enemigos cercanos se tiñen de verde.", "Nearby foes turn green."],
        ["Derríbalo primero. Al caer, todos pierden la capa.", "Bring it down first. When it falls, all lose the coating."]),
      being(EnemyType.FERRITE_FOREMAN, ["Capataz de ferrita", "Ferrite Foreman"],
        ["Acelera a sus máquinas y golpea el espacio con su martillo.", "It speeds up its machines and hammers space itself."],
        ["Marca la zona del golpe y no la cambia.", "It marks the area of the blow and does not change it."],
        ["Sal de la zona. Después su reactor queda abierto y recibe el doble.", "Leave the area. Then its reactor stays open and takes double."]),
      being(EnemyType.BOSS_OMEGA, ["Fundición Omega", "Omega Foundry"],
        ["Una fábrica que camina: pistones, engranajes y corrientes de plasma.", "A factory that walks: pistons, gears and plasma currents."],
        ["Dibuja el camino de sus brazos antes de extenderlos.", "It draws the path of its arms before extending them."],
        ["Destruye los engranajes que fabrica y golpea el reactor cuando se abra.", "Destroy the gears it makes and hit the reactor when it opens."], true),
    ],
  },
  {
    id: "PYRA", name: both("PYRA", "PYRA"), where: both("Travesía de mundos, Expedición e Infinito", "World voyage, Expedition and Infinite"),
    color: "#fdba74", sky: "space-magma-chamber",
    creatures: [
      being(EnemyType.EMBER_SKATER, ["Patinador de brasas", "Ember Skater"],
        ["Patina a tu alrededor, suelta calor y se aleja.", "It skates around you, drops heat and backs away."],
        ["Se detiene un segundo antes de soltarlo.", "It stops one second before dropping it."],
        ["No pases por la mancha: se apaga en segundo y medio.", "Do not cross the patch: it fades in a second and a half."]),
      being(EnemyType.SLAG_SPEAR, ["Lanzaescoria", "Slag Spear"],
        ["Dispara una lanza que se abre en dos al final del camino.", "It fires a spear that splits in two at the end of its path."],
        ["Apunta y mantiene la dirección.", "It takes aim and keeps the direction."],
        ["Tus ORBI pueden derribar la lanza en el aire.", "Your ORBI can shoot the spear down in flight."]),
      being(EnemyType.LAVA_DREDGER, ["Draga de lava", "Lava Dredger"],
        ["Embiste con una placa al frente y deja lava detrás.", "It charges behind a plate and leaves lava behind."],
        ["Fija la dirección un segundo antes.", "It locks the direction one second before."],
        ["De frente resiste el doble. Al terminar abre su reactor.", "It resists twice as much from the front. When done, it opens its reactor."]),
      being(EnemyType.CINDERLING, ["Cinerita", "Cinderling"],
        ["Salta sobre ti y lanza cuatro brasas en cruz.", "It leaps at you and throws four embers in a cross."],
        ["Marca dónde va a caer.", "It marks where it will land."],
        ["Espera en diagonal al punto marcado. Al enfriarse recibe más daño.", "Wait diagonally from the mark. As it cools it takes more damage."]),
      being(EnemyType.CALDERA_SERAPH, ["Serafín de la caldera", "Caldera Seraph"],
        ["Seis alas y tres meteoros que vuelan en curva.", "Six wings and three meteors that fly in curves."],
        ["Dibuja las tres curvas antes de lanzarlos.", "It draws the three curves before launching them."],
        ["Pasa entre dos curvas. Después su núcleo queda abierto dos segundos.", "Pass between two curves. Then its core stays open for two seconds."]),
      being(EnemyType.BOSS_SOLFERNAX, ["Solfernax", "Solfernax"],
        ["Un reactor vivo dentro de un anillo de magma.", "A living reactor inside a ring of magma."],
        ["Marca los respiraderos y los arcos que van a caer.", "It marks the vents and the arcs about to fall."],
        ["El anillo nunca se cierra del todo. Golpéalo cuando se enfríe.", "The ring never closes completely. Strike when it cools."], true),
    ],
  },
  {
    id: "RIFTS", name: both("Las Grietas", "The Rifts"), where: both("Infinito, desde el sector 11", "Infinite, from sector 11"),
    color: "#f9a8d4", sky: "space-solar-plains",
    creatures: [
      being(EnemyType.RIFT_HUNTER, ["Cazador de grietas", "Rift Hunter"],
        ["Salta de golpe por la línea que eligió.", "It leaps along the line it chose."],
        ["Se detiene y muestra su línea.", "It stops and shows its line."],
        ["Muévete después de que la fije: ya no puede cambiarla.", "Move after it is set: it can no longer change it."]),
      being(EnemyType.SIEGE_PRISM, ["Prisma de asedio", "Siege Prism"],
        ["Artillería lenta: tres disparos rápidos desde lejos.", "Slow artillery: three fast shots from afar."],
        ["Fija el punto donde estás antes de disparar.", "It locks the spot where you are before firing."],
        ["Acércate por un costado: retrocede, pero muy despacio.", "Close in from the side: it backs away, but very slowly."]),
      being(EnemyType.SWARM_REAVER, ["Segador de enjambres", "Swarm Reaver"],
        ["Corre hacia ti y, de cerca, desordena a tus ORBI.", "It rushes you and, up close, scatters your ORBI."],
        ["Es de los más rápidos. No dispara.", "One of the fastest. It does not shoot."],
        ["Derríbalo antes de que llegue, o aléjalo con el Dash.", "Bring it down before it arrives, or push it away with the Dash."]),
      being(EnemyType.VOID_ANCHOR, ["Ancla del vacío", "Void Anchor"],
        ["Su campo desordena a los ORBI mientras estés dentro.", "Its field scatters your ORBI while you are inside."],
        ["Casi no se mueve y dispara despacio.", "It barely moves and shoots slowly."],
        ["Atácala desde fuera del campo.", "Attack it from outside the field."]),
      being(EnemyType.MINE_WEAVER, ["Tejedor de minas", "Mine Weaver"],
        ["Te rodea y suelta de a dos minas muy lentas.", "It circles you and drops slow mines, two at a time."],
        ["Las minas brillan y tardan en llegar.", "The mines glow and take their time."],
        ["Vuela hacia donde no ha pasado.", "Fly to where it has not been."]),
      being(EnemyType.MIRROR_WARDEN, ["Guardián espejo", "Mirror Warden"],
        ["Gira cerca de ti y dispara veloz.", "It turns close to you and shoots fast."],
        ["Mantiene siempre la misma distancia.", "It always keeps the same distance."],
        ["Aguanta bastante: concentra al enjambre con una Señal.", "It can take a lot: focus the swarm with a Signal."]),
      being(EnemyType.BOSS_WORM, ["Gusano de la Grieta", "Rift Worm"],
        ["Un cuerpo de segmentos que atraviesa el espacio.", "A body of segments that tunnels through space."],
        ["Donde va la cabeza, pasa todo lo demás.", "Where the head goes, everything else follows."],
        ["Rompe los segmentos para dejar expuesta la cabeza.", "Break the segments to expose the head."], true),
      being(EnemyType.BOSS_TITAN, ["Titán Cuántico", "Quantum Titan"],
        ["Un coloso con cuatro anclajes que lo protegen.", "A colossus protected by four anchors."],
        ["Casi no recibe daño mientras quede uno en pie.", "It takes almost no damage while one still stands."],
        ["Destruye los cuatro. Durante seis segundos recibe más del doble.", "Destroy all four. For six seconds it takes more than double."], true),
    ],
  },
  {
    id: "SUMMIT", name: both("La Cumbre", "The Summit"), where: both("Cumbre de jefes, e Infinito desde el sector 60", "Boss Summit, and Infinite from sector 60"),
    color: "#c4a5ff", sky: "space-quantum-nexus",
    creatures: [
      being(EnemyType.BOSS_REVERSE, ["Reverso", "Reverse"],
        ["ENERGY en un espejo roto. Ataca con las energías que no llevas.", "ENERGY in a broken mirror. It attacks with the energies you do not carry."],
        ["El reflejo que va a hablar se enciende, y su ataque queda dibujado un segundo.", "The reflection about to speak lights up, and its attack stays drawn for a second."],
        ["Tras cada ataque queda deslumbrado: recibe más del doble. Al caer, una de esas energías se une a ti.", "After each attack it is dazzled and takes more than double. When it falls, one of those energies joins you."], true),
      being(EnemyType.BOSS_CACOPHONY, ["Cacofonía", "Cacophony"],
        ["Roba hasta tres instrumentos de tu enjambre y los toca contra ti.", "It steals up to three instruments from your swarm and plays them against you."],
        ["Todo cae al compás. El círculo que se cierra sobre ella es el pulso: no hace falta oírlo.", "Everything lands on the beat. The circle closing on it is the pulse: no need to hear it."],
        ["Toca un instrumento y ese ataque se apaga. Sin ninguno, queda en silencio y expuesta.", "Touch an instrument and that attack goes out. Without any, it is silent and exposed."], true),
    ],
  },
  {
    id: "NULA", name: both("NULA", "NULA"), where: both("NULA, el mundo del silencio", "NULA, the world of silence"),
    color: "#7ff3e6", sky: "realm-nula",
    creatures: [
      being(EnemyType.NULA_MURMUR, ["Susurro", "Murmur"],
        ["Flota con las aletas abiertas. No tiene ojos: solo sabe lo que oye.", "It drifts with its fins open. It has no eyes: it only knows what it hears."],
        ["Si algo suena cerca, tres ondas se encienden sobre él y va hacia allá.", "If something sounds near, three waves light up above it and it goes there."],
        ["Con el enjambre callado pasas a su lado. Solo cuida no tocarlo.", "With the swarm hushed you can pass beside it. Just do not touch it."]),
      being(EnemyType.NULA_STALKER, ["Acechador ciego", "Blind Stalker"],
        ["Toda su cabeza es una bocina. Oye más lejos y corre más.", "All its head is a horn. It hears farther and runs faster."],
        ["La línea punteada dice a qué sonido va, nunca a ti.", "The dotted line says which sound it is going to, never to you."],
        ["Deja un ORBI cantando lejos y cruza mientras lo busca.", "Leave an ORBI singing far away and cross while it looks for it."]),
      being(EnemyType.NULA_LISTENER, ["Gran Oído", "Great Ear"],
        ["Un caracol tan grande como el silencio. Se comió todas las voces de NULA.", "A shell as large as the silence. It ate every voice of NULA."],
        ["Tiembla y dibuja la línea por la que va a correr: la del último ruido.", "It trembles and draws the line it is going to run along: that of the last sound."],
        ["Haz que choque con tres campanas de cristal. Cuando choca, recibe el doble.", "Make it run into three crystal bells. When it crashes it takes double."], true),
    ],
  },
  {
    id: "MAREA", name: both("MAREA", "MAREA"), where: both("MAREA, el mar que respira", "MAREA, the sea that breathes"),
    color: "#63d2ff", sky: "realm-marea",
    creatures: [
      being(EnemyType.TIDE_PINCER, ["Pinza de marea", "Tide Pincer"],
        ["Vive en el fondo y sale de los nidos. Con el mar encima se cierra y espera.", "It lives on the bed and comes out of the nests. With the sea above it, it closes and waits."],
        ["Camina de lado hacia ti cuando el fondo está seco.", "It walks sideways towards you when the bed is dry."],
        ["Dentro de su concha casi nada le hace daño. Dispárale con la marea baja.", "Inside its shell almost nothing hurts it. Fire at it at low tide."]),
      being(EnemyType.TIDE_REMORA, ["Rémora", "Remora"],
        ["Llega con el agua. Su cabeza es una ventosa.", "It comes in with the water. Its head is a sucker."],
        ["Se detiene, tiembla y dibuja la línea por la que va a saltar.", "It stops, trembles and draws the line it is going to leap along."],
        ["La orilla la frena: en medio de una isla no te alcanza. Fuera del agua recibe el doble.", "The shore stops it: it cannot reach you in the middle of an island. Out of the water it takes double."]),
      being(EnemyType.TIDE_NEST, ["Nido del fondo", "Nest of the Bed"],
        ["Huevos con una luz dentro, sujetos por una corona de coral.", "Eggs with a light inside, held by a crown of coral."],
        ["Solo se ve cuando el mar se retira. Los más hondos, al final.", "It only shows when the sea leaves. The deepest ones, last."],
        ["Conserva sus heridas de una marea a otra. Rómpelos todos y el mar cambia de sitio.", "It keeps its wounds from one tide to the next. Break them all and the sea moves on."]),
      being(EnemyType.TIDE_UNDERTOW, ["Resaca", "Undertow"],
        ["Grande como una isla. Toda su espalda es un remolino que nunca se cierra.", "As large as an island. All its back is a whirlpool that never closes."],
        ["Con la marea alta dibuja una línea y cruza el archipiélago entero.", "At high tide it draws a line and crosses the whole archipelago."],
        ["Cuando el mar baja queda varada y recibe casi el doble. Cuidado con los círculos de su cola.", "When the sea leaves it runs aground and takes almost double. Beware of the circles of its tail."], true),
    ],
  },
  {
    id: "SIMBIA", name: both("SIMBIA", "SIMBIA"), where: both("SIMBIA, un mundo que siente", "SIMBIA, a world that feels"),
    color: "#8ff0a4", sky: "realm-simbia",
    creatures: [
      being(EnemyType.SYMBIA_HEART, ["Corazón enfermo", "Sick Heart"],
        ["Uno de los cinco que mantienen vivo a este mundo. No ataca: sufre.", "One of the five that keep this world alive. It does not attack: it suffers."],
        ["Una raíz lo une al Corazón Madre y dice cómo está.", "A root joins it to the Mother Heart and tells how it is."],
        ["Tu enjambre lo rompe solo. Un ORBI de guardia a su lado lo sana.", "Your swarm breaks it by itself. An ORBI on guard beside it heals it."]),
      being(EnemyType.SYMBIA_MOTHER, ["Corazón Madre", "Mother Heart"],
        ["El centro de SIMBIA. Duerme cerrado hasta que los otros cinco tienen respuesta.", "The centre of SIMBIA. It sleeps closed until the other five have an answer."],
        ["Cuando despierta, El Tizón sale de dentro.", "When it wakes up, The Blight comes out of it."],
        ["Para sanarla, primero cae El Tizón. Si la rompes, él se va con ella.", "To heal her, The Blight has to fall first. If you break her, it goes with her."]),
      being(EnemyType.SYMBIA_SPROUT, ["Brote herido", "Wounded Sprout"],
        ["Era una criatura de SIMBIA. Alguien rompió el corazón del que vivía.", "It was a creature of SIMBIA. Somebody broke the heart it lived on."],
        ["Cierra sus hojas en espinas y salta hacia ti.", "It closes its leaves into thorns and leaps at you."],
        ["Sana un corazón y se calma. Los que se calman pelean a tu lado.", "Heal a heart and it calms down. Those that calm down fight beside you."]),
      being(EnemyType.SYMBIA_BLIGHT, ["Larva de tizón", "Blight Grub"],
        ["Un pedazo de Blackout que se come lo que está vivo.", "A piece of Blackout that eats whatever is alive."],
        ["Va directo al corazón que alguien está sanando.", "It goes straight to the heart that somebody is healing."],
        ["Mientras roe, el corazón no sana. Atráela lejos y termina la pelea allá.", "While it gnaws, the heart does not heal. Draw it away and finish the fight there."]),
      being(EnemyType.SYMBIA_TIZON, ["Tizón", "Blight"],
        ["Creció dentro del Corazón Madre y no piensa salir.", "It grew inside the Mother Heart and does not mean to leave."],
        ["Lanza esporas donde estás, o tiembla y embiste en línea recta.", "It throws spores where you are, or trembles and charges in a straight line."],
        ["Después de embestir queda sin aire y recibe más. Cuantos más corazones sanaste, más fuerte llega.", "After a charge it is out of breath and takes more. The more hearts you healed, the stronger it arrives."], true),
    ],
  },
];
export const CREATURES: readonly Creature[] = HOMES.flatMap(({ creatures }) => creatures);
const LISTED: ReadonlySet<string> = new Set(CREATURES.map(({ type }) => type));
export const homeOf = (type: EnemyType): Home => HOMES.find((home) => home.creatures.some((one) => one.type === type)) ?? HOMES[0];

/** Creature and how many have been beaten; being here at all means it was met. */
export type Bestiary = Partial<Record<EnemyType, number>>;
const KEY = "orbi_energy_swarm_creatures_v1";
const MOST = 9_999_999;

export const parseBestiary = (raw: string | null): Bestiary => {
  try {
    const saved: unknown = JSON.parse(raw ?? "null");
    if (typeof saved !== "object" || saved === null) return {};
    return Object.fromEntries(Object.entries(saved).filter(([type, beaten]) =>
      LISTED.has(type) && Number.isSafeInteger(beaten) && beaten >= 0 && beaten <= MOST)) as Bestiary;
  } catch { return {}; }
};
export const loadBestiary = (): Bestiary => {
  try { return parseBestiary(localStorage.getItem(KEY)); } catch { return {}; }
};
export const saveBestiary = (book: Bestiary): void => {
  try { localStorage.setItem(KEY, JSON.stringify(book)); } catch { /* private mode */ }
};
export const clearBestiary = (): void => {
  try { localStorage.removeItem(KEY); } catch { /* private mode */ }
};

/** What one run keeps in hand while it lasts. */
export interface CreatureWatch {
  book: Bestiary;
  /** Met for the first time in the pilot's life, during this run. */
  news: EnemyType[];
  waitMs: number;
  beatenSinceSave: number;
}
export const createCreatureWatch = (): CreatureWatch => ({ book: loadBestiary(), news: [], waitMs: 0, beatenSinceSave: 0 });
const LOOK_EVERY_MS = 700;
/** Close enough to have been seen, whatever the screen. */
const SIGHT = 330;

/** Looks around now and then and writes down the living creatures in sight. */
export const lookForCreatures = (
  watch: CreatureWatch, deltaMs: number,
  enemies: readonly { type: EnemyType; x: number; y: number; isDead?: boolean }[], pilot: { x: number; y: number },
): void => {
  watch.waitMs -= deltaMs;
  if (watch.waitMs > 0) return;
  watch.waitMs = LOOK_EVERY_MS;
  const before = watch.news.length;
  for (const { type, x, y, isDead } of enemies) {
    if (isDead || type in watch.book || !LISTED.has(type)) continue;
    if ((x - pilot.x) ** 2 + (y - pilot.y) ** 2 > SIGHT * SIGHT) continue;
    watch.book[type] = 0;
    watch.news.push(type);
  }
  if (watch.news.length > before || watch.beatenSinceSave >= 40) keepCreatures(watch);
};
export const keepCreatures = (watch: CreatureWatch): void => {
  watch.beatenSinceSave = 0;
  saveBestiary(watch.book);
};
export const beatCreature = (watch: CreatureWatch, type: EnemyType): void => {
  if (!LISTED.has(type)) return;
  if (!(type in watch.book)) watch.news.push(type);
  countBeaten(watch.book, type);
  watch.beatenSinceSave += 1;
};
export const countBeaten = (book: Bestiary, type: EnemyType): void => {
  if (LISTED.has(type)) book[type] = Math.min(MOST, (book[type] ?? 0) + 1);
};
export const metIn = (book: Bestiary, home: Home): number => home.creatures.filter(({ type }) => type in book).length;
