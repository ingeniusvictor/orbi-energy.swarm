import { GAME_EDITION } from "../edition";
import React, { useEffect, useState } from "react";
import { createDailyUniverse, dayKey, dayLabel, loadDailyRecord } from "../game/dailyUniverse";
import { EnergyCodex } from "./EnergyCodex";
import { forgedImage, forgedUrl, publicImage } from "./command/forgedUrl";
import { CreatureLog } from "./CreatureLog";
import { SkyLog } from "./SkyLog";
import { NexusScene } from "./NexusScene";
import type { NexusWay } from "../game/nexus";
import { PremiumMissionArtwork } from "./presentation/PremiumMissionArtwork";
import { loadSummitRecord, SUMMIT_DUELS } from "../game/bossSummit";
import { loadRealmRecord, REALMS, REALM_WORLDS, type RealmId } from "../game/realm";
import { UniversePanel } from "./UniversePanel";
import { huntLine, loadHunt } from "../game/theHunt";
import { LAB_PUZZLES, loadLab } from "../game/orbiLab";
import { SCORE_ATTACK_DURATION_MS } from "../game/scoreAttackTimeboxProjection";
import { FormationDiagram, getFormationBrief, TACTICAL_FORMATION_IDS } from "./FormationDiagram";
import { FormationType } from "../game/types";
import { prewarmWorldArt } from "../game/forgedWorlds";
import { preloadAsteriaPremiumWorld } from "../game/asteriaPremiumRenderer";
import {
  ArrowLeft, Atom, BookOpen, ChevronRight, Compass, Cpu, Gamepad2,
  Globe, Info, Infinity as InfinityIcon, LockKeyhole, Play, Settings, Shield, Sparkles, Zap,
  Gauge, Map as MapIcon, Orbit, Radio, Target, Move,
  FlaskConical,
} from "lucide-react";
import type { MobileLaunchLayer, MobileLaunchSection, MobileLaunchTab } from "./MobileLaunchNavigation";

/**
 * UX10-C. Fully composited cinematic launch: the background has NO baked
 * labels or buttons. All identity, translations, counters and actions are
 * accessible HTML. The same geometry is used for ES/EN.
 */
export interface LaunchNavigationProps {
  layer: MobileLaunchLayer;
  section: MobileLaunchSection;
  tab: MobileLaunchTab;
  language: "es" | "en";
  onLanguage: (language: "es" | "en") => void;
  onEnter: () => void;
  onBack: () => void;
  onOpen: (tab: MobileLaunchTab, section?: MobileLaunchSection) => void;
  onPlay: () => void;
  onScoreAttack: () => void;
  onExpedition: () => void;
  onDaily: () => void;
  onSummit: () => void;
  /** ES-30: to the universe of a code, and the one that a friend sent. */
  onUniverse: (code: string) => void;
  invited?: string | null;
  /** ES-28 and ES-29: the worlds with rules of their own, and the station. */
  onRealm: Readonly<Record<RealmId, () => void>>;
  onLab: () => void;
  onWorldRoute: () => void;
  onFerrumRoute: () => void;
  onPyraRoute: () => void;
  nanoCredits?: number;
  purifiedEnergy?: number;
  hasInfiniteRecord: boolean;
  onInfinite: () => void;
  /** ES-25C: what has been done so far, and one tap to go again the same way. */
  runs?: number;
  bestSector?: number;
  devourer?: boolean;
  onFly: (way: NexusWay) => void;
}

