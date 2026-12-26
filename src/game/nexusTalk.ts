import { CREATURES } from "./bestiary";
import { SILENCE, type NexusBook, type NexusLight, type Spoken } from "./nexus";
import type { OrbiTrait } from "./orbiMemory";
import type { EnemyType, OrbiEnergyId } from "./types";
import type { Voyage } from "./voyage";

/**
 * ES-25B — CONVERSACIONES QUE RECUERDAN.
 *
 * What the ORBI say at home about the last voyage. A topic opens only if its
 * fact is in the record, and the words can only name what the topic was given.
 * The same words are not heard again for ten voyages.
 */
/** A and B are ORBI that live in the Nexus, E is ENERGY and L is LUX-8. */
export type Voice = "A" | "B" | "E" | "L";
type Line = readonly [voice: Voice, es: string, en: string];
type Bilingual = Readonly<Record<"es" | "en", string>>;
type Values = Record<string, string | number | Bilingual>;
interface Cast { a?: OrbiEnergyId; values?: Values }
interface Scene { book: NexusBook; voyage: Voyage; lights: readonly NexusLight[] }
interface Topic {
  id: string;
  weight: number;
  /** Null when it did not happen. */
  open: (scene: Scene) => Cast | null;
  talks: readonly (readonly Line[])[];
}
export interface Conversation { id: string; topic: string; lines: { voice: Voice; energy: OrbiEnergyId | null; es: string; en: string }[] }

const FEMININE: ReadonlySet<string> = new Set(["ION_SAIL", "FOUNDRY_CLAW", "LAVA_DREDGER", "CINDERLING", "BOSS_OMEGA", "BOSS_CACOPHONY"]);
/** An enemy inside a sentence. */
export const foeName = (type: EnemyType): Bilingual => {
  const found = CREATURES.find((one) => one.type === type);
  const name = found?.name ?? { es: "algo", en: "something" };
  if (type === "RUN_ECHO") return { es: "nuestro propio eco", en: "our own echo" };
  if (!found) return name;
  if (type === "BOSS_SOLFERNAX") return name;
  const she = FEMININE.has(type);
  if (found.boss) return { es: `${she ? "la" : "el"} ${name.es}`, en: `the ${name.en}` };
  return { es: `${she ? "una" : "un"} ${name.es}`, en: `${/^[aeio]/i.test(name.en) ? "an" : "a"} ${name.en}` };
};
const PLACE = (voyage: Voyage): Bilingual =>
  voyage.mode === "SUMMIT" ? { es: "la Cumbre", en: "the Summit" }
  : voyage.mode === "NULA" || voyage.mode === "MAREA" || voyage.mode === "SIMBIA" ? { es: voyage.mode, en: voyage.mode }
  : voyage.mode === "NIGHT" ? { es: "la central", en: "the station" }
  : voyage.mode === "DAILY" ? { es: "el Universo del día", en: "Today's universe" }
  : voyage.mode === "EXPEDITION" ? { es: "la Expedición", en: "the Expedition" }
  : voyage.mode === "INFINITE" ? { es: "el Infinito", en: "the Infinite" }
  : voyage.world ? { es: voyage.world, en: voyage.world } : { es: "la Campaña", en: "the Campaign" };

const came = (voyage: Voyage, energy: OrbiEnergyId | undefined | null): energy is OrbiEnergyId => Boolean(energy && voyage.back.includes(energy));
/** It talks about itself only if it was there and came back. */
const self = (voyage: Voyage, energy: OrbiEnergyId | undefined | null, values: Values = {}): Cast | null =>
  came(voyage, energy) ? { a: energy, values } : null;
/** Somebody else tells it. */
const told = (voyage: Voyage, energy: OrbiEnergyId | undefined | null, values: Values = {}): Cast | null =>
  energy && !came(voyage, energy) ? { values: { ...values, x: energy } } : null;

const traitTopic = (trait: OrbiTrait, talks: readonly (readonly Line[])[]): Topic => ({
  id: `TRAIT_${trait}`, weight: 80, talks,
  open: ({ voyage }) => {
    const one = voyage.traits.find((item) => item.trait === trait && came(voyage, item.energy));
    return one ? { a: one.energy } : null;
  },
});

