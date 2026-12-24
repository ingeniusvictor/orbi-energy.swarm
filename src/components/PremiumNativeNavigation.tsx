import React, { useEffect, useState } from "react";
import { createDailyUniverse, dayKey, dayLabel, loadDailyRecord } from "../game/dailyUniverse";
import { EnergyCodex } from "./EnergyCodex";
import { SkyLog } from "./SkyLog";
import { PremiumMissionArtwork } from "./presentation/PremiumMissionArtwork";
import { SCORE_ATTACK_DURATION_MS } from "../game/scoreAttackTimeboxProjection";
import { FormationDiagram, getFormationBrief, TACTICAL_FORMATION_IDS } from "./FormationDiagram";
import { FormationType } from "../game/types";
import { prewarmWorldArt } from "../game/forgedWorlds";
import { preloadAsteriaPremiumWorld } from "../game/asteriaPremiumRenderer";
import {
  ArrowLeft, Atom, BookOpen, ChevronRight, Compass, Cpu, Gamepad2,
  Globe, Info, Infinity as InfinityIcon, LockKeyhole, Play, Settings, Shield, Sparkles, Zap,
  Gauge, Map as MapIcon, Orbit, Radio, Target, Move,
} from "lucide-react";
import type { MobileLaunchLayer, MobileLaunchSection, MobileLaunchTab } from "./MobileLaunchNavigation";

/**
 * UX10-C. Fully composited cinematic launch: the background has NO baked
 * labels or buttons. All identity, translations, counters and actions are
 * accessible HTML. The same geometry is used for ES/EN.
 */
interface Props {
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
  onWorldRoute: () => void;
  onFerrumRoute: () => void;
  onPyraRoute: () => void;
  nanoCredits?: number;
  purifiedEnergy?: number;
  hasInfiniteRecord: boolean;
  onInfinite: () => void;
  audioMuted: boolean;
  musicEnabled: boolean;
  soundEffectsEnabled: boolean;
  onAudioToggle: () => void;
  onMusicToggle: () => void;
  onEffectsToggle: () => void;
}

const pages = [
  { key: "modes", Icon: Gamepad2, tab: "MAIN", section: "PLAY", es: "Modos de juego", en: "Game modes", esSub: "Campaña y desafíos", enSub: "Campaign and challenges", id: "orbi-mobile-menu-main-play" },
  { key: "hangar", Icon: Cpu, tab: "MAIN", section: "HANGAR", es: "Hangar y registro", en: "Hangar & records", esSub: "Piloto y progreso", enSub: "Pilot and progress", id: "orbi-mobile-menu-main-hangar" },
  { key: "tactics", Icon: Compass, tab: "HOW_TO", section: "PLAY", es: "Táctica", en: "Tactics", esSub: "Seis formaciones EVO8", enSub: "Six EVO8 formations", id: "orbi-mobile-menu-how_to-info" },
  { key: "codex", Icon: BookOpen, tab: "CODEX", section: "PLAY", es: "Códice", en: "Codex", esSub: "Las energías ORBI", enSub: "The ORBI energies", id: "orbi-mobile-menu-codex-info" },
  { key: "controls", Icon: Shield, tab: "CONTROLS", section: "PLAY", es: "Controles", en: "Controls", esSub: "Domina tu enjambre", enSub: "Master your swarm", id: "orbi-mobile-menu-controls-info" },
  { key: "settings", Icon: Settings, tab: "SETTINGS", section: "PLAY", es: "Ajustes", en: "Settings", esSub: "Audio y rendimiento", enSub: "Audio and performance", id: "orbi-mobile-menu-settings-info" },
  { key: "about", Icon: Info, tab: "ABOUT", section: "PLAY", es: "Acerca de", en: "About", esSub: "Universo ORBI", enSub: "The ORBI universe", id: "orbi-mobile-menu-about-info" },
] as const;

