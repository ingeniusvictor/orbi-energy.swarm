import React, { useState } from "react";
import { createDailyUniverse, dayKey, dayLabel, loadDailyRecord } from "../game/dailyUniverse";
import { PremiumNativeNavigation } from "./PremiumNativeNavigation";
import { EnergyCodex } from "./EnergyCodex";
import { SkyLog } from "./SkyLog";
import {
  ArrowLeft, Atom, BookOpen, ChevronRight, Compass, Cpu, Gauge,
  Gamepad2, Globe, Info, LockKeyhole, Map as MapIcon, Play, Settings, Shield,
  Sparkles, Zap,
} from "lucide-react";

/** UX09: keep UX06's three launch layers and callback ownership intact. */
export type MobileLaunchLayer = "WELCOME" | "HUB" | "DETAIL";
export type MobileLaunchTab = "MAIN" | "HOW_TO" | "CONTROLS" | "SETTINGS" | "ABOUT" | "CODEX";
export type MobileLaunchSection = "PLAY" | "HANGAR";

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
  hasInfiniteRecord: boolean;
  onInfinite: () => void;
  audioMuted: boolean;
  musicEnabled: boolean;
  soundEffectsEnabled: boolean;
  onAudioToggle: () => void;
  onMusicToggle: () => void;
  onEffectsToggle: () => void;
  nanoCredits?: number;
  purifiedEnergy?: number;
}

