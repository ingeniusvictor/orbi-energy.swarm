import React from "react";
import type { FormationType, OrbiEnergyId } from "../../game/types";
import { planCircuit } from "../../game/swarmCircuit";
import { wireName } from "../../game/swarmCircuitArt";
import { FormationDiagram, getFormationBrief, TACTICAL_FORMATION_IDS } from "../FormationDiagram";
import { RelicBadge } from "./RelicBadge";

interface Props {
  language: "es" | "en";
  active: FormationType;
  onFormation: (type: FormationType) => void;
  upgrades: Readonly<Record<string, number>>;
  /** What this sector brings, in the pilot's language. */
  place: { title: string; advice: string };
  /** The energies that follow the pilot, in their order. */
  crew: readonly (OrbiEnergyId | undefined)[];
}

/** ES-20B: what can be decided in the middle of a fight, and nothing else. */
export const BattleTactics: React.FC<Props> = ({ language, active, onFormation, upgrades, place, crew }) => {
  const es = language === "es";
  const owned = Object.entries(upgrades).filter(([, stacks]) => stacks > 0);
  return (
    <div className="orbi-tactics" data-testid="orbi-battle-tactics">
      <section aria-label={es ? "Formaciones" : "Formations"}>
        <h3>{es ? "Formaciones" : "Formations"}</h3>
        <p>{es ? "La formación decide quién toca a quién. Dos ORBI conectados se cargan y disparan su reacción juntos."
          : "The formation decides who touches whom. Two connected ORBI charge up and fire their reaction together."}</p>
        <div className="orbi-tactical-premium-formation-grid">
          {TACTICAL_FORMATION_IDS.map((type, index) => {
            const brief = getFormationBrief(type, language);
            const wires = planCircuit(crew, type).map((wire) => wireName(wire, language));
            return (
              <button key={type} type="button" aria-pressed={active === type} onClick={() => onFormation(type)}>
                <FormationDiagram type={type} language={language} crew={crew} />
                <span>
                  <strong>{brief.name} <kbd>{index + 1}</kbd></strong>
                  <em>{brief.effect}</em>
                  {crew.length >= 3 && <b>{wires.length === 0
                    ? es ? "Sin conexiones con este equipo" : "No connections with this crew"
                    : `${es ? "Conecta" : "Connects"}: ${wires.join(", ").toLowerCase()}`}</b>}
                  <small>{es ? "A cambio: " : "In return: "}{brief.tradeoff.charAt(0).toLowerCase() + brief.tradeoff.slice(1)}</small>
                </span>
              </button>
            );
          })}
        </div>
      </section>
      <section aria-label={es ? "Este sector" : "This sector"}>
        <h3>{place.title}</h3>
        <p>{place.advice}</p>
      </section>
      <section aria-label={es ? "Tus mejoras" : "Your upgrades"}>
        <h3>{es ? "Tus mejoras" : "Your upgrades"}</h3>
        {owned.length === 0
          ? <p>{es ? "Todavía ninguna. Las eliges al terminar algunos sectores." : "None yet. You choose them after some sectors."}</p>
          : <ul>{owned.map(([id, stacks]) => <RelicBadge key={id} id={id} stacks={stacks} />)}</ul>}
      </section>
    </div>
  );
};
