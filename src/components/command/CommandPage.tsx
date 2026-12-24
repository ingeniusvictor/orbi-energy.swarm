import React, { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { playClickSound } from "../../game/audio";
import { FINDINGS, loadLogbook } from "../../game/logbook";
import type { GameStats, OrbiEnergyId, RunArchiveEntry } from "../../game/types";
import type { MobileLaunchSection, MobileLaunchTab } from "../MobileLaunchNavigation";
import { OrbiMini } from "./OrbiMini";
import { ControlsGuide } from "./ControlsGuide";
import { SettingsPanel, type GameSettings } from "./SettingsPanel";

type Language = "es" | "en";
export type CommandPageId = "HANGAR" | "CONTROLS" | "SETTINGS" | "ABOUT";

/** ES-20B: the four inner pages of the Command Center that have a scene of their own. */
export const commandPageOf = (tab: MobileLaunchTab, section: MobileLaunchSection): CommandPageId | null => {
  if (tab === "MAIN") return section === "HANGAR" ? "HANGAR" : null;
  return tab === "CONTROLS" || tab === "SETTINGS" || tab === "ABOUT" ? tab : null;
};

const asset = (name: string) => `url('${import.meta.env.BASE_URL}assets/forged/${name}.webp')`;
const SKY: Readonly<Record<CommandPageId, string>> = {
  HANGAR: "space-solar-plains", CONTROLS: "space-cyber-void", SETTINGS: "space-deep-water", ABOUT: "space-quantum-nexus",
};
const TITLE: Readonly<Record<CommandPageId, Readonly<Record<Language, string>>>> = {
  HANGAR: { es: "Hangar", en: "Hangar" },
  CONTROLS: { es: "Controles", en: "Controls" },
  SETTINGS: { es: "Ajustes", en: "Settings" },
  ABOUT: { es: "Acerca de", en: "About" },
};
const LAST_CAMPAIGN_SECTOR = 10;

/** ENERGY in person. The picture comes from its own 3D model. */
export const EnergyPortraitLarge: React.FC<{ className?: string }> = ({ className = "" }) => (
  <img className={`orbi-energy-large ${className}`} alt="" aria-hidden="true" draggable={false} decoding="async"
    width={760} height={760} src={`${import.meta.env.BASE_URL}assets/forged/menu/energy-hero.webp`} />
);

const SWARM: readonly OrbiEnergyId[] = ["FOTON", "HYDRO", "AERO", "TERMO", "MAGNE", "ATON", "KINETRIX", "H2NOVA", "QUANTUM"];

const clock = (ms: number) => {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

/** The road to the Devourer: ten stars, lit up to the last sector reached. */
const CampaignRoad: React.FC<{ reached: number; beaten: boolean; language: Language }> = ({ reached, beaten, language }) => {
  const es = language === "es";
  const at = (index: number): [number, number] => [4 + index * 10.2, 15 + 7 * Math.sin(index * 1.25)];
  const points = Array.from({ length: LAST_CAMPAIGN_SECTOR }, (_, index) => at(index));
  const lit = beaten ? LAST_CAMPAIGN_SECTOR : Math.max(1, Math.min(LAST_CAMPAIGN_SECTOR, reached));
  const line = (from: number, to: number) => points.slice(from, to).map(([x, y]) => `${x},${y}`).join(" ");
  return (
    <svg className="orbi-road" viewBox="0 0 100 30" role="img"
      aria-label={es ? `Sector ${lit} de ${LAST_CAMPAIGN_SECTOR} de la Campaña` : `Campaign sector ${lit} of ${LAST_CAMPAIGN_SECTOR}`}>
      <polyline points={line(0, LAST_CAMPAIGN_SECTOR)} className="far" />
      <polyline points={line(0, lit)} />
      {points.map(([x, y], index) => index === LAST_CAMPAIGN_SECTOR - 1
        ? <g key={x} className={beaten ? "boss beaten" : "boss"}><circle cx={x} cy={y} r="2.6" /><circle cx={x} cy={y} r="1.35" className="hole" /></g>
        : <circle key={x} cx={x} cy={y} r={index === lit - 1 && !beaten ? 1.7 : 1} className={index < lit ? "lit" : ""} />)}
    </svg>
  );
};

const reachOf = (run: RunArchiveEntry, es: boolean) => run.infiniteSectorReached !== undefined
  ? (es ? `Infinito, sector ${run.infiniteSectorReached}` : `Infinite, sector ${run.infiniteSectorReached}`)
  : `Sector ${run.campaignWaveReached}`;

const Hangar: React.FC<{ stats: GameStats; language: Language }> = ({ stats, language }) => {
  const es = language === "es";
  const number = (value: number) => value.toLocaleString(es ? "es-CL" : "en-US");
  const beaten = stats.bossDefeated || stats.bestInfiniteSector > LAST_CAMPAIGN_SECTOR;
  const stars = Object.keys(loadLogbook().found).length;
  const facts: readonly (readonly [string, string])[] = [
    [number(stats.totalRuns), es ? "partidas" : "runs"],
    [number(stats.totalVictories), es ? "victorias" : "victories"],
    [number(stats.totalEnemiesDestroyed), es ? "enemigos vencidos" : "foes defeated"],
    [number(stats.bestSwarmSize), es ? "ORBI en tu mayor enjambre" : "ORBI in your largest swarm"],
    [`${stars} / ${FINDINGS.length}`, es ? "hallazgos en la Bitácora" : "Logbook findings"],
    ...(stats.fastestBossVictory && stats.fastestBossVictory < 999_999
      ? [[clock(stats.fastestBossVictory), es ? "tu Devorador más rápido" : "your fastest Devourer"]] as const : []),
  ];
  const next = beaten
    ? stats.bestInfiniteSector > LAST_CAMPAIGN_SECTOR
      ? (es ? `Infinito: tu marca es el sector ${stats.bestInfiniteSector}` : `Infinite: your mark is sector ${stats.bestInfiniteSector}`)
      : (es ? "Venciste al Devorador: el viaje Infinito está abierto" : "You beat the Devourer: the Infinite voyage is open")
    : (es ? "Al final del camino espera el Devorador Blackout. Véncelo y se abre el viaje Infinito."
      : "The Blackout Devourer waits at the end of the road. Beat it to open the Infinite voyage.");
  return (
    <div className="orbi-hangar">
      <div className="orbi-hangar-best">
        <span>{es ? "Tu mejor puntuación" : "Your best score"}</span>
        <strong>{number(Math.max(stats.highScore, 0))}</strong>
      </div>
      <CampaignRoad reached={stats.bestWave} beaten={beaten} language={language} />
      <p>{next}</p>
      <dl>{facts.map(([value, label]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <section aria-label={es ? "Últimas partidas" : "Latest runs"}>
        <h3>{es ? "Últimas partidas" : "Latest runs"}</h3>
        {stats.recentRunArchive.length === 0
          ? <p>{es ? "Todavía no hay ninguna. La primera quedará escrita aquí." : "None yet. The first one will be written here."}</p>
          : <ul>{stats.recentRunArchive.slice(0, 4).map((run) => (
            <li key={run.runId} data-won={run.outcome !== "DEFEAT"}>
              <i aria-hidden="true" />
              <strong>{number(run.score)}</strong>
              <span>{reachOf(run, es)}</span>
              <span>{clock(run.durationMs)}</span>
              <span>{number(run.enemiesDestroyed)} {es ? "vencidos" : "defeated"}</span>
            </li>
          ))}</ul>}
      </section>
    </div>
  );
};

const About: React.FC<{ language: Language }> = ({ language }) => {
  const es = language === "es";
  const beats = es ? [
    "Blackout se come la luz. Mundo tras mundo, el universo se está apagando.",
    "ENERGY viaja para volver a encenderlo. Nueve energías ORBI van a su lado, y juntas logran lo que ninguna puede sola.",
    "Cuando las nueve se unen, despierta GAIA.",
  ] : [
    "Blackout eats light. World after world, the universe is going dark.",
    "ENERGY travels to light it up again. Nine ORBI energies fly along, and together they do what none can do alone.",
    "When all nine unite, GAIA awakens.",
  ];
  return (
    <div className="orbi-about">
      <h1>ORBI <em>ENERGY</em> SWARM</h1>
      {beats.map((beat) => <p key={beat}>{beat}</p>)}
      <dl>
        <div><dt>{es ? "Creado y dirigido por" : "Created and directed by"}</dt><dd>Víctor Marcel León Pacheco</dd></div>
        <div><dt>{es ? "Un mundo de" : "A world by"}</dt><dd>ORBI ECOSYSTEM</dd></div>
        <div><dt>{es ? "Versión" : "Version"}</dt><dd>0.2.0 beta · 2026</dd></div>
      </dl>
    </div>
  );
};

interface Props {
  page: CommandPageId;
  stats: GameStats;
  settings: GameSettings;
  language: Language;
  onLanguage: (language: Language) => void;
  onBack: () => void;
  onResetStats: () => void;
}

export const CommandPage: React.FC<Props> = ({ page, stats, settings, language, onLanguage, onBack, onResetStats }) => {
  const es = language === "es";
  const [asking, setAsking] = useState(false);
  const crew = page === "HANGAR" || page === "ABOUT";
  return (
    <section className="orbi-cmd" data-page={page} data-testid="orbi-command-page" aria-labelledby="orbi-cmd-title">
      <div className="orbi-cmd-sky" aria-hidden="true" style={{ backgroundImage: asset(SKY[page]) }}>
        <span className="orbi-cmd-planet" style={{ backgroundImage: asset("planets") }} />
        {crew && (
          <div className="orbi-cmd-crew">
            <EnergyPortraitLarge />
            {SWARM.map((energy, index) => <OrbiMini key={energy} energy={energy}
              style={{ "--turn": `${index * 40}deg`, "--late": `${index * -1.3}s` } as React.CSSProperties} />)}
          </div>
        )}
      </div>
      <header>
        <button type="button" className="orbi-cmd-back" data-testid="orbi-mobile-menu-back" onClick={onBack}
          aria-label={es ? "Volver al Centro de Mando" : "Back to Command Center"}><ArrowLeft size={22} /></button>
        <h2 id="orbi-cmd-title">{TITLE[page][language]}</h2>
      </header>
      <div className="orbi-cmd-body">
        {page === "HANGAR" && <Hangar stats={stats} language={language} />}
        {page === "CONTROLS" && <ControlsGuide language={language} />}
        {page === "ABOUT" && <About language={language} />}
        {page === "SETTINGS" && (
          <SettingsPanel settings={settings} language={language} onLanguage={onLanguage} place="orbi-native">
            <section aria-label={es ? "Tu historia" : "Your story"}>
              <h3>{es ? "Tu historia" : "Your story"}</h3>
              <div className="orbi-set-row orbi-cmd-reset">
                <div className="orbi-set-words" role={asking ? "alert" : undefined}>
                  <strong>{asking ? (es ? "¿Seguro? No se puede deshacer" : "Are you sure? It cannot be undone") : (es ? "Empezar de cero" : "Start from scratch")}</strong>
                  <span>{es ? "Borra récords, créditos, Bitácora y partidas. Tus ajustes se quedan."
                    : "Erases records, credits, Logbook and runs. Your settings stay."}</span>
                </div>
                {asking ? <div>
                  <button type="button" autoFocus onClick={() => { playClickSound(); setAsking(false); }}>No</button>
                  <button type="button" className="danger" data-testid="orbi-reset-yes"
                    onClick={() => { playClickSound(); onResetStats(); setAsking(false); }}>{es ? "Sí, borrar" : "Yes, erase"}</button>
                </div> : <button type="button" data-testid="orbi-reset"
                  onClick={() => { playClickSound(); setAsking(true); }}>{es ? "Borrar" : "Erase"}</button>}
              </div>
            </section>
          </SettingsPanel>
        )}
      </div>
    </section>
  );
};
