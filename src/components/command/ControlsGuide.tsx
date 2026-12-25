import React, { useState } from "react";
import { playClickSound } from "../../game/audio";

type Language = "es" | "en";
type Words = Readonly<Record<Language, string>>;
const say = (es: string, en: string): Words => ({ es, en });

interface Action { keys: readonly string[]; join?: "+" | "–"; name: Words; about: Words }
interface Group { title: Words; actions: readonly Action[] }

const KEYBOARD: readonly Group[] = [
  { title: say("Volar", "Fly"), actions: [
    { keys: ["W", "A", "S", "D"], name: say("Mover a ENERGY", "Move ENERGY"), about: say("También con las flechas", "Arrow keys work too") },
    { keys: ["MOUSE"], name: say("Clic para viajar", "Click to travel"), about: say("Déjalo apretado y ENERGY sigue el cursor", "Hold it and ENERGY follows the cursor") },
    { keys: ["E"], name: say("Dash", "Dash"), about: say("Un impulso que empuja lo que toca", "A burst that shoves whatever it touches") },
  ] },
  { title: say("Mandar al enjambre", "Lead the swarm"), actions: [
    { keys: ["1", "6"], join: "–", name: say("Formaciones", "Formations"), about: say("Si cambias justo antes del golpe, ganas un Respiro", "Switch right before a hit and you earn a Breath") },
    { keys: ["G"], name: say("Señal", "Signal"), about: say("O clic derecho: manda a tus ORBI a ese lugar", "Or right click: sends your ORBI to that spot") },
    { keys: ["T"], name: say("ORBI de guardia", "ORBI on guard"), about: say("O mantén el clic derecho: uno se queda ahí y se vuelve instalación", "Or hold the right button: one stays there and becomes an installation") },
    { keys: ["Q"], name: say("Convergencia", "Convergence"), about: say("Todo el enjambre en un solo ataque", "The whole swarm in a single attack") },
    { keys: ["O"], name: say("Overdrive", "Overdrive"), about: say("Más daño por unos segundos, cuando la barra está llena", "More damage for a few seconds, once the bar is full") },
    { keys: ["F"], name: say("Respiro", "Breath"), about: say("Suelta el tiempo lento que ganaste", "Lets out the slow time you earned") },
    { keys: ["V"], name: say("Pacto", "Pact"), about: say("Dos ORBI se unen 20 segundos en una estrella doble", "Two ORBI become a double star for 20 seconds") },
    { keys: ["C"], name: say("Jugada", "Combo"), about: say("Haz dos formaciones y un Dash seguidos: el enjambre los repite", "Chain two formations and a Dash: the swarm repeats them") },
  ] },
  { title: say("Partida", "Run"), actions: [
    { keys: ["P"], name: say("Pausa", "Pause"), about: say("También con Escape", "Escape works too") },
    { keys: ["M"], name: say("Silencio", "Mute"), about: say("Apaga o enciende el sonido", "Turns sound off or on") },
    { keys: ["F10"], name: say("Modo foto", "Photo mode"), about: say("Limpia la pantalla para una captura", "Clears the screen for a picture") },
  ] },
];

