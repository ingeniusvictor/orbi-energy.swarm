import React, { useEffect, useState } from "react";
import { dayShare, NIGHTS, type NightState } from "../game/centralNight";
import { isHushed, REALMS, realmSteps, type RealmRecord, type RealmRun } from "../game/realm";
import { NULA_STAGES, type NulaState } from "../game/nula";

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
export const RealmHud: React.FC<{ run: RealmRun; language: Language }> = ({ run, language }) => {
  useTicking(250);
  return (
    <div className="orbi-realm-hud pointer-events-none" data-realm={run.id} data-testid="orbi-realm-hud" style={{ "--realm": REALMS[run.id].color } as React.CSSProperties}>
      {run.id === "NIGHT" ? <NightClock night={run.night} language={language} /> : <NulaGoal nula={run.nula} language={language} />}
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
export const RealmHeading: React.FC<{ run: RealmRun; won: boolean; record: RealmRecord | null; ms: number; language: Language }> = ({ run, won, record, ms, language }) => {
  const es = language === "es", { steps, unit, color } = REALMS[run.id], done = won ? steps : realmSteps(run);
  const nula = run.id === "NULA" ? run.nula : null;
  return (
    <header className="orbi-realm-result" data-won={won} data-testid="orbi-realm-result" style={{ "--realm": color } as React.CSSProperties}>
      <h2 id="run-result-title">{nula ? won ? es ? "NULA vuelve a sonar" : "NULA sounds again" : es ? "El silencio se cerró" : "The silence closed"
        : won ? es ? "El sol sigue encendido" : "The sun is still lit" : run.id === "NIGHT" && run.night.core.integrity <= 0 ? es ? "La central se apagó" : "The station went dark" : es ? "La noche fue más larga" : "The night was longer"}</h2>
      <ol aria-label={es ? `${done} de ${steps} ${unit.es}` : `${done} of ${steps} ${unit.en}`}>
        {Array.from({ length: steps }, (_, index) => <li key={index} data-done={index < done} aria-hidden="true">{index + 1}</li>)}
      </ol>
      <p>{nula ? won ? es ? `Liberaste ${nula.freed} voces y El Gran Oído cayó en ${clock(ms)}.` : `You freed ${nula.freed} voices and The Great Ear fell in ${clock(ms)}.`
          : es ? `Liberaste ${nula.freed} ${nula.freed === 1 ? "voz" : "voces"}. Llegaste al sector ${nula.stage} de ${steps}.` : `You freed ${nula.freed} ${nula.freed === 1 ? "voice" : "voices"}. You reached sector ${nula.stage} of ${steps}.`
        : won ? es ? `Tres noches completas en ${clock(ms)}.` : `Three whole nights in ${clock(ms)}.`
          : es ? `Resististe ${done} de ${steps} noches.` : `You held ${done} of ${steps} nights.`}
        {nula && nula.silent > 0 && (es ? ` ${nula.silent === 1 ? "Un sector" : `${nula.silent} sectores`} sin un solo ruido.` : ` ${nula.silent === 1 ? "One sector" : `${nula.silent} sectors`} without a sound.`)}
        {record && record.bestMs > 0 && (es ? ` Tu mejor tiempo: ${clock(record.bestMs)}.` : ` Your best time: ${clock(record.bestMs)}.`)}</p>
    </header>
  );
};
