import React, { useEffect, useState, useSyncExternalStore } from "react";
import { ArrowLeft, ArrowRight, Home } from "lucide-react";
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
import { bossOfWorld } from "../game/infiniteWorldDirector";
import { getBossChassisProfile } from "../game/bossChassis";
import { forgedImage, forgedUrl } from "./command/forgedUrl";
import { FoePortrait } from "./command/FoePortrait";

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
const shiver = (node: ExpeditionNode, seed: number, salt: number) => {
  const n = Math.imul((node.stop * 31 + node.lane * 7 + salt) ^ (seed | 0), 2654435761) >>> 0;
  return (n % 1000) / 500 - 1;
};
/**
 * Percent of the chart, shared by the worlds and the trails between them. The
 * journey runs to the right or, on a screen held upright, away from the pilot.
 * No two worlds of a galaxy are lined up, so each one sits a little off.
 */
const placeOf = (node: ExpeditionNode, seed: number, upright: boolean) => {
  const across = node.boss ? 50 : (node.lane + 0.5) / EXPEDITION_LANES * 100 + shiver(node, seed, 3) * (upright ? 2.5 : 3.5);
  const along = 100 / EXPEDITION_STOPS * (node.stop - 1) + (node.boss ? 3.5 : shiver(node, seed, 5) * 1.2);
  return upright ? { x: across, y: 89 - along } : { x: 5.5 + along, y: across };
};
type Place = ReturnType<typeof placeOf>;
const trail = (a: Place, b: Place, upright: boolean) => upright
  ? `M${a.x} ${a.y}C${a.x} ${(a.y + b.y) / 2} ${b.x} ${(a.y + b.y) / 2} ${b.x} ${b.y}`
  : `M${a.x} ${a.y}C${(a.x + b.x) / 2} ${a.y} ${(a.x + b.x) / 2} ${b.y} ${b.x} ${b.y}`;