const TOUCH: readonly Group[] = [
  { title: say("Pulgar izquierdo", "Left thumb"), actions: [
    { keys: ["STICK"], name: say("Mover a ENERGY", "Move ENERGY"), about: say("Desliza desde el círculo hacia donde quieras ir", "Slide from the circle towards where you want to go") },
    { keys: ["TAP"], name: say("Señal", "Signal"), about: say("Toca un lugar del espacio y tus ORBI van para allá", "Tap a spot in space and your ORBI go there") },
    { keys: ["HOLD"], name: say("ORBI de guardia", "ORBI on guard"), about: say("Deja el dedo en el espacio y uno se queda ahí como instalación", "Keep your finger in space and one stays there as an installation") },
  ] },
  { title: say("Pulgar derecho", "Right thumb"), actions: [
    { keys: ["ARROWS"], name: say("Dash", "Dash"), about: say("Un impulso que empuja lo que toca", "A burst that shoves whatever it touches") },
    { keys: ["ORBIT"], name: say("Convergencia", "Convergence"), about: say("Todo el enjambre en un solo ataque", "The whole swarm in a single attack") },
    { keys: ["BOLT"], name: say("Overdrive", "Overdrive"), about: say("Más daño por unos segundos, cuando está listo", "More damage for a few seconds, once it is ready") },
  ] },
  { title: say("Cuando aparecen", "When they show up"), actions: [
    { keys: ["SWIPE"], name: say("Formaciones", "Formations"), about: say("Cámbialas en el carrusel, sin soltar el movimiento", "Change them in the carousel while you keep moving") },
    { keys: ["LENS"], name: say("Respiro", "Breath"), about: say("El lente morado: suelta el tiempo lento que ganaste", "The purple lens: lets out the slow time you earned") },
    { keys: ["PAIR"], name: say("Pacto", "Pact"), about: say("Dos ORBI se unen 20 segundos en una estrella doble", "Two ORBI become a double star for 20 seconds") },
    { keys: ["STARS"], name: say("Jugada", "Combo"), about: say("Haz dos formaciones y un Dash seguidos: el enjambre los repite", "Chain two formations and a Dash: the swarm repeats them") },
  ] },
];

const PAD: readonly Group[] = [
  { title: say("Volar", "Fly"), actions: [
    { keys: ["STICK"], name: say("Mover a ENERGY", "Move ENERGY"), about: say("Con la palanca izquierda o la cruz", "Left stick or the directional pad") },
    { keys: ["A"], name: say("Dash", "Dash"), about: say("Un impulso que empuja lo que toca", "A burst that shoves whatever it touches") },
  ] },
  { title: say("Mandar al enjambre", "Lead the swarm"), actions: [
    { keys: ["LB", "RB"], name: say("Formaciones", "Formations"), about: say("La anterior y la siguiente", "The previous one and the next") },
    { keys: ["RT"], name: say("Señal", "Signal"), about: say("Manda a tus ORBI a la misión o al enemigo más cercano", "Sends your ORBI to the mission or to the nearest foe") },
    { keys: ["LT"], name: say("ORBI de guardia", "ORBI on guard"), about: say("Uno se queda donde estás y se vuelve instalación", "One stays where you are and becomes an installation") },
    { keys: ["Y"], name: say("Convergencia", "Convergence"), about: say("Todo el enjambre en un solo ataque", "The whole swarm in a single attack") },
    { keys: ["X"], name: say("Overdrive", "Overdrive"), about: say("Más daño por unos segundos, cuando está listo", "More damage for a few seconds, once it is ready") },
    { keys: ["B"], name: say("Respiro", "Breath"), about: say("Suelta el tiempo lento que ganaste", "Lets out the slow time you earned") },
    { keys: ["L3"], name: say("Jugada", "Combo"), about: say("Aprieta la palanca izquierda y repite tus dos formaciones y el Dash", "Press the left stick to repeat your two formations and the Dash") },
    { keys: ["R3"], name: say("Pacto", "Pact"), about: say("Aprieta la palanca derecha y dos ORBI se unen 20 segundos", "Press the right stick and two ORBI join for 20 seconds") },
  ] },
  { title: say("En los menús", "In the menus"), actions: [
    { keys: ["A", "B"], name: say("Elegir y volver", "Choose and go back"), about: say("La palanca pasa de un botón a otro", "The stick walks from button to button") },
    { keys: ["START"], name: say("Pausa", "Pause"), about: say("Y otra vez para seguir", "And again to resume") },
  ] },
];

type Hands = "KEYS" | "TOUCH" | "PAD";
const GUIDES: Readonly<Record<Hands, readonly Group[]>> = { KEYS: KEYBOARD, TOUCH, PAD };