const pages = [
  { key: "modes", place: "FLY", Icon: Gamepad2, tab: "MAIN", section: "PLAY", es: "Modos de juego", en: "Game modes", esSub: "Elige a dónde volar", enSub: "Choose where to fly", id: "orbi-mobile-menu-main-play" },
  { key: "hangar", place: "HANGAR", Icon: Cpu, tab: "MAIN", section: "HANGAR", es: "Hangar", en: "Hangar", esSub: "Tu historia y tus récords", enSub: "Your story and records", id: "orbi-mobile-menu-main-hangar" },
  { key: "tactics", place: "TACTICS", Icon: Compass, tab: "HOW_TO", section: "PLAY", es: "Táctica", en: "Tactics", esSub: "Seis formaciones y cómo se juega", enSub: "Six formations and how to play", id: "orbi-mobile-menu-how_to-info" },
  { key: "codex", place: "CODEX", Icon: BookOpen, tab: "CODEX", section: "PLAY", es: "Códice", en: "Codex", esSub: "Energías, criaturas y hallazgos", enSub: "Energies, creatures and findings", id: "orbi-mobile-menu-codex-info" },
  { key: "controls", place: "CONTROLS", Icon: Shield, tab: "CONTROLS", section: "PLAY", es: "Controles", en: "Controls", esSub: "Teclado, táctil y mando", enSub: "Keyboard, touch and controller", id: "orbi-mobile-menu-controls-info" },
  { key: "settings", place: "SETTINGS", Icon: Settings, tab: "SETTINGS", section: "PLAY", es: "Ajustes", en: "Settings", esSub: "Sonido, imagen e idioma", enSub: "Sound, picture and language", id: "orbi-mobile-menu-settings-info" },
  { key: "about", place: "ABOUT", Icon: Info, tab: "ABOUT", section: "PLAY", es: "Acerca de", en: "About", esSub: "El universo de ENERGY", enSub: "The universe of ENERGY", id: "orbi-mobile-menu-about-info" },
] as const;

const nameWay = (way: NexusWay, language: "es" | "en"): string => {
  const es = language === "es";
  return way === "CAMPAIGN" ? es ? "Campaña" : "Campaign" : way === "EXPEDITION" ? es ? "Expedición" : "Expedition"
    : way === "DAILY" ? es ? "Universo del día" : "Today's universe" : way === "SUMMIT" ? es ? "Cumbre de jefes" : "Boss Summit"
    : way === "INFINITE" ? es ? "Infinito" : "Infinite" : way === "SCORE" ? "Score Attack" : way === "NIGHT" ? REALMS.NIGHT.name[language] : way;
};

const formations = [
  { key: "01", Icon: Target, es: "Línea de Asalto", en: "Assault Line", descEs: "Bloquea disparos", descEn: "Blocks shots" },
  { key: "02", Icon: Orbit, es: "Círculo Colector", en: "Collector Circle", descEs: "Daño máximo", descEn: "Maximum damage" },
  { key: "03", Icon: Zap, es: "Delta Convergente", en: "Convergent Delta", descEs: "Empuja a la multitud", descEn: "Shoves the crowd" },
  { key: "04", Icon: Shield, es: "Escudo Protector", en: "Protective Shield", descEs: "Mayor alcance", descEn: "Longer range" },
  { key: "05", Icon: Move, es: "Guardia Cruzada", en: "Cross Guard", descEs: "Devuelve disparos", descEn: "Reflects shots" },
  { key: "06", Icon: Sparkles, es: "Delta Concéntrica", en: "Concentric Delta", descEs: "Críticos y movilidad", descEn: "Criticals and mobility" },
] as const;

const modes = [
  { key: "campaign", Icon: Sparkles, es: "Campaña", en: "Campaign", descEs: "Diez sectores, nueve energías y el Devorador Blackout al final.", descEn: "Ten sectors, nine energies and the Blackout Devourer at the end.", testId: "orbi-mobile-campaign", lock: false },
  { key: "expedition", Icon: MapIcon, es: "Expedición", en: "Expedition",
    descEs: "Cinco paradas en un mapa que eliges tú. Trae la carga a casa o arriésgala por más.",
    descEn: "Five stops on a map you choose. Bring the cargo home or risk it for more.",
    testId: "orbi-mobile-expedition", lock: false },
  { key: "score", Icon: Gauge, es: "Desafíos", en: "Challenges", descEs: "Un minuto para hacer puntos, los seis jefes seguidos o tres noches en la central.", descEn: "One minute to score, the six bosses in a row or three nights at the station.", testId: "orbi-mobile-score-attack", lock: false },
  { key: "route", Icon: Compass, es: "Travesía de mundos", en: "World voyage",
    descEs: "Cada mundo tiene sus criaturas, su paisaje y su propio jefe.",
    descEn: "Each world has its own creatures, scenery and boss.",
    testId: "orbi-mobile-world-route", lock: false },
  { key: "infinite", Icon: LockKeyhole, es: "Infinito", en: "Infinite", descEs: "Viaja sin fin por ASTERIA, FERRUM, PYRA y las Grietas. Se abre al vencer la campaña.", descEn: "Travel endlessly through ASTERIA, FERRUM, PYRA and the Rifts. Opens after the campaign.", testId: "orbi-mobile-infinite-locked", lock: true },
] as const;

