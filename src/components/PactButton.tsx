import React from "react";
import { getEvo8VisualStage } from "../game/orbiEvolution";
import { pactOf, type PactId } from "../game/orbiPact";
import { OrbiMini } from "./command/OrbiMini";

interface PactButtonProps {
  offer: PactId | null;
  levels: readonly [number, number];
  language: "es" | "en";
  touch: boolean;
  onSeal: () => void;
}

/** ES-26A: two who could be one. Only on screen while they can. */
export const PactButton: React.FC<PactButtonProps> = ({ offer, levels, language, touch, onSeal }) => {
  if (!offer) return null;
  const es = language === "es", { pair, name, does, color } = pactOf(offer);
  const face = (level: number) => (getEvo8VisualStage(level) - 1) as 0 | 1 | 2 | 3;
  return (
    <button
      type="button"
      key={offer}
      className="orbi-pact"
      data-touch={touch ? "true" : "false"}
      data-testid="orbi-pact"
      style={{ "--pact": color } as React.CSSProperties}
      aria-label={es ? `Pacto de ${pair[0]} y ${pair[1]}: ${name.es}. ${does.es}. Veinte segundos.`
        : `Pact of ${pair[0]} and ${pair[1]}: ${name.en}. ${does.en}. Twenty seconds.`}
      onPointerDown={(event) => { event.preventDefault(); event.stopPropagation(); onSeal(); }}
      onClick={(event) => { if (event.detail === 0) onSeal(); }}
    >
      <span aria-hidden="true"><OrbiMini energy={pair[0]} stage={face(levels[0])} /><OrbiMini energy={pair[1]} stage={face(levels[1])} /></span>
      <strong>{es ? "Pacto" : "Pact"}</strong>
      {!touch && <kbd>V</kbd>}
    </button>
  );
};