const DRAWN: Readonly<Record<string, React.ReactNode>> = {
  MOUSE: <><rect x="13" y="5" width="22" height="38" rx="11" /><path d="M24 5 v14 M13 19 h22" /><path d="M13.6 18.4 V16 A10.4 10.4 0 0 1 23.4 5.6 V18.4 Z" className="solid" /></>,
  STICK: <><circle cx="24" cy="24" r="19" /><circle cx="30" cy="19" r="8" className="solid" /><path d="M36 11 l4 -4" /></>,
  TAP: <><circle cx="24" cy="24" r="6" className="solid" /><circle cx="24" cy="24" r="12" /><circle cx="24" cy="24" r="19" className="faint" /></>,
  HOLD: <><circle cx="24" cy="24" r="7" className="solid" /><circle cx="24" cy="24" r="18" className="faint" /><path d="M24 6 A18 18 0 1 1 6 24" /></>,
  SWIPE: <><path d="M8 30 H40 M14 23 L7 30 L14 37 M34 23 L41 30 L34 37" /><circle cx="24" cy="13" r="5" className="solid" /></>,
  ARROWS: <><circle cx="24" cy="24" r="19" /><path d="M16 15 L25 24 L16 33 M25 15 L34 24 L25 33" /></>,
  ORBIT: <><circle cx="24" cy="24" r="19" /><circle cx="24" cy="24" r="5" className="solid" /><path d="M13 27 a11.5 11.5 0 0 1 17 -13 M35 21 a11.5 11.5 0 0 1 -17 13" /></>,
  BOLT: <><circle cx="24" cy="24" r="19" /><path d="M26 11 L15 27 H23 L21 37 L33 20 H25 Z" className="solid" /></>,
  PAIR: <><circle cx="17" cy="27" r="9" /><circle cx="31" cy="21" r="9" /><circle cx="17" cy="27" r="3" className="solid" /><circle cx="31" cy="21" r="3" className="solid" /></>,
  STARS: <><path d="M9 34 L22 15 L38 25" /><circle cx="9" cy="34" r="4" className="solid" /><circle cx="22" cy="15" r="4" className="solid" /><circle cx="38" cy="25" r="4" className="solid" /></>,
  LENS: <><circle cx="24" cy="24" r="18" /><path d="M24 24 V13 M24 24 L32 28" /></>,
};

const Key: React.FC<{ id: string }> = ({ id }) => DRAWN[id]
  ? <svg className="orbi-key-drawn" viewBox="0 0 48 48" aria-hidden="true">{DRAWN[id]}</svg>
  : <kbd data-wide={id.length > 1}>{id}</kbd>;

const handsNow = (): Hands => typeof window === "undefined" ? "KEYS"
  : typeof navigator.getGamepads === "function" && [...navigator.getGamepads()].some(Boolean) ? "PAD"
    : window.matchMedia("(pointer: coarse)").matches ? "TOUCH" : "KEYS";

/** ES-20B: what each key or gesture does, for the hands that are actually playing. */
export const ControlsGuide: React.FC<{ language: Language }> = ({ language }) => {
  const es = language === "es";
  const [hands, setHands] = useState(handsNow);
  return (
    <div className="orbi-keys" data-testid="orbi-controls-guide">
      <div className="orbi-set-choice" role="group" aria-label={es ? "Cómo juegas" : "How you play"}>
        {([["KEYS", es ? "Teclado y mouse" : "Keyboard and mouse"], ["TOUCH", es ? "Pantalla táctil" : "Touch screen"], ["PAD", es ? "Mando" : "Controller"]] as const)
          .map(([value, text]) => (
            <button key={value} type="button" aria-pressed={hands === value}
              onClick={() => { playClickSound(); setHands(value); }}>{text}</button>
          ))}
      </div>
      <div className="orbi-keys-groups">
        {GUIDES[hands].map(({ title, actions }) => (
          <section key={title.en}>
            <h3>{title[language]}</h3>
            {actions.map(({ keys, join, name, about }) => (
              <div className="orbi-key-row" key={name.en}>
                <span className="orbi-key-caps" data-many={keys.length > 2}>
                  {keys.map((id, index) => (
                    <React.Fragment key={id}>{index > 0 && join && <i>{join}</i>}<Key id={id} /></React.Fragment>
                  ))}
                </span>
                <span className="orbi-set-words"><strong>{name[language]}</strong><span>{about[language]}</span></span>
              </div>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
};