const UPRIGHT = "(orientation: portrait)";
const useUpright = () => useSyncExternalStore((change) => {
  const query = window.matchMedia(UPRIGHT);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
}, () => window.matchMedia(UPRIGHT).matches, () => false);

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
  const upright = useUpright();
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

  const place = (item: ExpeditionNode) => placeOf(item, expedition.seed, upright);
  const todayRule = day && RULE_STOPS.includes(node.stop);

  return (
    <div className="orbi-expedition" role="dialog" aria-modal="true" aria-labelledby="orbi-expedition-title"
      data-testid="orbi-expedition-map"
      style={{ "--sky": forgedImage("space-quantum-nexus") } as React.CSSProperties}>
      <header className="orbi-expedition-head">
        {stop === 0 && (
          <button type="button" className="orbi-expedition-leave" data-testid="orbi-expedition-leave"
            aria-label={es ? "Volver al menú" : "Back to the menu"}
            onClick={() => { playClickSound(); onLeave(); }}><ArrowLeft size={22} aria-hidden="true" /></button>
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
        {stop > 0 && (
          <dl className="orbi-expedition-hold">
            <div><dt>{es ? "en riesgo" : "at risk"}</dt><dd>{expedition.cargo}</dd></div>
            <div data-safe="true"><dt>{es ? "a salvo" : "safe"}</dt><dd>{expedition.secured}</dd></div>
          </dl>
        )}
      </header>

      <div className="orbi-expedition-board">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {expedition.map.flatMap((nodes) => nodes.flatMap((from) => from.links.map((lane) => {
            const to = expedition.map[from.stop][lane];
            const walked = expedition.path[from.stop - 1] === from.lane && expedition.path[from.stop] === lane;
            const next = from.stop === stop && expedition.path[from.stop - 1] === from.lane;
            return <path key={`${from.stop}-${from.lane}-${lane}`} d={trail(place(from), place(to), upright)}
              data-walked={walked} data-next={next} data-chosen={next && to === node} data-past={from.stop < stop && !walked}
              vectorEffect="non-scaling-stroke" />;
          })))}
        </svg>
        {expedition.map.flat().map((item) => {
          const at = place(item);
          const near = open.includes(item);
          const walked = expedition.path[item.stop - 1] === item.lane;
          const name = worldName(item);
          const here = walked && item.stop === stop;
          return (
            <button key={`${item.stop}-${item.lane}`} type="button" className="orbi-expedition-node"
              style={{ left: `${at.x}%`, top: `${at.y}%` }}
              data-testid={`orbi-expedition-node-${item.stop}-${item.lane}`} data-world={name} data-boss={item.boss}
              data-reachable={near} data-walked={walked} data-past={item.stop <= stop} data-picked={item === node}
              aria-pressed={item === node}
              onClick={() => { playClickSound(); setPicked(item); }}>
              <span className="orbi-expedition-globe" aria-hidden="true">
                {item.boss ? <FoePortrait type={getBossChassisProfile(bossOfWorld(item.world)).enemyType} />
                  : <img src={forgedUrl(`worlds/${name}`)} alt="" draggable={false} width={420} height={420} />}
                {here && <img className="orbi-expedition-here" src={forgedUrl("menu/energy-hero")} alt="" draggable={false} />}
              </span>
              <span className="orbi-expedition-node-copy">
                <strong>{name.toUpperCase()}<em>+{item.cargo}</em></strong>
                <span>{item.boss ? (es ? "Jefe final" : "Final boss") : THREAT_WORD[item.route][language]}</span>
                <span data-mission>{MISSION_WORD[item.mission][language]}</span>
              </span>
            </button>
          );
        })}
      </div>

      <footer className="orbi-expedition-foot" data-world={worldName(node)}>
        <h3>{worldName(node).toUpperCase()}<span>+{node.cargo} {es ? "de carga" : "cargo"}</span></h3>
        <ul className="orbi-expedition-facts" aria-live="polite">
          <li><span>{es ? "Ley" : "Law"}</span><strong>{law?.name[language]}</strong><small>{todayRule
            ? `${es ? "Regla de hoy" : "Rule of the day"}: ${day.rule.short[language].toLowerCase()}` : law?.tame[language]}</small></li>
          <li><span>{es ? "Misión" : "Mission"}</span><strong>{MISSION_TEXT[node.mission].title[language]}</strong>
            <small>{es ? "Cumplirla da media carga más" : "Completing it adds half a load"}</small></li>
          <li><span>{node.boss ? (es ? "Final" : "Finale") : (es ? "Amenaza" : "Threat")}</span>
            <strong>{node.boss ? (es ? "El jefe de este mundo" : "The boss of this world") : THREAT(node, language)}</strong>
            <small>{node.boss ? (es ? "Vencerlo multiplica la carga por 1,5" : "Beating it multiplies the cargo by 1.5")
              : `${es ? "Premio" : "Reward"}: ${offer.reward[language]}`}</small></li>
        </ul>
        <div className="orbi-expedition-actions">
          {home && (
            <button type="button" className="orbi-expedition-home" data-testid="orbi-expedition-return"
              onClick={() => { playClickSound(); onReturn(); }}>
              <Home size={18} aria-hidden="true" />
              <span>{es ? `Volver con ${expedition.cargo}` : `Go home with ${expedition.cargo}`}
                <small>{es ? `Si caes, salvas ${Math.round(expedition.cargo * LOST_SHARE)}` : `If you fall, you save ${Math.round(expedition.cargo * LOST_SHARE)}`}</small></span>
            </button>
          )}
          <button type="button" className="orbi-expedition-go" data-testid="orbi-expedition-travel" autoFocus
            disabled={!reachable} onClick={() => { playClickSound(); onTravel(node.lane); }}>
            {reachable
              ? <><span>{es ? "Viajar a" : "Travel to"} {worldName(node).toUpperCase()}</span><ArrowRight size={19} aria-hidden="true" /></>
              : <span>{node.stop <= stop ? (es ? "Ya quedó atrás" : "Already behind") : (es ? "Aún no llegas ahí" : "Not there yet")}</span>}
          </button>
        </div>
      </footer>
    </div>
  );
};
