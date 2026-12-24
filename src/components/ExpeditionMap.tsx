import React, { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Home, Package, ShieldCheck, Skull } from "lucide-react";
import { playClickSound } from "../game/audio";
import {
  CAMP_STOP, canReturn, EXPEDITION_LANES, EXPEDITION_STOPS, LOST_SHARE, reachableNodes,
  type ExpeditionNode, type ExpeditionState,
} from "../game/expedition";
import { ASTERIA_WORLD_CHOICE, FERRUM_WORLD_ID } from "../game/ferrumWorld";
import { MISSION_TEXT, type MissionKind } from "../game/sectorMissions";
import { PORTAL_OFFERS, type PortalKind } from "../game/sectorPortals";
import { dayLabel, RULE_STOPS, type DailyUniverse } from "../game/dailyUniverse";
import { projectWorldLaw, WORLD_LAW_TEXT } from "../game/worldLaws";

interface ExpeditionMapProps {
  expedition: ExpeditionState;
  language: "es" | "en";
  /** ES-19E: the universe of the day, when that is what is being played. */
  day?: DailyUniverse | null;
  onTravel: (lane: number) => void;
  onReturn: () => void;
  onLeave: () => void;
}

const worldName = (node: ExpeditionNode) =>
  node.world === ASTERIA_WORLD_CHOICE ? "asteria" : node.world === FERRUM_WORLD_ID ? "ferrum" : "pyra";
const lawOf = (node: ExpeditionNode) => {
  const law = projectWorldLaw(true, node.world);
  return law === "NONE" ? null : WORLD_LAW_TEXT[law];
};
/** Percent of the board, shared by the cards and the lines between them. */
const placeOf = (node: ExpeditionNode) => ({
  x: (node.stop - 0.5) / EXPEDITION_STOPS * 100,
  y: node.boss ? 50 : (node.lane + 0.5) / EXPEDITION_LANES * 100,
});

const THREAT = (node: ExpeditionNode, language: "es" | "en") => node.route === "CALM"
  ? (language === "es" ? "Camino tranquilo" : "Quiet road") : PORTAL_OFFERS[node.route].threat[language];
/** One word, so the whole map can be read at a glance on a phone. */
const MISSION_WORD: Readonly<Record<MissionKind, Readonly<Record<"es" | "en", string>>>> = {
  TOWERS: { es: "Estrellas", en: "Stars" }, SPARKS: { es: "Chispas", en: "Sparks" },
  CAGES: { es: "Rescate", en: "Rescue" }, REACTOR: { es: "Sol", en: "Sun" },
  HAUL: { es: "Fragmentos", en: "Fragments" }, LIGHT: { es: "Luz", en: "Light" },
  ESCORT: { es: "Escolta", en: "Escort" }, ZONES: { es: "Pulso final", en: "Final pulse" },
};
const THREAT_WORD: Readonly<Record<PortalKind, Readonly<Record<"es" | "en", string>>>> = {
  CALM: { es: "Tranquila", en: "Quiet" }, HORDE: { es: "Más enemigos", en: "More enemies" },
  ARMOR: { es: "Más duros", en: "Tougher" }, SWIFT: { es: "Más rápidos", en: "Faster" },
  HUNT: { es: "Ladrones", en: "Raiders" },
};
const middle = (nodes: ExpeditionNode[]) => nodes[Math.floor(nodes.length / 2)];