/** ES-14C: key art composed from the game's own renders (art/blender/keyart.py).
 * The vector scene stays underneath while an image loads. */
const MODE_ART = {
  campaign: "mode-campaign", expedition: "mode-expedition", score: "mode-score", route: "mode-worlds", infinite: "mode-infinite",
} as const;
const keyArt = (name: string) => forgedUrl(`menu/${name}`);
const worldArt = (world: "asteria" | "ferrum" | "pyra" | Lowercase<RealmId>) =>
  ({ "--orbi-es14-world": forgedImage(`menu/world-${world}`) }) as React.CSSProperties;

export const PremiumNativeNavigation: React.FC<LaunchNavigationProps> = ({
  layer, section, tab, language, onLanguage, onEnter, onBack, onOpen,
  onPlay, onScoreAttack, onExpedition, onDaily, onSummit, onRealm, onUniverse, invited = null, onLab, onWorldRoute, onFerrumRoute, onPyraRoute, nanoCredits = 0, purifiedEnergy = 0, hasInfiniteRecord, onInfinite, runs = 0, bestSector = 0, devourer = false, onFly,
}) => {
  const es = language === "es";
  const today = createDailyUniverse(dayKey(new Date()));
  const bestToday = loadDailyRecord(today.key).best;
  /** ES-23C: who is still out there with missing pieces, or who already fell. */
  const hunted = huntLine(loadHunt(), language);
  const summit = loadSummitRecord();
  const understood = loadLab().size;
  const [codexPage, setCodexPage] = useState<"ENERGIES" | "CREATURES" | "SKY">("ENERGIES");
  const [selectedMode, setSelectedMode] = useState("campaign");
  const [selectedFormation, setSelectedFormation] = useState<FormationType>(FormationType.LINE);
  const [charting, setCharting] = useState(false);
  useEffect(() => { if (invited && isModes) setCharting(true); }, [invited, layer]);
  const cleanArt = publicImage("ux09/orbi-command-world.svg");
  // Crop ONLY the text-free left illustrated region of the approved cinematic WebP.
  // All interactive copy and controls stay native and identical in ES/EN.
  const cinematicPortrait = publicImage("ux09/premium/welcome.webp");
  const current = pages.find(item => item.tab === tab && item.section === section);
  const langPicker = (
    <div className="orbi-ux10c-language" role="group" aria-label={es ? "Idioma" : "Language"}>
      <Globe size={14} aria-hidden="true" />
      <button type="button" aria-label="Español" aria-pressed={es} onClick={() => onLanguage("es")}>ES</button>
      <button type="button" aria-label="English" aria-pressed={!es} onClick={() => onLanguage("en")}>EN</button>
    </div>
  );
  const isModes = layer === "DETAIL" && tab === "MAIN" && section === "PLAY";
  // ES-17C: choosing where to play is time enough to bring the worlds in.
  useEffect(() => {
    if (!isModes) return;
    preloadAsteriaPremiumWorld();
    prewarmWorldArt(true, "FERRUM");
    prewarmWorldArt(true, "PYRA");
  }, [isModes]);
  const isTactics = layer === "DETAIL" && tab === "HOW_TO" && section === "PLAY";
  const isCodex = layer === "DETAIL" && tab === "CODEX" && section === "PLAY";
  const nativeBackgroundStyle = { "--ux10c-clean-art": cleanArt, "--ux10c-hero-art": cinematicPortrait, "--orbi-ux09-world": cleanArt,
    "--orbi-es20-sky": forgedImage(layer === "WELCOME" ? "space-deep-water" : isModes ? "space-quantum-nexus" : isTactics ? "space-deep-water" : isCodex ? "space-acid-swamp" : "space-cyber-void") } as React.CSSProperties;
  const isInfo = layer === "DETAIL" && !isModes && !isTactics && !isCodex;
  return (
    <section
      className="orbi-mobile-launch orbi-ux09 orbi-ux10c"
      data-testid="orbi-mobile-launch" data-layer={layer}
      data-premium-art="world-clean" data-ui-composition="native"
      aria-label={es ? "Centro de Mando ORBI" : "ORBI Command Center"}
      style={nativeBackgroundStyle}
    >
      <div className="orbi-ux09-scene orbi-ux10c-scene" aria-hidden="true" />
      <div className="orbi-ux10c-scanline" aria-hidden="true" />
      {layer === "WELCOME" && (
        <div className="orbi-ux10c-cover">
          <div className="orbi-ux10c-edition"><span className="orbi-ux10c-edition-led" /> ORBI ECOSYSTEM <span>//</span> ENERGY-01</div>
          <div className="orbi-ux10c-cover-body">
            <div className="orbi-ux10c-eyebrow"><span className="orbi-ux10c-eyebrow-line"/> SYSTEM // 2026 <span className="orbi-ux10c-eyebrow-line"/></div>
            <h1>ORBI <em>ENERGY</em><span>SWARM</span></h1>
            <p className="orbi-ux10c-subtitle">{es ? "SISTEMA TÁCTICO DE ENJAMBRE" : "TACTICAL SWARM COMMAND SYSTEM"}</p>
            <div className="orbi-ux10c-launch-action">
              <button className="orbi-ux10c-enter" data-testid="orbi-mobile-enter" type="button" onClick={onEnter}>
                <Play size={22} fill="currentColor" aria-hidden="true" /> {es ? "ENTRAR" : "ENTER"} <ChevronRight size={20} aria-hidden="true"/>
              </button>
            </div>
            {langPicker}
            <span className="orbi-ux10c-beta">PUBLIC BETA · v0.2.0-beta.1 · {GAME_EDITION} <span>—</span> © 2026 ORBI ECOSYSTEM</span>
          </div>
          <div className="orbi-ux10c-coordinate" aria-hidden="true">ORBI / SWARM PROTOCOL · 01</div>
        </div>
      )}
      {layer === "HUB" && (
        <div className="orbi-ux10c-hub">
          <header className="orbi-ux10c-header">
            <div className="orbi-ux10c-hub-brand">
              <img src={import.meta.env.BASE_URL + "ux09/orbi-launcher.svg"} alt="" aria-hidden="true" />
              <div className="orbi-ux10c-brand-copy">
                <span className="orbi-ux10c-overline">ORBI ECOSYSTEM // ENERGY-01</span>
                <strong>ORBI <em>ENERGY SWARM</em></strong>
                <h2>{es ? "El Nexus" : "The Nexus"}</h2>
              </div>
            </div>
            <div className="orbi-ux10c-header-actions">
              <div className="orbi-ux10c-resource" title={es ? "Nanocréditos acumulados" : "Accumulated nano credits"}><Zap size={16} aria-hidden="true"/><span>{nanoCredits.toLocaleString(language)}</span><small>NC</small></div>
              <div className="orbi-ux10c-resource" title={es ? "Energía purificada" : "Purified energy"}><Atom size={16} aria-hidden="true"/><span>{purifiedEnergy.toLocaleString(language)}</span><small>PE</small></div>
              {langPicker}
              <button className="orbi-ux10c-back" type="button" aria-label={es ? "Volver a portada" : "Back to title"} onClick={onBack}><ArrowLeft size={20}/></button>
            </div>
          </header>
          <NexusScene language={language} runs={runs} bestSector={bestSector} devourer={devourer}
            places={pages.map((item) => ({ id: item.place, testId: item.id, name: es ? item.es : item.en,
              hint: es ? item.esSub : item.enSub, go: () => onOpen(item.tab, item.section) }))}
            wayName={(way) => nameWay(way, language)} onFly={(way) => onFly(way === "INFINITE" && !hasInfiniteRecord ? "CAMPAIGN" : way)} />
        </div>
      )}
      {layer === "DETAIL" && (
        <div className={"orbi-ux10c-detail" + (isInfo ? " orbi-ux10c-detail--info" : "") + (isTactics ? " orbi-ux10c-detail--tactics" : "") + (isCodex ? " orbi-ux10c-detail--codex" : "")}>
          <header className="orbi-ux10c-detail-header">
            <div><span className="orbi-ux10c-overline">ORBI // {section === "HANGAR" ? "HANGAR" : "MISSION CONTROL"}</span>
              <h2>{isModes ? (es ? "Modos de juego" : "Game modes") :
                isTactics ? (es ? "Táctica" : "Tactics") :
                  (es ? current?.es : current?.en) || (es ? "CENTRO DE MANDO" : "COMMAND CENTER")}</h2>
            </div>
            <div className="orbi-ux10c-header-actions">
              {isCodex && (
                <div className="orbi-es19-codex-tabs" role="group" aria-label={es ? "Páginas del códice" : "Codex pages"}>
                  <button type="button" aria-pressed={codexPage === "ENERGIES"} onClick={() => setCodexPage("ENERGIES")}>{es ? "Energías" : "Energies"}</button>
                  <button type="button" data-testid="orbi-codex-creatures" aria-pressed={codexPage === "CREATURES"} onClick={() => setCodexPage("CREATURES")}>{es ? "Criaturas" : "Creatures"}</button>
                  <button type="button" data-testid="orbi-codex-sky" aria-pressed={codexPage === "SKY"} onClick={() => setCodexPage("SKY")}>{es ? "Bitácora" : "Logbook"}</button>
                </div>
              )}
              {langPicker}
              <button type="button" className="orbi-ux10c-back" data-testid="orbi-mobile-menu-back" aria-label={es ? "Volver al Centro de Mando" : "Back to Command Center"} onClick={onBack}><ArrowLeft size={21}/></button>
            </div>
          </header>
          {isModes && (
            <div className="orbi-ux10c-modes">
              {modes.map(mode => (
                <article key={mode.key} className={"orbi-ux09-mode-card orbi-ux10c-mode orbi-ux10c-mode--" + mode.key}
                  data-selected={selectedMode === mode.key} data-locked={mode.lock && !(mode.key === "infinite" && hasInfiniteRecord)}>
                  <div className="orbi-ux10c-mode-art" aria-hidden="true">
                    <PremiumMissionArtwork scene={mode.key} />
                    <picture>
                      {mode.key === "route" && <source media="(min-height:700px)" srcSet={keyArt("mode-worlds-tall")} />}
                      <img className="orbi-es14-key-art" src={keyArt(MODE_ART[mode.key])}
                        alt="" width={760} height={560} decoding="async" draggable={false} />
                    </picture>
                    <span className="orbi-ux11f-mode-seal">{mode.key === "infinite" && hasInfiniteRecord
                      ? <InfinityIcon size={20} strokeWidth={1.8}/> : <mode.Icon size={20} strokeWidth={1.8}/>}</span>
                    <span className="orbi-ux11f-mode-progress">
                      {mode.key === "campaign" ? (es ? "10 sectores" : "10 sectors") :
                        mode.key === "expedition" ? (es ? "Unos 10 min" : "About 10 min") :
                        mode.key === "score" ? (es ? "De 1 a 6 min" : "1 to 6 min") :
                        mode.key === "route" ? (es ? "6 mundos" : "6 worlds") :
                        (es ? "Sin final" : "No end")}
                    </span>
                  </div>
                  <div className="orbi-ux10c-mode-body">
                    <span className="orbi-ux10c-overline orbi-ux11f-mode-eyebrow">
                      <span className="orbi-ux11f-edition-dot" />
                      {mode.key === "campaign" ? (es ? "MISIÓN PRINCIPAL" : "MAIN MISSION") :
                        mode.key === "expedition" ? (es ? "PARTIDA CORTA" : "SHORT RUN") :
                        mode.key === "score" ? (es ? "DESAFÍO CRONOMETRADO" : "TIMED CHALLENGE") :
                        mode.key === "route" ? (es ? "ELIGE TU DESTINO" : "CHOOSE YOUR DESTINATION") :
                        hasInfiniteRecord ? (es ? "MAESTRÍA" : "MASTERY") :
                          (es ? "DESDE CAMPAÑA" : "FROM CAMPAIGN")}
                    </span>
                    <h3>{es ? mode.es : mode.en}</h3>
                    <p>{mode.key === "infinite" && hasInfiniteRecord
                      ? (es ? "Viaja sin fin por ASTERIA, FERRUM, PYRA y las Grietas." : "Travel endlessly through ASTERIA, FERRUM, PYRA and the Rifts.")
                      : mode.key === "expedition" && hunted
                        ? <><span className="orbi-hunt-usual">{es ? mode.descEs : mode.descEn} </span><b className="orbi-hunt-line" data-testid="orbi-hunt-line">{hunted}</b></>
                        : es ? mode.descEs : mode.descEn}</p>
                    {mode.key === "infinite" && (
                      <button type="button" data-testid="orbi-mobile-universe" className="orbi-ux10c-mode-start orbi-es14-world orbi-es30-coordinates"
                        style={{ "--orbi-es14-world": forgedImage("space-magma-chamber") } as React.CSSProperties} onClick={() => setCharting(true)} onFocus={() => setSelectedMode("infinite")}>
                        <Compass size={16} aria-hidden="true"/>
                        <span className="orbi-es14-world-name"><b>{es ? "Coordenadas" : "Coordinates"}</b><small>{es ? "Un universo por código" : "A universe by code"}</small></span>
                        <ChevronRight size={16}/>
                      </button>
                    )}
                    {mode.key === "infinite" && hasInfiniteRecord ? (
                      <button type="button" data-testid="orbi-infinite-start" className="orbi-ux10c-mode-start"
                        onClick={onInfinite} onFocus={() => setSelectedMode("infinite")}>
                        <Play size={15} fill="currentColor" />{es ? "Volar" : "Fly"}<ChevronRight size={16}/>
                      </button>
                    ) : mode.key === "expedition" ? (
                      <>
                        <button type="button" data-testid={mode.testId} className="orbi-ux10c-mode-start"
                          onClick={onExpedition} onFocus={() => setSelectedMode("expedition")}>
                          <Play size={15} fill="currentColor" />{es ? "Volar" : "Fly"}<ChevronRight size={16}/>
                        </button>
                        <button type="button" data-testid="orbi-mobile-daily" className="orbi-ux10c-mode-start orbi-es14-world orbi-es19-daily"
                          style={{ "--orbi-es14-world": forgedImage("menu/mode-infinite") } as React.CSSProperties}
                          onClick={onDaily} onFocus={() => setSelectedMode("expedition")}>
                          <Play size={15} fill="currentColor" />
                          <span className="orbi-es14-world-name"><b>{es ? "Universo del día" : "Today's universe"}</b>
                            <small>{bestToday > 0 ? `${es ? "Tu mejor hoy" : "Your best today"}: ${bestToday.toLocaleString(language)}`
                              : `${dayLabel(today.key, language)} · ${today.name[language]}`}</small></span>
                          <ChevronRight size={16}/>
                        </button>
                      </>
                    ) : mode.lock ? (
                      <div className="orbi-ux10c-mode-locked" data-testid="orbi-mobile-infinite-locked" aria-disabled="true"><LockKeyhole size={15}/>{es ? "Vence al Devorador" : "Beat the Devourer"}</div>
                    ) : (
                      <>
                        <button type="button" data-testid={mode.testId}
                          className={"orbi-ux10c-mode-start" + (mode.key === "campaign" ? "" : " orbi-es14-world")}
                          style={mode.key === "route" ? worldArt("asteria") : mode.key === "score" ? { "--orbi-es14-world": forgedImage("menu/mode-score") } as React.CSSProperties : undefined}
                          onClick={mode.key === "campaign" ? onPlay : mode.key === "route" ? onWorldRoute : onScoreAttack}
                          onFocus={() => setSelectedMode(mode.key)}><Play size={15} fill="currentColor" />{mode.key === "route"
                            ? <span className="orbi-es14-world-name"><b>ASTERIA</b><small>{es ? "Umbral Orbital" : "Orbital Threshold"}</small></span>
                            : mode.key === "score"
                            ? <span className="orbi-es14-world-name"><b>Score Attack</b><small>{es ? `${SCORE_ATTACK_DURATION_MS / 1000} segundos` : `${SCORE_ATTACK_DURATION_MS / 1000} seconds`}</small></span>
                            : es ? "Volar" : "Fly"}<ChevronRight size={16}/></button>
                        {mode.key === "campaign" && (
                          <button type="button" data-testid="orbi-mobile-lab" className="orbi-ux10c-mode-start orbi-es14-world"
                            style={{ "--orbi-es14-world": forgedImage("menu/lab-galaxy") } as React.CSSProperties}
                            onClick={onLab} onFocus={() => setSelectedMode("campaign")}>
                            <FlaskConical size={16} aria-hidden="true"/>
                            <span className="orbi-es14-world-name"><b>{es ? "Laboratorio" : "Laboratory"}</b>
                              <small>{understood > 0 ? `${understood} ${es ? "de" : "of"} ${LAB_PUZZLES.length} ${es ? "retos" : "puzzles"}`
                                : es ? "Domina a tu enjambre" : "Master your swarm"}</small></span>
                            <ChevronRight size={16}/>
                          </button>
                        )}
                        {mode.key === "score" && (
                          <button type="button" data-testid="orbi-mobile-summit" className="orbi-ux10c-mode-start orbi-es14-world"
                            style={{ "--orbi-es14-world": forgedImage("menu/summit") } as React.CSSProperties}
                            onClick={onSummit} onFocus={() => setSelectedMode("score")}>
                            <Play size={15} fill="currentColor"/>
                            <span className="orbi-es14-world-name"><b>{es ? "Cumbre de jefes" : "Boss Summit"}</b>
                              <small>{summit.bestMs > 0 ? `${es ? "Tu mejor" : "Your best"}: ${Math.floor(summit.bestMs / 60_000)}:${String(Math.floor(summit.bestMs / 1000) % 60).padStart(2, "0")}`
                                : summit.best > 0 ? `${es ? "Tu mejor subida" : "Your best climb"}: ${summit.best}/${SUMMIT_DUELS}`
                                : es ? "Seis duelos" : "Six duels"}</small></span>
                            <ChevronRight size={16}/>
                          </button>
                        )}
                        {mode.key === "route" && (
                          <>
                            <button type="button" data-testid="orbi-mobile-ferrum-world"
                              className="orbi-ux10c-mode-start orbi-es14-world" style={worldArt("ferrum")} onClick={onFerrumRoute}>
                              <Play size={15} fill="currentColor"/><span className="orbi-es14-world-name"><b>FERRUM</b><small>{es ? "Ciudad Mecánica" : "Mechanical City"}</small></span><ChevronRight size={16}/>
                            </button>
                            <button type="button" data-testid="orbi-mobile-pyra-world"
                              className="orbi-ux10c-mode-start orbi-es14-world" style={worldArt("pyra")} onClick={onPyraRoute}>
                              <Play size={15} fill="currentColor"/><span className="orbi-es14-world-name"><b>PYRA</b><small>{es ? "Núcleo Magmático" : "Magma Core"}</small></span><ChevronRight size={16}/>
                            </button>
                          </>
                        )}
                        {/* ES-28 and ES-29: worlds with rules of their own, and the station. */}
                        {(mode.key === "score" ? ["NIGHT" as const] : mode.key === "route" ? REALM_WORLDS : []).map((id) => {
                          const { name, line, steps, unit } = REALMS[id], record = loadRealmRecord(id);
                          return (
                            <button key={id} type="button" data-testid={`orbi-mobile-${id.toLowerCase()}`} className="orbi-ux10c-mode-start orbi-es14-world orbi-es28-realm"
                              style={worldArt(id.toLowerCase() as Lowercase<RealmId>)} onClick={onRealm[id]} onFocus={() => setSelectedMode(mode.key)}>
                              <Play size={15} fill="currentColor"/>
                              <span className="orbi-es14-world-name"><b>{name[language]}</b>
                                <small>{record.wins > 0 ? `${es ? "Tu mejor" : "Your best"}: ${Math.floor(record.bestMs / 60_000)}:${String(Math.floor(record.bestMs / 1000) % 60).padStart(2, "0")}`
                                  : record.best > 0 ? `${es ? "Llegaste a" : "You reached"} ${record.best} ${es ? "de" : "of"} ${steps} ${unit[language]}` : line[language]}</small></span>
                              <ChevronRight size={16}/>
                            </button>
                          );
                        })}
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
          {isModes && charting && <UniversePanel language={language} invited={invited} onFly={onUniverse} onClose={() => setCharting(false)} />}
          {isTactics && (
            <div className="orbi-ux10c-tactics">
              <div className="orbi-ux10c-formation-grid" role="group"
                aria-label={es ? "Seis formaciones tácticas" : "Six tactical formations"}>
                {formations.map((f, index) => {
                  const type = TACTICAL_FORMATION_IDS[index];
                  const brief = getFormationBrief(type, language);
                  return (
                    <button type="button" className="orbi-ux10c-formation"
                      key={f.key} data-formation={type} aria-pressed={selectedFormation === type}
                      onClick={() => setSelectedFormation(type)}>
                      <div className="orbi-ux11b-card-art"><FormationDiagram type={type} language={language} /></div>
                      <div className="orbi-ux11b-card-copy">
                        <strong>{es ? f.es : f.en} <kbd aria-hidden="true">{index + 1}</kbd></strong>
                        <em>{brief.effect}</em>
                      </div>
                    </button>
                  );
                })}
              </div>
              <aside className="orbi-ux11b-formation-info" aria-live="polite">
                <strong>{getFormationBrief(selectedFormation, language).name}</strong>
                <span>{getFormationBrief(selectedFormation, language).effect}</span>
                <small>{getFormationBrief(selectedFormation, language).tradeoff}</small>
              </aside>
              <div className="orbi-lab-doors">
              <button type="button" className="orbi-ux10c-manual" data-testid="orbi-ux09b-formation-manual"
                onClick={() => onOpen("HOW_TO", "HANGAR")}><Radio size={17}/>{es ? "Cómo se juega" : "How to play"}<ChevronRight size={17}/></button>
              <button type="button" className="orbi-ux10c-manual orbi-lab-door" data-testid="orbi-tactics-lab" onClick={onLab}>
                <FlaskConical size={17}/>{es ? "Practícalo en el Laboratorio" : "Practise it in the Laboratory"}<ChevronRight size={17}/></button>
              </div>
            </div>
          )}
          {isCodex && codexPage === "SKY" && <SkyLog language={language} />}
          {isCodex && codexPage === "CREATURES" && <CreatureLog language={language} />}
          {isCodex && codexPage === "ENERGIES" && <EnergyCodex language={language} onOpenLegacy={() => onOpen("CODEX", "HANGAR")} />}
          {isInfo && (
            <p className="orbi-ux10c-info-hint">{es ? "DATOS Y CONFIGURACIÓN DEL PILOTO" : "PILOT DATA & CONFIGURATION"}</p>
          )}
        </div>
      )}
    </section>
  );
};
export default PremiumNativeNavigation;