export const MobileLaunchNavigation: React.FC<Props> = ({
  layer, section, tab, language, onLanguage, onEnter, onBack,
  onOpen, onPlay, onScoreAttack, onExpedition, onDaily, onWorldRoute, onFerrumRoute, onPyraRoute, hasInfiniteRecord, onInfinite,
  audioMuted, musicEnabled, soundEffectsEnabled, onAudioToggle, onMusicToggle, onEffectsToggle,
  nanoCredits = 0, purifiedEnergy = 0,
}) => {
  const es = language === "es";
  // Portrait fallback uses a text-free world illustration, never Spanish
  // buttons and logos baked into a WebP beneath real English controls.
  const worldImage = 'url("' + import.meta.env.BASE_URL + 'ux09/orbi-command-world.svg")';
  const [selectedMode, setSelectedMode] = useState<"CAMPAIGN" | "EXPEDITION" | "SCORE_ATTACK" | "WORLD_ROUTE" | "INFINITE">("CAMPAIGN");
  const [codexPage, setCodexPage] = useState<"ENERGIES" | "SKY">("SKY");
  const [landscape, setLandscape] = useState(() =>
    typeof window !== "undefined" && window.matchMedia("(orientation: landscape)").matches
  );
  React.useEffect(() => {
    const media = window.matchMedia("(orientation: landscape)");
    const update = () => setLandscape(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  // UX10-C: one native cinematic composition for BOTH ES and EN landscape.
  // Portrait retains its compact accessible UX09 layout and live controls.
  const artLayer = landscape;

  const choices = [
    { icon: Gamepad2, label: es ? "Modos de juego" : "Game modes", description: es ? "Campaña, desafío infinito y más" : "Campaign, survival and more", tab: "MAIN" as const, section: "PLAY" as const, art: "modes" },
    { icon: Cpu, label: es ? "Hangar y registro" : "Hangar & records", description: es ? "Gestiona y registra tu progreso" : "Manage and record progress", tab: "MAIN" as const, section: "HANGAR" as const, art: "hangar" },
    { icon: Compass, label: es ? "Táctica" : "Tactics", description: es ? "Formaciones y estrategias" : "Formations and strategies", tab: "HOW_TO" as const, art: "tactics" },
    { icon: BookOpen, label: "Codex", description: es ? "Energías y universo ORBI" : "Energy and ORBI lore", tab: "CODEX" as const, art: "codex" },
    { icon: Shield, label: es ? "Controles" : "Controls", description: es ? "Movimiento y sensibilidad" : "Movement and sensitivity", tab: "CONTROLS" as const, art: "controls" },
    { icon: Settings, label: es ? "Ajustes" : "Settings", description: es ? "Gráficos, sonido e idioma" : "Graphics, sound and language", tab: "SETTINGS" as const, art: "settings" },
    { icon: Info, label: es ? "Acerca de" : "About", description: es ? "Información y créditos" : "Information and credits", tab: "ABOUT" as const, art: "about" },
  ];
  const modes = [
    {
      id: "CAMPAIGN" as const, name: es ? "CAMPAÑA" : "CAMPAIGN", subtitle: es ? "INICIAR MISIÓN" : "START MISSION",
      description: es ? "Explora los mundos de ORBI, captura energías, evoluciona tus orbes y enfréntate a Blackout." : "Explore ORBI worlds, capture energy, evolve companions and face Blackout.",
      Icon: Sparkles, action: onPlay, locked: false, accent: "gold",
    },
    {
      id: "EXPEDITION" as const, name: es ? "EXPEDICIÓN" : "EXPEDITION", subtitle: es ? "UNOS 10 MINUTOS" : "ABOUT 10 MINUTES",
      description: es ? "Cinco paradas en un mapa que eliges tú. Trae la carga a casa o arriésgala por más." : "Five stops on a map you choose. Bring the cargo home or risk it for more.",
      Icon: MapIcon, action: onExpedition, locked: false, accent: "gold",
    },
    {
      id: "SCORE_ATTACK" as const, name: "SCORE ATTACK", subtitle: es ? "RETO CONTRARRELOJ" : "TIME ATTACK",
      description: es ? "Pon a prueba tus habilidades y consigue la mayor puntuación en el menor tiempo posible." : "Race the clock and earn your highest possible score.",
      Icon: Gauge, action: onScoreAttack, locked: false, accent: "cyan",
    },
    {
      id: "WORLD_ROUTE" as const,
      name: es ? "TRAVESÍA DE MUNDOS" : "WORLD TRAVERSAL",
      subtitle: es ? "ASTERIA · BETA" : "ASTERIA · BETA",
      description: es
        ? "Recorre ASTERIA en horizontal 2.5D con ENERGY y sus ORBI. Beta con combate y mejoras de Campaña."
        : "Travel across ASTERIA in 2.5D with ENERGY and its ORBIs. Beta with Campaign combat and upgrades.",
      Icon: Compass, action: onWorldRoute, locked: false, accent: "teal",
    },
    {
      id: "INFINITE" as const, name: "INFINITE", subtitle: es ? "DESBLOQUEAR EN CAMPAÑA" : "UNLOCK THROUGH CAMPAIGN",
      description: es ? "Sobrevive a oleadas interminables de enemigos y alcanza nuevas fronteras de puntuación." : "Survive endless enemy waves and reach new scoring frontiers.",
      Icon: LockKeyhole, action: undefined, locked: true, accent: "violet",
    },
  ];
  const today = createDailyUniverse(dayKey(new Date()));
  const best = loadDailyRecord(today.key).best;
  if (artLayer) return (
    <PremiumNativeNavigation layer={layer} section={section} tab={tab} language={language}
      onLanguage={onLanguage} onEnter={onEnter} onBack={onBack} onOpen={onOpen}
      onPlay={onPlay} onScoreAttack={onScoreAttack} onExpedition={onExpedition} onDaily={onDaily} onWorldRoute={onWorldRoute}
      onFerrumRoute={onFerrumRoute} onPyraRoute={onPyraRoute} hasInfiniteRecord={hasInfiniteRecord} onInfinite={onInfinite}
      audioMuted={audioMuted} musicEnabled={musicEnabled} soundEffectsEnabled={soundEffectsEnabled}
      onAudioToggle={onAudioToggle} onMusicToggle={onMusicToggle} onEffectsToggle={onEffectsToggle}
      nanoCredits={nanoCredits} purifiedEnergy={purifiedEnergy}/>
  );
  return (
    <section className="orbi-mobile-launch orbi-ux09" style={{ "--orbi-ux09-world": worldImage } as React.CSSProperties} data-testid="orbi-mobile-launch" data-layer={layer}
      aria-label={es ? "Centro de mando ORBI" : "ORBI command deck"}>
      <div className="orbi-ux09-scene" aria-hidden="true" />
      {layer === "WELCOME" && (
        <div className="orbi-mobile-launch__welcome orbi-ux09-welcome">
          <div className="orbi-ux09-identity">
            <span className="orbi-mobile-launch__kicker">ORBI ECOSYSTEM // ENERGY-01</span>
            <h1>ORBI <em>ENERGY</em> SWARM</h1>
            <p>{es ? "SISTEMA TÁCTICO DE ENJAMBRE" : "TACTICAL SWARM COMMAND SYSTEM"}</p>
            <button className="orbi-mobile-launch__primary" data-testid="orbi-mobile-enter"
              onClick={onEnter}><Play size={22} fill="currentColor" />{es ? "ENTRAR" : "ENTER"}</button>
            <div className="orbi-mobile-launch__languages" role="group" aria-label={es ? "Idioma" : "Language"}>
              <Globe size={17} aria-hidden="true" />
              <button aria-label="Español" aria-pressed={es} onClick={() => onLanguage("es")}>ES</button>
              <button aria-label="English" aria-pressed={!es} onClick={() => onLanguage("en")}>EN</button>
            </div>
            <span className="orbi-mobile-launch__version">PUBLIC BETA · v0.2.0-beta.1</span>
          </div>
        </div>
      )}
      {layer === "HUB" && (
        <div className="orbi-mobile-launch__hub orbi-ux09-hub">
          <header className="orbi-ux09-hub-header">
            <div className="orbi-ux09-brand">
              <img src={`${import.meta.env.BASE_URL}ux09/orbi-launcher.svg`} alt="" aria-hidden="true" />
              <div><b>ORBI <em>ENERGY SWARM</em></b><span>ORBI // COMMAND DECK</span><h2>{es ? "CENTRO DE MANDO" : "COMMAND CENTER"}</h2></div>
            </div>
            <div className="orbi-ux09-metrics" aria-label={es ? "Recursos registrados" : "Saved resources"}>
              <span title={es ? "Nanocréditos obtenidos" : "Earned nano credits"}><Zap size={14} aria-hidden="true"/>{nanoCredits.toLocaleString(language)}</span>
              <span title={es ? "Energía purificada" : "Purified energy"}><Atom size={14} aria-hidden="true"/>{purifiedEnergy.toLocaleString(language)}</span>
              <button onClick={onBack} aria-label={es ? "Volver a portada" : "Return to title"}><ArrowLeft size={22}/></button>
            </div>
          </header>
          <div className="orbi-mobile-launch__tiles orbi-ux09-command-grid">
            {choices.map(({icon:Icon, label, description, tab:destination, art, ...rest}, idx) => (
              <button key={art} className={`orbi-ux09-tile orbi-ux09-tile--${art}`}
                data-testid={`orbi-mobile-menu-${destination.toLowerCase()}-${"section" in rest ? rest.section?.toLowerCase() : "info"}`}
                onClick={() => onOpen(destination, "section" in rest ? rest.section : "PLAY")}>
                <div className="orbi-ux09-tile-art" aria-hidden="true"><Icon className="orbi-ux09-tile-hero-icon" size={52}/></div>
                <div className="orbi-ux09-tile-caption"><span className="orbi-ux09-tile-icon"><Icon size={20}/></span>
                  <div><strong>{String(idx + 1).padStart(2, "0")} &nbsp; {label}</strong><small>{description}</small></div>
                  <ChevronRight size={17}/></div>
              </button>
            ))}
          </div>
        </div>
      )}
      {layer === "DETAIL" && (
        <div className="orbi-mobile-launch__detail orbi-ux09-detail">
          <div className="orbi-mobile-launch__heading orbi-ux09-detail-heading">
            <span className="orbi-mobile-launch__kicker">ORBI // {section === "PLAY" ? "MISSION CONTROL" : "HANGAR"}</span>
            <h2>{tab === "MAIN" ? (section === "PLAY" ? (es ? "MODOS DE JUEGO" : "GAME MODES") : (es ? "HANGAR Y REGISTROS" : "HANGAR & RECORDS")) : choices.find(x => x.tab === tab)?.label}</h2>
            <button onClick={onBack} data-testid="orbi-mobile-menu-back" aria-label={es ? "Volver al centro de mando" : "Back to command center"}><ArrowLeft size={24}/></button>
          </div>
          {tab === "SETTINGS" && section === "PLAY" && (
            <div className="orbi-ux12-launch-audio" data-testid="orbi-portrait-audio-settings">
              <button type="button" onClick={onMusicToggle} aria-pressed={musicEnabled} data-testid="orbi-portrait-music">
                {es ? "MÚSICA" : "MUSIC"} · {musicEnabled ? "ON" : "OFF"}
              </button>
              <button type="button" onClick={onEffectsToggle} aria-pressed={soundEffectsEnabled} data-testid="orbi-portrait-effects">
                {es ? "EFECTOS" : "EFFECTS"} · {soundEffectsEnabled ? "ON" : "OFF"}
              </button>
              <button type="button" onClick={onAudioToggle} aria-pressed={!audioMuted} data-testid="orbi-portrait-master-audio">
                {es ? "AUDIO GENERAL" : "MASTER AUDIO"} · {!audioMuted ? "ON" : "OFF"}
              </button>
            </div>
          )}
          {/* Upright, the codex used to open an empty page. */}
          {tab === "CODEX" && section === "PLAY" && (
            <div className="orbi-portrait-codex">
              <div className="orbi-es19-codex-tabs" role="group" aria-label={es ? "Páginas del códice" : "Codex pages"}>
                <button type="button" aria-pressed={codexPage === "SKY"} onClick={() => setCodexPage("SKY")}>{es ? "Bitácora" : "Logbook"}</button>
                <button type="button" aria-pressed={codexPage === "ENERGIES"} onClick={() => setCodexPage("ENERGIES")}>{es ? "Energías" : "Energies"}</button>
              </div>
              {codexPage === "SKY" ? <SkyLog language={language} />
                : <EnergyCodex language={language} onOpenLegacy={() => onOpen("CODEX", "HANGAR")} />}
            </div>
          )}
          {tab === "MAIN" && section === "PLAY" && (
            <div className="orbi-ux09-modes-layout">
              <nav className="orbi-ux09-mode-sidebar" aria-label={es ? "Seleccionar modo" : "Select mode"}>
                {modes.map(mode => <button key={mode.id} className={`orbi-ux09-mode-nav orbi-ux09-mode-nav--${mode.accent}`}
                    aria-current={selectedMode === mode.id ? "true" : undefined} onClick={() => setSelectedMode(mode.id)}>
                  <mode.Icon size={22}/><span>{mode.name}</span>{mode.locked ? <LockKeyhole size={14}/> : <ChevronRight size={18}/>}
                </button>)}
              </nav>
              <div className="orbi-mobile-launch__modes orbi-ux09-mode-grid">
                {modes.map(mode => <article key={mode.id} className={`orbi-ux09-mode-card orbi-ux09-mode-card--${mode.accent}`}
                  data-selected={selectedMode === mode.id} data-locked={mode.locked}>
                    <div className="orbi-ux09-mode-art" aria-hidden="true"><mode.Icon size={56}/></div>
                    <div className="orbi-ux09-mode-text"><div className="orbi-ux09-mode-title">
                      {mode.locked ? <LockKeyhole size={22}/> : <mode.Icon size={22}/>}
                      <div><h3>{mode.name}</h3><strong>{mode.subtitle}</strong></div>
                    </div>
                      <p>{mode.description}</p>
                      {mode.id === "INFINITE" && hasInfiniteRecord ? (
                        <button data-testid="orbi-infinite-start" className="orbi-ux09-mode-action" onClick={onInfinite}>
                          {es ? "INICIAR" : "START"} <ChevronRight size={18}/>
                        </button>
                      ) : mode.locked ? (
                        <div className="orbi-ux09-mode-action orbi-ux09-mode-action--locked"
                          data-testid="orbi-mobile-infinite-locked" aria-disabled="true">
                          <LockKeyhole size={18}/>{hasInfiniteRecord ? (es ? "DESDE CAMPAÑA" : "FROM CAMPAIGN") : (es ? "BLOQUEADO" : "LOCKED")}
                        </div>
                      ) : (
                        <button data-testid={mode.id === "CAMPAIGN" ? "orbi-mobile-campaign" : mode.id === "EXPEDITION" ? "orbi-mobile-expedition" : mode.id === "WORLD_ROUTE" ? "orbi-mobile-world-route" : "orbi-mobile-score-attack"}
                          className="orbi-ux09-mode-action" onClick={mode.action}>
                          {es ? "INICIAR" : "START"} <ChevronRight size={18}/>
                        </button>
                      )}
                      {mode.id === "EXPEDITION" && (
                        <button type="button" data-testid="orbi-mobile-daily" className="orbi-ux09-mode-action" onClick={onDaily}>
                          {es ? "UNIVERSO DEL DÍA" : "TODAY'S UNIVERSE"} · {best > 0 ? `${es ? "TU MEJOR" : "YOUR BEST"} ${best.toLocaleString(language)}` : dayLabel(today.key, language).toUpperCase()}
                          <ChevronRight size={18}/>
                        </button>
                      )}
                      {mode.id === "WORLD_ROUTE" && (
                        <>
                          <button type="button" data-testid="orbi-mobile-ferrum-world"
                            className="orbi-ux09-mode-action" onClick={onFerrumRoute}>
                            {es ? "FERRUM · CIUDAD MECÁNICA" : "FERRUM · MECHANICAL CITY"}
                            <ChevronRight size={18}/>
                          </button>
                          <button type="button" data-testid="orbi-mobile-pyra-world"
                            className="orbi-ux09-mode-action" onClick={onPyraRoute}>
                            {es ? "PYRA · NÚCLEO MAGMÁTICO · ALFA" : "PYRA · MAGMA CORE · ALPHA"}
                            <ChevronRight size={18}/>
                          </button>
                        </>
                      )}
                    </div>
                  </article>)}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
