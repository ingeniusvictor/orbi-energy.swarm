import React from "react";
import { ArrowLeft, Check, Download, Share2 } from "lucide-react";
import { getPhotoFilterProfile, PHOTO_FILTER_PROFILES, type PhotoFilterId } from "../game/photoMode";
import { useGameTranslation } from "../i18n";
import { forgedImage } from "./command/forgedUrl";

interface PhotoModeOverlayProps {
  activeFilterId: PhotoFilterId;
  visible: boolean;
  onPick: (id: PhotoFilterId) => void;
  onSave: () => void;
  onExit: () => void;
  /** What became of the last picture. */
  saved: "YES" | "NO" | null;
  /** A phone hands the picture to its other apps; a computer keeps a file. */
  shares: boolean;
}

/** ES-20D: five lenses floating over the frozen battle, and the shutter. */
export const PhotoModeOverlay: React.FC<PhotoModeOverlayProps> = ({
  activeFilterId, visible, onPick, onSave, onExit, saved, shares,
}) => {
  const { language } = useGameTranslation();
  const es = language === "es";
  const reach = visible ? 0 : -1;
  return (
    <div className="orbi-photo-mode-controls" role="toolbar" data-visible={visible}
      aria-label={es ? "Controles de modo foto" : "Photo mode controls"}
      aria-hidden={!visible} data-photo-filter={activeFilterId}>
      <button type="button" id="photo-mode-exit" className="orbi-cmd-back" tabIndex={reach} onClick={onExit}
        aria-label={es ? "Salir de modo foto" : "Exit photo mode"}><ArrowLeft size={22} aria-hidden="true" /></button>
      <div className="orbi-photo-lenses" role="radiogroup" aria-label={es ? "Lente" : "Lens"}>
        {PHOTO_FILTER_PROFILES.map((profile) => (
          <button key={profile.id} type="button" role="radio" id={`photo-lens-${profile.id.toLowerCase()}`} tabIndex={reach}
            aria-checked={profile.id === activeFilterId} aria-label={profile.name[language]} onClick={() => onPick(profile.id)}>
            <i style={{ backgroundImage: forgedImage("menu/world-asteria"), filter: profile.filter }} aria-hidden="true" />
          </button>
        ))}
        <strong aria-live="polite">{getPhotoFilterProfile(activeFilterId).name[language]}</strong>
      </div>
      <button type="button" id="photo-save" tabIndex={reach} onClick={onSave}>
        {saved === "YES" ? <Check size={20} aria-hidden="true" /> : shares ? <Share2 size={20} aria-hidden="true" /> : <Download size={20} aria-hidden="true" />}
        {saved === "YES" ? (es ? "Lista" : "Done")
          : saved === "NO" ? (es ? "No se pudo guardar" : "It could not be saved")
            : shares ? (es ? "Compartir foto" : "Share photo") : (es ? "Guardar foto" : "Save photo")}
      </button>
    </div>
  );
};
