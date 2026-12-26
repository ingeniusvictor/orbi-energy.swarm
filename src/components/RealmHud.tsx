import React, { useEffect, useState } from "react";
import { dayShare, NIGHTS, type NightState } from "../game/centralNight";
import { isHushed, REALMS, realmSteps, type RealmRecord, type RealmRun } from "../game/realm";
import { NULA_STAGES, type NulaState } from "../game/nula";
import { HEARTS, solved, symbiaEnding, type SymbiaState } from "../game/symbia";
import { seaLevel, TIDE_MS, TIDE_ORDER, TIDE_STAGES, tideShare, tideTurnsIn, type TideState } from "../game/tide";

type Language = "es" | "en";
const clock = (ms: number) => `${Math.floor(Math.max(0, ms) / 60_000)}:${String(Math.floor(Math.max(0, ms) / 1000) % 60).padStart(2, "0")}`;

/** Four times a second is enough for a clock, and nothing else has to be drawn again for it. */
const useTicking = (every: number): void => {
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((now) => now + 1), every);
    return () => clearInterval(timer);
  }, [every]);
};

/** ES-28B: the sun travels its arc, and the planet waits for it. It is always on screen. */
const NightClock: React.FC<{ night: NightState; language: Language }> = ({ night, language }) => {
  const es = language === "es", share = dayShare(night), dark = night.phase === "NIGHT" || night.phase === "DUSK";
  const angle = Math.PI * (1 - share), x = 100 + Math.cos(angle) * 84, y = 45 - Math.sin(angle) * 34;
  const label = night.phase === "DAY" ? es ? `Día ${night.night}: anochece en ${clock(night.leftMs)}` : `Day ${night.night}: nightfall in ${clock(night.leftMs)}`
    : night.phase === "DUSK" ? es ? "Anochece" : "Night falls"
    : night.phase === "NIGHT" ? es ? `Noche ${night.night} de ${NIGHTS}: amanece en ${clock(night.leftMs)}` : `Night ${night.night} of ${NIGHTS}: dawn in ${clock(night.leftMs)}`
    : es ? "Amanece" : "Dawn";
  return (
    <div className="orbi-realm-clock" data-testid="orbi-night-clock" data-dark={dark} role="timer" aria-label={label}>
      <svg viewBox="0 0 200 54" aria-hidden="true">
        <path d="M16 45 A84 34 0 0 1 184 45" className="track" pathLength={100} />
        <path d="M16 45 A84 34 0 0 1 184 45" className="gone" pathLength={100} style={{ strokeDasharray: `${share * 100} 100` }} />
        <g transform={`translate(${x} ${y})`}>
          <circle r="11" className="halo" />
          {dark ? <path d="M3 -8 A8 8 0 1 0 8 4 A6.4 6.4 0 0 1 3 -8Z" className="moon" /> : <circle r="7" className="sun" />}
        </g>
      </svg>
      <strong>{label}</strong>
      <span className="orbi-realm-power" role="img" aria-label={es ? `Energía reunida: ${Math.round(night.charge)} de 100. Central: ${Math.round(night.core.integrity)} de 100`
        : `Energy gathered: ${Math.round(night.charge)} of 100. Station: ${Math.round(night.core.integrity)} of 100`}>
        <i style={{ width: `${night.charge}%` }} /><b data-low={night.core.integrity < 35} style={{ width: `${night.core.integrity}%` }} />
      </span>
    </div>
  );
};

