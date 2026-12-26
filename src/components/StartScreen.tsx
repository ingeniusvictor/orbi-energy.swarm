import { codeInAddress } from "../game/universe";
import { GAME_EDITION } from "../edition";
import React, { useEffect, useState } from "react";
import { Play, Globe } from "lucide-react";
import { GameStats, QualityPreset } from "../game/types";
import { playClickSound } from "../game/audio";
import { getAdditionalGameModeProfile } from "../game/scoreAttackModeContract";
import { SCORE_ATTACK_DURATION_MS } from "../game/scoreAttackTimeboxProjection";
import { useGameTranslation, formatNumber } from "../i18n";
import { loadNexus, saveNexus, type NexusWay } from "../game/nexus";
import { prewarmNexus } from "../game/nexusArt";
import { WhenSeen } from "./presentation/WhenSeen";
import PremiumBackdrop from "./presentation/PremiumBackdrop";
import CampaignArc from "./CampaignArc";
import RecentRunArchivePanel from "./RecentRunArchivePanel";
import { CommandPage, commandPageOf } from "./command/CommandPage";
import type { GameSettings } from "./command/SettingsPanel";
import { MobileLaunchNavigation, type MobileLaunchLayer, type MobileLaunchSection, type MobileLaunchTab } from "./MobileLaunchNavigation";

const LazyFoton3DHero = React.lazy(
  () => import("./presentation/Foton3DHero"),
);

interface StartScreenProps {
  stats: GameStats;
  onStartGame: () => void;
  onStartScoreAttack: () => void;
  onStartInfinite: () => void;
  onStartExpedition: () => void;
  onStartDaily: () => void;
  onStartSummit: () => void;
  onStartNula: () => void;
  onStartNight: () => void;
  onStartMarea: () => void;
  onStartSimbia: () => void;
  /** ES-30: straight to the universe of a code. */
  onStartUniverse: (code: string) => void;
  onOpenLab: () => void;
  onStartWorldRoute: () => void;
  onStartFerrumRoute: () => void;
  onStartPyraRoute: () => void;
  onResetStats: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onToggleEffects: () => void;
  onChangeSettings: GameSettings["onChange"];
}

/** Whether somebody already came in during this visit. */
let entered = false;

