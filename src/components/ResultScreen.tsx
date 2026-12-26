import React from "react";
import { REALMS, realmSteps, type RealmRecord, type RealmRun } from "../game/realm";
import { RealmHeading } from "./RealmHud";
import { UniverseMark } from "./UniversePanel";
import { Home, RotateCcw } from "lucide-react";
import { playClickSound } from "../game/audio";
import type { ExpeditionState } from "../game/expedition";
import type { SummitRecord, SummitState } from "../game/bossSummit";
import { SummitHeading } from "./SummitClimb";
import type { EnemyType } from "../game/types";
import type { Finding } from "../game/logbook";
import type { ScoreAttackLiveEngineStartMode } from "../game/scoreAttackLiveEngineLifecycle";
import { SCORE_ATTACK_DURATION_MS } from "../game/scoreAttackTimeboxProjection";
import type { ShareRun } from "../game/shareCard";
import type { RunArchiveEntry } from "../game/types";
import { useGameTranslation, formatNumber } from "../i18n";
import { RelicBadge } from "./command/RelicBadge";
import { ExpeditionHeading } from "./ExpeditionHeading";
import RunStoryPanel from "./RunStoryPanel";
import type { Homecomer } from "../game/voyage";

interface ResultScreenProps {
  presentationMode: ScoreAttackLiveEngineStartMode;
  victory: boolean;
  score: number;
  highScore: number;
  scoreAttackBestScore: number;
  waveReached: number;
  maxSwarmSize: number;
  enemiesDestroyed: number;
  nanoCreditsGained: number;
  bestInfiniteSector?: number;
  bestInfiniteWave?: number;
  infiniteMinibossesDefeated?: number;
  infiniteBossRematchesDefeated?: number;
  recentRunArchive?: RunArchiveEntry[];
  onRestart: () => void;
  onExitToMenu: () => void;

  // Run Build summary fields
  activeRunUpgrades?: Record<string, number>;
  strongestAffinity?: string;
  formationMostUsed?: string;
  bestOrbiType?: string;
  bossResult?: string;
  wasRerollUsed?: boolean;

  // Boss encounter telemetry additions
  runDuration?: number;
  followersRemaining?: number;
  bossDamageDealt?: number;
  shieldNodesDestroyed?: number;
  damageTaken?: number;
  phaseReached?: number;
  firstVictoryUnlocked?: boolean;

  // The picture of the run and the echo it leaves behind
  shareRun?: ShareRun | null;
  findings?: readonly Finding[];
  /** ES-20D: creatures met for the first time in this run. */
  creatures?: readonly EnemyType[];
  /** ES-25B: who comes home this time. */
  homecoming?: readonly Homecomer[];
  dailyResult?: { best: number; tries: number; improved: boolean } | null;
  echoSector?: number | null;
  expedition?: ExpeditionState | null;
  /** ES-23C: bosses brought down in expeditions, this one included. */
  trophies?: number;
  summit?: SummitState | null;
  summitRecord?: SummitRecord | null;
  /** Time played, without pauses. */
  summitMs?: number;
  realm?: RealmRun | null;
  realmRecord?: RealmRecord | null;
}

const AFFINITIES: Readonly<Record<string, Readonly<Record<"es" | "en", string>>>> = {
  solar: { es: "Solar", en: "Solar" }, hydro: { es: "Agua", en: "Water" }, wind: { es: "Viento", en: "Wind" },
  thermal: { es: "Calor", en: "Heat" }, magnetic: { es: "Magnetismo", en: "Magnetism" }, nuclear: { es: "Nuclear", en: "Nuclear" },
  kinetic: { es: "Movimiento", en: "Motion" }, hydrogen: { es: "Hidrógeno", en: "Hydrogen" },
  quantum: { es: "Cuántica", en: "Quantum" }, gaia: { es: "GAIA", en: "GAIA" },
};
const ROUTE_BOSSES: Readonly<Record<string, Readonly<Record<"es" | "en", string>>>> = {
  ASTERIA: { es: "al Arconte del Umbral", en: "the Threshold Archon" },
  FERRUM: { es: "a la Fundición Omega", en: "the Omega Foundry" },
  PYRA: { es: "a Solfernax", en: "Solfernax" },
};
const clock = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

