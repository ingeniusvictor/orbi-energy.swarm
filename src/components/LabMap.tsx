import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { playClickSound } from "../game/audio";
import {
  LAB_CREW_MAX, LAB_PUZZLES, LAB_VISITORS, loadLab, nextPuzzle, type LabState, type LabVisitors,
} from "../game/orbiLab";
import { getOrbiEnergyDefinition } from "../game/orbiEnergyCanon";
import type { OrbiEnergyId } from "../game/types";
import { forgedImage, forgedUrl } from "./command/forgedUrl";
import { OrbiMini } from "./command/OrbiMini";

type Language = "es" | "en";
const ENERGIES: readonly OrbiEnergyId[] = ["FOTON", "HYDRO", "AERO", "TERMO", "MAGNE", "ATON", "KINETRIX", "H2NOVA", "QUANTUM"];
const HALF = LAB_PUZZLES.length / 2;

/** Two arms of a galaxy: the first ten go out along one, the last ten along the other. art/forge/galaxy.py draws the same curve. */
export const armPlace = (index: number): [number, number] => {
  const step = ((index % HALF + 0.55) / HALF) ** 0.8, turn = (index < HALF ? 0 : Math.PI) + 0.5 + step * 4.1;
  const reach = 0.24 + step * 0.76;
  return [50 + 45 * reach * Math.cos(turn), 50 + 43 * reach * Math.sin(turn)];
};
const PLACES = LAB_PUZZLES.map((_, index) => armPlace(index));

interface LabMapProps {
  language: Language;
  /** The puzzle that was being tried, `"FREE"` for the free space, or null on the way in. */
  last: number | "FREE" | null;
  free: Pick<LabState, "crew" | "visitors">;
  onEnter: (index: number) => void;
  onEnterFree: (crew: OrbiEnergyId[], visitors: LabVisitors) => void;
  onLeave: () => void;
}