export const StartScreen: React.FC<StartScreenProps> = ({
  stats,
  onStartGame,
  onStartScoreAttack,
  onStartInfinite,
  onStartExpedition,
  onStartDaily,
  onStartSummit,
  onStartNula,
  onStartNight,
  onStartMarea,
  onStartSimbia,
  onStartUniverse,
  onOpenLab,
  onStartWorldRoute,
  onStartFerrumRoute,
  onStartPyraRoute,
  onResetStats,
  onToggleMute,
  onToggleMusic,
  onToggleEffects,
  onChangeSettings,
}) => {
  const { language, setLanguage, t } = useGameTranslation();
  const [activeTab, setActiveTab] = useState<MobileLaunchTab>("MAIN");
  // ES-25C: the cover is seen once; from then on every voyage ends at home.
  const [mobileLayer, setMobileLayer] = useState<MobileLaunchLayer>(() => entered ? "HUB" : "WELCOME");
  const [mobileSection, setMobileSection] = useState<MobileLaunchSection>("PLAY");
  const hasInfiniteRecord = stats.bestInfiniteSector >= 11;
  const scoreAttackProfile = getAdditionalGameModeProfile("SCORE_ATTACK");
  const scoreAttackDurationSeconds = SCORE_ATTACK_DURATION_MS / 1000;

  /** ES-30: somebody sent a link. It is read once, and the address is left clean. */
  const [invited, setInvited] = useState(() => typeof window === "undefined" ? null : codeInAddress(window.location.search));
  useEffect(() => {
    if (!invited) return;
    try { window.history.replaceState(null, "", window.location.pathname); } catch { /* the link stays as it was */ }
  }, []);

  /** Leaves by one of the ways, and the Nexus remembers which one. */
  const flights: Record<NexusWay, () => void> = {
    CAMPAIGN: onStartGame, EXPEDITION: onStartExpedition, DAILY: onStartDaily, SUMMIT: onStartSummit, ASTERIA: onStartWorldRoute,
    FERRUM: onStartFerrumRoute, PYRA: onStartPyraRoute, INFINITE: onStartInfinite, SCORE: onStartScoreAttack,
    NULA: onStartNula, NIGHT: onStartNight, MAREA: onStartMarea, SIMBIA: onStartSimbia,
  };
  const fly = (way: NexusWay) => {
    playClickSound();
    const book = loadNexus();
    if (book.way !== way) saveNexus({ ...book, way });
    flights[way]();
  };

  const clickTab = (tab: MobileLaunchTab) => {
    playClickSound();
    setActiveTab(tab);
  };

  const openMobileMenu = (tab: MobileLaunchTab, section: MobileLaunchSection = "PLAY") => {
    clickTab(tab); setMobileSection(section); setMobileLayer("DETAIL");
  };
  const backMobileMenu = () => {
    playClickSound();
    setMobileLayer(layer => layer === "DETAIL" ? "HUB" : "WELCOME");
  };
  // While the cover is read, home gets ready.
  useEffect(() => { prewarmNexus(); }, []);
  useEffect(() => {
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || mobileLayer === "WELCOME") return;
      event.preventDefault();
      setMobileLayer(layer => layer === "DETAIL" ? "HUB" : "WELCOME");
    };
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [mobileLayer]);

  // ES-20B: records, controls, settings and credits have a scene of their own.
  const page = mobileLayer === "DETAIL" ? commandPageOf(activeTab, mobileSection) : null;
  if (page) {
    return (
      <div className="orbi-premium-entry absolute inset-0 z-50" data-mobile-layer={mobileLayer}
        data-mobile-tab={activeTab} data-mobile-section={mobileSection}>
        <CommandPage page={page} stats={stats} language={language}
          onLanguage={setLanguage} onBack={backMobileMenu} onResetStats={onResetStats}
          settings={{
            stats, audioMuted: stats.audioMuted, musicEnabled: stats.musicEnabled !== false,
            soundEffectsEnabled: stats.soundEffectsEnabled !== false,
            onToggleMute, onToggleMusic, onToggleEffects, onChange: onChangeSettings,
          }} />
      </div>
    );
  }

  return (
    <div className="orbi-premium-entry absolute inset-0 z-50 flex flex-col items-center justify-start xl:justify-center p-4 md:p-6 text-white select-none overflow-y-auto"
      data-mobile-layer={mobileLayer} data-mobile-tab={activeTab} data-mobile-section={mobileSection}>
      <PremiumBackdrop />
      <MobileLaunchNavigation layer={mobileLayer} section={mobileSection} tab={activeTab}
        language={language} onLanguage={setLanguage}
        onEnter={() => { playClickSound(); entered = true; if (invited) openMobileMenu("MAIN", "PLAY"); else setMobileLayer("HUB"); }}
        invited={invited} onUniverse={(code) => { playClickSound(); setInvited(null); onStartUniverse(code); }}
        onBack={backMobileMenu} onOpen={openMobileMenu}
        onPlay={() => fly("CAMPAIGN")}
        onFly={fly} runs={stats.totalRuns} bestSector={stats.bestWave} devourer={stats.bossDefeated || stats.totalVictories > 0}
        onScoreAttack={() => fly("SCORE")}
        onInfinite={() => fly("INFINITE")}
        onExpedition={() => fly("EXPEDITION")}
        onDaily={() => fly("DAILY")}
        onSummit={() => fly("SUMMIT")}
        onRealm={{ NULA: () => fly("NULA"), NIGHT: () => fly("NIGHT"), MAREA: () => fly("MAREA"), SIMBIA: () => fly("SIMBIA") }}
        onLab={() => { playClickSound(); onOpenLab(); }}
        onWorldRoute={() => fly("ASTERIA")}
        onFerrumRoute={() => fly("FERRUM")}
        onPyraRoute={() => fly("PYRA")}
        hasInfiniteRecord={hasInfiniteRecord}
        nanoCredits={stats.totalNanoCredits} purifiedEnergy={stats.totalPurifiedEnergy} />
      {/* GLOWING HEADER */}
      <div className="orbi-start-header relative z-10 text-center mb-5">
        <div className="flex justify-center items-center gap-2 mb-1">
          <span className="orbi-premium-eyebrow px-2.5 py-1 text-[10px] md:text-xs font-mono rounded-full bg-cyan-400/8 text-cyan-200 border border-cyan-300/20 tracking-[0.12em]">
            PUBLIC BETA v0.2.0-beta.1 · {GAME_EDITION}
          </span>
          <span className="text-xs font-mono text-slate-400">© 2026 ORBI ECOSYSTEM</span>
        </div>
        <h1 className="orbi-premium-title text-4xl sm:text-5xl md:text-6xl font-black leading-[0.92] mt-3">
          ORBI ENERGY SWARM
        </h1>
        <p className="text-slate-300/80 text-[10px] md:text-xs font-mono mt-3 uppercase tracking-[0.22em]">
          {t("startScreen.tacticalSlogan")}
        </p>
      </div>

      {/* QUICK FLOATING LANGUAGE CHANGER */}
      <div className="orbi-start-language relative z-10 flex items-center gap-2 mb-4 bg-slate-950/55 px-3 py-1.5 rounded-full border border-cyan-200/10 backdrop-blur-xl shadow-[0_10px_36px_rgba(0,0,0,0.28)]">
        <Globe size={11} className="text-amber-400" />
        <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">{t("general.language")}:</span>
        <button
          onClick={() => { playClickSound(); setLanguage("es"); }}
          className={`px-2 py-0.5 text-[10px] font-mono rounded-full transition ${
            language === "es"
              ? "bg-amber-500 text-black font-bold"
              : "text-slate-400 hover:bg-slate-800/60 hover:text-white"
          }`}
        >
          ESPAÑOL
        </button>
        <span className="text-slate-700">|</span>
        <button
          onClick={() => { playClickSound(); setLanguage("en"); }}
          className={`px-2 py-0.5 text-[10px] font-mono rounded-full transition ${
            language === "en"
              ? "bg-amber-500 text-black font-bold"
              : "text-slate-400 hover:bg-slate-800/60 hover:text-white"
          }`}
        >
          ENGLISH
        </button>
      </div>

      {/* CORE GLASS CARD PANEL */}
      <div className="orbi-premium-panel orbi-start-deck relative z-10 w-full max-w-[1500px] overflow-y-auto rounded-2xl p-4 md:p-5 xl:p-6 backdrop-blur-2xl">
        {/* NAV BAR */}
        <div className="orbi-start-tabs sticky top-0 z-30 -mx-1 mb-4 flex flex-wrap gap-1.5 md:gap-2 border-b border-slate-800/80 bg-slate-950/90 px-1 pb-3 pt-1 justify-center backdrop-blur-xl">
          <button
            onClick={() => clickTab("MAIN")}
            className={`px-3 py-1.5 rounded text-xs font-mono font-semibold transition ${
              activeTab === "MAIN" ? "bg-amber-500/20 text-amber-400 border border-amber-500/40" : "hover:bg-slate-800 text-slate-400"
            }`}
          >
            {t("startScreen.playTab")}
          </button>
          <button
            onClick={() => clickTab("HOW_TO")}
            className={`px-3 py-1.5 rounded text-xs font-mono font-semibold transition ${
              activeTab === "HOW_TO" ? "bg-amber-500/20 text-amber-400 border border-amber-500/40" : "hover:bg-slate-800 text-slate-400"
            }`}
          >
            {t("startScreen.howToTab")}
          </button>
          <button
            onClick={() => clickTab("CONTROLS")}
            className={`px-3 py-1.5 rounded text-xs font-mono font-semibold transition ${
              activeTab === "CONTROLS" ? "bg-amber-500/20 text-amber-400 border border-amber-500/40" : "hover:bg-slate-800 text-slate-400"
            }`}
          >
            {t("startScreen.controlsTab")}
          </button>
          <button
            onClick={() => clickTab("CODEX")}
            className={`px-3 py-1.5 rounded text-xs font-mono font-semibold transition ${
              activeTab === "CODEX" ? "bg-amber-500/20 text-amber-400 border border-amber-500/40" : "hover:bg-slate-800 text-slate-400"
            }`}
          >
            {t("startScreen.codexTab")}
          </button>
          <button
            onClick={() => clickTab("SETTINGS")}
            className={`px-3 py-1.5 rounded text-xs font-mono font-semibold transition ${
              activeTab === "SETTINGS" ? "bg-amber-500/20 text-amber-400 border border-amber-500/40" : "hover:bg-slate-800 text-slate-400"
            }`}
          >
            {t("startScreen.settingsTab")}
          </button>
          <button
            onClick={() => clickTab("ABOUT")}
            className={`px-3 py-1.5 rounded text-xs font-mono font-semibold transition ${
              activeTab === "ABOUT" ? "bg-amber-500/20 text-amber-400 border border-amber-500/40" : "hover:bg-slate-800 text-slate-400"
            }`}
          >
            {t("startScreen.aboutTab")}
          </button>
        </div>

        {/* TAB 1: MAIN LAUNCH & STATS */}
        {activeTab === "MAIN" && (
          <div className="orbi-start-main-grid grid gap-4 xl:grid-cols-[0.9fr_1.25fr_0.95fr] animate-fadeIn">
            {/* LEFT — PILOT / CAMPAIGN RECORD */}
            <section className="orbi-start-record order-2 xl:order-1 space-y-3 rounded-2xl border border-cyan-500/15 bg-slate-950/45 p-4 shadow-[inset_0_0_45px_rgba(34,211,238,0.035)]">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-[10px] font-black font-mono uppercase tracking-[0.18em] text-cyan-300">
                    {language === "es" ? "REGISTRO DEL PILOTO" : "PILOT RECORD"}
                  </div>
                  <div className="text-[9px] font-mono uppercase tracking-[0.12em] text-slate-500">
                    {language === "es" ? "TELEMETRÍA PERSISTENTE" : "PERSISTENT TELEMETRY"}
                  </div>
                </div>
                <span className="rounded-full border border-cyan-500/20 bg-cyan-500/10 px-2 py-1 text-[9px] font-mono text-cyan-300">
                  BETA
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="rounded-lg border border-slate-800/80 bg-slate-950/65 p-2.5">
                  <div className="text-[9px] font-mono uppercase text-slate-500">{t("startScreen.highScore")}</div>
                  <div className="text-xl font-black font-mono text-cyan-300">{formatNumber(stats.highScore)}</div>
                </div>
                <div className="rounded-lg border border-slate-800/80 bg-slate-950/65 p-2.5">
                  <div className="text-[9px] font-mono uppercase text-slate-500">{t("startScreen.bestWave")}</div>
                  <div className="text-xl font-black font-mono text-pink-300">{t("hud.wave")} {stats.bestWave}</div>
                </div>
                <div className="rounded-lg border border-slate-800/80 bg-slate-950/65 p-2.5">
                  <div className="text-[9px] font-mono uppercase text-slate-500">{t("startScreen.maxPopulation")}</div>
                  <div className="text-lg font-black font-mono text-amber-300">{stats.bestSwarmSize} ORBIS</div>
                </div>
                <div className="rounded-lg border border-slate-800/80 bg-slate-950/65 p-2.5">
                  <div className="text-[9px] font-mono uppercase text-slate-500">{t("startScreen.totalMissions")}</div>
                  <div className="text-lg font-black font-mono text-slate-200">{stats.totalRuns}</div>
                </div>
              </div>

              <div className="rounded-xl border border-cyan-500/20 bg-cyan-950/10 p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-black font-mono tracking-[0.16em] text-cyan-300 uppercase">
                      ∞ INFINITE SWARM
                    </div>
                    <div className="text-[8px] font-mono text-slate-500 uppercase">
                      {language === "es" ? "ARCHIVO DE MAESTRÍA" : "MASTERY ARCHIVE"}
                    </div>
                  </div>
                  <span className={`rounded-full border px-2 py-1 text-[8px] font-mono ${
                    hasInfiniteRecord
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                      : "border-slate-700 bg-slate-900/70 text-slate-500"
                  }`}>
                    {hasInfiniteRecord
                      ? (language === "es" ? "SINCRONIZADO" : "SYNCED")
                      : (language === "es" ? "BLOQUEADO" : "LOCKED")}
                  </span>
                </div>

                {hasInfiniteRecord ? (
                  <div className="grid grid-cols-2 gap-2 text-center">
                    <div className="rounded-lg bg-slate-950/55 p-2">
                      <div className="text-[8px] text-slate-500 font-mono uppercase">{language === "es" ? "MEJOR SECTOR" : "BEST SECTOR"}</div>
                      <div className="text-base font-black font-mono text-cyan-300">{stats.bestInfiniteSector}</div>
                    </div>
                    <div className="rounded-lg bg-slate-950/55 p-2">
                      <div className="text-[8px] text-slate-500 font-mono uppercase">{language === "es" ? "OLEADA" : "WAVE"}</div>
                      <div className="text-base font-black font-mono text-indigo-300">{stats.bestInfiniteWave}</div>
                    </div>
                    <div className="rounded-lg bg-slate-950/55 p-2">
                      <div className="text-[8px] text-slate-500 font-mono uppercase">WARDENS</div>
                      <div className="text-base font-black font-mono text-amber-300">{stats.infiniteMinibossesDefeated}</div>
                    </div>
                    <div className="rounded-lg bg-slate-950/55 p-2">
                      <div className="text-[8px] text-slate-500 font-mono uppercase">REMATCHES</div>
                      <div className="text-base font-black font-mono text-pink-300">{stats.infiniteBossRematchesDefeated}</div>
                    </div>
                  </div>
                ) : (
                  <p className="text-[9px] font-mono text-slate-500 leading-relaxed">
                    {language === "es"
                      ? "Derrota al Blackout Devourer y abre el Sector 11 para activar la progresión infinita."
                      : "Defeat the Blackout Devourer and open Sector 11 to activate Infinite progression."}
                  </p>
                )}
              </div>

              <RecentRunArchivePanel
                entries={stats.recentRunArchive}
                limit={3}
                compact
              />
            </section>

            {/* CENTER — HERO / WORLD PITCH */}
            <section className="orbi-start-hero order-3 xl:order-2 overflow-hidden rounded-2xl border border-indigo-500/20 bg-[radial-gradient(circle_at_50%_35%,rgba(34,211,238,0.09),transparent_34%),radial-gradient(circle_at_50%_70%,rgba(139,92,246,0.08),transparent_36%),rgba(2,6,23,0.55)] p-4 md:p-5">
              <div className="orbi-start-hero-stage relative min-h-[360px] md:min-h-[420px] overflow-hidden rounded-xl border border-cyan-500/10 bg-slate-950/55">
                <div className="absolute inset-0 opacity-60 [background-image:linear-gradient(rgba(34,211,238,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(34,211,238,0.04)_1px,transparent_1px)] [background-size:32px_32px]" />
                <div
                  className="absolute inset-0 flex items-center justify-center"
                  data-foton-css-fallback="true"
                >
                  <div className="orbi-start-core relative h-56 w-56 md:h-64 md:w-64">
                    <div className="absolute inset-0 rounded-full border border-cyan-400/20 shadow-[0_0_80px_rgba(34,211,238,0.12)]" />
                    <div className="absolute inset-5 rounded-full border border-indigo-400/20 [transform:rotateX(68deg)]" />
                    <div className="absolute inset-10 rounded-full border border-violet-400/20 [transform:rotateY(68deg)]" />
                    <div className="absolute inset-[27%] rounded-full bg-[radial-gradient(circle_at_35%_30%,#fef3c7_0%,#f59e0b_15%,#22d3ee_40%,#0f172a_70%)] shadow-[0_0_60px_rgba(34,211,238,0.42),0_0_120px_rgba(139,92,246,0.18)]" />
                    <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_24px_white]" />
                  </div>
                </div>

                <WhenSeen className="absolute inset-0">
                  {stats.qualityPreset !== QualityPreset.LOW && (
                    <React.Suspense fallback={null}>
                      <LazyFoton3DHero
                        qualityPreset={stats.qualityPreset}
                      />
                    </React.Suspense>
                  )}
                </WhenSeen>

                <div className="absolute left-4 top-4 z-20 rounded-full border border-cyan-500/20 bg-slate-950/75 px-3 py-1 text-[9px] font-mono uppercase tracking-[0.16em] text-cyan-300">
                  ENERGY // COMMAND CORE
                </div>
                <div className="absolute right-4 top-4 z-20 rounded-full border border-indigo-500/20 bg-slate-950/75 px-3 py-1 text-[8px] font-mono uppercase tracking-[0.14em] text-indigo-300">
                  {stats.qualityPreset === QualityPreset.LOW
                    ? "CSS CORE // LOW"
                    : `3D CORE // ${stats.qualityPreset}`}
                </div>
                <div className="absolute bottom-4 left-4 right-4 z-20 rounded-xl border border-slate-800/70 bg-slate-950/80 p-3 backdrop-blur-md">
                  <div className="text-[9px] font-mono uppercase tracking-[0.16em] text-amber-300">
                    {language === "es" ? "SISTEMA TÁCTICO AUTÓNOMO" : "AUTONOMOUS TACTICAL SYSTEM"}
                  </div>
                  <p className="mt-1 text-[10px] leading-relaxed text-slate-400">
                    {language === "es"
                      ? "Coordina tu enjambre, adapta formaciones y sobrevive a una red hostil que evoluciona contigo."
                      : "Coordinate your swarm, adapt formations and survive a hostile network that evolves with you."}
                  </p>
                </div>
              </div>

              <div className="orbi-start-campaign mt-4">
                <CampaignArc language={language} />
              </div>
            </section>

            {/* RIGHT — ALWAYS-REACHABLE LAUNCH CONTROL */}
            <aside className="orbi-start-launch order-1 xl:order-3 xl:sticky xl:top-14 self-start rounded-2xl border border-amber-500/25 bg-[linear-gradient(180deg,rgba(120,53,15,0.12),rgba(2,6,23,0.72))] p-4 shadow-[0_20px_70px_rgba(0,0,0,0.32),inset_0_0_40px_rgba(245,158,11,0.04)]">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-[10px] font-black font-mono uppercase tracking-[0.18em] text-amber-300">
                    {language === "es" ? "CONTROL DE LANZAMIENTO" : "LAUNCH CONTROL"}
                  </div>
                  <div className="text-[8px] font-mono uppercase tracking-[0.12em] text-slate-500">
                    ORBI // ENERGY-01
                  </div>
                </div>
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.9)]" />
              </div>

              <div className="orbi-start-launch-summary mt-4 rounded-xl border border-slate-800/70 bg-slate-950/60 p-3">
                <div className="grid grid-cols-2 gap-2 text-[9px] font-mono">
                  <div>
                    <div className="uppercase text-slate-600">{language === "es" ? "MODO" : "MODE"}</div>
                    <div className="font-bold text-cyan-300">{hasInfiniteRecord ? "CAMPAIGN / ∞" : "CAMPAIGN"}</div>
                  </div>
                  <div>
                    <div className="uppercase text-slate-600">{language === "es" ? "CALIDAD" : "QUALITY"}</div>
                    <div className="font-bold text-indigo-300">{stats.qualityPreset}</div>
                  </div>
                  <div>
                    <div className="uppercase text-slate-600">{language === "es" ? "MEJOR OLEADA" : "BEST WAVE"}</div>
                    <div className="font-bold text-pink-300">{stats.bestWave}</div>
                  </div>
                  <div>
                    <div className="uppercase text-slate-600">{language === "es" ? "RUNS" : "RUNS"}</div>
                    <div className="font-bold text-slate-200">{stats.totalRuns}</div>
                  </div>
                </div>
              </div>

              <button
                data-primary-start-cta="true"
                onClick={() => {
                  playClickSound();
                  onStartGame();
                }}
                className="orbi-premium-cta mt-4 w-full rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-300 px-4 py-4 text-sm font-black tracking-[0.14em] text-slate-950 shadow-[0_12px_45px_rgba(245,158,11,0.22)] transition duration-300 hover:from-amber-400 hover:via-yellow-300 hover:to-amber-300 active:scale-[0.98]"
              >
                <span className="flex items-center justify-center gap-2">
                  <Play size={17} fill="currentColor" />
                  {t("startScreen.activateSync")}
                </span>
              </button>

              <p className="orbi-start-scroll-cue hidden py-1 text-center font-mono text-[10px] tracking-[0.08em] text-cyan-200/75" aria-hidden="true">
                {language === "es" ? "DESLIZA ↓ PARA MÁS MODOS Y OPCIONES" : "SWIPE ↓ FOR MORE MODES AND OPTIONS"}
              </p>

              <div data-world-route-mode-panel="true"
                className="mt-3 rounded-xl border border-emerald-400/40 bg-[linear-gradient(120deg,rgba(6,78,95,.3),rgba(13,35,65,.6))] p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <strong className="text-[11px] font-black text-emerald-200">
                      {language === "es" ? "TRAVESÍA DE MUNDOS" : "WORLD TRAVERSAL"}
                    </strong>
                    <p className="mt-1 text-[9px] leading-relaxed text-cyan-100/75">
                      {language === "es" ? "ASTERIA · ruta horizontal 2.5D. Beta visual con combate y mejoras de Campaña."
                        : "ASTERIA · 2.5D horizontal route. Visual beta using Campaign combat and upgrades."}
                    </p>
                  </div>
                  <span className="rounded-md border border-emerald-400/40 px-2 py-1 text-[9px] text-emerald-200">BETA</span>
                </div>
                <button type="button" data-world-route-start-cta="true"
                  onClick={() => { playClickSound(); onStartWorldRoute(); }}
                  className="mt-2 w-full rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-3 py-2.5 text-[10px] font-black uppercase tracking-[.1em] text-emerald-100 hover:bg-emerald-500/30">
                  {language === "es" ? "INICIAR ASTERIA" : "START ASTERIA"}
                </button>
                <div className="mt-3 border-t border-amber-400/25 pt-3">
                  <div className="text-[10px] font-black text-amber-200 tracking-wide">
                    {language === "es" ? "MUNDO 02 · FERRUM — CIUDAD MECÁNICA"
                      : "WORLD 02 · FERRUM — MECHANICAL CITY"}
                  </div>
                  <p className="mt-1 text-[9px] leading-relaxed text-amber-100/75">
                    {language === "es"
                      ? "FERRUM incorpora Engranaje Sombra, Soldador M-9, Garra de Fundición y Modulador Óxido con habilidades propias en el combate real."
                      : "Playable FERRUM with Shade Gear, M-9 Welder, Foundry Claw and Oxide Modulator, all within native combat."}
                  </p>
                  <button type="button" data-ferrum-world-start-cta="true"
                    onClick={() => { playClickSound(); onStartFerrumRoute(); }}
                    className="mt-2 w-full rounded-lg border border-amber-400/60 bg-amber-500/15 px-3 py-2.5 text-[10px] font-black uppercase tracking-[.1em] text-amber-100 hover:bg-amber-500/30">
                    {language === "es" ? "INICIAR FERRUM" : "START FERRUM"}
                  </button>
                </div>
                <div className="mt-3 border-t border-orange-400/25 pt-3">
                  <div className="text-[10px] font-black text-orange-200 tracking-wide">
                    {language === "es" ? "MUNDO 03 · PYRA — NÚCLEO MAGMÁTICO" : "WORLD 03 · PYRA — MAGMA CORE"}
                  </div>
                  <p className="mt-1 text-[9px] leading-relaxed text-orange-100/75">
                    {language === "es"
                      ? "Ruta volcánica en desarrollo: magma, obsidiana y geometría de riesgo. El combate sigue usando ENERGY y sus ORBI."
                      : "Volcanic route in development: magma, obsidian and readable danger geometry. Native ENERGY and ORBI combat."}
                  </p>
                  <button type="button" data-pyra-world-start-cta="true"
                    onClick={() => { playClickSound(); onStartPyraRoute(); }}
                    className="mt-2 w-full rounded-lg border border-orange-400/60 bg-orange-500/15 px-3 py-2.5 text-[10px] font-black uppercase tracking-[.1em] text-orange-100 hover:bg-orange-500/30">
                    {language === "es" ? "INICIAR PYRA · ALFA" : "START PYRA · ALPHA"}
                  </button>
                </div>
              </div>

              <div
                data-score-attack-panel="true"
                className="mt-3 rounded-xl border border-cyan-400/25 bg-cyan-950/15 p-3"
              >
                <div className="flex items-center justify-between gap-2 font-mono">
                  <div>
                    <div className="text-[10px] font-black uppercase tracking-[0.16em] text-cyan-300">
                      {scoreAttackProfile?.displayName ?? "Score Attack"}
                    </div>
                    <div className="mt-0.5 text-[8px] uppercase tracking-[0.12em] text-slate-500">
                      {language === "es" ? "MAXIMIZA LA PUNTUACIÓN" : "MAXIMIZE SCORE"}
                    </div>
                  </div>
                  <span className="rounded-full border border-cyan-400/25 bg-cyan-400/10 px-2 py-1 text-[8px] font-black text-cyan-200">
                    {scoreAttackDurationSeconds}S TIMEBOX
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between rounded-lg border border-slate-800/70 bg-slate-950/55 px-2.5 py-2 font-mono text-[9px]">
                  <span className="uppercase text-slate-500">
                    {language === "es" ? "MEJOR SCORE ATTACK" : "BEST SCORE ATTACK"}
                  </span>
                  <span className="font-black text-cyan-300">
                    {formatNumber(stats.scoreAttackBestScore)}
                  </span>
                </div>
                <button
                  data-score-attack-start-cta="true"
                  onClick={() => {
                    playClickSound();
                    onStartScoreAttack();
                  }}
                  className="mt-2.5 w-full rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-3 py-2.5 text-[10px] font-black uppercase tracking-[0.12em] text-cyan-200 transition hover:bg-cyan-500/20 active:scale-[0.98]"
                >
                  {language === "es" ? "INICIAR SCORE ATTACK" : "START SCORE ATTACK"}
                </button>
              </div>

              <div className="mt-2 flex items-center justify-center gap-2 text-[8px] font-mono uppercase tracking-[0.12em] text-slate-600">
                <span>ENTER</span>
                <span>•</span>
                <span>{language === "es" ? "ATAJO DE TECLADO" : "KEYBOARD SHORTCUT"}</span>
              </div>

              <div className="mt-4 rounded-xl border border-cyan-500/10 bg-cyan-950/10 p-3 text-[10px] leading-relaxed text-slate-400">
                {t("startScreen.sloganDesc")}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  onClick={() => clickTab("CONTROLS")}
                  className="rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-[9px] font-mono uppercase text-slate-300 transition hover:border-cyan-500/30 hover:text-cyan-300"
                >
                  {t("startScreen.controlsTab")}
                </button>
                <button
                  onClick={() => clickTab("SETTINGS")}
                  className="rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-[9px] font-mono uppercase text-slate-300 transition hover:border-indigo-500/30 hover:text-indigo-300"
                >
                  {t("startScreen.settingsTab")}
                </button>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
};
export default StartScreen;