/** ES-16D: every stop can be read, near or far, before choosing. */
export const ExpeditionMap: React.FC<ExpeditionMapProps> = ({ expedition, language, day = null, onTravel, onReturn, onLeave }) => {
  const es = language === "es";
  const open = reachableNodes(expedition);
  const [picked, setPicked] = useState<ExpeditionNode | undefined>(() => middle(open));
  useEffect(() => {
    // A new stop opens a new choice.
    setPicked(middle(open));
  }, [expedition.path.length]);
  const node = picked ?? middle(open);
  const reachable = open.includes(node);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const step = ["ArrowDown", "s", "S"].includes(event.key) ? 1
        : ["ArrowUp", "w", "W"].includes(event.key) ? -1 : 0;
      if (step === 0 || open.length < 2) return;
      event.preventDefault();
      const at = open.indexOf(node);
      setPicked(at < 0 ? middle(open) : open[(at + step + open.length) % open.length]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const stop = expedition.path.length;
  const home = canReturn(expedition);
  if (!node) return null;
  const law = lawOf(node);
  const offer = PORTAL_OFFERS[node.route];

  return (
    <div className="orbi-expedition" role="dialog" aria-modal="true" aria-labelledby="orbi-expedition-title"
      data-testid="orbi-expedition-map">
      <header className="orbi-expedition-head">
        {stop === 0 && (
          <button type="button" className="orbi-expedition-leave" data-testid="orbi-expedition-leave"
            aria-label={es ? "Volver al menú" : "Back to the menu"}
            onClick={() => { playClickSound(); onLeave(); }}><ArrowLeft size={20} aria-hidden="true" /></button>
        )}
        <div className="orbi-expedition-title">
          <h2 id="orbi-expedition-title">{day ? day.name[language] : es ? "Expedición" : "Expedition"}</h2>
          <p>{stop === 0 && day
            ? (es ? `Universo del ${dayLabel(day.key, "es")}: hoy es el mismo para todos. En las paradas 2 y 4: ${day.rule.short.es.toLowerCase()}.`
              : `Universe of ${dayLabel(day.key, "en")}: the same for everyone today. At stops 2 and 4: ${day.rule.short.en.toLowerCase()}.`)
            : stop === 0
            ? (es ? "Elige por dónde empezar. Cinco paradas; el jefe espera al final." : "Choose where to begin. Five stops; the boss waits at the end.")
            : stop === CAMP_STOP
              ? (es ? "Campamento: la mitad de la carga ya está a salvo." : "Camp: half of the cargo is already safe.")
              : (es ? "Elige la próxima parada." : "Choose the next stop.")}</p>
        </div>
        <dl className="orbi-expedition-hold">
          <div><dt><Package size={14} aria-hidden="true" />{es ? "En riesgo" : "At risk"}</dt><dd>{expedition.cargo}</dd></div>
          <div data-safe="true"><dt><ShieldCheck size={14} aria-hidden="true" />{es ? "A salvo" : "Safe"}</dt><dd>{expedition.secured}</dd></div>
        </dl>
      </header>

      <div className="orbi-expedition-board">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {expedition.map.flatMap((nodes) => nodes.flatMap((from) => from.links.map((lane) => {
            const to = expedition.map[from.stop][lane];
            const a = placeOf(from), b = placeOf(to);
            const walked = expedition.path[from.stop - 1] === from.lane && expedition.path[from.stop] === lane;
            const next = from.stop === stop && expedition.path[from.stop - 1] === from.lane;
            return <line key={`${from.stop}-${from.lane}-${lane}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y}
              data-walked={walked} data-next={next} vectorEffect="non-scaling-stroke" />;
          })))}
        </svg>
        {expedition.map.flat().map((item) => {
          const place = placeOf(item);
          const near = open.includes(item);
          const walked = expedition.path[item.stop - 1] === item.lane;
          const name = worldName(item);
          return (
            <button key={`${item.stop}-${item.lane}`} type="button" className="orbi-expedition-node"
              style={{ left: `${place.x}%`, top: `${place.y}%`,
                backgroundImage: `url('${import.meta.env.BASE_URL}assets/forged/menu/world-${name}.webp')` }}
              data-testid={`orbi-expedition-node-${item.stop}-${item.lane}`}
              data-reachable={near} data-walked={walked} data-past={item.stop <= stop} data-picked={item === node}
              aria-pressed={item === node}
              onClick={() => { playClickSound(); setPicked(item); }}>
              <span className="orbi-expedition-node-copy">
                <strong>{name.toUpperCase()}</strong>
                <span>{item.boss ? <><Skull size={11} aria-hidden="true" />{es ? "Jefe final" : "Final boss"}</>
                  : THREAT_WORD[item.route][language]}</span>
                <span data-mission>{MISSION_WORD[item.mission][language]}</span>
                <em>+{item.cargo}</em>
              </span>
            </button>
          );
        })}
      </div>

      <footer className="orbi-expedition-foot">
        <ul className="orbi-expedition-facts" aria-live="polite">
          <li><span>{es ? "Ley" : "Law"}</span>{law?.name[language]}<small>{day && RULE_STOPS.includes(node.stop)
            ? `${es ? "Regla de hoy" : "Rule of the day"}: ${day.rule.short[language].toLowerCase()}` : law?.tame[language]}</small></li>
          <li><span>{es ? "Misión" : "Mission"}</span>{MISSION_TEXT[node.mission].title[language]}
            <small>{es ? "Cumplirla da media carga más" : "Completing it adds half a load"}</small></li>
          <li><span>{node.boss ? (es ? "Final" : "Finale") : (es ? "Amenaza" : "Threat")}</span>
            {node.boss ? (es ? "El jefe de este mundo" : "The boss of this world") : THREAT(node, language)}
            <small>{node.boss ? (es ? "Vencerlo multiplica la carga por 1,5" : "Beating it multiplies the cargo by 1.5")
              : `${es ? "Premio" : "Reward"}: ${offer.reward[language]}`}</small></li>
        </ul>
        <div className="orbi-expedition-actions">
          {home && (
            <button type="button" className="orbi-expedition-home" data-testid="orbi-expedition-return"
              onClick={() => { playClickSound(); onReturn(); }}>
              <Home size={15} aria-hidden="true" />
              <span>{es ? `Volver con ${expedition.cargo}` : `Go home with ${expedition.cargo}`}
                <small>{es ? `Si caes, salvas ${Math.round(expedition.cargo * LOST_SHARE)}` : `If you fall, you save ${Math.round(expedition.cargo * LOST_SHARE)}`}</small></span>
            </button>
          )}
          <button type="button" className="orbi-expedition-go" data-testid="orbi-expedition-travel" autoFocus
            disabled={!reachable} onClick={() => { playClickSound(); onTravel(node.lane); }}>
            {reachable
              ? <><span>{es ? "Viajar a" : "Travel to"} {worldName(node).toUpperCase()}</span><ArrowRight size={17} aria-hidden="true" /></>
              : <span>{node.stop <= stop ? (es ? "Ya quedó atrás" : "Already behind") : (es ? "Aún no llegas ahí" : "Not there yet")}</span>}
          </button>
        </div>
      </footer>
    </div>
  );
};
