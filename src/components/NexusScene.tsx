import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Play } from "lucide-react";
import { playClickSound, playCrystalSound, playRecruitSound } from "../game/audio";
import { createAdaptiveResolution, getAdaptiveCap, sampleFrame } from "../game/adaptiveResolution";
import { loadBestiary } from "../game/bestiary";
import { loadSummitRecord } from "../game/bossSummit";
import { loadLogbook } from "../game/logbook";
import {
  freshLights, loadNexus, nextLight, nexusLights, saveNexus, type NexusBook, type NexusLight, type NexusWay, type PlaceId, type Resident,
} from "../game/nexus";
import { drawNexus, prewarmNexus, type NexusActor } from "../game/nexusArt";
import { projectNexus, type NexusLayout } from "../game/nexusLayout";
import { markHeard, planTalks, type Conversation } from "../game/nexusTalk";
import { getCollectibleEnergyDefinition } from "../game/orbiEnergyCanon";
import { loadLab } from "../game/orbiLab";
import { TRAITS } from "../game/orbiMemory";
import type { OrbiEnergyId } from "../game/types";

type Language = "es" | "en";
export interface NexusPlace { id: PlaceId; testId: string; name: string; hint: string; go: () => void }
interface Props {
  language: Language;
  runs: number;
  bestSector: number;
  devourer: boolean;
  places: readonly NexusPlace[];
  /** The way of playing chosen last, already in words. */
  wayName: (way: NexusWay) => string;
  onFly: (way: NexusWay) => void;
}

const FRAME_MS = 1000 / 30;
const LIGHT_MS = 1_500;
const RELIEF_FRAMES = 24;
const readTime = (text: string): number => 1_500 + text.length * 48;

/** Everything saved that can light a lamp. */
const readLights = (book: NexusBook, runs: number, bestSector: number, devourer: boolean): NexusLight[] => {
  const found = Object.keys(loadLogbook().found);
  return nexusLights({
    book, runs: Math.max(runs, book.voyages), bestSector, devourer, puzzles: loadLab().size, findings: found.length,
    plants: found.filter((id) => id.startsWith("PLANTS/")).length, summit: loadSummitRecord().wins > 0, beaten: loadBestiary(),
  });
};

/** What an ORBI answers when it has nothing new to tell: who it is. */
const introduce = ({ energy, trait, count, voyages }: Resident, language: Language): Conversation => {
  const es = language === "es", spec = trait ? TRAITS[trait] : null;
  const trips = es ? `${voyages} ${voyages === 1 ? "viaje" : "viajes"} de vuelta a casa.` : `Back home from ${voyages} ${voyages === 1 ? "voyage" : "voyages"}.`;
  const text = spec ? `${spec.name[language]}. ${spec.because(count)[language]} ${trips}`
    : `${trips} ${es ? "Todavía no sabe quién va a ser." : "It does not know yet who it will be."}`;
  return { id: "", topic: "WHO", lines: [{ voice: "A", energy, es: text, en: text }] };
};

