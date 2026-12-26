import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Copy, Play, Shuffle } from "lucide-react";
import { FORGED_ART_FILES, prewarmForgedArt } from "../game/forgedArt";
import { linkTo } from "../game/shareCard";
import { CODE_LETTERS, createUniverse, FAMILY_TEXT, loadLandfalls, tidyCode, universeFromCode, UNIVERSE_SPAN, type Universe } from "../game/universe";
import { publicImage } from "./command/forgedUrl";

type Language = "es" | "en";
const spread = (text: string): string => { const bare = tidyCode(text); return bare.length > 4 ? `${bare.slice(0, 4)}-${bare.slice(4)}` : bare; };
const anywhere = (): string => createUniverse(Math.floor(Math.random() * 2 ** 30)).code;

/** Copies, and says so for a moment. Where it is not allowed, the code stays selected to be copied by hand. */
export const CopyCode: React.FC<{ code: string; language: Language; className?: string }> = ({ code, language, className }) => {
  const [told, setTold] = useState<"DONE" | "BY_HAND" | null>(null), es = language === "es";
  useEffect(() => {
    if (!told) return;
    const timer = setTimeout(() => setTold(null), 2_600);
    return () => clearTimeout(timer);
  }, [told]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(linkTo(code)); setTold("DONE"); } catch { setTold("BY_HAND"); }
  };
  return (
    <button type="button" className={className ?? "orbi-universe-quiet"} data-testid="orbi-universe-copy" onClick={() => { void copy(); }}>
      <Copy size={17} aria-hidden="true" /><span aria-live="polite">{told === "DONE" ? es ? "Enlace copiado" : "Link copied" : told === "BY_HAND" ? es ? `Cópialo a mano: ${code}` : `Copy it by hand: ${code}` : es ? "Copiar enlace" : "Copy link"}</span>
    </button>
  );
};

/** What a universe is, before going: everything here comes out of its code. */
export const UniverseFacts: React.FC<{ universe: Universe; language: Language }> = ({ universe, language }) => {
  const es = language === "es", { name, law, anomaly, family, guest, song } = universe;
  return (
    <div className="orbi-universe-facts" data-testid="orbi-universe-facts">
      <h3>{name}</h3>
      <p className="law"><b>{law.name[language]}.</b> {law.rule[language]}</p>
      <dl>
        <div><dt>{es ? "Viven aquí" : "They live here"}</dt><dd>{FAMILY_TEXT[family].who[language]}</dd></div>
        <div><dt>{es ? "De visita" : "Visiting"}</dt><dd>{FAMILY_TEXT[guest].who[language]}</dd></div>
        <div><dt>{es ? "Anomalía" : "Anomaly"}</dt><dd>{anomaly.name[language]}: {anomaly.short[language].charAt(0).toLowerCase() + anomaly.short[language].slice(1)}</dd></div>
        <div><dt>{es ? "Música" : "Music"}</dt><dd>{es ? `Su propia melodía, a ${song.bpm} pulsos` : `Its own melody, at ${song.bpm} beats`}</dd></div>
      </dl>
    </div>
  );
};