/** ES-22C: twenty things worth understanding, along the arms of a quiet galaxy. In its heart, the free space. */
export const LabMap: React.FC<LabMapProps> = ({ language, last, free, onEnter, onEnterFree, onLeave }) => {
  const es = language === "es";
  const [solved] = useState(loadLab);
  const [picked, setPicked] = useState<number | "FREE">(() => last === "FREE" ? last
    : last !== null && !solved.has(LAB_PUZZLES[last].id) ? last : nextPuzzle(last ?? -1, solved) ?? last ?? 0);
  const [crew, setCrew] = useState<OrbiEnergyId[]>(free.crew);
  const [visitors, setVisitors] = useState<LabVisitors>(free.visitors);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    root.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { event.preventDefault(); onLeave(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const pick = (next: number | "FREE") => { playClickSound(); setPicked(next); };
  const puzzle = picked === "FREE" ? null : LAB_PUZZLES[picked];
  const enter = () => { playClickSound(); if (picked === "FREE") onEnterFree(crew, visitors); else onEnter(picked); };

  return (
    <div className="orbi-lab" ref={root} role="dialog" aria-modal="true" aria-labelledby="orbi-lab-title" tabIndex={-1} data-testid="orbi-lab-map"
      style={{ "--sky": forgedImage("space-cyber-void") } as React.CSSProperties}>
      <header className="orbi-lab-head">
        <button type="button" className="orbi-expedition-leave" onClick={() => { playClickSound(); onLeave(); }}
          aria-label={es ? "Volver" : "Back"} data-testid="orbi-lab-leave"><ArrowLeft size={22} /></button>
        <div>
          <h2 id="orbi-lab-title">{es ? "Laboratorio ORBI" : "ORBI Laboratory"}</h2>
          <p>{es ? "Retos cortos para entender a tu enjambre. Aquí nunca caes." : "Short puzzles to understand your swarm. You never fall here."}</p>
        </div>
        <strong className="orbi-lab-count">{solved.size}<small>{es ? `de ${LAB_PUZZLES.length}` : `of ${LAB_PUZZLES.length}`}</small></strong>
      </header>

      <div className="orbi-lab-galaxy">
        <img src={forgedUrl("menu/lab-galaxy")} alt="" aria-hidden="true" draggable={false} />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {PLACES.slice(1).map(([x, y], index) => index + 1 === HALF ? null : (
            <line key={index} x1={PLACES[index][0]} y1={PLACES[index][1]} x2={x} y2={y} vectorEffect="non-scaling-stroke"
              data-lit={solved.has(LAB_PUZZLES[index].id) && solved.has(LAB_PUZZLES[index + 1].id)} />
          ))}
        </svg>
        <button type="button" className="orbi-lab-heart" aria-pressed={picked === "FREE"} onClick={() => pick("FREE")} data-testid="orbi-lab-free">
          <i aria-hidden="true" /><span>{es ? "Espacio libre" : "Free space"}</span>
        </button>
        {LAB_PUZZLES.map(({ id, title }, index) => (
          <button key={id} type="button" className="orbi-lab-star" data-solved={solved.has(id)} data-testid={`orbi-lab-${id}`}
            data-side={index === 0 || index === 1 ? "right" : index === HALF || index === HALF + 1 ? "left" : PLACES[index][1] > 82 ? "over" : "under"}
            aria-pressed={picked === index} style={{ left: `${PLACES[index][0]}%`, top: `${PLACES[index][1]}%` }}
            aria-label={`${index + 1}. ${title[language]}${solved.has(id) ? es ? ", resuelto" : ", solved" : ""}`} onClick={() => pick(index)}>
            <i aria-hidden="true" /><b aria-hidden="true">{index + 1}</b><span aria-hidden="true">{title[language]}</span>
          </button>
        ))}
      </div>

      {puzzle ? (
        <footer className="orbi-lab-foot" key={puzzle.id}>
          <div className="orbi-lab-words" aria-live="polite">
            <h3>{puzzle.title[language]}{solved.has(puzzle.id) && <em><Check size={17} strokeWidth={3} aria-hidden="true" />{es ? "Resuelto" : "Solved"}</em>}</h3>
            <p>{puzzle.goal[language]}</p>
          </div>
          <div className="orbi-lab-crew" aria-label={`${es ? "Llevas" : "You bring"}: ${puzzle.crew.join(", ")}`} role="img">
            {puzzle.crew.map((energy, index) => <OrbiMini key={index} energy={energy} stage={1} />)}
          </div>
          <button type="button" className="orbi-expedition-go orbi-lab-go" onClick={enter} data-testid="orbi-lab-enter">
            {solved.has(puzzle.id) ? es ? "Repetir" : "Again" : es ? "Entrar" : "Enter"}<ArrowRight size={20} aria-hidden="true" />
          </button>
        </footer>
      ) : (
        <footer className="orbi-lab-foot orbi-lab-foot-free">
          <div className="orbi-lab-words">
            <h3>{es ? "Espacio libre" : "Free space"}</h3>
            <p>{es ? "Arma tu enjambre y elige quién viene." : "Build your swarm and choose who comes."}</p>
          </div>
          <div className="orbi-lab-choose">
            <div className="orbi-lab-energies" role="group" aria-label={es ? "Suma un ORBI" : "Add an ORBI"}>
              {ENERGIES.map((energy) => {
                const count = crew.filter((other) => other === energy).length;
                return (
                  <button key={energy} type="button" data-count={count} disabled={crew.length >= LAB_CREW_MAX}
                    style={{ "--tone": getOrbiEnergyDefinition(energy).color } as React.CSSProperties}
                    onClick={() => { playClickSound(); setCrew([...crew, energy]); }}>
                    <OrbiMini energy={energy} stage={1} /><span>{energy}</span>{count > 0 && <b>{count}</b>}
                  </button>
                );
              })}
            </div>
            <div className="orbi-lab-row">
              <button type="button" className="orbi-lab-undo" disabled={crew.length <= 1}
                onClick={() => { playClickSound(); setCrew(crew.slice(0, -1)); }}>{es ? "Quitar el último" : "Remove the last"}</button>
              <div className="orbi-lab-visitors" role="group" aria-label={es ? "Enemigos" : "Enemies"}>
                {(Object.keys(LAB_VISITORS) as LabVisitors[]).map((kind) => (
                  <button key={kind} type="button" aria-pressed={visitors === kind}
                    onClick={() => { playClickSound(); setVisitors(kind); }}>{LAB_VISITORS[kind][language]}</button>
                ))}
              </div>
            </div>
          </div>
          <button type="button" className="orbi-expedition-go orbi-lab-go" onClick={enter} data-testid="orbi-lab-enter">
            {es ? "Entrar" : "Enter"}<ArrowRight size={20} aria-hidden="true" />
          </button>
        </footer>
      )}
    </div>
  );
};
