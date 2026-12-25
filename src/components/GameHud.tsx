import { PlayMark, playLabel, type PlayView } from "./PlayMark";
import React from "react";
import { EnergyStatus3D } from "./presentation/EnergyPortrait";
import { Shield, Award, Users, Volume2, VolumeX, Pause, Play, Zap, Music2, Maximize2, Minimize2, Target, Package, X, Orbit, ChevronsRight } from "lucide-react";
import { useGameTranslation, formatNumber } from "../i18n";
import { getCampaignObjective } from "../game/campaignGuide";
import type { ResonanceTier } from "../game/combatResonance";
import type { projectConvergence } from "../game/orbiConvergence";
import type { ScoreAttackLiveEngineStartMode } from "../game/scoreAttackLiveEngineLifecycle";
import { SCORE_ATTACK_DURATION_MS } from "../game/scoreAttackTimeboxProjection";
import { projectShieldThreat } from "../game/shieldThreatPresentation";

interface GameHudProps {
  presentationMode: ScoreAttackLiveEngineStartMode;
  score: number;
  shield: number;
  shieldMax: number;
  swarmSize: number;
  currentWave: number;
  /** What to call this place when it is not a sector, such as a duel of the Summit. */
  placeName?: string;
  /** Who waits there, when it is not what the sector says. */
  placeTitle?: string;
  /** What to do there, when the campaign does not say it. */
  placeGoal?: string;
  waveName: string;
  isWaveBreak: boolean;
  waveBreakTimeLeft: number; // in seconds
  audioMuted: boolean;
  musicEnabled: boolean;
  onToggleMusic: () => void;
  isPaused: boolean;
  nanoCredits: number;
  combatChain: number;
  combatResonance: number;
  combatResonanceTier: ResonanceTier;
  combatScoreMultiplier: number;
  combatOverdriveActive: boolean;
  combatOverdriveCanActivate: boolean;
  combatOverdriveActionEnabled: boolean;
  combatOverdriveRemainingMs: number;
  combatOverdriveReentryLocked: boolean;
  combatOverdriveReentryRemainingMs: number;
  onActivateOverdrive: () => void;
  dashActive: boolean;
  dashCanActivate: boolean;
  dashCooldownRemainingMs: number;
  onActivateDash: () => void;
  convergence: ReturnType<typeof projectConvergence>;
  onActivateConvergence: () => void;
  /** ES-26B: the learned play, once there is one. */
  play?: PlayView;
  onPlay?: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  immersive?: boolean;
  webImmersive?: boolean;
  webFullscreen?: boolean;
  webFullscreenAvailable?: boolean;
  onToggleWebFullscreen?: () => void;
  mobilePanel?: "closed" | "estado" | "tactica" | "equipo";
  onMobilePanelChange?: (panel: "closed" | "estado" | "tactica" | "equipo") => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  presentationMode,
  score,
  shield,
  shieldMax,
  swarmSize,
  currentWave, placeName = `Sector ${currentWave}`, placeTitle, placeGoal,
  waveName,
  isWaveBreak,
  waveBreakTimeLeft,
  audioMuted,
  musicEnabled,
  onToggleMusic,
  isPaused,
  nanoCredits,
  combatChain,
  combatResonance,
  combatResonanceTier,
  combatScoreMultiplier,
  combatOverdriveActive,
  combatOverdriveCanActivate,
  combatOverdriveActionEnabled,
  combatOverdriveRemainingMs,
  combatOverdriveReentryLocked,
  combatOverdriveReentryRemainingMs,
  onActivateOverdrive,
  dashActive,
  dashCanActivate,
  dashCooldownRemainingMs,
  onActivateDash,
  convergence,
  onActivateConvergence,
  play,
  onPlay,
  onTogglePause,
  onToggleMute,
  immersive = false,
  webImmersive = false,
  webFullscreen = false,
  webFullscreenAvailable = false,
  onToggleWebFullscreen,
  mobilePanel = "closed",
  onMobilePanelChange
}) => {
  const { language, t } = useGameTranslation();
  const scoreAttackActive = presentationMode === "SCORE_ATTACK";
  const scoreAttackDurationSeconds = SCORE_ATTACK_DURATION_MS / 1000;
  const campaignObjective = scoreAttackActive
    ? null
    : getCampaignObjective(currentWave, language);
  const activeObjective = scoreAttackActive
    ? (language === "es" ? "MAXIMIZA LA PUNTUACIÓN" : "MAXIMIZE SCORE")
    : placeGoal ?? campaignObjective;

  // One four-stage palette shared by compact HUD, immersive HUD and Status.
  const shieldThreat = projectShieldThreat(shield, shieldMax);
  const shieldPercent = shieldThreat.percent;
  const shieldFillStyle = {
    width: `${shieldPercent}%`,
    background: shieldThreat.fill,
    boxShadow: `0 0 10px ${shieldThreat.glow}`,
  };

  // Population Milestones helper
  const getMilestoneClass = (size: number) => {
    if (size >= 100) return "text-fuchsia-400 border-fuchsia-500/50 bg-fuchsia-950/30";
    if (size >= 75) return "text-pink-400 border-pink-500/50 bg-pink-950/30";
    if (size >= 50) return "text-violet-400 border-violet-500/50 bg-violet-950/30";
    if (size >= 25) return "text-cyan-400 border-cyan-500/50 bg-cyan-950/30";
    if (size >= 10) return "text-amber-400 border-amber-500/50 bg-amber-950/30";
    return "text-slate-400 border-slate-800 bg-slate-900/40";
  };

  const getResonanceTone = () => {
    switch (combatResonanceTier) {
      case "OVERDRIVE_READY":
        return "border-amber-400/70 text-amber-300 bg-amber-950/40";
      case "SURGING":
        return "border-fuchsia-400/60 text-fuchsia-300 bg-fuchsia-950/35";
      case "HARMONIC":
        return "border-violet-400/55 text-violet-300 bg-violet-950/30";
      case "SYNCED":
        return "border-cyan-400/50 text-cyan-300 bg-cyan-950/30";
      default:
        return "border-slate-700 text-slate-400 bg-slate-900/40";
    }
  };

  const getResonanceFill = () => {
    switch (combatResonanceTier) {
      case "OVERDRIVE_READY":
        return "bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.75)]";
      case "SURGING":
        return "bg-fuchsia-400 shadow-[0_0_7px_rgba(232,121,249,0.6)]";
      case "HARMONIC":
        return "bg-violet-400 shadow-[0_0_7px_rgba(167,139,250,0.55)]";
      default:
        return "bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.5)]";
    }
  };

  const resonanceTierLabel = combatResonanceTier.replaceAll("_", " ");
  const resonanceAriaLabel = language === "es"
    ? `Cadena ${combatChain}, resonancia ${Math.round(combatResonance)} por ciento, ${resonanceTierLabel}, multiplicador ${combatScoreMultiplier.toFixed(2)}`
    : `Chain ${combatChain}, resonance ${Math.round(combatResonance)} percent, ${resonanceTierLabel}, multiplier ${combatScoreMultiplier.toFixed(2)}`;

  const overdriveSeconds = Math.max(
    0,
    Math.ceil(
      (combatOverdriveActive
        ? combatOverdriveRemainingMs
        : combatOverdriveReentryRemainingMs) / 1000,
    ),
  );
  const overdriveStatus = combatOverdriveActive
    ? `${language === "es" ? "ACTIVO" : "ACTIVE"} ${overdriveSeconds}s`
    : combatOverdriveReentryLocked
      ? `${language === "es" ? "RECARGA" : "RECHARGING"} ${overdriveSeconds}s`
      : combatOverdriveCanActivate
        ? (language === "es" ? "LISTO" : "READY")
        : (language === "es" ? "CARGANDO" : "CHARGE");
  // The lightning action is the existing Overdrive, NOT a dash or shield.
  // It consumes combat resonance; +20% player damage for 8s, then 4s reentry.
  const overdriveAriaLabel = language === "es"
    ? `ORBI Overdrive: ${overdriveStatus}. Aumenta el daño un 20% durante 8 segundos. Consume resonancia; espera 4 segundos para reactivar. Tecla O.`
    : `ORBI Overdrive: ${overdriveStatus}. Boosts damage by 20% for 8 seconds. Consumes resonance; 4-second reentry lock. O key.`;

  const dashSeconds = Math.max(0, Math.ceil(dashCooldownRemainingMs / 1000));
  const dashStatus = dashActive
    ? (language === "es" ? "IMPULSO" : "BOOST")
    // Paused it cannot be used, but charged it is.
    : !dashCanActivate && dashSeconds > 0
      ? (language === "es" ? `RECARGA ${dashSeconds}s` : `RECHARGE ${dashSeconds}s`)
      : (language === "es" ? "LISTO" : "READY");
  const dashAriaLabel = language === "es"
    ? `Dash de propulsión: ${dashStatus}. Desplazamiento rápido sin invulnerabilidad. Tecla E, usa la dirección actual o la última.`
    : `Propulsion dash: ${dashStatus}. Fast movement without invulnerability. E key, current or last direction.`;

  const convergenceStatus = convergence.channeling
    ? (language === "es" ? "CANALIZANDO" : "CHANNELING")
    : convergence.usedThisWave
      ? (language === "es" ? "USADO" : "USED")
      : convergence.cooldownRemainingMs > 0
        ? `${Math.ceil(convergence.cooldownRemainingMs / 1000)}s`
        : convergence.canActivate ? (language === "es" ? "LISTO" : "READY")
          : (language === "es" ? "BLOQUEADO" : "LOCKED");
  const convergenceAria = language === "es"
    ? `Convergencia ORBI: ${convergenceStatus}. Requiere 8 ORBI y 100% de resonancia. Una vez por oleada, recarga 60 segundos. Tecla Q.`
    : `ORBI Convergence: ${convergenceStatus}. Requires 8 ORBIs and 100% resonance. Once per wave, 60-second recharge. Q key.`;

  // Localized wave details lookup helper
  const getLocalizedWaveDetails = () => {
    if (placeTitle) return placeTitle;
    const waveKey = String(currentWave);
    const localizedName = t(`waves.${waveKey}.name`);
    if (localizedName && localizedName !== `waves.${waveKey}.name`) {
      return localizedName;
    }
    return waveName; // fallback
  };

  return (
    <div className="orbi-game-hud w-full bg-slate-950/85 border border-slate-900 rounded-lg py-1 px-3.5 shadow-md backdrop-blur-md select-none text-white font-mono text-[11px] shrink-0" data-mobile-status-open={mobilePanel !== "closed"}>
      {immersive && (
        <div className="orbi-immersive-essential" data-testid="orbi-immersive-essential">
          <div className="orbi-immersive-vitals" aria-label={language === "es" ? "Estado básico de combate" : "Combat essentials"}>
            <Shield size={13} aria-hidden="true" />
            <div className="orbi-immersive-shield-bar" role="progressbar"
              aria-label={language === "es" ? "Escudo" : "Shield"}
              aria-valuemin={0} aria-valuemax={100}
              aria-valuenow={Math.round(Math.max(0, Math.min(100, shieldPercent)))}>
              <span data-shield-band={shieldThreat.band} style={shieldFillStyle} />
            </div>
            <span style={{ color: shieldThreat.text }}>{Math.round(shieldPercent)}%</span>
            <strong>{isWaveBreak ? `${language === "es" ? "Empieza en" : "Starts in"} ${waveBreakTimeLeft}s` : scoreAttackActive ? "Score Attack" : placeName}</strong>
          </div>
          <div className="orbi-immersive-actions">
            <button type="button" className="orbi-immersive-action orbi-skill orbi-overdrive-action"
              style={{ "--ready": combatOverdriveCanActivate || combatOverdriveActive ? "100%" : `${Math.max(0, Math.min(100, combatResonance))}%`, "--tone": "#ff9d5c" } as React.CSSProperties}
              data-testid="orbi-overdrive-action"
              onClick={onActivateOverdrive} disabled={!combatOverdriveActionEnabled}
              aria-label={overdriveAriaLabel} title={overdriveAriaLabel}>
              <Zap size={16} aria-hidden="true" />
              <span aria-hidden="true">Overdrive</span><kbd aria-hidden="true">O</kbd>
            </button>
            <button type="button" className="orbi-immersive-action orbi-skill orbi-dash-action"
              style={{ "--ready": dashCanActivate ? "100%" : `${Math.max(0, 100 - dashCooldownRemainingMs / 180)}%`, "--tone": "#67e8f9" } as React.CSSProperties}
              data-testid="orbi-dash-action"
              onClick={onActivateDash} disabled={!dashCanActivate}
              aria-label={dashAriaLabel} title={dashAriaLabel}>
              <ChevronsRight size={18} aria-hidden="true" />
              <span aria-hidden="true">Dash</span><kbd aria-hidden="true">E</kbd>
            </button>
            <button type="button" className="orbi-immersive-action orbi-skill orbi-convergence-action"
              style={{ "--ready": convergence.canActivate ? "100%" : "0%", "--tone": "#a5b4fc" } as React.CSSProperties}
              data-testid="orbi-convergence-action"
              onClick={onActivateConvergence} disabled={!convergence.canActivate}
              aria-label={convergenceAria} title={convergenceAria}>
              <Orbit size={17} aria-hidden="true" />
              <span aria-hidden="true">{language === "es" ? "Convergencia" : "Convergence"}</span><kbd aria-hidden="true">Q</kbd>
            </button>
            {play?.known && onPlay && (
              <button type="button" className="orbi-immersive-action orbi-skill orbi-play-action"
                style={{ "--ready": play.ready || play.step >= 0 ? "100%" : "0%", "--tone": "#ffd166" } as React.CSSProperties}
                data-testid="orbi-play-action" onClick={() => onPlay()} disabled={!play.ready}
                aria-label={playLabel(play, language)} title={playLabel(play, language)}>
                <PlayMark step={play.step} />
                <span aria-hidden="true">{language === "es" ? "Jugada" : "Combo"}</span><kbd aria-hidden="true">C</kbd>
              </button>
            )}
            <button type="button" className="orbi-immersive-action orbi-immersive-music"
              data-testid="orbi-immersive-music-toggle"
              onClick={onToggleMusic} aria-pressed={musicEnabled}
              aria-label={language === "es" ? (musicEnabled ? "Apagar música" : "Activar música") : (musicEnabled ? "Turn music off" : "Turn music on")}>
              {musicEnabled ? <Music2 size={17} aria-hidden="true"/> : <VolumeX size={17} aria-hidden="true"/>}
            </button>
            <button type="button" className="orbi-immersive-action"
              aria-label={isPaused ? "Reanudar" : "Pausar"}
              aria-pressed={isPaused} onClick={onTogglePause}>
              {isPaused ? <Play size={16} /> : <Pause size={16} />}
            </button>
            {webImmersive && onToggleWebFullscreen && (
              <button type="button" className="orbi-immersive-action"
                data-testid="orbi-web-fullscreen"
                aria-label={webFullscreen
                  ? (language === "es" ? "Salir de pantalla completa" : "Exit fullscreen")
                  : (language === "es" ? "Pantalla completa" : "Fullscreen")}
                title={webFullscreen ? "Salir de pantalla completa (Esc)" : "Pantalla completa"}
                aria-pressed={webFullscreen}
                disabled={!webFullscreenAvailable}
                onClick={onToggleWebFullscreen}>
                {webFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              </button>
            )}
            <button type="button" data-testid="orbi-estado-button"
              className="orbi-immersive-action orbi-immersive-estado"
              aria-expanded={mobilePanel !== "closed"}
              aria-controls="orbi-mobile-status-panel"
              onClick={() => onMobilePanelChange?.(mobilePanel === "closed" ? "estado" : "closed")}>
              {language === "es" ? "Estado" : "Status"}
            </button>
          </div>
        </div>
      )}
      {immersive && mobilePanel !== "closed" && (
        <>
          <button type="button" className="orbi-immersive-backdrop"
            aria-label={language === "es" ? "Cerrar Estado" : "Close status"}
            onClick={() => onMobilePanelChange?.("closed")} />
          <aside className="orbi-premium-pause-emblem" aria-hidden="true">
            <strong>{language === "es" ? "Pausa" : "Paused"}</strong>
          </aside>
          <div className="orbi-immersive-panel-heading" id="orbi-mobile-status-panel"
            role="dialog" aria-label={language === "es" ? "Panel de Estado" : "Status panel"}
            aria-describedby="orbi-mobile-pause-caption">
            <p id="orbi-mobile-pause-caption" className="orbi-premium-panel-paused">
              <Pause size={12} aria-hidden="true" /> {language === "es" ? "Partida en pausa" : "Run paused"}
            </p>
            <div className="orbi-immersive-panel-tabs" role="group" aria-label="Paneles">
              {(["estado", "tactica", "equipo"] as const).map(panel => (
                <button key={panel} type="button" aria-pressed={mobilePanel === panel}
                  onClick={() => onMobilePanelChange?.(panel)}>
                  {panel === "estado" ? <Shield size={15} aria-hidden="true" />
                    : panel === "tactica" ? <Target size={15} aria-hidden="true" />
                    : <Package size={15} aria-hidden="true" />}
                  {panel === "estado" ? (language === "es" ? "Estado" : "Status")
                    : panel === "tactica" ? (language === "es" ? "Táctica" : "Tactics")
                    : (language === "es" ? "Equipo" : "Team")}
                </button>
              ))}
              <button type="button" aria-label={language === "es" ? "Cerrar panel" : "Close panel"}
                onClick={() => onMobilePanelChange?.("closed")}><X size={18} aria-hidden="true"/></button>
            </div>
          </div>
        </>
      )}
      <div className="orbi-hud-detail-grid" data-mobile-panel={mobilePanel}>
      {immersive && mobilePanel === "estado" && (
        <section className="orbi-premium-status" aria-label={language === "es" ? "Informe táctico de la partida" : "Live run tactical report"}>
          {/* ES-20B: ENERGY in person, and how the run is going in plain words. */}
          <div className="orbi-status-hero">
            <EnergyStatus3D language={language}/>
            <div>
              <h3>{language === "es" ? "Escudo de ENERGY" : "ENERGY's shield"}</h3>
              <strong className="orbi-status-shield" data-shield-band={shieldThreat.band} style={{ color: shieldThreat.text }}>{Math.round(shieldPercent)}%</strong>
              <div className="orbi-premium-status-meter" role="progressbar" aria-label={t("hud.shield")}
                aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.max(0,Math.min(100,shieldPercent)))}>
                <span data-shield-band={shieldThreat.band} style={shieldFillStyle}/>
              </div>
              <h3>{scoreAttackActive ? "Score Attack" : placeName}</h3>
              <strong>{getLocalizedWaveDetails()}</strong>
              <p>{activeObjective || (language === "es" ? "Supera la oleada" : "Clear the wave")}</p>
            </div>
          </div>
          <div className="orbi-premium-status-counters">
            <article><strong>{swarmSize}</strong><span>{language === "es" ? "ORBI contigo" : "ORBI with you"}</span></article>
            <article><strong>{formatNumber(score)}</strong><span>{language === "es" ? "puntos" : "points"}</span></article>
            <article><strong>{formatNumber(nanoCredits)}</strong><span>{language === "es" ? "créditos" : "credits"}</span></article>
          </div>
          <div className="orbi-ux11d-ability-deck" aria-label={language === "es" ? "Habilidades" : "Abilities"}>
            <article style={{ "--ready": `${Math.max(0, Math.min(100, combatResonance))}%`, "--tone": "#ffd166" } as React.CSSProperties}>
              <i aria-hidden="true"><Target size={20}/></i>
              <strong>{language === "es" ? "Resonancia" : "Resonance"} <em>{Math.round(combatResonance)}%</em></strong>
              <p>{language === "es"
                ? `Sube al golpear sin parar. Llevas una cadena de ${combatChain}: tus puntos valen ×${combatScoreMultiplier.toFixed(2)}.`
                : `Rises while you keep hitting. Your chain is ${combatChain}: points count ×${combatScoreMultiplier.toFixed(2)}.`}</p>
            </article>
            <article style={{ "--ready": combatOverdriveCanActivate || combatOverdriveActive ? "100%" : `${Math.max(0, Math.min(100, combatResonance))}%`, "--tone": "#ff9d5c" } as React.CSSProperties}>
              <i aria-hidden="true"><Zap size={20}/></i>
              <strong>Overdrive <kbd>O</kbd> <em>{overdriveStatus.toLowerCase()}</em></strong>
              <p>{language === "es"
                ? "+20% de daño durante 8 s. Gasta resonancia y después descansa: bloqueo de 4 s. Los círculos de Overdrive no añaden escudos."
                : "+20% damage for 8 s. Spends resonance, then rests for 4 s. Overdrive circles do not add shields."}</p>
            </article>
            <article style={{ "--ready": dashCanActivate ? "100%" : `${Math.max(0, 100 - dashCooldownRemainingMs / 180)}%`, "--tone": "#67e8f9" } as React.CSSProperties}>
              <i aria-hidden="true"><ChevronsRight size={22}/></i>
              <strong>Dash <kbd>E</kbd> <em>{dashStatus.toLowerCase()}</em></strong>
              <p>{language === "es"
                ? "Un impulso hacia donde vas, que empuja lo que toca. Se recarga en 18 s y no te hace invulnerable."
                : "A burst towards where you are heading that shoves what it touches. Recharges in 18 s; you can still be hurt."}</p>
            </article>
            <article style={{ "--ready": convergence.canActivate ? "100%" : "0%", "--tone": "#a5b4fc" } as React.CSSProperties}>
              <i aria-hidden="true"><Orbit size={20}/></i>
              <strong>{language === "es" ? "Convergencia" : "Convergence"} <kbd>Q</kbd> <em>{convergenceStatus.toLowerCase()}</em></strong>
              <p>{language === "es"
                ? "Un rayo de todo el enjambre. Pide 8 ORBI y 100% de resonancia, una vez por oleada, y no se mezcla con Overdrive."
                : "One beam from the whole swarm. Needs 8 ORBI and 100% resonance, once per wave, and does not mix with Overdrive."}</p>
            </article>
          </div>
        </section>
      )}
      {/* 1. HEALTH SHIELD BAR */}
      <div className="orbi-hud-shield flex items-center gap-2 max-w-[220px]">
        <span className="flex items-center gap-1 text-slate-400 font-bold shrink-0 uppercase">
          <Shield size={11} className="text-cyan-400" />
          {t("hud.shield")}
        </span>
        <div
          className="w-20 bg-slate-900 rounded h-1.5 overflow-hidden border border-slate-850 shrink-0"
          role="progressbar"
          aria-label={language === "es" ? "Integridad del escudo" : "Shield integrity"}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(Math.max(0, Math.min(100, shieldPercent)))}
          aria-valuetext={`${Math.round(Math.max(0, Math.min(100, shieldPercent)))}%`}
        >
          <div
            className="h-full rounded transition-all duration-150"
            data-shield-band={shieldThreat.band}
            style={shieldFillStyle}
          />
        </div>
        <span className="shrink-0 text-[10px] font-bold" style={{color:shieldThreat.text}}>{Math.round(shieldPercent)}%</span>
      </div>

      {/* 2. WAVE LEVEL / BREAK */}
      <div className="orbi-hud-wave flex items-center gap-1.5 bg-slate-900/60 border border-slate-800 px-2 py-0.5 rounded text-xs font-bold font-mono">
        {scoreAttackActive ? (
          <span className="text-cyan-300 uppercase">
            SCORE ATTACK · {scoreAttackDurationSeconds}S TIMEBOX
          </span>
        ) : isWaveBreak ? (
          <span className="text-cyan-400 animate-pulse uppercase">
            {t("hud.preparation").substring(0, 4)}: {waveBreakTimeLeft}s
          </span>
        ) : (
          <span className="text-amber-500 uppercase">
            {placeName} · <span className="text-slate-300 font-medium">{getLocalizedWaveDetails()}</span>
          </span>
        )}
      </div>

      {activeObjective && (
        <div className="orbi-hud-objective flex items-center gap-2 min-w-0">
          <span className="text-[8px] uppercase tracking-[0.15em] text-cyan-400/80 font-bold shrink-0">
            {language === "es" ? "OBJETIVO" : "OBJECTIVE"}
          </span>
          <span className="text-[9px] text-slate-400 truncate">
            {activeObjective}
          </span>
        </div>
      )}

      {/* 3. SWARM POPULATION */}
      <div className="orbi-hud-swarm flex items-center gap-2">
        <Users size={11} className="text-emerald-400" />
        <span className="text-slate-400 font-bold uppercase">{t("hud.swarm")}:</span>
        <span className={`px-1.5 py-0.1 rounded text-[10px] font-bold ${getMilestoneClass(swarmSize)}`}>
          {swarmSize}
        </span>
      </div>

      {/* 4. SCORE, CREDITS & COMBAT RESONANCE */}
      <div className="orbi-hud-score flex items-center gap-2 font-mono flex-wrap">
        <div className="flex items-center gap-1.5">
          <Award size={11} className="text-amber-400" />
          <span className="text-slate-400 uppercase">{t("hud.score")}:</span>
          <span className="text-white font-bold">{formatNumber(score)}</span>
        </div>
        <div className="flex items-center gap-1.5 font-bold text-amber-400">
          <span>$</span>
          <span>{formatNumber(nanoCredits)}</span>
        </div>
        <div
          className={`flex items-center gap-1.5 rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase ${getResonanceTone()}`}
          aria-label={resonanceAriaLabel}
          title={resonanceAriaLabel}
        >
          <span>{language === "es" ? "CAD" : "CHAIN"} {combatChain}</span>
          <div className="h-1 w-10 overflow-hidden rounded-full bg-slate-950/80" aria-hidden="true">
            <div
              className={`h-full rounded-full transition-[width] duration-150 ${getResonanceFill()}`}
              style={{ width: `${Math.max(0, Math.min(100, combatResonance))}%` }}
            />
          </div>
          <span>{Math.round(combatResonance)}%</span>
          <span>×{combatScoreMultiplier.toFixed(2)}</span>
          {combatResonanceTier === "OVERDRIVE_READY" && (
            <span className="text-amber-200">{language === "es" ? "LISTO" : "READY"}</span>
          )}
        </div>
      </div>

      {/* 5. QUICK CONTROLLER BUTTONS */}
      <div className="orbi-hud-actions flex items-center gap-1">
        <button type="button" data-testid="orbi-convergence-action-desktop"
          onClick={onActivateConvergence} disabled={!convergence.canActivate}
          className="orbi-dash-action-compact orbi-convergence-action-compact"
          aria-label={convergenceAria} title={convergenceAria}
        ><Zap size={12} aria-hidden="true" /><span>Q · {convergenceStatus}</span></button>
        <button type="button" data-testid="orbi-dash-action-desktop"
          onClick={onActivateDash} disabled={!dashCanActivate}
          className="orbi-dash-action-compact"
          aria-label={dashAriaLabel} title={dashAriaLabel}
        ><ChevronsRight size={12} aria-hidden="true" /><span>{dashStatus}</span></button>
        <button
          onClick={onActivateOverdrive}
          disabled={!combatOverdriveActionEnabled}
          className={`flex items-center gap-1 rounded border px-1.5 py-1 text-[8px] font-black uppercase transition ${
            combatOverdriveActive
              ? "border-amber-400/60 bg-amber-950/40 text-amber-300"
              : combatOverdriveReentryLocked
                ? "border-slate-800 bg-slate-950/60 text-slate-600"
                : combatOverdriveCanActivate
                  ? "border-amber-400/70 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 cursor-pointer"
                  : "border-slate-850 bg-slate-950/40 text-slate-600"
          } disabled:cursor-not-allowed`}
          title={overdriveAriaLabel}
          aria-label={overdriveAriaLabel}
          aria-disabled={!combatOverdriveActionEnabled}
        >
          <Zap size={10} />
          <span>{overdriveStatus}</span>
        </button>

        <button
          onClick={onTogglePause}
          className={`p-1.5 rounded cursor-pointer transition ${
            isPaused
              ? "bg-cyan-500 text-black font-bold"
              : "bg-slate-900 border border-slate-850 hover:bg-slate-800 text-slate-300"
          }`}
          title={isPaused ? (language === "es" ? "Reanudar" : "Resume") : (language === "es" ? "Pausar" : "Pause")}
          aria-label={isPaused ? (language === "es" ? "Reanudar simulación" : "Resume simulation") : (language === "es" ? "Pausar simulación" : "Pause simulation")}
          aria-pressed={isPaused}
        >
          {isPaused ? <Play size={10} fill="currentColor" /> : <Pause size={10} />}
        </button>

        <button
          onClick={onToggleMute}
          className={`p-1.5 rounded cursor-pointer transition ${
            audioMuted
              ? "bg-rose-950/60 border border-rose-900 text-rose-400"
              : "bg-slate-900 border border-slate-850 hover:bg-slate-800 text-slate-300"
          }`}
          title={audioMuted ? (language === "es" ? "Activar Audio" : "Unmute Audio") : (language === "es" ? "Silenciar Audio" : "Mute Audio")}
          aria-label={audioMuted ? (language === "es" ? "Activar audio" : "Unmute audio") : (language === "es" ? "Silenciar audio" : "Mute audio")}
          aria-pressed={audioMuted}
        >
          {audioMuted ? <VolumeX size={10} /> : <Volume2 size={10} />}
        </button>
      </div>
      </div>
    </div>
  );
};
export default GameHud;