const TOPICS: readonly Topic[] = [
  // --- how it ended ---
  { id: "FIRST", weight: 100, open: ({ voyage }) => voyage.n === 1 && voyage.back.length > 0 ? { a: voyage.back[0] } : null, talks: [
    [["A", "¿Esto es casa? Está muy oscuro.", "Is this home? It is very dark."], ["E", "Lo estaba. Acabas de encender la primera luz.", "It was. You just turned on the first light."]],
  ] },
  { id: "WON", weight: 78, open: ({ voyage }) => voyage.outcome === "WON" && voyage.back.length > 0 ? { a: voyage.back[0], values: { place: PLACE(voyage) } } : null, talks: [
    [["A", "Ganamos. Lo digo otra vez porque suena bien: ganamos.", "We won. I will say it again because it sounds good: we won."], ["E", "Dilo una tercera.", "Say it a third time."]],
    [["A", "Lo que más me gusta de {place} es volver.", "What I like most about {place} is coming back."]],
    [["A", "¿Y ahora qué hacemos?", "And now what do we do?"], ["E", "Descansar. Un rato.", "Rest. For a while."], ["A", "Listo. ¿Y ahora?", "Done. And now?"]],
    [["A", "Desde aquí se ve la luz que recuperamos en {place}.", "You can see the light we recovered in {place} from here."]],
  ] },
  { id: "HOME", weight: 78, open: ({ voyage }) => voyage.outcome === "HOME" && voyage.back.length > 0 ? { a: voyage.back[0] } : null, talks: [
    [["A", "Podíamos haber seguido.", "We could have gone on."], ["E", "Y ahora estás aquí, contándolo.", "And here you are, telling it."]],
    [["A", "Volver con la carga entera también es ganar.", "Coming back with all the cargo is winning too."]],
    [["A", "Saber cuándo volver. Eso no se lo enseña nadie a un ORBI.", "Knowing when to turn back. Nobody teaches an ORBI that."]],
  ] },
  { id: "LOST_KILLER", weight: 76, open: ({ voyage }) => voyage.outcome === "LOST" && voyage.killer && voyage.back.length > 0 ? { values: { foe: foeName(voyage.killer), sector: voyage.sector } } : null, talks: [
    [["A", "Fue {foe}. Le vi la cara.", "It was {foe}. I saw its face."], ["E", "Yo también. La próxima vez verá la mía primero.", "So did I. Next time it will see mine first."]],
    [["A", "En el sector {sector} nos alcanzó {foe}.", "In sector {sector} {foe} caught us."], ["E", "Ya sé de dónde viene. Eso también es avanzar.", "Now I know where it comes from. That is progress too."]],
    [["A", "¿Qué fue lo último que viste?", "What was the last thing you saw?"], ["E", "A {foe}. Demasiado cerca.", "I saw {foe}. Too close."]],
    [["A", "Sigo pensando en el último golpe. Fue {foe}.", "I keep thinking about the last blow. It was {foe}."], ["E", "Piensa mejor en el próximo.", "Think about the next one instead."]],
  ] },
  { id: "LOST_LATE", weight: 66, open: ({ voyage }) => voyage.outcome === "LOST" && voyage.sector >= 8 && voyage.back.length > 0 ? { values: { sector: voyage.sector } } : null, talks: [
    [["A", "Sector {sector}. Estuvimos tan cerca que se sentía el final.", "Sector {sector}. We were so close you could feel the end."]],
    [["A", "Casi nadie llega al sector {sector}.", "Almost nobody reaches sector {sector}."], ["E", "Nosotros sí. Y vamos a volver.", "We did. And we will be back."]],
  ] },
  { id: "LOST_EARLY", weight: 62, open: ({ voyage }) => voyage.outcome === "LOST" && voyage.sector <= 3 && voyage.minutes < 4 && voyage.back.length > 0 ? {} : null, talks: [
    [["A", "Fue corto.", "That was short."], ["E", "Fue un ensayo.", "It was a rehearsal."], ["A", "Entonces salió perfecto.", "Then it went perfectly."]],
    [["A", "Apenas alcancé a calentar.", "I had barely warmed up."], ["E", "Guarda ese calor para el próximo.", "Save that warmth for the next one."]],
  ] },
  { id: "LOST_CREW", weight: 72, open: ({ voyage }) => voyage.lost.length > 0 && voyage.back.length === 1 ? { a: voyage.back[0], values: { x: voyage.lost[0], n: voyage.lost.length } } : null, talks: [
    [["A", "{x} no alcanzó a volver.", "{x} did not make it back."], ["E", "Lo vamos a encontrar.", "We will find it."]],
    [["A", "Dejé una luz encendida para {x}.", "I left a light on for {x}."]],
    [["A", "Volví solo. Me da vergüenza decirlo.", "I came back alone. I am ashamed to say it."], ["E", "Alguien tenía que contarme cómo fue.", "Somebody had to tell me how it was."]],
    [["A", "El asiento de {x} está vacío.", "The seat of {x} is empty."], ["E", "Que nadie se siente ahí.", "Nobody sits there."]],
  ] },
  // --- who did what ---
  { id: "ACE", weight: 58, open: ({ voyage }) => voyage.ace && voyage.ace.count >= 10 ? self(voyage, voyage.ace.energy, { n: voyage.ace.count }) : null, talks: [
    [["A", "¿Cuántos derribé?", "How many did I bring down?"], ["E", "{n}.", "{n}."], ["A", "Se sintieron como más.", "It felt like more."]],
    [["A", "{n} enemigos menos. Hoy apunté bien.", "{n} enemies less. I aimed well today."]],
    [["A", "Conté {n}. No es por presumir.", "I counted {n}. Not that I am bragging."], ["E", "Es exactamente por presumir.", "That is exactly bragging."]],
  ] },
  { id: "ACE_TOLD", weight: 50, open: ({ voyage }) => voyage.ace && voyage.ace.count >= 10 ? told(voyage, voyage.ace.energy, { n: voyage.ace.count }) : null, talks: [
    [["A", "{x} derribó {n} allá afuera. Que se sepa.", "{x} brought down {n} out there. Let it be known."]],
    [["A", "Nadie disparó como {x}: {n} enemigos.", "Nobody fired like {x}: {n} enemies."], ["E", "Lo voy a recordar.", "I will remember that."]],
  ] },
  { id: "SHIELD", weight: 60, open: ({ voyage }) => voyage.shield && voyage.shield.count >= 3 ? self(voyage, voyage.shield.energy, { n: voyage.shield.count }) : null, talks: [
    [["A", "Paré {n} disparos con el cuerpo.", "I stopped {n} shots with my body."], ["E", "¿Te duele?", "Does it hurt?"], ["A", "Solo cuando me río.", "Only when I laugh."]],
    [["A", "{n} disparos iban para ti.", "{n} shots were meant for you."], ["E", "Lo sé. Gracias.", "I know. Thank you."]],
    [["A", "Todavía tengo la marca de uno de los {n}.", "I still have the mark of one of the {n}."], ["E", "Déjatela. Te queda bien.", "Keep it. It suits you."]],
  ] },
  { id: "SHIELD_TOLD", weight: 54, open: ({ voyage }) => voyage.shield && voyage.shield.count >= 3 ? told(voyage, voyage.shield.energy, { n: voyage.shield.count }) : null, talks: [
    [["A", "{x} se puso delante {n} veces.", "{x} stepped in front {n} times."], ["E", "Las sentí todas.", "I felt every one of them."]],
    [["A", "¿Viste a {x}? Paró {n} disparos.", "Did you see {x}? It stopped {n} shots."]],
  ] },
  { id: "MIXER", weight: 57, open: ({ voyage }) => voyage.mixer && voyage.mixer.count >= 8 ? self(voyage, voyage.mixer.energy, { n: voyage.mixer.count }) : null, talks: [
    [["A", "{n} reacciones. Me gusta trabajar acompañado.", "{n} reactions. I like working with company."]],
    [["A", "Solo soy una energía. Con otra al lado soy un problema.", "Alone I am one energy. Next to another I am trouble."], ["E", "{n} problemas, los conté.", "{n} troubles, I counted."]],
  ] },
  { id: "BOSS_SELF", weight: 74, open: ({ voyage }) => { const boss = voyage.bosses.find(({ by }) => came(voyage, by)); return boss ? { a: boss.by!, values: { foe: foeName(boss.type) } } : null; }, talks: [
    [["A", "El último golpe contra {foe} fue mío.", "The last blow against {foe} was mine."], ["E", "Fue tuyo. Todo el enjambre lo vio.", "It was yours. The whole swarm saw it."]],
    [["A", "Cuando cayó {foe} hubo un silencio.", "When {foe} fell there was a silence."], ["E", "Duró poco. Gritaste.", "It did not last. You shouted."]],
    [["A", "¿Puedo contar otra vez lo de {foe}?", "May I tell the one about {foe} again?"], ["E", "Todas las veces que quieras.", "As many times as you want."]],
  ] },
  { id: "BOSS", weight: 64, open: ({ voyage }) => { const boss = voyage.bosses.find(({ by }) => !came(voyage, by)); return boss ? { values: { foe: foeName(boss.type) } } : null; }, talks: [
    [["A", "Vencimos a {foe}. Lo tuve que escribir para creerlo.", "We beat {foe}. I had to write it down to believe it."]],
    [["A", "Sin {foe}, el cielo se ve más grande.", "Without {foe} the sky looks bigger."]],
    [["A", "Lo que se comió {foe} está volviendo a su lugar.", "What {foe} ate is going back to its place."]],
  ] },
  { id: "RESCUED", weight: 70, open: ({ voyage }) => self(voyage, voyage.rescued.find((one) => came(voyage, one))), talks: [
    [["A", "El Ladrón me tenía bien agarrado.", "The Thief had a good grip on me."], ["E", "Yo tengo mejor puntería.", "I have better aim."]],
    [["A", "Cuando me llevaron pensé que no ibas a venir.", "When they took me I thought you would not come."], ["E", "¿De verdad?", "Really?"], ["A", "No.", "No."]],
  ] },
  { id: "PURIFIED", weight: 70, open: ({ voyage }) => self(voyage, voyage.purified.find((one) => came(voyage, one))), talks: [
    [["A", "De cuando estuve corrupto recuerdo poco. Frío, sobre todo.", "I remember little of being corrupted. Cold, mostly."], ["E", "Ya pasó.", "It is over."]],
    [["A", "Perdona si te disparé.", "Sorry if I shot at you."], ["E", "Apuntabas fatal. Sabía que eras tú.", "Your aim was terrible. I knew it was you."]],
  ] },
  { id: "ECHO", weight: 72, open: ({ voyage }) => voyage.echo ? self(voyage, voyage.echo) : null, talks: [
    [["A", "Yo estaba en aquel enjambre que perdiste.", "I was in that swarm you lost."], ["E", "Fui a buscarte.", "I went to look for you."], ["A", "Tardaste. Pero llegaste.", "You took a while. But you came."]],
    [["A", "Pelear contra ti fue rarísimo. Conocía todos tus trucos.", "Fighting you was so strange. I knew all your tricks."]],
  ] },
  { id: "GONE", weight: 68, open: ({ voyage }) => voyage.gone.length > 0 ? told(voyage, voyage.gone.find((one) => !came(voyage, one))) : null, talks: [
    [["A", "Un Ladrón se quedó con {x}.", "A Thief kept {x}."], ["E", "Por ahora.", "For now."]],
    [["A", "¿Y {x}?", "And {x}?"], ["E", "Se lo llevaron. La próxima miro más atrás.", "It was taken. Next time I will look behind me more often."]],
  ] },
  // --- ES-26: who was one for a while, and who owed something ---
  { id: "PACT", weight: 63, open: ({ voyage }) => {
    for (const pair of voyage.pacts ?? []) { const a = pair.find((one) => came(voyage, one)); if (a) return { a, values: { x: pair[0] === a ? pair[1] : pair[0] } }; }
    return null;
  }, talks: [
    [["A", "Fuimos uno por un rato. Todavía escucho a {x} cuando me quedo quieto.", "We were one for a while. I still hear {x} when I am still."]],
    [["A", "Con {x} brillábamos como una sola estrella.", "With {x} we shone like a single star."], ["E", "Los vi. Tuve que entrecerrar los ojos.", "I saw you. I had to squint."]],
    [["A", "¿Quién era el que mandaba, {x} o yo?", "Which of us was in charge, {x} or me?"], ["E", "Preguntaban los dos al mismo tiempo.", "You both asked at the same time."]],
  ] },
  { id: "DEBT_PAID", weight: 71, open: ({ voyage }) => voyage.debt === "PAID" && voyage.back.length > 0 ? {} : null, talks: [
    [["A", "Esa élite peleó por nosotros. No tenía por qué.", "That elite fought for us. It did not have to."], ["E", "Sí tenía. Y se acordó.", "It did. And it remembered."]],
    [["A", "Nunca pensé que diría esto de una élite: me cayó bien.", "I never thought I would say this about an elite: I liked it."]],
  ] },
  { id: "DEBT_BROKEN", weight: 71, open: ({ voyage }) => voyage.debt === "BETRAYED" && voyage.back.length > 0 ? {} : null, talks: [
    [["A", "Vino a cobrar, y tenía razón.", "It came to collect, and it was right."], ["E", "Lo sé. No dejo de ver esa grieta.", "I know. I keep seeing that rift."]],
    [["A", "La próxima vez llegamos a la grieta.", "Next time we get to the rift."], ["E", "La próxima vez, sí.", "Next time, yes."]],
  ] },
  // --- how it felt ---
  { id: "NARROW", weight: 68, open: ({ voyage }) => voyage.outcome !== "LOST" && voyage.lowest <= 20 ? { values: { n: voyage.lowest } } : null, talks: [
    [["A", "Hubo un momento en que te quedaba {n} de escudo.", "There was a moment when you had {n} shield left."], ["E", "Lo recuerdo. Nadie habló.", "I remember. Nobody spoke."]],
    [["A", "{n} de escudo. ¿Siempre vuelas así?", "{n} shield. Do you always fly like that?"], ["E", "Solo cuando voy ganando.", "Only when I am winning."]],
  ] },
  { id: "UNTOUCHED", weight: 74, open: ({ voyage }) => voyage.blows === 0 && voyage.outcome !== "LOST" && voyage.sector >= 3 ? {} : null, talks: [
    [["A", "No te tocaron ni una sola vez. Revisé.", "They did not touch you once. I checked."], ["E", "Revisa otra vez, que me gusta oírlo.", "Check again, I like hearing it."]],
  ] },
  { id: "RECORD", weight: 56, open: ({ voyage }) => voyage.record && voyage.n > 1 ? {} : null, talks: [
    [["A", "Nunca habíamos hecho tantos puntos.", "We had never scored that much."], ["E", "Mañana ese será el número a vencer.", "Tomorrow that will be the number to beat."]],
    [["A", "Es tu mejor viaje hasta hoy.", "It is your best voyage so far."], ["E", "Hasta hoy.", "So far."]],
    [["A", "Escribí el récord nuevo en la pared.", "I wrote the new record on the wall."], ["E", "¿Con qué?", "With what?"], ["A", "Es mejor que no preguntes.", "Better not to ask."]],
  ] },
  { id: "MISSIONS", weight: 48, open: ({ voyage }) => voyage.missions >= 4 ? { values: { n: voyage.missions } } : null, talks: [
    [["A", "Cumplimos {n} misiones. Alguien allá afuera duerme mejor.", "We completed {n} missions. Someone out there sleeps better."]],
    [["A", "{n} misiones. Ni una por casualidad.", "{n} missions. Not one of them by chance."]],
  ] },
  { id: "LONG", weight: 40, open: ({ voyage }) => voyage.minutes >= 9 ? { values: { n: voyage.minutes } } : null, talks: [
    [["A", "{n} minutos peleando. Se me hicieron cortos.", "{n} minutes of fighting. They felt short."]],
    [["A", "Después de {n} minutos allá afuera, este silencio suena a música.", "After {n} minutes out there, this silence sounds like music."]],
  ] },
  { id: "MILESTONE", weight: 82, open: ({ voyage }) => voyage.n > 1 && voyage.n % 10 === 0 ? { values: { n: voyage.n } } : null, talks: [
    [["A", "Con este van {n} viajes.", "That makes {n} voyages."], ["E", "¿Los cuentas?", "You count them?"], ["A", "Todos.", "All of them."]],
    [["A", "{n} viajes, y todavía me despido como si fuera el primero.", "{n} voyages, and I still say goodbye as if it were the first."]],
  ] },
  // --- who they are now ---
  traitTopic("GUARDIAN", [
    [["A", "Dicen que ahora soy Guardián.", "They say I am a Guardian now."], ["E", "Lo eras desde el primer disparo que paraste.", "You were one since the first shot you stopped."]],
    [["A", "Si algo va hacia ti, me cruzo. No lo pienso.", "If something flies at you, I get in the way. I do not think about it."]],
  ]),
  traitTopic("SURVIVOR", [
    [["A", "Superviviente. Suena mejor que rescatado.", "Survivor. It sounds better than rescued."], ["E", "Suena a ti.", "It sounds like you."]],
    [["A", "Que venga otro Ladrón. Ya sé cómo se siente y no vuelvo a caer.", "Let another Thief come. I know how it feels and I will not fall again."]],
  ]),
  traitTopic("BRAVE", [
    [["A", "No soy valiente. Me dio miedo y me quedé.", "I am not brave. I was scared and I stayed."], ["E", "Eso es ser valiente.", "That is being brave."]],
    [["A", "Cuando se te apaga el escudo, a mí se me enciende algo.", "When your shield goes out, something in me lights up."]],
  ]),
  traitTopic("SENTINEL", [
    [["A", "De guardia se piensa mucho.", "You think a lot on guard."], ["E", "¿En qué?", "About what?"], ["A", "En que vuelvas.", "About you coming back."]],
    [["A", "Déjame en un punto y lo cuido. Es lo que hago.", "Leave me at a point and I will keep it. It is what I do."]],
  ]),
  traitTopic("MESSENGER", [
    [["A", "Señalas y voy. Todavía no hemos hablado del sueldo.", "You point and I go. We still have not talked about my salary."]],
    [["A", "Me gusta ser el primero en llegar.", "I like being the first to arrive."], ["E", "Ya me di cuenta.", "I noticed."]],
  ]),
  traitTopic("ALCHEMIST", [
    [["A", "Todo es cuestión de con quién te mezclas.", "It is all about who you mix with."]],
    [["A", "Estoy probando una mezcla nueva.", "I am trying a new mixture."], ["E", "¿Aquí adentro?", "In here?"], ["A", "Ya no.", "Not anymore."]],
  ]),
  traitTopic("SLAYER", [
    [["A", "Los grandes hacen más ruido al caer.", "The big ones make more noise when they fall."]],
    [["A", "Cuando hay un jefe, no veo a nadie más.", "When there is a boss I see nobody else."], ["E", "Por eso los demás te cubrimos.", "That is why the rest of us cover you."]],
  ]),
  traitTopic("HUNTER", [
    [["A", "Al que está herido, yo lo termino. Es más amable.", "The wounded one, I finish. It is kinder."]],
    [["A", "Ahora me dicen Cazador.", "They call me Hunter now."], ["E", "¿Te gusta?", "Do you like it?"], ["A", "Me gusta más que mi número.", "Better than my number."]],
  ]),
  traitTopic("VETERAN", [
    [["A", "Siete sectores contigo. Ya puedo dar consejos.", "Seven sectors with you. I may give advice now."], ["E", "Dame uno.", "Give me one."], ["A", "No te quedes quieto.", "Do not stand still."]],
    [["A", "A los nuevos les digo: miren a ENERGY y hagan lo contrario del susto.", "I tell the new ones: look at ENERGY and do the opposite of panic."]],
  ]),
];