const formations = [
  { key: "01", Icon: Target, es: "Línea de Asalto", en: "Assault Line", descEs: "Bloquea disparos", descEn: "Blocks shots" },
  { key: "02", Icon: Orbit, es: "Círculo Colector", en: "Collector Circle", descEs: "Daño máximo", descEn: "Maximum damage" },
  { key: "03", Icon: Zap, es: "Delta Convergente", en: "Convergent Delta", descEs: "Empuja a la multitud", descEn: "Shoves the crowd" },
  { key: "04", Icon: Shield, es: "Escudo Protector", en: "Protective Shield", descEs: "Mayor alcance", descEn: "Longer range" },
  { key: "05", Icon: Move, es: "Guardia Cruzada", en: "Cross Guard", descEs: "Devuelve disparos", descEn: "Reflects shots" },
  { key: "06", Icon: Sparkles, es: "Delta Concéntrica", en: "Concentric Delta", descEs: "Críticos y movilidad", descEn: "Criticals and mobility" },
] as const;

const modes = [
  { key: "campaign", Icon: Sparkles, es: "CAMPAÑA", en: "CAMPAIGN", descEs: "Explora sectores, recluta energías y protege a ENERGY de Blackout.", descEn: "Explore sectors, recruit energies and protect ENERGY against Blackout.", testId: "orbi-mobile-campaign", lock: false },
  { key: "expedition", Icon: MapIcon, es: "EXPEDICIÓN", en: "EXPEDITION",
    descEs: "Cinco paradas en un mapa que eliges tú. Trae la carga a casa o arriésgala por más.",
    descEn: "Five stops on a map you choose. Bring the cargo home or risk it for more.",
    testId: "orbi-mobile-expedition", lock: false },
  { key: "score", Icon: Gauge, es: "SCORE ATTACK", en: "SCORE ATTACK", descEs: "Desafío contrarreloj: consigue la mejor puntuación.", descEn: "Race the clock and set a new high score.", testId: "orbi-mobile-score-attack", lock: false },
  { key: "route", Icon: Compass, es: "TRAVESÍA DE MUNDOS", en: "WORLD TRAVERSAL",
    descEs: "Cada mundo tiene sus criaturas, su paisaje y su propio jefe.",
    descEn: "Each world has its own creatures, scenery and boss.",
    testId: "orbi-mobile-world-route", lock: false },
  { key: "infinite", Icon: LockKeyhole, es: "INFINITE", en: "INFINITE", descEs: "Viaja sin fin por ASTERIA, FERRUM, PYRA y las Grietas. Se abre al vencer la campaña.", descEn: "Travel endlessly through ASTERIA, FERRUM, PYRA and the Rifts. Opens after the campaign.", testId: "orbi-mobile-infinite-locked", lock: true },
] as const;

/** ES-14C: key art composed from the game's own renders (art/blender/keyart.py).
 * The vector scene stays underneath while an image loads. */
const MODE_ART = {
  campaign: "mode-campaign", expedition: "mode-expedition", score: "mode-score", route: "mode-worlds", infinite: "mode-infinite",
} as const;
const HUB_ART = {
  modes: "mode-campaign", hangar: "hub-hangar", tactics: "hub-tactics",
  codex: "hub-codex", about: "hub-about",
} as const;
const keyArt = (name: string) => `${import.meta.env.BASE_URL}assets/forged/menu/${name}.webp`;
const worldArt = (world: "asteria" | "ferrum" | "pyra") =>
  ({ "--orbi-es14-world": `url('${keyArt(`world-${world}`)}')` }) as React.CSSProperties;