type Fact = readonly [value: string, label: string];
const Facts: React.FC<{ items: readonly Fact[] }> = ({ items }) => (
  <dl className="orbi-end-facts">{items.map(([value, label]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
);

/** ES-20B: the end of a run, told by its own picture instead of by tables. */
export const ResultScreen: React.FC<ResultScreenProps> = ({
  presentationMode, victory, score, highScore, scoreAttackBestScore, waveReached, maxSwarmSize, enemiesDestroyed,
  nanoCreditsGained, bestInfiniteSector = 0, bestInfiniteWave = 0, infiniteMinibossesDefeated = 0,
  infiniteBossRematchesDefeated = 0, onRestart, onExitToMenu,
  activeRunUpgrades, strongestAffinity, formationMostUsed, bestOrbiType, bossResult, wasRerollUsed = false,
  runDuration = 0, followersRemaining = 0, bossDamageDealt = 0, shieldNodesDestroyed = 0, damageTaken = 0,
  phaseReached = 1, firstVictoryUnlocked = false,
  shareRun = null, homecoming = [], dailyResult = null, findings = [], creatures = [], echoSector = null, expedition = null, trophies = 0, summit = null, summitRecord = null, summitMs = 0, realm = null, realmRecord = null,
}) => {
  const { language, t } = useGameTranslation();
  const es = language === "es";
  const isScoreAttack = presentationMode === "SCORE_ATTACK";
  const scoreAttackDurationSeconds = SCORE_ATTACK_DURATION_MS / 1000;
  const scoreAttackDisplayRecord = Math.max(scoreAttackBestScore, score);

  const choices = (
    <div className="orbi-end-ways">
      {/* BUTTON PATHWAYS */}
      <button type="button" autoFocus className="orbi-end-again" onClick={() => { playClickSound(); onRestart(); }}>
        <RotateCcw size={20} aria-hidden="true" />{isScoreAttack ? (es ? "Otro intento" : "Another try") : (es ? "Jugar de nuevo" : "Play again")}
      </button>
      <button type="button" className="orbi-end-home" onClick={() => { playClickSound(); onExitToMenu(); }}>
        <Home size={18} aria-hidden="true" />{es ? "Menú" : "Menu"}
      </button>
    </div>
  );

  if (isScoreAttack) {
    return (
      <div className="orbi-end" data-won="true" role="dialog" aria-modal="true" aria-labelledby="score-attack-result-title">
        <div className="orbi-end-single" data-score-attack-result="true">
          <h2 id="score-attack-result-title">{victory
            ? (es ? "¡Tiempo!" : "Time!") : (es ? "Se cortó antes de tiempo" : "Cut short")}</h2>
          <p>{es ? `Score Attack de ${scoreAttackDurationSeconds} segundos` : `${scoreAttackDurationSeconds}-second Score Attack`}</p>
          <strong className="orbi-end-score">{formatNumber(score)}</strong>
          <p className="orbi-end-record">{score >= scoreAttackDisplayRecord && score > 0
            ? (es ? "Es tu mejor marca de Score Attack" : "Your best Score Attack mark")
            : (es ? `Tu mejor marca: ${formatNumber(scoreAttackDisplayRecord)}` : `Your best mark: ${formatNumber(scoreAttackDisplayRecord)}`)}</p>
          <Facts items={[
            [formatNumber(maxSwarmSize), es ? "ORBI a la vez" : "ORBI at once"],
            [formatNumber(enemiesDestroyed), es ? "enemigos vencidos" : "foes defeated"],
          ]} />
          <p className="orbi-end-small">{es
            ? "Esta marca se guarda aparte: no cambia tus récords de Campaña."
            : "Kept in its dedicated Score Attack record: your Campaign records do not change."}</p>
          {choices}
        </div>
      </div>
    );
  }

  const isRecord = score > 0 && score >= highScore;
  const formation = formationMostUsed && formationMostUsed !== "none"
    ? t(`formations.${formationMostUsed.toUpperCase()}.name`) : "";
  const affinity = strongestAffinity ? AFFINITIES[strongestAffinity]?.[language] : undefined;
  const upgrades = Object.entries(activeRunUpgrades ?? {});
  const metBoss = victory || Boolean(bossResult && !/NOT/.test(bossResult));

  return (
    <div className="orbi-end" data-won={victory} role="dialog" aria-modal="true" aria-labelledby="run-result-title">
      <div className="orbi-end-stage" data-run-result="true">
        <div className="orbi-end-words">
          {realm ? <RealmHeading run={realm} won={victory} record={realmRecord} ms={summitMs} language={language} />
            : summit ? <SummitHeading summit={summit} record={summitRecord} ms={summitMs} language={language} />
            : expedition ? <ExpeditionHeading expedition={expedition} trophies={trophies} day={dailyResult !== null} language={language} /> : victory ? (
            <header>
              <h2 id="run-result-title">{es ? "El universo vuelve a brillar" : "The universe shines again"}</h2>
              <p>{shareRun && ROUTE_BOSSES[shareRun.worldName]
                ? (es ? `Venciste ${ROUTE_BOSSES[shareRun.worldName].es} y ${shareRun.worldName} vuelve a tener luz.`
                  : `You beat ${ROUTE_BOSSES[shareRun.worldName].en}, and ${shareRun.worldName} has its light back.`)
                : firstVictoryUnlocked ? (es ? "Tu primera victoria sobre el Devorador. El viaje Infinito está abierto." : "Your first victory over the Devourer. The Infinite voyage is open.")
                : (es ? "El Devorador Blackout cayó. Las estrellas te lo deben." : "The Blackout Devourer has fallen. The stars owe you one.")}</p>
            </header>
          ) : (
            <header>
              <h2 id="run-result-title">{es ? "La luz se apagó" : "The light went out"}</h2>
              <p>{es ? `Llegaste al sector ${waveReached}. Lo que descubriste sigue contigo.` : `You reached sector ${waveReached}. What you discovered stays with you.`}</p>
            </header>
          )}
          <div>
            <strong className="orbi-end-score">{formatNumber(score)}</strong>
            <p className="orbi-end-record" data-new={isRecord}>{isRecord ? (es ? "Nuevo récord" : "New record")
              : (es ? `Tu récord: ${formatNumber(highScore)}` : `Your record: ${formatNumber(highScore)}`)}</p>
          </div>
          <Facts items={[
            realm ? [`${victory ? REALMS[realm.id].steps : realmSteps(realm)}/${REALMS[realm.id].steps}`, REALMS[realm.id].unit[language]]
              : summit ? [`${summit.beaten}/${summit.duels.length}`, es ? "jefes" : "bosses"] : [String(waveReached), "sector"],
            [formatNumber(maxSwarmSize), es ? "ORBI a la vez" : "ORBI at once"],
            [formatNumber(enemiesDestroyed), es ? "vencidos" : "defeated"],
            [`+${formatNumber(nanoCreditsGained)}`, es ? "créditos" : "credits"],
          ]} />
          {shareRun?.universe && <UniverseMark name={shareRun.universe.name} code={shareRun.universe.code} language={language} />}
          {choices}
        </div>
        {shareRun && (
          <RunStoryPanel run={shareRun} findings={findings} creatures={creatures} daily={dailyResult} homecoming={homecoming} echoSector={echoSector} language={language} />
        )}

        {/* STATISTICS BOARD */}
        <details className="orbi-end-more">
          <summary>{es ? "Más de esta partida" : "More about this run"}</summary>
          {upgrades.length > 0 && (
            <section>
              <h3>{es ? "Tus mejoras" : "Your upgrades"}</h3>
              <ul className="orbi-end-relics">{upgrades.map(([id, stacks]) =>
                <RelicBadge key={id} id={id} stacks={stacks} />)}</ul>
            </section>
          )}
          <section>
            <h3>{es ? "Tu enjambre" : "Your swarm"}</h3>
            <Facts items={[
              [clock(runDuration), es ? "de vuelo" : "in flight"],
              ...(affinity ? [[affinity, es ? "energía más fuerte" : "strongest energy"]] as Fact[] : []),
              ...(formation ? [[formation, es ? "formación favorita" : "favourite formation"]] as Fact[] : []),
              [(bestOrbiType ?? "STAGE 1").replace(/\D+/g, ""), es ? "mejor etapa de un ORBI" : "best stage of an ORBI"],
              [String(followersRemaining), es ? "ORBI al terminar" : "ORBI at the end"],
              [wasRerollUsed ? (es ? "Sí" : "Yes") : "No", es ? "cambiaste mejoras ofrecidas" : "rerolled an upgrade"],
            ]} />
          </section>
          {metBoss && (
            <section>
              <h3>{es ? "Contra el jefe" : "Against the boss"}</h3>
              <Facts items={[
                [victory || bossResult === "DEFEATED" ? (es ? "Vencido" : "Defeated") : (es ? "Resistió" : "It held"), es ? "resultado" : "outcome"],
                [String(phaseReached || 1), es ? "fase alcanzada" : "phase reached"],
                [formatNumber(Math.floor(bossDamageDealt)), es ? "daño hecho" : "damage dealt"],
                [formatNumber(Math.floor(damageTaken)), es ? "daño recibido" : "damage taken"],
                [String(shieldNodesDestroyed), es ? "nodos destruidos" : "nodes destroyed"],
              ]} />
            </section>
          )}
          {bestInfiniteSector >= 11 && (
            <section>
              <h3>{es ? "Tu viaje Infinito" : "Your Infinite voyage"}</h3>
              <Facts items={[
                [String(bestInfiniteSector), es ? "mejor sector" : "best sector"],
                [String(bestInfiniteWave), es ? "mejor oleada" : "best wave"],
                [String(infiniteMinibossesDefeated), es ? "guardianes vencidos" : "wardens defeated"],
                [String(infiniteBossRematchesDefeated), es ? "revanchas ganadas" : "rematches won"],
              ]} />
            </section>
          )}
          <p className="orbi-end-small">{es
            ? "Se conservan tus créditos, récords, Bitácora y lo que sabes de cada jefe. Las mejoras y los ORBI de esta partida se quedan aquí."
            : "Your credits, records, Logbook and boss knowledge are kept. The upgrades and ORBI of this run stay here."}</p>
        </details>
      </div>
    </div>
  );
};
export default ResultScreen;
