import React from "react";
import type { ExpeditionState } from "../game/expedition";

const TITLES = {
  COMPLETE: { es: "Expedición completada", en: "Expedition complete" },
  RETURNED: { es: "De vuelta en casa", en: "Back home" },
  LOST: { es: "La expedición se perdió", en: "The expedition was lost" },
} as const;
const STORY = {
  COMPLETE: { es: "Venciste al jefe y la carga valió una vez y media.", en: "You beat the boss, and the cargo was worth one and a half times." },
  RETURNED: { es: "Elegiste volver con toda la carga.", en: "You chose to go home with the whole cargo." },
  LOST: { es: "Rescataste una parte de lo que llevabas.", en: "You rescued a part of what you carried." },
} as const;

/** ES-16D: how the trip ended, and how far it went. */
export const ExpeditionHeading: React.FC<{ expedition: ExpeditionState; language: "es" | "en" }> = ({
  expedition, language,
}) => {
  const outcome = expedition.outcome === "TRAVELLING" ? "LOST" : expedition.outcome;
  const fallen = outcome === "LOST" ? expedition.path.length : 0;
  return (
    <div className="orbi-expedition-result" data-outcome={outcome} data-testid="orbi-expedition-result">
      <h2 id="run-result-title">{TITLES[outcome][language]}</h2>
      <ol aria-label={language === "es" ? "Paradas recorridas" : "Stops travelled"}>
        {expedition.map.map((_, index) => (
          <li key={index} data-state={index + 1 === fallen ? "fallen" : index < expedition.path.length ? "done" : "ahead"} />
        ))}
      </ol>
      <p>{STORY[outcome][language]}{expedition.eaten.length > 0 && (language === "es"
        ? ` El Devorador se comió ${expedition.eaten.length} ${expedition.eaten.length === 1 ? "mundo" : "mundos"} en el camino.`
        : ` The Devourer ate ${expedition.eaten.length} ${expedition.eaten.length === 1 ? "world" : "worlds"} on the way.`)}</p>
      <strong>{expedition.secured} {language === "es" ? "créditos a salvo" : "credits safe"}</strong>
    </div>
  );
};