const Flower: React.FC<{ free: boolean }> = ({ free }) => (
  <svg viewBox="0 0 24 24" data-free={free} aria-hidden="true">
    <path d="M12 21C7 18 5 13 7 8c2 1 4 3 5 6 1-3 3-5 5-6 2 5 0 10-5 13Z" /><path d="M12 14C9 10 9.5 6 12 3c2.5 3 3 7 0 11Z" />
  </svg>
);
const NulaGoal: React.FC<{ nula: NulaState; language: Language }> = ({ nula, language }) => {
  const es = language === "es", free = nula.voices.filter((voice) => voice.free).length, last = nula.stage === NULA_STAGES;
  const broken = nula.gongs.filter((gong) => gong.broken).length, heard = !nula.hushed && nula.noises.some(({ kind, ageMs }) => kind === "SHOTS" && ageMs < 1_200);
  const goal = last ? es ? `Choques: ${broken} de 3` : `Crashes: ${broken} of 3`
    : nula.gate.open ? es ? "Vuela a la salida" : "Fly to the way out" : es ? `Voces libres: ${free} de ${nula.voices.length}` : `Voices freed: ${free} of ${nula.voices.length}`;
  return (
    <div className="orbi-realm-voices" data-testid="orbi-nula-state" aria-label={goal}>
      <span aria-hidden="true">{last ? Array.from({ length: 3 }, (_, index) => <Flower key={index} free={index < broken} />)
        : nula.voices.map((_, index) => <Flower key={index} free={index < free} />)}</span>
      <strong>{goal}</strong>
      <em data-state={nula.hushed ? "hushed" : heard ? "heard" : "ready"}>{nula.hushed ? es ? "Nadie te oye" : "Nobody hears you" : heard ? es ? "Te oyen" : "They hear you" : es ? "Tu enjambre dispara solo" : "Your swarm fires by itself"}</em>
    </div>
  );
};
/** ES-29A: the whole tide as one wave, with the moon travelling on it. The sea of the drawing is as high as the one below. */
const WAVE: readonly (readonly [number, number])[] = (() => {
  const total = TIDE_ORDER.reduce((sum, phase) => sum + TIDE_MS[phase], 0), points: [number, number][] = [];
  let x = 0;
  for (const phase of TIDE_ORDER) {
    for (let step = 0; step < 6; step += 1) points.push([12 + (x + TIDE_MS[phase] * step / 6) / total * 176, 42 - seaLevel({ phase, leftMs: TIDE_MS[phase] * (1 - step / 6) }) * 26]);
    x += TIDE_MS[phase];
  }
  return [...points, [188, 42]];
})();
const WAVE_LINE = WAVE.map(([x, y], index) => `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
const TideClock: React.FC<{ tide: TideState; language: Language }> = ({ tide, language }) => {
  const es = language === "es", x = 12 + Math.max(0, Math.min(1, tideShare(tide))) * 176, y = 42 - seaLevel(tide) * 26, turns = clock(tideTurnsIn(tide));
  const low = tide.phase === "LOW" || tide.phase === "RISING", left = tide.nests.filter(({ broken }) => !broken).length, last = tide.stage === TIDE_STAGES;
  const label = tide.phase === "LOW" ? es ? `Marea baja: el mar vuelve en ${turns}` : `Low tide: the sea is back in ${turns}`
    : tide.phase === "RISING" ? es ? `Sube: busca una isla, ${turns}` : `Rising: find an island, ${turns}`
    : tide.phase === "HIGH" ? es ? `Marea alta: baja en ${turns}` : `High tide: it leaves in ${turns}` : es ? `Baja la marea: ${turns}` : `The tide is leaving: ${turns}`;
  const goal = last ? es ? "Hiérela cuando quede varada" : "Hurt it when it is aground"
    : es ? left === 1 ? "Queda 1 nido" : `Quedan ${left} nidos` : left === 1 ? "1 nest left" : `${left} nests left`;
  return (
    <div className="orbi-realm-clock orbi-tide-clock" data-testid="orbi-tide-clock" data-phase={tide.phase} data-safe={!low} role="timer" aria-label={`${label}. ${goal}`}>
      <svg viewBox="0 0 200 54" aria-hidden="true">
        <path d={`${WAVE_LINE}L188 52L12 52Z`} className="sea" />
        <path d={WAVE_LINE} className="shore" />
        <g transform={`translate(${x.toFixed(1)} ${(y - 5).toFixed(1)})`}><circle r="11" className="halo" /><circle r="6.4" className="moon" /></g>
      </svg>
      <strong>{label}</strong>
      <em>{goal}</em>
    </div>
  );
};

const HeartMark: React.FC<{ how: "SICK" | "HEALED" | "BROKEN"; mother: boolean; share: number }> = ({ how, mother, share }) => (
  <svg viewBox="0 0 24 24" data-how={how} data-mother={mother} aria-hidden="true">
    <path d="M12 21C5 15.5 2.6 12 3.4 8.2 4.2 4.6 9 3.8 12 7.6c3-3.8 7.8-3 8.6.6C21.4 12 19 15.5 12 21Z" />
    {how === "SICK" && share > 0 && <circle cx="12" cy="12" r="10.6" pathLength={100} style={{ strokeDasharray: `${share * 100} 100` }} />}
    {how === "BROKEN" && <path className="crack" d="M12.6 7.4 10 12l4 1.6-2.6 6" />}
  </svg>
);
/** ES-29B: six hearts, and what each one has become. */
const SymbiaGoal: React.FC<{ symbia: SymbiaState; language: Language }> = ({ symbia, language }) => {
  const es = language === "es", { hearts, healed, broken, tizon } = symbia, mother = hearts[HEARTS - 1], cared = hearts.find(({ guarded, state }) => guarded && state === "SICK");
  const goal = cared?.gnawed ? tizon && cared.mother ? es ? "Derriba a El Tizón para que sane" : "Bring down The Blight so she can heal" : es ? "Lo están royendo: defiéndelo" : "They are gnawing at it: defend it"
    : cared ? es ? `Sanando: ${Math.round(cared.progress * 100)} %` : `Healing: ${Math.round(cared.progress * 100)}%`
    : mother.open ? es ? "Sana o rompe el Corazón Madre" : "Heal or break the Mother Heart" : es ? `Corazones: ${solved(symbia)} de ${HEARTS - 1}` : `Hearts: ${solved(symbia)} of ${HEARTS - 1}`;
  const told = es ? `${healed} ${healed === 1 ? "sanado" : "sanados"}, ${broken} ${broken === 1 ? "roto" : "rotos"}` : `${healed} healed, ${broken} broken`;
  return (
    <div className="orbi-realm-voices orbi-realm-hearts" data-testid="orbi-symbia-state" aria-label={`${goal}. ${told}`}>
      <span aria-hidden="true">{hearts.map((heart, index) => <HeartMark key={index} how={heart.state} mother={heart.mother} share={heart.progress} />)}</span>
      <strong>{goal}</strong>
      <em data-state={cared?.gnawed ? "heard" : "ready"}>{told}</em>
    </div>
  );
};
export const RealmHud: React.FC<{ run: RealmRun; language: Language }> = ({ run, language }) => {
  useTicking(250);
  return (
    <div className="orbi-realm-hud pointer-events-none" data-realm={run.id} data-testid="orbi-realm-hud" style={{ "--realm": REALMS[run.id].color } as React.CSSProperties}>
      {run.id === "NIGHT" ? <NightClock night={run.night} language={language} /> : run.id === "MAREA" ? <TideClock tide={run.tide} language={language} />
        : run.id === "SIMBIA" ? <SymbiaGoal symbia={run.symbia} language={language} /> : <NulaGoal nula={run.nula} language={language} />}
    </div>
  );
};

/** ES-28A: the only button NULA adds. It takes the place of the pact, which nobody can make there. */
export const HushButton: React.FC<{ run: RealmRun; language: Language; touch: boolean; onHush: () => void }> = ({ run, language, touch, onHush }) => {
  if (run.id !== "NULA") return null;
  const es = language === "es", hushed = isHushed(run);
  return (
    <button type="button" className="orbi-pact orbi-hush" data-touch={touch ? "true" : "false"} data-hushed={hushed} data-testid="orbi-hush" aria-pressed={hushed}
      style={{ "--pact": hushed ? "#7ff3e6" : "#ff9f8a" } as React.CSSProperties}
      aria-label={hushed ? es ? "Volver a disparar" : "Fire again" : es ? "Callar al enjambre: nadie te oirá" : "Hush the swarm: nobody will hear you"}
      onPointerDown={(event) => { event.preventDefault(); event.stopPropagation(); onHush(); }}
      onClick={(event) => { if (event.detail === 0) onHush(); }}>
      <svg viewBox="0 0 48 40" aria-hidden="true">
        <path className="mouth" d="M10 15v10h7l9 8V7l-9 8Z" />
        {hushed ? <path className="wave" d="M33 14l10 12M43 14L33 26" /> : <><path className="wave" d="M31 14c3 3.5 3 8.5 0 12" /><path className="wave" d="M36 9.5c5.5 6 5.5 15 0 21" /></>}
      </svg>
      <strong>{hushed ? es ? "Sonar" : "Sound" : es ? "Callar" : "Hush"}</strong>
      {!touch && <kbd>V</kbd>}
    </button>
  );
};

/** How it ended, on the results screen. */
const tellEnding = (run: RealmRun, won: boolean, ms: number, done: number, es: boolean): { title: string; text: string } => {
  const time = clock(ms), { steps } = REALMS[run.id], say = (a: string, b: string) => es ? a : b;
  if (run.id === "NULA") {
    const { freed, stage, silent } = run.nula;
    const quiet = silent > 0 ? es ? ` ${silent === 1 ? "Un sector" : `${silent} sectores`} sin un solo ruido.` : ` ${silent === 1 ? "One sector" : `${silent} sectors`} without a sound.` : "";
    return won ? { title: say("NULA vuelve a sonar", "NULA sounds again"), text: say(`Liberaste ${freed} voces y El Gran Oído cayó en ${time}.`, `You freed ${freed} voices and The Great Ear fell in ${time}.`) + quiet }
      : { title: say("El silencio se cerró", "The silence closed"), text: say(`Liberaste ${freed} ${freed === 1 ? "voz" : "voces"}. Llegaste al sector ${stage} de ${steps}.`, `You freed ${freed} ${freed === 1 ? "voice" : "voices"}. You reached sector ${stage} of ${steps}.`) + quiet };
  }
  if (run.id === "MAREA") {
    const { broken, tides, stage } = run.tide;
    return won ? { title: say("El mar respira tranquilo", "The sea breathes at ease"), text: say(`La Resaca cayó en ${time}, tras ${tides} mareas y ${broken} nidos.`, `The Undertow fell in ${time}, after ${tides} tides and ${broken} nests.`) }
      : { title: say("La marea te llevó", "The tide took you"), text: say(`Rompiste ${broken} ${broken === 1 ? "nido" : "nidos"}. Llegaste al archipiélago ${stage} de ${steps}.`, `You broke ${broken} ${broken === 1 ? "nest" : "nests"}. You reached archipelago ${stage} of ${steps}.`) };
  }
  if (run.id === "SIMBIA") {
    const { healed, broken } = run.symbia, how = symbiaEnding(run.symbia);
    if (!won) return { title: say("SIMBIA se quedó sin ti", "SIMBIA was left without you"), text: say(`Sanaste ${healed} y rompiste ${broken} de ${steps} corazones.`, `You healed ${healed} and broke ${broken} of ${steps} hearts.`) };
    return how === "BLOOM" ? { title: say("SIMBIA florece", "SIMBIA blooms"), text: say(`Sanaste los ${steps} corazones en ${time}. Es el mejor final que tiene este mundo.`, `You healed all ${steps} hearts in ${time}. It is the best ending this world has.`) }
      : how === "SCAR" ? { title: say("SIMBIA vive, con cicatrices", "SIMBIA lives, with scars"), text: say(`Sanaste ${healed} y rompiste ${broken} corazones en ${time}.`, `You healed ${healed} and broke ${broken} hearts in ${time}.`) }
      : { title: say("SIMBIA calla", "SIMBIA is silent"), text: say(`Rompiste ${broken} de ${steps} corazones en ${time}. También se puede sanar, y paga mucho más.`, `You broke ${broken} of ${steps} hearts in ${time}. It can also be healed, and that pays far more.`) };
  }
  return won ? { title: say("El sol sigue encendido", "The sun is still lit"), text: say(`Tres noches completas en ${time}.`, `Three whole nights in ${time}.`) }
    : { title: run.night.core.integrity <= 0 ? say("La central se apagó", "The station went dark") : say("La noche fue más larga", "The night was longer"), text: say(`Resististe ${done} de ${steps} noches.`, `You held ${done} of ${steps} nights.`) };
};
export const RealmHeading: React.FC<{ run: RealmRun; won: boolean; record: RealmRecord | null; ms: number; language: Language }> = ({ run, won, record, ms, language }) => {
  const es = language === "es", { steps, unit, color } = REALMS[run.id], done = won ? steps : realmSteps(run), { title, text } = tellEnding(run, won, ms, done, es);
  const hearts = run.id === "SIMBIA" ? run.symbia.hearts : null;
  return (
    <header className="orbi-realm-result" data-won={won} data-testid="orbi-realm-result" style={{ "--realm": color } as React.CSSProperties}>
      <h2 id="run-result-title">{title}</h2>
      {hearts ? <div className="orbi-realm-hearts orbi-realm-hearts--end" role="img" aria-label={es ? `${done} de ${steps} ${unit.es}` : `${done} of ${steps} ${unit.en}`}>
        {hearts.map((heart, index) => <HeartMark key={index} how={heart.state} mother={heart.mother} share={0} />)}</div>
      : <ol aria-label={es ? `${done} de ${steps} ${unit.es}` : `${done} of ${steps} ${unit.en}`}>
        {Array.from({ length: steps }, (_, index) => <li key={index} data-done={index < done} aria-hidden="true">{index + 1}</li>)}
      </ol>}
      <p>{text}{record && record.bestMs > 0 && (es ? ` Tu mejor tiempo: ${clock(record.bestMs)}.` : ` Your best time: ${clock(record.bestMs)}.`)}</p>
    </header>
  );
};