export const PremiumNativeNavigation: React.FC<Props> = ({
  layer, section, tab, language, onLanguage, onEnter, onBack, onOpen,
  onPlay, onScoreAttack, onExpedition, onDaily, onWorldRoute, onFerrumRoute, onPyraRoute, nanoCredits = 0, purifiedEnergy = 0, hasInfiniteRecord, onInfinite,
  audioMuted, musicEnabled, soundEffectsEnabled, onAudioToggle, onMusicToggle, onEffectsToggle,
}) => {
  const es = language === "es";
  const today = createDailyUniverse(dayKey(new Date()));
  const bestToday = loadDailyRecord(today.key).best;
  const [codexPage, setCodexPage] = useState<"ENERGIES" | "SKY">("ENERGIES");
  const [selectedMode, setSelectedMode] = useState("campaign");
  const [selectedFormation, setSelectedFormation] = useState<FormationType>(FormationType.LINE);
  const cleanArt = "url('" + import.meta.env.BASE_URL + "ux09/orbi-command-world.svg')";
  // Crop ONLY the text-free left illustrated region of the approved cinematic WebP.
  // All interactive copy and controls stay native and identical in ES/EN.
  const cinematicPortrait = "url('" + import.meta.env.BASE_URL + "ux09/premium/welcome.webp')";
  const current = pages.find(item => item.tab === tab && item.section === section);
  const nativeBackgroundStyle = { "--ux10c-clean-art": cleanArt, "--ux10c-hero-art": cinematicPortrait, "--orbi-ux09-world": cleanArt } as React.CSSProperties;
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
            <span className="orbi-ux10c-beta">PUBLIC BETA · v0.2.0-beta.1 <span>—</span> © 2026 ORBI ECOSYSTEM</span>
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
                <h2>{es ? "CENTRO DE MANDO" : "COMMAND CENTER"}</h2>
              </div>
            </div>
            <div className="orbi-ux10c-header-actions">
              <div className="orbi-ux10c-resource" title={es ? "Nanocréditos acumulados" : "Accumulated nano credits"}><Zap size={16} aria-hidden="true"/><span>{nanoCredits.toLocaleString(language)}</span><small>NC</small></div>
              <div className="orbi-ux10c-resource" title={es ? "Energía purificada" : "Purified energy"}><Atom size={16} aria-hidden="true"/><span>{purifiedEnergy.toLocaleString(language)}</span><small>PE</small></div>
              {langPicker}
              <button className="orbi-ux10c-back" type="button" aria-label={es ? "Volver a portada" : "Back to title"} onClick={onBack}><ArrowLeft size={20}/></button>
            </div>
          </header>
          <div className="orbi-mobile-launch__tiles orbi-ux09-command-grid orbi-ux10c-command-grid">
            {pages.map((item, i) => (
              <button type="button" key={item.key}
                data-testid={item.id}
                className={"orbi-ux09-tile orbi-ux10c-tile orbi-ux10c-tile--" + item.key}
                onClick={() => onOpen(item.tab, item.section)}>
                <div className="orbi-ux10c-tile-picture" aria-hidden="true">
                  <PremiumMissionArtwork scene={item.key} />
                  {item.key in HUB_ART && (
                    <img className="orbi-es14-key-art" src={keyArt(HUB_ART[item.key as keyof typeof HUB_ART])}
                      alt="" width={760} height={560} decoding="async" draggable={false} />
                  )}
                  <span className="orbi-ux11f-tile-icon"><item.Icon size={17} strokeWidth={1.8}/></span>
                  <span className="orbi-ux10c-tile-rune">{String(i + 1).padStart(2, "0")}</span>
                </div>
                <div className="orbi-ux10c-tile-copy">
                  <span className="orbi-ux10c-tile-index">{String(i + 1).padStart(2, "0")} / 07 <ChevronRight size={13}/></span>
                  <strong>{es ? item.es : item.en}</strong>
                  <small>{es ? item.esSub : item.enSub}</small>
                </div>
              </button>
            ))}
          </div>
          <footer className="orbi-ux10c-footnote"><span className="orbi-ux10c-edition-led"/> ORBI SYSTEMS ONLINE <span>© ORBI ECOSYSTEM · 2026</span></footer>
        </div>
      )}
      {layer === "DETAIL" && (
        <div className={"orbi-ux10c-detail" + (isInfo ? " orbi-ux10c-detail--info" : "") + (isTactics ? " orbi-ux10c-detail--tactics" : "") + (isCodex ? " orbi-ux10c-detail--codex" : "")}>
          <header className="orbi-ux10c-detail-header">
            <div><span className="orbi-ux10c-overline">ORBI // {section === "HANGAR" ? "HANGAR" : "MISSION CONTROL"}</span>
              <h2>{isModes ? (es ? "MODOS DE JUEGO" : "GAME MODES") :
                isTactics ? (es ? "TÁCTICA Y FORMACIONES" : "TACTICS & FORMATIONS") :
                  (es ? current?.es : current?.en) || (es ? "CENTRO DE MANDO" : "COMMAND CENTER")}</h2>
            </div>
            <div className="orbi-ux10c-header-actions">
              {isCodex && (
                <div className="orbi-es19-codex-tabs" role="group" aria-label={es ? "Páginas del códice" : "Codex pages"}>
                  <button type="button" aria-pressed={codexPage === "ENERGIES"} onClick={() => setCodexPage("ENERGIES")}>{es ? "Energías" : "Energies"}</button>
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
                      {mode.key === "campaign" ? "EVO8 · ORBI" :
                        mode.key === "expedition" ? (es ? "UNOS 10 MIN" : "ABOUT 10 MIN") :
                        mode.key === "score" ? `${SCORE_ATTACK_DURATION_MS / 1000}s · SCORE` :
                        mode.key === "route" ? (es ? "3 MUNDOS · 3 JEFES" : "3 WORLDS · 3 BOSSES") :
                        hasInfiniteRecord ? (es ? "ACCESO DIRECTO" : "DIRECT ACCESS") :
                          (es ? "ACCESO CONDICIONAL" : "CONDITIONAL ACCESS")}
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
                      : es ? mode.descEs : mode.descEn}</p>
                    {mode.key === "infinite" && hasInfiniteRecord ? (
                      <button type="button" data-testid="orbi-infinite-start" className="orbi-ux10c-mode-start"
                        onClick={onInfinite} onFocus={() => setSelectedMode("infinite")}>
                        <Play size={15} fill="currentColor" />{es ? "INICIAR" : "START"}<ChevronRight size={16}/>
                      </button>
                    ) : mode.key === "expedition" ? (
                      <>
                        <button type="button" data-testid={mode.testId} className="orbi-ux10c-mode-start"
                          onClick={onExpedition} onFocus={() => setSelectedMode("expedition")}>
                          <Play size={15} fill="currentColor" />{es ? "INICIAR" : "START"}<ChevronRight size={16}/>
                        </button>
                        <button type="button" data-testid="orbi-mobile-daily" className="orbi-ux10c-mode-start orbi-es14-world orbi-es19-daily"
                          style={{ "--orbi-es14-world": `url('${keyArt("mode-infinite")}')` } as React.CSSProperties}
                          onClick={onDaily} onFocus={() => setSelectedMode("expedition")}>
                          <Play size={15} fill="currentColor" />
                          <span className="orbi-es14-world-name"><b>{es ? "UNIVERSO DEL DÍA" : "TODAY'S UNIVERSE"}</b>
                            <small>{bestToday > 0 ? `${es ? "TU MEJOR HOY" : "YOUR BEST TODAY"}: ${bestToday.toLocaleString(language)}`
                              : `${dayLabel(today.key, language)} · ${today.name[language]}`}</small></span>
                          <ChevronRight size={16}/>
                        </button>
                      </>
                    ) : mode.lock ? (
                      <div className="orbi-ux10c-mode-locked" data-testid="orbi-mobile-infinite-locked" aria-disabled="true"><LockKeyhole size={15}/>{hasInfiniteRecord ? (es ? "DESDE CAMPAÑA" : "FROM CAMPAIGN") : (es ? "BLOQUEADO" : "LOCKED")}</div>
                    ) : (
                      <>
                        <button type="button" data-testid={mode.testId}
                          className={"orbi-ux10c-mode-start" + (mode.key === "route" ? " orbi-es14-world" : "")}
                          style={mode.key === "route" ? worldArt("asteria") : undefined}
                          onClick={mode.key === "campaign" ? onPlay : mode.key === "route" ? onWorldRoute : onScoreAttack}
                          onFocus={() => setSelectedMode(mode.key)}><Play size={15} fill="currentColor" />{mode.key === "route"
                            ? <span className="orbi-es14-world-name"><b>ASTERIA</b><small>{es ? "UMBRAL ORBITAL" : "ORBITAL THRESHOLD"}</small></span>
                            : es ? "INICIAR" : "START"}<ChevronRight size={16}/></button>
                        {mode.key === "route" && (
                          <>
                            <button type="button" data-testid="orbi-mobile-ferrum-world"
                              className="orbi-ux10c-mode-start orbi-es14-world" style={worldArt("ferrum")} onClick={onFerrumRoute}>
                              <Play size={15} fill="currentColor"/><span className="orbi-es14-world-name"><b>FERRUM</b><small>{es ? "CIUDAD MECÁNICA" : "MECHANICAL CITY"}</small></span><ChevronRight size={16}/>
                            </button>
                            <button type="button" data-testid="orbi-mobile-pyra-world"
                              className="orbi-ux10c-mode-start orbi-es14-world" style={worldArt("pyra")} onClick={onPyraRoute}>
                              <Play size={15} fill="currentColor"/><span className="orbi-es14-world-name"><b>PYRA</b><small>{es ? "NÚCLEO MAGMÁTICO" : "MAGMA CORE"}</small></span><ChevronRight size={16}/>
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
          {isTactics && (
            <div className="orbi-ux10c-tactics">
              <p className="orbi-ux11b-tactics-intro">
                {es ? "Selecciona una formación para consultar su geometría y sus ventajas reales. Durante la partida: teclas 1–6 o selector táctil."
                    : "Select a formation to inspect its geometry and verified benefits. In battle: keys 1–6 or the touch selector."}
              </p>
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
                        <span>{f.key} / 06</span>
                        <strong>{es ? f.es : f.en}</strong>
                        <small>{brief.shape}</small>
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
              <button type="button" className="orbi-ux10c-manual" data-testid="orbi-ux09b-formation-manual"
                onClick={() => onOpen("HOW_TO", "HANGAR")}><Radio size={17}/>{es ? "ABRIR MANUAL TÁCTICO" : "OPEN TACTICAL MANUAL"}<ChevronRight size={17}/></button>
            </div>
          )}
          {isCodex && codexPage === "SKY" && <SkyLog language={language} />}
          {isCodex && codexPage === "ENERGIES" && <EnergyCodex language={language} onOpenLegacy={() => onOpen("CODEX", "HANGAR")} />}
          {layer === "DETAIL" && tab === "SETTINGS" && section === "PLAY" && (
            <div className="orbi-ux12-launch-audio" data-testid="orbi-native-audio-settings"
              role="group" aria-label={es ? "Controles de audio" : "Audio controls"}>
              <button type="button" data-testid="orbi-native-music" aria-pressed={musicEnabled} onClick={onMusicToggle}>
                <strong>{es ? "MÚSICA DE FONDO" : "BACKGROUND MUSIC"}</strong>
                <span>{es ? "Exploración, combate y jefes" : "Exploration, battle and bosses"}</span>
                <b>{musicEnabled ? "ON" : "OFF"}</b>
              </button>
              <button type="button" data-testid="orbi-native-effects" aria-pressed={soundEffectsEnabled} onClick={onEffectsToggle}>
                <strong>{es ? "EFECTOS DE SONIDO" : "SOUND EFFECTS"}</strong>
                <span>{es ? "Disparos, alertas y habilidades" : "Shots, alerts and abilities"}</span>
                <b>{soundEffectsEnabled ? "ON" : "OFF"}</b>
              </button>
              <button type="button" data-testid="orbi-native-master-audio" aria-pressed={!audioMuted} onClick={onAudioToggle}>
                <strong>{es ? "AUDIO GENERAL" : "MASTER AUDIO"}</strong>
                <span>{es ? "Silenciar todos los sonidos" : "Mute every audio channel"}</span>
                <b>{audioMuted ? "OFF" : "ON"}</b>
              </button>
            </div>
          )}
          {isInfo && (
            <p className="orbi-ux10c-info-hint">{es ? "DATOS Y CONFIGURACIÓN DEL PILOTO" : "PILOT DATA & CONFIGURATION"}</p>
          )}
        </div>
      )}
    </section>
  );
};
export default PremiumNativeNavigation;
