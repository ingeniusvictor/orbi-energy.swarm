import React, { useMemo, useState } from "react";
import { playClickSound } from "../game/audio";
import { dayLabel } from "../game/dailyUniverse";
import { GAS_TEXT, type Gas } from "../game/livingSpace";
import {
  countStars, energyTone, FINDINGS, loadLogbook, LOGBOOK, nextStar, opensTrail, trailNeeds, wearTrail,
  type Finding, type Logbook, type Sky, type SkyId,
} from "../game/logbook";
import { forgedImage } from "./command/forgedUrl";

type Language = "es" | "en";
const TURN = Math.PI * 2;

/** Where each star shines, in percent of the sky. Every constellation has its own figure. */
const FIGURE: Readonly<Record<SkyId, { at: (index: number) => [number, number]; closed: boolean }>> = {
  REACTIONS: { closed: false, at: (i) => [8 + i * 7.6, 48 + 27 * Math.sin(i * 1.12)] },
  CHAINS: { closed: false, at: (i) => [50 + (6 + i * 2.75) * Math.cos(i * 0.98 + 0.6), 48 + (8 + i * 2.7) * Math.sin(i * 0.98 + 0.6)] },
  PLANTS: { closed: true, at: (i) => {
    const reach = i % 2 ? 0.55 : 1;
    return [50 + 38 * reach * Math.cos(i / 12 * TURN - Math.PI / 2), 48 + 39 * reach * Math.sin(i / 12 * TURN - Math.PI / 2)];
  } },
  LAWS: { closed: true, at: (i) => [50 + 24 * Math.cos(i / 3 * TURN - Math.PI / 2), 54 + 36 * Math.sin(i / 3 * TURN - Math.PI / 2)] },
  ANOMALIES: { closed: true, at: (i) => {
    const t = (i + 0.5) / 12 * TURN;
    return [50 + 41 * Math.sin(t), 48 + 31 * Math.sin(2 * t)];
  } },
  // Two triangles, one facing the other: what is joined and lets go again.
  PACTS: { closed: false, at: (i) => [[14, 30], [34, 72], [44, 34], [57, 66], [67, 28], [87, 70]][i] as [number, number] },
  // A five-pointed snowflake drawn without lifting the hand.
  SPACE: { closed: true, at: (i) => [50 + 21 * Math.cos(i * 2 / 5 * TURN - Math.PI / 2), 52 + 27 * Math.sin(i * 2 / 5 * TURN - Math.PI / 2)] },
};

const EnergyDots: React.FC<{ finding: Finding; known: boolean }> = ({ finding, known }) => {
  if (!known || finding.energies.length === 0) return null;
  return (
    <span className="orbi-sky-energies">
      {finding.energies.map((energy) => (
        <span key={energy} style={{ "--tone": energyTone(energy) } as React.CSSProperties}>{energy}</span>
      ))}
    </span>
  );
};