/** Quiet talk: always true, and most of it is real physics. */
const QUIET: Partial<Record<OrbiEnergyId, readonly (readonly Line[])[]>> = {
  FOTON: [
    [["A", "La luz del Sol tarda ocho minutos en llegar a la Tierra. Y dicen que yo soy impaciente.", "Sunlight takes eight minutes to reach the Earth. And they say I am impatient."]],
    [["A", "Un panel no necesita calor. Necesita luz. Con frío incluso rinde mejor.", "A panel does not need heat. It needs light. In the cold it even works better."]],
    [["A", "¿Sabes qué hace un panel de noche?", "Do you know what a panel does at night?"], ["E", "Nada.", "Nothing."], ["A", "Espera. Es distinto.", "It waits. That is different."]],
    [["A", "Dejé la ventana abierta por si pasa una estrella.", "I left the window open in case a star goes by."]],
  ],
  HYDRO: [
    [["A", "El agua que mueve una turbina sigue su camino, igual de agua que antes.", "The water that moves a turbine goes on its way, as much water as before."]],
    [["A", "Una represa es paciencia guardada.", "A dam is stored patience."]],
    [["A", "Nadie se fija en el río hasta que falta.", "Nobody notices the river until it is gone."]],
    [["A", "Me gusta este silencio. Se parece al fondo de un lago.", "I like this silence. It is like the bottom of a lake."]],
  ],
  AERO: [
    [["A", "Cuando el viento es demasiado, un aerogenerador se detiene solo. Yo todavía no aprendo.", "When there is too much wind, a turbine stops by itself. I have not learned that yet."]],
    [["A", "Con el doble de viento hay ocho veces más potencia. Por eso no me quedo quieto.", "Twice the wind carries eight times the power. That is why I never stay still."]],
    [["A", "Aquí no corre viento. Lo hago yo dando vueltas.", "There is no wind here. I make it by going round and round."]],
    [["A", "¿Una carrera hasta el observatorio?", "Race you to the observatory?"], ["E", "Ya saliste.", "You already left."]],
  ],
  TERMO: [
    [["A", "El calor siempre va de lo caliente a lo frío. Por eso me siento al lado tuyo.", "Heat always goes from hot to cold. That is why I sit next to you."]],
    [["A", "Debajo de la tierra hay calor para siempre. Nadie se lo agradece.", "Under the ground there is heat for ages. Nobody thanks it."]],
    [["A", "No estoy enojado. Es mi temperatura normal.", "I am not angry. This is my normal temperature."]],
    [["A", "Si alguien tiene frío, que se acerque. Sin tocar.", "If anyone is cold, come closer. Without touching."]],
  ],
  MAGNE: [
    [["A", "Si partes un imán te quedan dos imanes enteros. No hay cómo dejarnos solos.", "Break a magnet and you get two whole magnets. There is no way to leave us alone."]],
    [["A", "Mover un imán cerca de un cable: así empieza casi toda la electricidad.", "Moving a magnet near a wire: almost all electricity begins like that."]],
    [["A", "No me pego a la gente. La gente se pega a mí.", "I do not cling to people. People cling to me."]],
    [["A", "Ordené los tornillos por tamaño. Bueno, vinieron solos.", "I sorted the screws by size. Well, they came on their own."]],
  ],
  ATON: [
    [["A", "Un átomo es casi todo vacío. Aun así, nadie me atraviesa.", "An atom is mostly empty space. Even so, nobody passes through me."]],
    [["A", "En muy poco cabe muchísimo. Por eso ando con cuidado.", "A great deal fits in very little. That is why I tread carefully."]],
    [["A", "Partir algo libera energía. Unirlo libera más. Pienso mucho en eso.", "Splitting something releases energy. Joining it releases more. I think about that a lot."]],
    [["A", "Yo no me apuro. Tengo miles de años por delante.", "I am in no hurry. I have thousands of years ahead."]],
  ],
  KINETRIX: [
    [["A", "Hay trenes que al frenar devuelven energía a la red. Frenar también es trabajar.", "Some trains give energy back when they brake. Braking is work too."]],
    [["A", "Nada que se mueve se detiene porque sí. Alguien le gana el gallito.", "Nothing that moves stops just because. Somebody wins the arm wrestle."]],
    [["A", "Di doce vueltas a la estación. ¿Quién me cronometra?", "I ran twelve laps around the station. Who is timing me?"]],
    [["A", "Descansar es moverse muy despacio.", "Resting is moving very slowly."]],
  ],
  H2NOVA: [
    [["A", "Cuando me uso, lo único que queda es agua. Le pregunté a HYDRO si somos parientes.", "When I am used, all that is left is water. I asked HYDRO if we are related."]],
    [["A", "Soy el elemento más liviano que existe y me piden levantar cohetes.", "I am the lightest element there is and they ask me to lift rockets."]],
    [["A", "Casi todo lo que brilla allá afuera está hecho de lo mismo que yo.", "Almost everything that shines out there is made of the same thing as me."]],
    [["A", "Todavía soy nuevo en esto. Dicen que tengo futuro.", "I am still new at this. They say I have a future."]],
  ],
  QUANTUM: [
    [["A", "Estoy aquí y también allá. Allá hay mejor vista.", "I am here and also there. The view is better there."]],
    [["A", "Si me miras, cambio. No es timidez, es física.", "If you look at me I change. It is not shyness, it is physics."]],
    [["A", "Sin mí no funcionaría ningún panel solar. FOTON lo sabe y no lo dice.", "Without me no solar panel would work. FOTON knows and will not say so."]],
    [["A", "Ya tuvimos esta conversación. O la vamos a tener.", "We already had this conversation. Or we will have it."]],
  ],
};
/** Two of them, or anyone. */
const TOGETHER: readonly (readonly Line[])[] = [
  [["A", "Anoche se escuchaba el reactor. Respira.", "You could hear the reactor last night. It breathes."], ["B", "Ese era yo.", "That was me."]],
  [["A", "¿Quién dejó esto encendido?", "Who left this on?"], ["B", "Todos. Es la idea.", "All of us. That is the idea."]],
  [["A", "Cuando esto esté todo encendido, ¿se verá desde lejos?", "When all of this is lit, will it be seen from afar?"], ["B", "Ojalá. Hay gente buscando dónde aterrizar.", "I hope so. There are people looking for a place to land."]],
  [["A", "Te toca contar una historia.", "Your turn to tell a story."], ["B", "Había una vez un sector tranquilo.", "Once upon a time there was a quiet sector."], ["A", "Muy fantasiosa.", "Too far-fetched."]],
];
const ALONE: readonly (readonly Line[])[] = [
  [["A", "Cada luz que encendemos se refleja en el vidrio de ENERGY.", "Every light we turn on reflects in ENERGY's glass."]],
  [["A", "Aprendí el nombre de una estrella nueva. No te lo digo todavía.", "I learned the name of a new star. I am not telling you yet."]],
  [["A", "Este es mi rincón favorito del Nexus. Los demás también lo son.", "This is my favourite corner of the Nexus. So are the others."]],
  [["A", "¿Vas a salir de nuevo?", "Are you going out again?"], ["E", "Siempre.", "Always."], ["A", "Entonces te espero despierto.", "Then I will wait up."]],
  [["A", "Aquí el tiempo pasa distinto. Afuera todo dura ocho segundos.", "Time is different here. Out there everything lasts eight seconds."]],
  [["A", "Le puse nombre al meteorito que pasa cada tarde.", "I named the meteor that goes by every afternoon."], ["E", "¿Cuál?", "What is it?"], ["A", "Puntual.", "Punctual."]],
];
/** Nobody lives here yet: only LUX-8 and the dark. */
const EMPTY: readonly (readonly Line[])[] = [
  [["L", "Esto era la central más grande del espacio. Todavía puede serlo.", "This was the largest power station in space. It still can be."]],
  [["L", "Aquí vivían nueve energías. Tráelas a casa.", "Nine energies used to live here. Bring them home."]],
  [["L", "Escucho el reactor muy bajito. No está muerto. Está esperando.", "I can hear the reactor, very faint. It is not dead. It is waiting."]],
  [["L", "Termina un viaje y alguien volverá contigo.", "Finish a voyage and someone will come back with you."]],
];

