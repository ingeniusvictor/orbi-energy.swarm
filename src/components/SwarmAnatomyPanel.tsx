import React from "react";
import { OrbiMini } from "./command/OrbiMini";
import { buildablePlants, findPlant, type PlantId } from "../game/powerPlants";
import { playClickSound } from "../game/audio";
import { getCollectibleEnergyDefinition } from "../game/orbiEnergyCanon";
import {
  ANATOMY_PLACES, ANATOMY_TEXT, PLACE_TEXT, type AnatomyPlace, type AnatomyState,
} from "../game/swarmAnatomy";

interface SwarmAnatomyPanelProps {
  places: AnatomyState["places"];
  language: "es" | "en";
  onCycle: (place: AnatomyPlace) => void;
  owned: readonly string[];
  onLight: (id: PlantId) => void;
}

/** ES-18A: every trio on board that is a power plant, one tap to wire it. */
const PlantList: React.FC<Pick<SwarmAnatomyPanelProps, "places" | "language" | "owned" | "onLight">> = ({
  places, language, owned, onLight,
}) => {
  const es = language === "es";
  const lit = findPlant(ANATOMY_PLACES.map((place) => places[place]));
  const plants = buildablePlants(new Set(owned));
  return (
    <section className="orbi-plants" data-testid="orbi-plants">
      <h3>{es ? "Centrales" : "Power plants"}</h3>
      {plants.length === 0 && (
        <p className="orbi-anatomy-lead">
          {es
            ? "Ciertos tríos de energías forman una central y cambian una regla. Recluta más energías para descubrirlas."
            : "Certain trios of energies form a power plant and change a rule. Recruit more energies to find them."}
        </p>
      )}
      <div className="orbi-plants-list">
        {plants.map((plant) => {
          const on = plant.id === lit?.id;
          return (
            <button
              key={plant.id}
              type="button"
              className="orbi-plant"
              style={{ "--plant": plant.color } as React.CSSProperties}
              aria-pressed={on}
              data-testid={`orbi-plant-${plant.id.toLowerCase()}`}
              onClick={() => { playClickSound(); if (!on) onLight(plant.id); }}
            >
              <svg viewBox="0 0 44 40" aria-hidden="true">
                <path d="M22 6 L38 33 L6 33 Z" />
                {([[22, 6], [38, 33], [6, 33]] as const).map(([cx, cy], index) => (
                  <circle key={plant.trio[index]} cx={cx} cy={cy} r="4.6"
                    fill={getCollectibleEnergyDefinition(plant.trio[index]).color} />
                ))}
              </svg>
              <span>
                <strong>{plant.name[language]}{on && <em>{es ? "encendida" : "lit"}</em>}</strong>
                <small>{plant.trio.join(" · ")}</small>
                <span>{plant.rule[language]}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};

/** ES-16C: three places, one tap each to seat the next energy the pilot owns. */
export const SwarmAnatomyPanel: React.FC<SwarmAnatomyPanelProps> = ({ places, language, onCycle, owned, onLight }) => (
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
          style={{ "--seat": color } as React.CSSProperties}
          disabled={!energy}
          data-testid={`orbi-anatomy-${place.toLowerCase()}`}
          onClick={() => { playClickSound(); onCycle(place); }}
        >
          {energy ? <OrbiMini energy={energy} /> : <span className="orbi-anatomy-empty" aria-hidden="true" />}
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
    <PlantList places={places} language={language} owned={owned} onLight={onLight} />
  </div>
);