/** ES-25C — home. A dark power station that every voyage lights a little more. */
export const NexusScene: React.FC<Props> = ({ language, runs, bestSector, devourer, places, wayName, onFly }) => {
  const es = language === "es";
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const orbiRefs = useRef(new Map<OrbiEnergyId, HTMLButtonElement>());
  const [{ book, lights, fresh, plan }] = useState(() => {
    const saved = loadNexus(), all = readLights(saved, runs, bestSector, devourer), news = freshLights(saved, all);
    return { book: saved, lights: all, fresh: news, plan: planTalks(saved, all) };
  });
  const [layout, setLayout] = useState<NexusLayout | null>(null);
  const [near, setNear] = useState<PlaceId | null>(null);
  const [queue, setQueue] = useState<readonly Conversation[]>(plan);
  const [talk, setTalk] = useState<{ conversation: Conversation; line: number } | null>(null);
  const [news, setNews] = useState<string | null>(null);
  const still = useMemo(() => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const live = useRef({ layout, near, talk, queue, language });
  live.current = { layout, near, talk, queue, language };
  const lit = lights.filter((light) => light.lit).length, next = nextLight(lights);

  // The window decides where everything floats.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    prewarmNexus();
    const measure = () => {
      const { width, height } = box.getBoundingClientRect();
      if (width > 0 && height > 0) setLayout(projectNexus(width, height));
    };
    measure();
    const watch = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    watch?.observe(box);
    return () => watch?.disconnect();
  }, []);

  // New lights warm up one after another before anybody speaks.
  useEffect(() => {
    if (fresh.length > 0) {
      book.seen = [...new Set([...book.seen, ...fresh.map(({ id }) => id)])];
      saveNexus(book);
      const one = fresh.length === 1 ? fresh[0].name[language] : null;
      setNews(one ? (es ? `Se encendió: ${one}` : `Lit: ${one}`) : es ? `Se encendieron ${fresh.length} luces` : `${fresh.length} lights came on`);
      const chime = window.setTimeout(() => playRecruitSound(), 420);
      const quiet = window.setTimeout(() => setNews(null), 3_600);
      return () => { window.clearTimeout(chime); window.clearTimeout(quiet); };
    }
    // Only on arrival: the language may change later without lighting anything again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const begin = (conversation: Conversation) => {
    setQueue((rest) => rest.filter((one) => one !== conversation));
    setTalk({ conversation, line: 0 });
    if (!conversation.id) return;
    markHeard(book, conversation.id);
    saveNexus(book);
  };
  const advance = () => setTalk((now) => now && now.line + 1 < now.conversation.lines.length ? { ...now, line: now.line + 1 } : null);

  // The first thing they want to tell, they tell on their own.
  useEffect(() => {
    const first = plan[0];
    if (!first) return;
    const wait = window.setTimeout(() => { if (!live.current.talk && live.current.queue.includes(first)) begin(first); }, fresh.length > 0 ? 3_900 : 1_100);
    return () => window.clearTimeout(wait);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!talk) return;
    const wait = window.setTimeout(advance, readTime(talk.conversation.lines[talk.line][language]));
    return () => window.clearTimeout(wait);
  }, [talk, language]);

  const speakTo = (resident: Resident) => {
    playCrystalSound();
    const waiting = queue.find(({ lines }) => lines.some(({ energy }) => energy === resident.energy));
    begin(waiting ?? introduce(resident, language));
  };

  // The painting.
  useEffect(() => {
    const canvas = canvasRef.current, ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const started = performance.now(), warm = new Map(fresh.map(({ id }, index) => [id as string, started + 350 + Math.min(index, 8) * 170]));
    const actors = new Map<OrbiEnergyId, NexusActor & { at: boolean }>();
    // A phone that struggles gives up pixels, never the place.
    const relief = createAdaptiveResolution();
    let frame = 0, last = 0, before = 0;
    const paint = (now: number) => {
      frame = requestAnimationFrame(paint);
      if (before > 0) sampleFrame(relief, now - before, RELIEF_FRAMES);
      before = now;
      if (now - last < FRAME_MS - 2 || document.hidden) return;
      const delta = Math.min(100, now - last);
      last = now;
      const { layout: map, near: under, talk: words, queue: waiting } = live.current;
      if (!map) return;
      const ratio = Math.min(getAdaptiveCap(relief), window.devicePixelRatio || 1), width = canvas.clientWidth, height = canvas.clientHeight;
      if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const glow: Record<string, number> = {};
      for (const light of lights) {
        const from = warm.get(light.id), age = from === undefined ? LIGHT_MS : now - from;
        // An old lamp does not come on at once: it tries, and then it stays.
        glow[light.id] = !light.lit || age <= 0 ? 0 : age >= LIGHT_MS || still ? 1
          : age < 520 ? (Math.sin(age * .062) > .1 ? .75 : .08) : .75 + .25 * Math.min(1, (age - 520) / 600);
      }
      const line = words?.conversation.lines[words.line], cast = words ? new Set(words.conversation.lines.map(({ energy }) => energy)) : null;
      const pair = words ? [...cast!].filter((one): one is OrbiEnergyId => one !== null) : [];
      const list = book.residents.map((resident, index) => {
        const turn = now * (still ? 0 : .000085) + index / Math.max(1, book.residents.length) * Math.PI * 2;
        const depth = Math.sin(turn), { orbit, stage } = map, on = cast?.has(resident.energy) ?? false;
        const spot = pair[0] === resident.energy ? stage.a : stage.b;
        const goal = on ? { x: spot.x, y: spot.y, scale: spot.size / 14 }
          : { x: orbit.x + Math.cos(turn) * orbit.rx, y: orbit.y + depth * orbit.ry + (still ? 0 : Math.sin(now * .0013 + index * 2) * 4), scale: orbit.body / 14 * (.88 + .18 * depth) };
        const actor = actors.get(resident.energy) ?? { resident, mood: "CURIOUS", ...goal, behind: false, hasWord: false, speaking: false, at: true };
        const ease = still ? 1 : 1 - Math.exp(-delta / (on ? 170 : 420));
        actor.x += (goal.x - actor.x) * ease;
        actor.y += (goal.y - actor.y) * ease;
        actor.scale += (goal.scale - actor.scale) * ease;
        actor.behind = !on && depth < -.12;
        actor.speaking = line?.energy === resident.energy;
        actor.hasWord = waiting.some(({ lines }) => lines[0].energy === resident.energy);
        actor.mood = actor.speaking ? "JOY" : on ? "CURIOUS" : (Math.floor(now / 7_000) + index * 3) % 9 === 0 ? "SLEEPY" : (Math.floor(now / 5_000) + index) % 5 === 0 ? "JOY" : "CURIOUS";
        actors.set(resident.energy, actor);
        const button = orbiRefs.current.get(resident.energy);
        if (button) button.style.transform = `translate(${actor.x.toFixed(1)}px, ${actor.y.toFixed(1)}px)`;
        return actor;
      });
      const speaker = list.find(({ speaking }) => speaking);
      drawNexus(ctx, { width, height, time: now, layout: map, glow, actors: list, near: under, still,
        look: speaker ? { x: speaker.x, y: speaker.y } : words ? { x: map.stage.energy.x, y: map.stage.energy.y } : under ? { x: map.places[under].x, y: map.places[under].y } : null });
    };
    frame = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(frame);
    // The station is read once per visit; what changes meanwhile arrives through `live`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const line = talk?.conversation.lines[talk.line];
  const who = !line ? null : line.voice === "E" ? { name: "ENERGY", color: "#ffd166" } : line.voice === "L" ? { name: "LUX-8", color: "#9fd8ff" }
    : { name: line.energy ?? "", color: line.energy ? getCollectibleEnergyDefinition(line.energy).color : "#ffffff" };
  const pointed = near ? places.find(({ id }) => id === near) : null, dark = near ? lights.find(({ id }) => id === near) : null;
  return (
    <div className="orbi-nexus" ref={boxRef} data-testid="orbi-nexus" data-lit={lit} data-upright={layout?.upright}>
      <canvas ref={canvasRef} aria-hidden="true" />
      {layout && places.map((place) => {
        const spot = layout.places[place.id], light = lights.find(({ id }) => id === place.id);
        const heart = place.id === "FLY";
        return (
          <button type="button" key={place.id} data-testid={place.testId} className="orbi-nexus-place" data-lit={light?.lit} data-place={place.id}
            style={{ left: spot.x, top: spot.y, width: spot.size * (heart ? .50 : .80), height: spot.size * (heart ? .74 : .80) }}
            aria-label={`${place.name}. ${place.hint}${light && !light.lit ? `. ${es ? "Apagado" : "Dark"}: ${light.how[language].toLowerCase()}` : ""}`}
            onPointerEnter={({ pointerType }) => { if (pointerType === "mouse") setNear(place.id); }} onPointerLeave={() => setNear(null)} onFocus={() => setNear(place.id)} onBlur={() => setNear(null)}
            onClick={place.go}>
            <span>{place.name}</span>
          </button>
        );
      })}
      {layout && book.residents.map((resident) => (
        <button type="button" key={resident.energy} className="orbi-nexus-orbi" data-energy={resident.energy}
          ref={(node) => { if (node) orbiRefs.current.set(resident.energy, node); else orbiRefs.current.delete(resident.energy); }}
          aria-label={es ? `Hablar con ${resident.energy}` : `Talk to ${resident.energy}`} onClick={() => speakTo(resident)} />
      ))}
      <div className="orbi-nexus-foot">
        <div className="orbi-nexus-words" aria-live="polite">
          {line && who ? (
            <button type="button" className="orbi-nexus-talk" key={`${talk.conversation.id}/${talk.line}`} data-testid="orbi-nexus-talk"
              style={{ "--voice": who.color } as React.CSSProperties} onClick={() => { playClickSound(); advance(); }}>
              <b>{who.name}</b><span>{line[language]}</span>
            </button>
          ) : news ? <p className="orbi-nexus-news">{news}</p> : pointed ? (
            <p className="orbi-nexus-next">
              <b>{pointed.hint}</b>
              {dark && !dark.lit && <span>{es ? "Para encenderlo: " : "To light it: "}{dark.how[language]}</span>}
            </p>
          ) : (
            <p className="orbi-nexus-next">
              <b>{es ? `${lit} de ${lights.length} luces` : `${lit} of ${lights.length} lights`}</b>
              {next ? <span>{es ? "Para la próxima: " : "For the next one: "}{next.how[language]}</span>
                : <span>{es ? "El Nexus brilla entero. Se ve desde todas partes." : "The whole Nexus shines. It can be seen from everywhere."}</span>}
            </p>
          )}
        </div>
        <button type="button" className="orbi-nexus-fly" data-testid="orbi-nexus-fly" onClick={() => onFly(book.way)}>
          <Play size={20} fill="currentColor" aria-hidden="true" />
          <span><b>{es ? "Volar" : "Fly"}</b><small>{wayName(book.way)}</small></span>
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
export default NexusScene;