/** ES-19F: what has been found so far, drawn as a sky. Reading it changes nothing in combat. */
export const SkyLog: React.FC<{ language: Language }> = ({ language }) => {
  const es = language === "es";
  const [book, setBook] = useState<Logbook>(loadLogbook);
  const [skyId, setSkyId] = useState<SkyId>(() =>
    (LOGBOOK.find((sky) => { const lit = countStars(book, sky); return lit > 0 && lit < sky.findings.length; }) ?? LOGBOOK[0]).id);
  const sky = LOGBOOK.find(({ id }) => id === skyId) as Sky;
  const next = nextStar(book, sky);
  const [picked, setPicked] = useState<string | null>(null);
  const star = sky.findings.find(({ id }) => id === picked) ?? next ?? sky.findings[0];
  const known = star.id in book.found;
  const places = useMemo(() => sky.findings.map((_, index) => FIGURE[sky.id].at(index)), [sky]);
  const lit = countStars(book, sky);
  const open = opensTrail(book, sky);
  const worn = book.trail === sky.id;
  const lines = places.slice(1).map((to, index) => [index, index + 1, places[index], to] as const);
  if (FIGURE[sky.id].closed) lines.push([places.length - 1, 0, places[places.length - 1], places[0]]);
  const isLit = (index: number) => sky.findings[index].id in book.found;

  return (
    <section className="orbi-sky" data-testid="orbi-sky-log" aria-label={es ? "Bitácora de hallazgos" : "Logbook of findings"}
      style={{ "--sky": sky.color } as React.CSSProperties}>
      <div className="orbi-show-sky" aria-hidden="true" style={{ backgroundImage: `url('${import.meta.env.BASE_URL}assets/forged/space-deep-water.webp')` }} />
      <nav className="orbi-sky-tabs" aria-label={es ? "Constelaciones" : "Constellations"}>
        {LOGBOOK.map((item) => (
          <button key={item.id} type="button" aria-pressed={item.id === skyId}
            style={{ "--sky": item.color } as React.CSSProperties}
            onClick={() => { playClickSound(); setSkyId(item.id); setPicked(null); }}>
            <strong>{item.name[language]}</strong><small>{countStars(book, item)}/{item.findings.length}</small>
          </button>
        ))}
        <p>{es ? `${Object.keys(book.found).length} de ${FINDINGS.length} estrellas` : `${Object.keys(book.found).length} of ${FINDINGS.length} stars`}</p>
      </nav>

      <div className="orbi-sky-map">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {lines.map(([from, to, a, b]) => (
            <line key={`${from}-${to}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]}
              data-lit={isLit(from) && isLit(to)} vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        {/* ES-23A: what each gas does, in the four corners of its sky. */}
        {sky.id === "SPACE" && (Object.keys(GAS_TEXT) as Gas[]).map((gas) => (
          <p key={gas} className="orbi-sky-gas" data-gas={gas} style={{ "--cloth": forgedImage("living") } as React.CSSProperties}>
            <i aria-hidden="true" /><b style={{ color: GAS_TEXT[gas].color }}>{GAS_TEXT[gas].name[language]}</b><span>{GAS_TEXT[gas].rule[language]}</span>
          </p>
        ))}
        {sky.findings.map((item, index) => {
          const found = item.id in book.found;
          const state = found ? "lit" : item === next ? "next" : "dark";
          return (
            <button key={item.id} type="button" className="orbi-sky-star" data-state={state}
              aria-pressed={item === star}
              style={{ left: `${places[index][0]}%`, top: `${places[index][1]}%`, "--star": item.color } as React.CSSProperties}
              aria-label={found ? item.name[language] : state === "next" ? (es ? "Estrella con pista" : "Star with a hint") : (es ? "Estrella a oscuras" : "Dark star")}
              onClick={() => { playClickSound(); setPicked(item.id); }}>
              <i aria-hidden="true" />{found && <span>{item.name[language]}</span>}
            </button>
          );
        })}
      </div>

      <footer className="orbi-sky-foot">
        <div className="orbi-sky-detail" aria-live="polite">
          {known ? (
            <>
              <h3 style={{ color: star.color }}>{star.name[language]}</h3>
              <EnergyDots finding={star} known />
              <p>{star.effect[language]}</p>
              <small>{es ? "Anotada el " : "Written on "}{dayLabel(book.found[star.id], language)}</small>
            </>
          ) : star === next ? (
            <>
              <h3>{es ? "Pista de la próxima estrella" : "A hint for the next star"}</h3>
              <p>{star.hint[language]}</p>
            </>
          ) : (
            <>
              <h3>{es ? "Todavía a oscuras" : "Still dark"}</h3>
              <p>{es ? "Puedes encenderla en cualquier momento. La pista está en la estrella que late." : "You can light it at any time. The hint is in the star that beats."}</p>
            </>
          )}
        </div>
        <div className="orbi-sky-trail" data-open={open}>
          <strong>{sky.trail[language]}</strong>
          {open ? (
            <button type="button" aria-pressed={worn} data-testid="orbi-sky-trail"
              onClick={() => { playClickSound(); if (wearTrail(book, worn ? null : sky.id)) setBook({ ...book }); }}>
              {worn ? (es ? "Quitar" : "Take off") : (es ? "Llevar con ENERGY" : "Wear on ENERGY")}
            </button>
          ) : (
            <small>{es ? `Se abre con ${trailNeeds(sky)} estrellas de aquí (${lit})` : `Opens with ${trailNeeds(sky)} stars from here (${lit})`}</small>
          )}
        </div>
      </footer>
    </section>
  );
};
export default SkyLog;