/** ES-30: type the coordinates of a friend, or let yourself be carried anywhere. */
export const UniversePanel: React.FC<{ language: Language; invited: string | null; onFly: (code: string) => void; onClose: () => void }> = ({ language, invited, onFly, onClose }) => {
  const es = language === "es", [landfalls] = useState(loadLandfalls), [text, setText] = useState(() => spread(invited ?? landfalls[0]?.code ?? anywhere()));
  const bare = tidyCode(text), universe = universeFromCode(text), wrong = bare.length === CODE_LETTERS && !universe, field = useRef<HTMLInputElement>(null);
  const shown = useRef<Universe | null>(universe);
  if (universe) shown.current = universe;
  const sky = shown.current ?? createUniverse(1);
  // While one reads what it is like, its sky is being brought.
  useEffect(() => prewarmForgedArt([sky.sky, "planets"]), [sky.sky]);
  useEffect(() => {
    const leave = (event: KeyboardEvent) => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", leave, true);
    return () => window.removeEventListener("keydown", leave, true);
  }, [onClose]);
  return (
    <div className="orbi-universe" role="dialog" aria-modal="true" aria-labelledby="orbi-universe-title" data-testid="orbi-universe-panel"
      style={{ "--sky": publicImage(FORGED_ART_FILES[sky.sky]), "--light": sky.color, "--night": sky.shade } as React.CSSProperties}>
      <i className="orbi-universe-globe" aria-hidden="true" style={{ "--globes": publicImage(FORGED_ART_FILES.planets), "--at": `${sky.bodies[0].cell % 3 * 50}% ${Math.floor(sky.bodies[0].cell / 3) * 100}%` } as React.CSSProperties} />
      <header>
        <h2 id="orbi-universe-title">{es ? "Coordenadas de universo" : "Universe coordinates"}</h2>
        <button type="button" className="orbi-ux10c-back" aria-label={es ? "Volver a los modos" : "Back to the modes"} onClick={onClose}><ArrowLeft size={21} /></button>
      </header>
      <form onSubmit={(event) => { event.preventDefault(); if (universe) onFly(universe.code); else field.current?.focus(); }}>
        <label htmlFor="orbi-universe-code">{es ? "Escribe el código que te mandaron" : "Type the code somebody sent you"}</label>
        <input id="orbi-universe-code" ref={field} data-testid="orbi-universe-code" value={text} data-wrong={wrong} aria-invalid={wrong} aria-describedby="orbi-universe-note"
          autoComplete="off" autoCapitalize="characters" spellCheck={false} inputMode="text" maxLength={12} placeholder="····-····"
          onFocus={(event) => event.target.select()} onChange={(event) => setText(spread(event.target.value))} />
        <p id="orbi-universe-note" className="orbi-universe-note" data-wrong={wrong} role="status">{wrong
          ? es ? "Ningún universo tiene ese código. Revisa las letras: seguramente cambió una." : "No universe has that code. Check the letters: one of them has probably changed."
          : universe ? es ? "El mismo código lleva siempre al mismo universo" : "The same code always leads to the same universe"
          : es ? `Faltan ${CODE_LETTERS - bare.length} letras` : `${CODE_LETTERS - bare.length} letters to go`}</p>
        <div className="orbi-universe-actions">
          <button type="submit" className="orbi-universe-fly" data-testid="orbi-universe-fly" disabled={!universe}><Play size={18} fill="currentColor" aria-hidden="true" />{es ? "Volar" : "Fly"}</button>
          <button type="button" className="orbi-universe-quiet" data-testid="orbi-universe-any" onClick={() => setText(anywhere())}><Shuffle size={17} aria-hidden="true" />{es ? "Otro universo" : "Another universe"}</button>
          {universe && <CopyCode code={universe.code} language={language} />}
        </div>
      </form>
      {universe ? <UniverseFacts universe={universe} language={language} /> : <div className="orbi-universe-facts" aria-hidden="true" />}
      {landfalls.length > 0 && (
        <nav aria-label={es ? "Universos donde estuviste" : "Universes you have been to"}>
          <h4>{es ? "Donde ya estuviste" : "Where you have been"}</h4>
          {landfalls.slice(0, 6).map(({ code, depth }) => {
            const been = universeFromCode(code)!;
            return (
              <button key={code} type="button" aria-pressed={universe?.code === code} style={{ "--light": been.color } as React.CSSProperties} onClick={() => setText(code)}>
                <b>{been.name}</b><small>{depth >= UNIVERSE_SPAN ? es ? "Cruzado entero" : "Crossed" : es ? `Sector ${depth} de ${UNIVERSE_SPAN}` : `Sector ${depth} of ${UNIVERSE_SPAN}`}</small>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
};

/** On the results screen: where it was, and how to bring somebody there. */
export const UniverseMark: React.FC<{ name: string; code: string; language: Language }> = ({ name, code, language }) => (
  <p className="orbi-universe-mark" data-testid="orbi-universe-mark">
    <span>{language === "es" ? "Estuviste en" : "You were in"} <b>{name}</b></span><code>{code}</code><CopyCode code={code} language={language} />
  </p>
);
