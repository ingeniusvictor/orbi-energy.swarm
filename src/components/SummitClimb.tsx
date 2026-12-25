import React, { useEffect, useRef } from "react";
import { getBossChassisProfile } from "../game/bossChassis";
import { LOANS, SUMMIT_CREDITS, type SummitRecord, type SummitState } from "../game/bossSummit";
import type { BossChassisId } from "../game/types";
import { localizeBossText } from "../game/combatText";
import { AttackDrawing } from "./BossContract";
import { FoePortrait } from "./command/FoePortrait";

type Language = "es" | "en";
const nameOf = (boss: BossChassisId, language: Language) => localizeBossText(getBossChassisProfile(boss).displayName, language);
/** What the two bosses without attacks of their own leave behind. */
const LEGACY: Partial<Record<BossChassisId, Record<Language, string>>> = {
  REVERSE: { es: "Te devuelve lo que dejaste pasar: llévate uno", en: "It returns what you let go: take one" },
  CACOPHONY: { es: "Suelta lo que robó por el camino: llévate uno", en: "It drops what it stole on the way: take one" },
};
/** "Venciste al Reverso", "Venciste a la Cacofonía", "Venciste a Solfernax". */
const beaten = (boss: BossChassisId): string => `a ${nameOf(boss, "es")}`.replace(/^a El /, "al ").replace(/^a La /, "a la ");
const clock = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

/** All of them on their way up: beaten, the one that waits, and those still above. */
const Climb: React.FC<{ summit: SummitState; language: Language; next: number }> = ({ summit, language, next }) => (
  <ol className="orbi-summit-climb" aria-label={language === "es" ? "Jefes de la cumbre" : "Bosses of the summit"}>
    {summit.duels.map(({ boss }, index) => (
      <li key={boss} data-state={index < summit.beaten ? "beaten" : index === next ? "next" : "ahead"}
        style={{ "--boss": getBossChassisProfile(boss).color, "--step": index } as React.CSSProperties}>
        <FoePortrait type={getBossChassisProfile(boss).enemyType} />
        <span>{nameOf(boss, language)}</span>
      </li>
    ))}
  </ol>
);

/** ES-21C: a boss fell. One of its attacks goes with the pilot, for one duel. */
export const SummitClimb: React.FC<{ summit: SummitState; language: Language; onTake: (index: number) => void }> = ({
  summit, language, onTake,
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const es = language === "es";
  useEffect(() => { dialogRef.current?.focus(); }, []);
  const fallen = summit.duels[summit.duel], waiting = summit.duels[summit.duel + 1];
  if (!waiting) return null;
  return (
    <div id="orbi-contract" className="orbi-summit" ref={dialogRef} role="dialog" aria-modal="true" tabIndex={-1}
      aria-labelledby="orbi-summit-title" data-testid="orbi-summit"
      style={{ "--boss": getBossChassisProfile(waiting.boss).color } as React.CSSProperties}>
      <Climb summit={summit} language={language} next={summit.duel + 1} />
      <header>
        <h2 id="orbi-summit-title">{es ? `Venciste ${beaten(fallen.boss)}` : `You beat ${nameOf(fallen.boss, language)}`}
          <span>{LEGACY[fallen.boss]?.[language] ?? (es ? "Llévate uno de sus ataques" : "Take one of its attacks")}</span></h2>
        <p>{es ? "ENERGY lo disparará solo, pero únicamente en el próximo duelo." : "ENERGY will fire it by itself, but only in the next duel."}
          {" "}<b>{es ? `+${SUMMIT_CREDITS[summit.duel]} Nano Créditos` : `+${SUMMIT_CREDITS[summit.duel]} Nano Credits`}</b></p>
      </header>
      <div className="orbi-contract-seals">
        {summit.offers.map((attack, index) => (
          <button key={attack.id} type="button" className="orbi-seal orbi-loan" data-testid={`orbi-loan-${index}`}
            style={{ "--order": index, "--tone": LOANS[attack.id].color } as React.CSSProperties} onClick={() => onTake(index)}>
            <span className="orbi-seal-veto"><AttackDrawing kind={attack.glyph} /></span>
            <span className="orbi-seal-words">
              <strong>{attack.name[language]}</strong>
              <em>{LOANS[attack.id].does[language]}</em>
            </span>
            <kbd aria-hidden="true">{index + 1}</kbd>
          </button>
        ))}
      </div>
    </div>
  );
};

/** How the climb ended, on the results screen. */
export const SummitHeading: React.FC<{ summit: SummitState; record: SummitRecord | null; ms: number; language: Language }> = ({
  summit, record, ms, language,
}) => {
  const es = language === "es", top = summit.outcome === "TOP";
  const rival = nameOf(summit.duels[Math.min(summit.duel, summit.duels.length - 1)].boss, language);
  return (
    <header className="orbi-summit-result" data-top={top} data-testid="orbi-summit-result">
      <h2 id="run-result-title">{top ? es ? "Llegaste a la cumbre" : "You reached the summit"
        : es ? "La cumbre sigue en pie" : "The summit still stands"}</h2>
      <Climb summit={summit} language={language} next={top ? -1 : summit.duel} />
      <p>{top ? es ? `Venciste a los seis jefes en ${clock(ms)}.` : `You beat the six bosses in ${clock(ms)}.`
        : es ? `${rival} te detuvo. Venciste a ${summit.beaten} de ${summit.duels.length} jefes.` : `${rival} stopped you. You beat ${summit.beaten} of ${summit.duels.length} bosses.`}
        {record && record.bestMs > 0 && (es ? ` Tu mejor tiempo: ${clock(record.bestMs)}.` : ` Your best time: ${clock(record.bestMs)}.`)}
        {record && record.bestMs === 0 && record.best > summit.beaten && (es ? ` Tu mejor subida: ${record.best} de ${summit.duels.length}.` : ` Your best climb: ${record.best} of ${summit.duels.length}.`)}</p>
    </header>
  );
};
