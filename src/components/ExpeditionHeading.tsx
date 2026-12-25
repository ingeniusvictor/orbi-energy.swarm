import React from "react";
import type { ExpeditionState } from "../game/expedition";

const TITLES = {
  COMPLETE: { es: "Expedición completada", en: "Expedition complete" },
  RETURNED: { es: "De vuelta en casa", en: "Back home" },
  LOST: { es: "La expedición se perdió", en: "The expedition was lost" },
} as const;
const STORY = {
  COMPLETE: { es: "La carga valió una vez y media.", en: "The cargo was worth one and a half times." },
  RETURNED: { es: "Elegiste volver con toda la carga.", en: "You chose to go home with the whole cargo." },
  LOST: { es: "Rescataste una parte de lo que llevabas.", en: "You rescued a part of what you carried." },
} as const;

/** ES-23C: what became of the boss of this trip. Today's universe starts again tomorrow, so nothing waits there. */
const huntStory = ({ quarry }: ExpeditionState, won: boolean, trophies: number, day: boolean, language: "es" | "en"): string | null => {
  const { name, broken } = quarry, es = language === "es";
  if (won) return es ? `${name} cayó.${trophies > 1 ? ` Es tu trofeo número ${trophies}.` : trophies === 1 ? " Es tu primer trofeo." : ""}`
    : `${name} fell.${trophies > 1 ? ` It is your trophy number ${trophies}.` : trophies === 1 ? " It is your first trophy." : ""}`;
  if (day || broken === 0) return null;
  return es ? `${name} te espera en la próxima, con ${broken === 1 ? "una pieza menos" : `${broken} piezas menos`}.`
    : `${name} waits for you in the next one, missing ${broken === 1 ? "a piece" : `${broken} pieces`}.`;
};

/** ES-16D: how the trip ended, and how far it went. */
export const ExpeditionHeading: React.FC<{ expedition: ExpeditionState; trophies?: number; day?: boolean; language: "es" | "en" }> = ({
  expedition, trophies = 0, day = false, language,
}) => {
  const hunt = huntStory(expedition, expedition.outcome === "COMPLETE", trophies, day, language);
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
      {hunt && <p data-hunt data-testid="orbi-expedition-hunt">{hunt}</p>}
      <strong>{expedition.secured} {language === "es" ? "créditos a salvo" : "credits safe"}</strong>
    </div>
  );
};
