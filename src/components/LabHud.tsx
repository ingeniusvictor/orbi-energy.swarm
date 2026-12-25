import React, { useState } from "react";
import { ArrowRight, Lightbulb, Map as MapIcon, RotateCcw } from "lucide-react";
import { playClickSound } from "../game/audio";
import { LAB_INDEX, LAB_VISITORS, labProgress, loadLab, nextPuzzle, type LabState } from "../game/orbiLab";

/** ES-22C: what has to happen here, written over space. When it happens, the way to the next one. */
export const LabHud: React.FC<{
  lab: LabState; language: "es" | "en"; onAgain: () => void; onNext: (index: number) => void; onMap: () => void;
}> = ({ lab, language, onAgain, onNext, onMap }) => {
  const es = language === "es", { puzzle } = lab;
  const [hint, setHint] = useState(false);
  const solved = lab.solvedMs >= 0, index = puzzle ? LAB_INDEX.get(puzzle.id)! : -1;
  const next = solved ? nextPuzzle(index, loadLab()) : null;
  const act = (what: () => void) => (event: React.MouseEvent) => { event.stopPropagation(); playClickSound(); what(); };
  const hold = (event: React.PointerEvent) => event.stopPropagation();
  return (
    <div className="orbi-lab-hud" data-solved={solved} data-testid="orbi-lab-hud" onPointerDown={hold} onPointerUp={hold}>
      <div className="orbi-lab-hud-words" aria-live="polite">
        {solved ? (
          <><h2>{es ? "¡Resuelto!" : "Solved!"}</h2><p>{puzzle!.title[language]}</p></>
        ) : puzzle ? (
          <>
            <h2>{puzzle.goal[language]}{puzzle.need.times > 1 && <b data-testid="orbi-lab-tally">{labProgress(lab)}<small>/{puzzle.need.times}</small></b>}</h2>
            {hint && <p>{puzzle.hint[language]}</p>}
          </>
        ) : (
          <h2>{es ? "Espacio libre" : "Free space"}<em>{LAB_VISITORS[lab.visitors][language]}</em></h2>
        )}
      </div>
      <div className="orbi-lab-hud-acts">
        {solved && next !== null && (
          <button type="button" className="orbi-lab-next" onClick={act(() => onNext(next))} data-testid="orbi-lab-next" autoFocus>
            {es ? "Siguiente reto" : "Next puzzle"}<ArrowRight size={19} aria-hidden="true" />
          </button>
        )}
        {!solved && puzzle && (
          <button type="button" aria-pressed={hint} onClick={act(() => setHint(!hint))} data-testid="orbi-lab-hint">
            <Lightbulb size={17} aria-hidden="true" />{es ? "Pista" : "Hint"}
          </button>
        )}
        <button type="button" onClick={act(onAgain)} data-testid="orbi-lab-again"><RotateCcw size={16} aria-hidden="true" />{es ? "Otra vez" : "Again"}</button>
        <button type="button" onClick={act(onMap)} data-testid="orbi-lab-exit"><MapIcon size={16} aria-hidden="true" />{es ? "Mapa" : "Map"}</button>
      </div>
    </div>
  );
};
