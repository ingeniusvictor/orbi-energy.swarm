import React from "react";
import { playClickSound } from "../game/audio";
import { getCollectibleEnergyDefinition } from "../game/orbiEnergyCanon";
import {
  ANATOMY_PLACES, ANATOMY_TEXT, PLACE_TEXT, type AnatomyPlace, type AnatomyState,
} from "../game/swarmAnatomy";

interface SwarmAnatomyPanelProps {
  places: AnatomyState["places"];
  language: "es" | "en";
  onCycle: (place: AnatomyPlace) => void;
}

/** ES-16C: three places, one tap each to seat the next energy the pilot owns. */
export const SwarmAnatomyPanel: React.FC<SwarmAnatomyPanelProps> = ({ places, language, onCycle }) => (
  <div className="orbi-anatomy" data-testid="orbi-anatomy">
    <p className="orbi-anatomy-lead">
      {language === "es"
        ? "Toca un lugar para sentar otra de tus energías. El enjambre tarda un momento en reconectarse."
        : "Tap a place to seat another of your energies. The swarm takes a moment to reconnect."}
    </p>
    {ANATOMY_PLACES.map((place) => {
      const energy = places[place];
      const color = energy ? getCollectibleEnergyDefinition(energy).color : "#475569";
      return (
        <button
          key={place}
          type="button"
          className="orbi-anatomy-place"
          style={{ borderColor: color }}
          disabled={!energy}
          data-testid={`orbi-anatomy-${place.toLowerCase()}`}
          onClick={() => { playClickSound(); onCycle(place); }}
        >
          <span className="orbi-anatomy-dot" style={{ background: color }} aria-hidden="true" />
          <span className="orbi-anatomy-copy">
            <strong>
              {PLACE_TEXT[place].name[language]}
              <em style={{ color }}>{energy ?? (language === "es" ? "vacío" : "empty")}</em>
            </strong>
            <span>{energy ? ANATOMY_TEXT[place][energy][language] : PLACE_TEXT[place].what[language]}</span>
          </span>
        </button>
      );
    })}
  </div>
);