const fill = (text: string, values: Values, language: "es" | "en"): string =>
  text.replace(/\{(\w+)\}/g, (_, key: string) => {
    const value = values[key];
    return value === undefined ? "" : typeof value === "object" ? value[language] : String(value);
  }).replace(/(^|[.!?¡¿] ?)([a-záéíóúñ])/gu, (_, before: string, letter: string) => before + letter.toUpperCase());

const compose = (id: string, topic: string, lines: readonly Line[], a: OrbiEnergyId | null, b: OrbiEnergyId | null, values: Values = {}): Conversation => ({
  id, topic, lines: lines.map(([voice, es, en]) => ({
    voice, energy: voice === "A" ? a : voice === "B" ? b : null, es: fill(es, values, "es"), en: fill(en, values, "en") })),
});

/** Small and steady: the same visit always hears the same words. */
const roll = (seed: number, salt: string): number => {
  let hash = seed * 2_654_435_761 >>> 0;
  for (const letter of salt) hash = Math.imul(hash ^ letter.charCodeAt(0), 16_777_619) >>> 0;
  return (hash ^ hash >>> 15) >>> 0;
};
const heard = (spoken: readonly Spoken[], id: string, now: number): boolean => spoken.some((one) => one.id === id && now - one.at < SILENCE);

