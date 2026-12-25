import React, { useEffect, useState } from "react";
import { ArrowLeft, Camera, Keyboard, LogOut, Orbit, Play, RotateCcw, Settings, Volume2, VolumeX } from "lucide-react";
import { playClickSound } from "../game/audio";
import type { PlantId } from "../game/powerPlants";
import type { AnatomyPlace, AnatomyState } from "../game/swarmAnatomy";
import { getEvo8VisualStage } from "../game/orbiEvolution";
import { TRAITS, type OrbiTrait } from "../game/orbiMemory";
import type { GameStats, OrbiEnergyId } from "../game/types";
import { useGameTranslation } from "../i18n";
import { ControlsGuide } from "./command/ControlsGuide";
import { OrbiMini } from "./command/OrbiMini";
import { SettingsPanel, type GameSettings } from "./command/SettingsPanel";
import { SwarmAnatomyPanel } from "./SwarmAnatomyPanel";

interface PauseMenuProps {
  onResume: () => void;
  onRestart: () => void;
  onExitToMenu: () => void;
  onEnterPhotoMode: () => void;
  audioMuted: boolean;
  musicEnabled: boolean;
  soundEffectsEnabled: boolean;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onToggleEffects: () => void;
  /** ES-20B: the same settings as the menu, saved the same way. */
  stats: GameStats;
  onChangeSettings: GameSettings["onChange"];
  sector: number;
  /** What to call this place when it is not a sector. */
  place?: string;
  score: number;
  /** ES-16C: who sits in the Heart, the Halo and the Trail of this run. */
  anatomy: AnatomyState["places"];
  onCycleAnatomy: (place: AnatomyPlace) => void;
  /** ES-18A: which energies are on board, and wiring a whole power plant. */
  ownedEnergies: readonly string[];
  onLightPlant: (id: PlantId) => void;
  /** ES-25A: who already is somebody, and why. */
  heroes?: readonly { id: string; energy: OrbiEnergyId; level: number; trait: OrbiTrait; count: number }[];
  /** The R key opens the pause on this question. */
  asksRestart?: boolean;
}

type View = "MENU" | "ANATOMY" | "SETTINGS" | "CONTROLS" | "RESTART" | "EXIT";

