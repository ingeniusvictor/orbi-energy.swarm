import React from "react";
import { playClickSound } from "../../game/audio";
import { QualityPreset, type GameStats } from "../../game/types";

type Language = "es" | "en";

/** Every setting of the game and how to change it: the menu and the pause show the same ones. */
export interface GameSettings {
  stats: Pick<GameStats, "qualityPreset" | "screenShakeMode" | "flashIntensity" | "coreLabelsMode" | "bossLabelsMode" | "minimapMode">;
  audioMuted: boolean;
  musicEnabled: boolean;
  soundEffectsEnabled: boolean;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onToggleEffects: () => void;
  onChange: (change: Partial<GameSettings["stats"]>) => void;
}

interface RowProps { name: string; about?: string; children: React.ReactNode }
const Row: React.FC<RowProps> = ({ name, about, children }) => (
  <div className="orbi-set-row">
    <div className="orbi-set-words"><strong>{name}</strong>{about && <span>{about}</span>}</div>
    {children}
  </div>
);

interface ChoiceProps<T extends string> {
  label: string; value: T; options: readonly (readonly [T, string])[]; onPick: (value: T) => void;
}
const Choice = <T extends string>({ label, value, options, onPick }: ChoiceProps<T>) => (
  <div className="orbi-set-choice" role="group" aria-label={label}>
    {options.map(([id, text]) => (
      <button key={id} type="button" aria-pressed={value === id}
        onClick={() => { playClickSound(); onPick(id); }}>{text}</button>
    ))}
  </div>
);

/** A little sun that crosses its orbit: lit on the right, dark on the left. */
const Switch: React.FC<{ name: string; on: boolean; words: string; testId: string; onToggle: () => void }> =
  ({ name, on, words, testId, onToggle }) => (
    <button type="button" className="orbi-set-switch" data-testid={testId} aria-pressed={on} aria-label={name}
      onClick={onToggle}>
      <i aria-hidden="true" /><span>{words}</span>
    </button>
  );

interface Props {
  settings: GameSettings;
  language: Language;
  onLanguage: (language: Language) => void;
  /** Which screen it is in, for the automatic checks: orbi-native or orbi-pause. */
  place: "orbi-native" | "orbi-pause";
  children?: React.ReactNode;
}

/** ES-20B: sound, picture and comfort in one list, in plain words. */
export const SettingsPanel: React.FC<Props> = ({ settings, language, onLanguage, place, children }) => {
  const es = language === "es";
  const { stats, onChange } = settings;
  const state = (on: boolean) => on ? (es ? "Sí" : "On") : (es ? "No" : "Off");
  return (
    <div className="orbi-set" data-testid={`${place}-settings`}>
      <section data-testid={`${place}-audio-settings`} aria-label={es ? "Sonido" : "Sound"}>
        <h3>{es ? "Sonido" : "Sound"}</h3>
        <Row name={es ? "Música" : "Music"} about={es ? "La toca tu enjambre: cada energía suma su instrumento" : "Played by your swarm: each energy adds its instrument"}>
          <Switch name={es ? "Música" : "Music"} on={settings.musicEnabled} words={state(settings.musicEnabled)}
            testId={`${place}-music`} onToggle={settings.onToggleMusic} />
        </Row>
        <Row name={es ? "Efectos" : "Effects"} about={es ? "Disparos, avisos y habilidades" : "Shots, warnings and abilities"}>
          <Switch name={es ? "Efectos" : "Effects"} on={settings.soundEffectsEnabled} words={state(settings.soundEffectsEnabled)}
            testId={`${place}-effects`} onToggle={settings.onToggleEffects} />
        </Row>
        <Row name={es ? "Todo el sonido" : "All sound"} about={es ? "Apágalo para jugar en silencio" : "Turn it off to play in silence"}>
          <Switch name={es ? "Todo el sonido" : "All sound"} on={!settings.audioMuted} words={state(!settings.audioMuted)}
            testId={`${place}-master-audio`} onToggle={settings.onToggleMute} />
        </Row>
      </section>
      <section aria-label={es ? "Imagen" : "Picture"}>
        <h3>{es ? "Imagen" : "Picture"}</h3>
        <Row name={es ? "Calidad" : "Quality"} about={es ? "Si va lento, baja un nivel: el combate es el mismo" : "If it runs slowly, go one level down: combat stays the same"}>
          <Choice label={es ? "Calidad de imagen" : "Picture quality"} value={stats.qualityPreset}
            options={[[QualityPreset.LOW, es ? "Baja" : "Low"], [QualityPreset.MEDIUM, es ? "Media" : "Medium"],
              [QualityPreset.HIGH, es ? "Alta" : "High"], [QualityPreset.ULTRA, "Ultra"]]}
            onPick={(qualityPreset) => onChange({ qualityPreset })} />
        </Row>
        <Row name={es ? "Temblor de pantalla" : "Screen shake"}>
          <Choice label={es ? "Temblor de pantalla" : "Screen shake"} value={stats.screenShakeMode || "FULL"}
            options={[["FULL", es ? "Completo" : "Full"], ["REDUCED", es ? "Suave" : "Soft"], ["OFF", es ? "Nada" : "None"]]}
            onPick={(screenShakeMode) => onChange({ screenShakeMode })} />
        </Row>
        <Row name={es ? "Destellos" : "Flashes"} about={es ? "Suaves si te molestan los cambios bruscos de luz" : "Soft if sudden light bothers you"}>
          <Choice label={es ? "Destellos" : "Flashes"} value={stats.flashIntensity || "FULL"}
            options={[["FULL", es ? "Normales" : "Normal"], ["REDUCED", es ? "Suaves" : "Soft"]]}
            onPick={(flashIntensity) => onChange({ flashIntensity })} />
        </Row>
      </section>
      <section aria-label={es ? "En el combate" : "In combat"}>
        <h3>{es ? "En el combate" : "In combat"}</h3>
        <Row name="Radar">
          <Choice label="Radar" value={stats.minimapMode || "COMPACT"}
            options={[["FULL", es ? "Grande" : "Large"], ["COMPACT", es ? "Pequeño" : "Small"], ["OFF", es ? "Sin radar" : "None"]]}
            onPick={(minimapMode) => onChange({ minimapMode })} />
        </Row>
        <Row name={es ? "Nombres de los ORBI" : "ORBI names"}>
          <Choice label={es ? "Nombres de los ORBI" : "ORBI names"} value={stats.coreLabelsMode || "PROXIMITY"}
            options={[["FULL", es ? "Siempre" : "Always"], ["PROXIMITY", es ? "De cerca" : "Up close"], ["MINIMAL", es ? "Nunca" : "Never"]]}
            onPick={(coreLabelsMode) => onChange({ coreLabelsMode })} />
        </Row>
        <Row name={es ? "Avisos del jefe" : "Boss warnings"}>
          <Choice label={es ? "Avisos del jefe" : "Boss warnings"} value={stats.bossLabelsMode || "FULL"}
            options={[["FULL", es ? "Todos" : "All"], ["IMPORTANT", es ? "Importantes" : "Important"], ["OFF", es ? "Ninguno" : "None"]]}
            onPick={(bossLabelsMode) => onChange({ bossLabelsMode })} />
        </Row>
        <Row name={es ? "Idioma" : "Language"}>
          <Choice label={es ? "Idioma" : "Language"} value={language}
            options={[["es", "Español"], ["en", "English"]]} onPick={onLanguage} />
        </Row>
      </section>
      {children}
    </div>
  );
};
