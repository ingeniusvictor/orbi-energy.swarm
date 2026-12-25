import React, { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { playClickSound } from "../../game/audio";
import { FINDINGS, loadLogbook } from "../../game/logbook";
import { MISSION_CELLS } from "../../game/missionArt";
import { EnemyType, FormationType, type GameStats, type OrbiEnergyId, type RunArchiveEntry } from "../../game/types";
import { t } from "../../i18n";
import { FormationDiagram } from "../FormationDiagram";
import type { MobileLaunchSection, MobileLaunchTab } from "../MobileLaunchNavigation";
import { FoePortrait } from "./FoePortrait";
import { getBossCounterHint } from "../../game/bossTelegraphGuide";
import { forgedImage, forgedUrl } from "./forgedUrl";
import { OrbiMini } from "./OrbiMini";
import { ControlsGuide } from "./ControlsGuide";
import { SettingsPanel, type GameSettings } from "./SettingsPanel";

type Language = "es" | "en";
export type CommandPageId = "HANGAR" | "CONTROLS" | "SETTINGS" | "ABOUT" | "MANUAL" | "BLACKOUT";

/** ES-20B: the inner pages of the Command Center that have a scene of their own. */
export const commandPageOf = (tab: MobileLaunchTab, section: MobileLaunchSection): CommandPageId | null => {
  if (tab === "MAIN") return section === "HANGAR" ? "HANGAR" : null;
  if (section === "HANGAR" && (tab === "HOW_TO" || tab === "CODEX")) return tab === "HOW_TO" ? "MANUAL" : "BLACKOUT";
  return tab === "CONTROLS" || tab === "SETTINGS" || tab === "ABOUT" ? tab : null;
};

const asset = forgedImage;
const SKY: Readonly<Record<CommandPageId, string>> = {
  HANGAR: "space-solar-plains", CONTROLS: "space-cyber-void", SETTINGS: "space-deep-water", ABOUT: "space-quantum-nexus",
  MANUAL: "space-deep-water", BLACKOUT: "space-magma-chamber",
};
const TITLE: Readonly<Record<CommandPageId, Readonly<Record<Language, string>>>> = {
  HANGAR: { es: "Hangar", en: "Hangar" },
  CONTROLS: { es: "Controles", en: "Controls" },
  SETTINGS: { es: "Ajustes", en: "Settings" },
  ABOUT: { es: "Acerca de", en: "About" },
  MANUAL: { es: "Cómo se juega", en: "How to play" },
  BLACKOUT: { es: "Archivo Blackout", en: "Blackout archive" },
};
const LAST_CAMPAIGN_SECTOR = 10;

/** ENERGY in person. The picture comes from its own 3D model. */
export const EnergyPortraitLarge: React.FC<{ className?: string }> = ({ className = "" }) => (
  <img className={`orbi-energy-large ${className}`} alt="" aria-hidden="true" draggable={false} decoding="async"
    width={760} height={760} src={forgedUrl("menu/energy-hero")} />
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

/** One picture of the mission sheet. */
const MissionPicture: React.FC<{ cell: keyof typeof MISSION_CELLS }> = ({ cell }) => {
  const [column, row] = MISSION_CELLS[cell];
  return <span className="orbi-manual-picture" aria-hidden="true" style={{
    backgroundImage: asset("missions"), backgroundPosition: `${column / 3 * 100}% ${row * 100}%` }} />;
};

/** How to play, in the order it happens. */
const Manual: React.FC<{ language: Language }> = ({ language }) => {
  const es = language === "es";
  const steps: readonly { art: React.ReactNode; name: string; text: string }[] = [
    { art: <span className="orbi-manual-trio"><OrbiMini energy="FOTON" /><OrbiMini energy="HYDRO" /><OrbiMini energy="KINETRIX" /></span>,
      name: es ? "Reúne ORBI" : "Gather ORBI",
      text: es ? "Pasa sobre los núcleos que flotan y te seguirán. Cada energía ataca a su manera." : "Fly over the floating cores and they will follow you. Each energy attacks its own way." },
    { art: <EnergyPortraitLarge />, name: es ? "Tú vuelas, ellos disparan" : "You fly, they shoot",
      text: es ? "El enjambre apunta solo. Lo tuyo es moverte, esquivar y ponerlo donde haga daño." : "The swarm aims by itself. Your job is to move, dodge and put it where it hurts." },
    { art: <FormationDiagram type={FormationType.CIRCLE} language={language} />, name: es ? "Cambia de formación" : "Change formation",
      text: es ? "Una bloquea disparos, otra los devuelve, otra empuja, y cada una conecta a tus ORBI de otra manera. Si cambias justo antes del golpe, no te daña." : "One blocks shots, one returns them, one shoves, and each wires your ORBI in its own way. Switch right before a hit and it does not hurt you." },
    { art: <span className="orbi-manual-cloud" aria-hidden="true" style={{ maskImage: asset("clouds"), WebkitMaskImage: asset("clouds") }} />, name: es ? "Mezcla energías" : "Mix energies",
      text: es ? "Dos energías sobre el mismo enemigo reaccionan y dejan una nebulosa. Crúzala con una tercera." : "Two energies on the same foe react and leave a nebula. Cross it with a third." },
    { art: <MissionPicture cell="star_on" />, name: es ? "Cumple la misión" : "Complete the mission",
      text: es ? "Arriba a la izquierda dice qué hacer en cada sector. Cumplirla te da premios." : "The top left says what to do in each sector. Completing it brings rewards." },
    { art: <FoePortrait type={EnemyType.BOSS_DEVOURER} />, name: es ? "Vence al Devorador" : "Beat the Devourer",
      text: es ? "Elige mejoras por el camino. En el sector 10 espera el que se come la luz." : "Pick upgrades along the way. In sector 10 waits the one that eats light." },
  ];
  return (
    <ol className="orbi-manual">
      {steps.map(({ art, name, text }) => (
        <li key={name}><div>{art}</div><span><strong>{name}</strong><p>{text}</p></span></li>
      ))}
    </ol>
  );
};

const DEVOURER_ATTACKS = ["devourer_beam", "gravity_well", "orbital_shards", "blackout_sweep", "singularity_pulse", "rotating_eclipse_lanes", "devourer_charge"] as const;

/** What has been learned about the one that eats light, fight after fight. */
const Blackout: React.FC<{ stats: GameStats; language: Language }> = ({ stats, language }) => {
  const es = language === "es";
  const phases = stats.bossCodexSeenPhases ?? [], attacks = stats.bossCodexSeenAttacks ?? [];
  const best = stats.fastestBossVictory && stats.fastestBossVictory < 999_999 ? clock(stats.fastestBossVictory) : null;
  return (
    <div className="orbi-blackout">
      <p>{es ? "Nadie sabe de dónde vino. Se alimenta de energía y apaga lo que toca. Vive al final de la Campaña, en el sector 10."
        : "Nobody knows where it came from. It feeds on energy and darkens whatever it touches. It lives at the end of the Campaign, in sector 10."}</p>
      <dl>
        <div><dt>{es ? "encuentros" : "encounters"}</dt><dd>{stats.bossAttempts || 0}</dd></div>
        <div><dt>{es ? "victorias" : "victories"}</dt><dd>{stats.bossVictories || 0}</dd></div>
        {best && <div><dt>{es ? "tu mejor tiempo" : "your best time"}</dt><dd>{best}</dd></div>}
      </dl>
      <section>
        <h3>{es ? "Sus fases" : "Its phases"}</h3>
        <ul>{[1, 2, 3].map((phase) => (
          <li key={phase} data-known={phases.includes(phase)}>
            <strong>{phases.includes(phase) ? t(`startScreen.phaseNames.${phase}`) : (es ? `Fase ${phase}` : `Phase ${phase}`)}</strong>
            <span>{phases.includes(phase) ? t(`startScreen.phaseDescs.${phase}`) : (es ? "Todavía no la has visto" : "You have not seen it yet")}</span>
          </li>
        ))}</ul>
      </section>
      <section>
        <h3>{es ? `Sus ataques: conoces ${attacks.length} de ${DEVOURER_ATTACKS.length}` : `Its attacks: you know ${attacks.length} of ${DEVOURER_ATTACKS.length}`}</h3>
        <ul>{DEVOURER_ATTACKS.filter((id) => attacks.includes(id)).map((id) => (
          <li key={id} data-known="true">
            <strong>{t(`threatIntel.entries.${id}.name`)}</strong>
            <span>{getBossCounterHint(id, language)}</span>
          </li>
        ))}</ul>
      </section>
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
        {page === "BLACKOUT" && <div className="orbi-cmd-crew orbi-cmd-foe"><FoePortrait type={EnemyType.BOSS_DEVOURER} /></div>}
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
        {page === "MANUAL" && <Manual language={language} />}
        {page === "BLACKOUT" && <Blackout stats={stats} language={language} />}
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