/** ES-20B: the battle stays in sight, frozen, and the menu is written over the dark side of it. */
export const PauseMenu: React.FC<PauseMenuProps> = ({
  onResume, onRestart, onExitToMenu, onEnterPhotoMode,
  audioMuted, musicEnabled, soundEffectsEnabled, onToggleMute, onToggleMusic, onToggleEffects,
  stats, onChangeSettings, sector, place = `Sector ${sector}`, score, anatomy, onCycleAnatomy, ownedEnergies, onLightPlant, heroes = [], asksRestart = false,
}) => {
  const { language, setLanguage } = useGameTranslation();
  const es = language === "es";
  const [view, setView] = useState<View>(asksRestart ? "RESTART" : "MENU");
  useEffect(() => { if (asksRestart) setView("RESTART"); }, [asksRestart]);
  const go = (next: View) => { playClickSound(); setView(next); };
  const back = es ? "Volver a la pausa" : "Back to the pause";
  const title: Readonly<Record<View, string>> = {
    MENU: es ? "Pausa" : "Paused",
    ANATOMY: es ? "Tu enjambre" : "Your swarm",
    SETTINGS: es ? "Ajustes" : "Settings",
    CONTROLS: es ? "Controles" : "Controls",
    RESTART: es ? "¿Empezar otra partida?" : "Start another run?",
    EXIT: es ? "¿Volver al menú?" : "Back to the menu?",
  };

  return (
    <div
      id="pause-menu-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-menu-title"
      aria-describedby="pause-menu-state"
      data-view={view}
    >
      <div id="pause-menu-container" key={view}>
        <header>
          {view === "ANATOMY" && (
            <button id="back-from-anatomy" type="button" className="orbi-cmd-back" autoFocus aria-label={back}
              onClick={() => go("MENU")}><ArrowLeft size={22} aria-hidden="true" /></button>
          )}
          {view === "SETTINGS" && (
            <button id="back-from-settings" type="button" className="orbi-cmd-back" autoFocus aria-label={back}
              onClick={() => go("MENU")}><ArrowLeft size={22} aria-hidden="true" /></button>
          )}
          {view === "CONTROLS" && (
            <button id="back-from-controls" type="button" className="orbi-cmd-back" autoFocus aria-label={back}
              onClick={() => go("MENU")}><ArrowLeft size={22} aria-hidden="true" /></button>
          )}
          <h2 id="pause-menu-title">{title[view]}</h2>
          <p id="pause-menu-state">
            {es ? `${place} · ${score.toLocaleString("es-CL")} puntos` : `${place} · ${score.toLocaleString("en-US")} points`}
          </p>
        </header>

        {view === "MENU" && (
          <nav className="orbi-pause-actions" aria-label={es ? "Menú de pausa" : "Pause menu"}>
            <button id="resume-btn" type="button" autoFocus onClick={() => { playClickSound(); onResume(); }}>
              <Play size={22} fill="currentColor" aria-hidden="true" />{es ? "Seguir" : "Resume"}
            </button>
            <button id="anatomy-btn" type="button" onClick={() => go("ANATOMY")}>
              <Orbit size={20} aria-hidden="true" /><span>{es ? "Enjambre" : "Swarm"}
                <small>{es ? "Corazón, Halo, Estela, centrales y rasgos" : "Heart, Halo, Trail, power plants and traits"}</small></span>
            </button>
            <button id="settings-btn" type="button" onClick={() => go("SETTINGS")}>
              <Settings size={20} aria-hidden="true" />{es ? "Ajustes" : "Settings"}
            </button>
            <button id="controls-btn" type="button" onClick={() => go("CONTROLS")}>
              <Keyboard size={20} aria-hidden="true" />{es ? "Controles" : "Controls"}
            </button>
            {/* MODO FOTO / PHOTO MODE */}
            <button id="photo-mode-btn" type="button" onClick={() => { playClickSound(); onEnterPhotoMode(); }}>
              <Camera size={20} aria-hidden="true" />{es ? "Modo foto" : "Photo mode"}
            </button>
            <button id="audio-toggle-btn" type="button" aria-pressed={!audioMuted}
              onClick={() => { playClickSound(); onToggleMute(); }}>
              {audioMuted ? <VolumeX size={20} aria-hidden="true" /> : <Volume2 size={20} aria-hidden="true" />}
              {audioMuted ? (es ? "Sonido apagado" : "Sound off") : (es ? "Sonido encendido" : "Sound on")}
            </button>
            <button id="restart-btn" type="button" onClick={() => go("RESTART")}>
              <RotateCcw size={20} aria-hidden="true" />{es ? "Reiniciar" : "Restart"}
            </button>
            <button id="exit-btn" type="button" onClick={() => go("EXIT")}>
              <LogOut size={20} aria-hidden="true" />{es ? "Salir al menú" : "Exit to menu"}
            </button>
          </nav>
        )}

        {(view === "RESTART" || view === "EXIT") && (
          <div className="orbi-pause-ask" id={view === "RESTART" ? "confirm-restart-section" : "confirm-exit-section"}>
            <p>{es ? "Esta partida se pierde: los ORBI que reuniste y tus mejoras no se guardan."
              : "This run is lost: the ORBI you gathered and your upgrades are not kept."}</p>
            <button id="confirm-restart-no" type="button" autoFocus onClick={() => go("MENU")}>
              {es ? "No, seguir aquí" : "No, stay here"}
            </button>
            <button id="confirm-restart-yes" type="button" className="danger"
              onClick={() => { playClickSound(); if (view === "RESTART") onRestart(); else onExitToMenu(); }}>
              {view === "RESTART" ? (es ? "Sí, reiniciar" : "Yes, restart") : (es ? "Sí, salir" : "Yes, exit")}
            </button>
          </div>
        )}

        {view === "ANATOMY" && (
          <div id="anatomy-section">
            <SwarmAnatomyPanel places={anatomy} language={language} onCycle={onCycleAnatomy}
              owned={ownedEnergies} onLight={onLightPlant} />
            <section className="orbi-run-home orbi-pause-heroes" data-testid="orbi-pause-heroes">
              <h4>{es ? "ORBI con historia" : "ORBI with a story"}</h4>
              {heroes.length === 0 && <p>{es ? "Todavía nadie. Lo que hagan en esta partida decidirá quién es cada uno." : "Nobody yet. What they do in this run decides who each one is."}</p>}
              <ul>{heroes.map(({ id, energy, level, trait, count }) => (
                <li key={id}>
                  <OrbiMini energy={energy} stage={(getEvo8VisualStage(level) - 1) as 0 | 1 | 2 | 3} />
                  <span><b>{energy} <em>{TRAITS[trait].name[language]}</em></b>
                    <small>{TRAITS[trait].because(count)[language]} {TRAITS[trait].does[language]}</small></span>
                </li>
              ))}</ul>
            </section>
          </div>
        )}

        {view === "SETTINGS" && (
          <div id="settings-section">
            <SettingsPanel place="orbi-pause" language={language} onLanguage={setLanguage} settings={{
              stats, audioMuted, musicEnabled, soundEffectsEnabled,
              onToggleMute, onToggleMusic, onToggleEffects, onChange: onChangeSettings,
            }} />
          </div>
        )}

        {view === "CONTROLS" && (
          <div id="controls-section">
            <ControlsGuide language={language} />
          </div>
        )}
      </div>
    </div>
  );
};

export default PauseMenu;