export const TALKS_ABOUT_VOYAGE = 2;

const isQuiet = (id: string): boolean => /^(QUIET|ALONE|TOGETHER)/.test(id);

/** What there is to say on coming home: the voyage first, then a quiet word. Each return has its share, however many times the door opens. */
export const planTalks = (book: NexusBook, lights: readonly NexusLight[]): Conversation[] => {
  const now = book.voyages, fresh = (id: string) => !heard(book.spoken, id, now);
  const home = book.residents.map(({ energy }) => energy);
  const told = book.spoken.filter(({ at }) => at === now), toldQuiet = told.filter(({ id }) => isQuiet(id)).length;
  const talks: Conversation[] = [];
  const spokeAlready = new Set<OrbiEnergyId>();
  if (home.length === 0) {
    if (told.length > 0) return [];
    const open = EMPTY.map((lines, index) => ({ lines, id: `EMPTY.${index}` })).filter(({ id }) => fresh(id));
    const pick = open[roll(now, "empty") % Math.max(1, open.length)];
    return pick ? [compose(pick.id, "EMPTY", pick.lines, null, null)] : [];
  }
  const { last } = book;
  if (last) {
    const open = TOPICS.flatMap((topic) => {
      const cast = topic.open({ book, voyage: last, lights });
      if (!cast) return [];
      const left = topic.talks.map((lines, index) => ({ lines, id: `${topic.id}.${index}` })).filter(({ id }) => fresh(id));
      return left.length > 0 ? [{ topic, cast, pick: left[roll(now, topic.id) % left.length] }] : [];
    }).sort((a, b) => b.topic.weight - a.topic.weight || a.topic.id.localeCompare(b.topic.id));
    for (const { topic, cast, pick } of open) {
      if (talks.length + told.length - toldQuiet >= TALKS_ABOUT_VOYAGE) break;
      const named = cast.values?.x;
      // Whoever tells it was there if someone was, and never talks about itself by name.
      const tellers = (last.back.length > 0 ? last.back : home).filter((one) => one !== named && home.includes(one));
      const quietOnes = tellers.filter((one) => !spokeAlready.has(one));
      const a = cast.a ?? (quietOnes.length > 0 ? quietOnes : tellers)[roll(now, `${topic.id}/a`) % Math.max(1, (quietOnes.length > 0 ? quietOnes : tellers).length)];
      if (!a || !home.includes(a)) continue;
      spokeAlready.add(a);
      talks.push(compose(pick.id, topic.id, pick.lines, a, null, cast.values));
    }
  }
  if (toldQuiet > 0) return talks;
  // One quiet word, from somebody who has not spoken if possible.
  const quiet = home.flatMap((energy) => (QUIET[energy] ?? []).map((lines, index) => ({ lines, id: `QUIET_${energy}.${index}`, a: energy, b: null as OrbiEnergyId | null })));
  const first = home[roll(now, "alone") % home.length], second = home.filter((one) => one !== first)[roll(now, "two") % Math.max(1, home.length - 1)];
  quiet.push(...ALONE.map((lines, index) => ({ lines, id: `ALONE.${index}`, a: first, b: null })));
  if (second) quiet.push(...TOGETHER.map((lines, index) => ({ lines, id: `TOGETHER.${index}`, a: first, b: second as OrbiEnergyId | null })));
  const left = quiet.filter(({ id }) => fresh(id));
  const other = left.filter(({ a }) => !spokeAlready.has(a));
  const from = other.length > 0 ? other : left;
  const pick = from[roll(now, "quiet") % Math.max(1, from.length)];
  if (pick) talks.push(compose(pick.id, "QUIET", pick.lines, pick.a, pick.b));
  return talks;
};

/** Once heard, it is kept so nobody repeats it for a while. */
export const markHeard = (book: NexusBook, id: string): void => {
  book.spoken = [...book.spoken.filter((one) => one.id !== id && book.voyages - one.at < SILENCE), { id, at: book.voyages }];
};
export const ALL_TOPICS = TOPICS;
