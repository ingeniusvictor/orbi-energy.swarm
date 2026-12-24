import React, { useEffect, useRef } from "react";
import { CONTRACT_CREDITS, CONTRACT_DAMAGE, type AttackGlyph, type ContractClause } from "../game/bossContract";
import type { EnemyType } from "../game/types";
import { FoePortrait } from "./command/FoePortrait";

interface BossContractProps {
  bossName: string;
  foe: EnemyType;
  color: string;
  clauses: readonly ContractClause[];
  language: "es" | "en";
  onSign: (index: number | null) => void;
}

/** Each attack in one drawing: what the pilot will see coming, seen from above. */
const GLYPHS: Readonly<Record<AttackGlyph, React.ReactNode>> = {
  BEAM: <><circle cx="10" cy="38" r="4.5" /><path d="M14 35 L46 12" strokeWidth="6" /></>,
  WELL: <><circle cx="28" cy="28" r="5" /><path d="M28 14 a14 14 0 0 1 12 21 M28 42 a14 14 0 0 1 -12 -21" /><path d="M28 5 a23 23 0 0 1 20 34 M28 51 a23 23 0 0 1 -20 -34" /></>,
  SHARDS: <><circle cx="28" cy="28" r="5" />{[0, 45, 90, 135, 180, 225, 270, 315].map((turn) =>
    <path key={turn} d="M28 13 l3 -6 l-3 -4 l-3 4 z" transform={`rotate(${turn} 28 28)`} className="solid" />)}</>,
  SWEEP: <><path d="M28 28 L10 12 A24 24 0 1 0 46 12 Z" className="soft" /><path d="M28 28 L10 12 M28 28 L46 12" /><circle cx="28" cy="28" r="4.5" /></>,
  PULSE: <><circle cx="28" cy="28" r="4.5" /><circle cx="28" cy="28" r="12" className="line" /><circle cx="28" cy="28" r="21" className="line" /></>,
  LANES: <><circle cx="28" cy="28" r="4.5" /><path d="M28 28 L28 5 M28 28 L51 28 M28 28 L28 51 M28 28 L5 28" strokeWidth="5" /><path d="M41 9 a22 22 0 0 1 7 7 M15 47 a22 22 0 0 1 -7 -7" /></>,
  CHARGE: <><path d="M10 28 H40" strokeWidth="6" /><path d="M32 15 L47 28 L32 41" strokeWidth="5" /><path d="M6 17 H18 M6 39 H18" /></>,
  TRIPLE: <><circle cx="9" cy="28" r="4.5" /><path d="M14 13 H48 M16 28 H48 M14 43 H48" strokeWidth="4.5" /></>,
  RINGS: <><circle cx="28" cy="28" r="4.5" /><circle cx="28" cy="28" r="18" className="line" strokeWidth="5" /><path d="M28 5 v-3 M28 54 v-3 M5 28 h-3 M54 28 h-3" /></>,
  PISTONS: <><circle cx="12" cy="28" r="4.5" /><path d="M15 25 L42 9 M15 31 L42 47" strokeWidth="5" /><path d="M39 3 l8 11 M47 42 l-8 11" strokeWidth="4" /></>,
  GEARS: <><circle cx="19" cy="20" r="10" className="line" strokeDasharray="5 3.4" strokeWidth="5" /><circle cx="38" cy="38" r="8" className="line" strokeDasharray="4.4 3" strokeWidth="5" /></>,
  CURRENTS: <><path d="M5 14 H46 M5 42 H46" strokeWidth="6" /><path d="M43 7 l8 7 l-8 7 M43 35 l8 7 l-8 7" /><circle cx="14" cy="28" r="4.5" /></>,
  VENTS: <><circle cx="9" cy="28" r="4.5" /><path d="M14 25 L45 7 M15 28 H49 M14 31 L45 49" strokeWidth="4.5" /></>,
  GATES: <><circle cx="9" cy="28" r="4.5" /><path d="M15 12 H49 M15 44 H49" strokeWidth="6" /><path d="M36 19 l4 5 l4 -5 M36 37 l4 -5 l4 5" /></>,
  COLLAPSE: <><circle cx="28" cy="28" r="4.5" /><path d="M12 12 a22 22 0 0 0 0 32 M44 12 a22 22 0 0 1 0 32" strokeWidth="5" /><path d="M14 28 h6 l-3 -3 M42 28 h-6 l3 3" /></>,
};

export const AttackDrawing: React.FC<{ kind: AttackGlyph }> = ({ kind }) => (
  <svg viewBox="0 0 56 56" aria-hidden="true">{GLYPHS[kind]}</svg>
);

/** ES-18C: the eclipse of the boss and three seals; breaking one feeds another. */
export const BossContract: React.FC<BossContractProps> = ({ bossName, foe, color, clauses, language, onSign }) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const es = language === "es";
  useEffect(() => { dialogRef.current?.focus(); }, []);
  const extra = Math.round((CONTRACT_DAMAGE - 1) * 100);

  return (
    <div id="orbi-contract" ref={dialogRef} role="dialog" aria-modal="true" tabIndex={-1}
      aria-labelledby="orbi-contract-title" aria-describedby="orbi-contract-text"
      style={{ "--boss": color } as React.CSSProperties}>
      <div className="orbi-contract-eclipse" aria-hidden="true"><FoePortrait type={foe} /></div>
      <header>
        <h2 id="orbi-contract-title">{bossName}<span>{es ? "Un pacto antes de pelear" : "A pact before the fight"}</span></h2>
        <p id="orbi-contract-text">
          {es ? "Bórrale un ataque. A cambio, otro pega más fuerte." : "Erase one of its attacks. In return, another hits harder."}
          {" "}<b>{es ? `Si ganas: +${CONTRACT_CREDITS} Nano Créditos` : `If you win: +${CONTRACT_CREDITS} Nano Credits`}</b>
        </p>
      </header>
      <div className="orbi-contract-seals">
        {clauses.map(({ veto, boost }, index) => (
          <button key={veto.id} type="button" className="orbi-seal" data-testid={`orbi-contract-${index}`}
            style={{ "--order": index } as React.CSSProperties} onClick={() => onSign(index)}>
            <span className="orbi-seal-veto"><AttackDrawing kind={veto.glyph} /></span>
            <span className="orbi-seal-words">
              <em>{es ? "Borra" : "Erase"}</em>
              <strong>{veto.name[language]}</strong>
            </span>
            <span className="orbi-seal-boost">
              <AttackDrawing kind={boost.glyph} />
              <span>
                <strong>{boost.name[language]}</strong>
                <em>{es ? `+${extra} % de daño y más seguido` : `+${extra}% damage, more often`}</em>
              </span>
            </span>
            <kbd aria-hidden="true">{index + 1}</kbd>
          </button>
        ))}
      </div>
      <button type="button" className="orbi-contract-none" data-testid="orbi-contract-none" onClick={() => onSign(null)}>
        {es ? "Pelear sin pacto" : "Fight without a pact"}
      </button>
    </div>
  );
};
