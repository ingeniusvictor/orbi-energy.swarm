import React, { useEffect, useRef, useState } from "react";
import { Share2, Ghost } from "lucide-react";
import { playClickSound } from "../game/audio";
import { composeShareText, renderShareCard, SHARE_URL, type ShareRun } from "../game/shareCard";
import { FINDINGS, loadLogbook, LOGBOOK, nextStar, type Finding } from "../game/logbook";
import { CREATURES } from "../game/bestiary";
import type { EnemyType } from "../game/types";
import { TRAITS } from "../game/orbiMemory";
import type { Homecomer } from "../game/voyage";
import { getEvo8VisualStage } from "../game/orbiEvolution";
import { OrbiMini } from "./command/OrbiMini";
import { FoePortrait } from "./command/FoePortrait";
import { shareImage, type ShareOutcome } from "../game/shareImage";

interface RunStoryPanelProps {
  run: ShareRun;
  /** ES-19F: stars this run lit for the first time. */
  findings?: readonly Finding[];
  /** ES-20D: creatures met for the first time. */
  creatures?: readonly EnemyType[];
  /** ES-25B: the ORBI that go back to the Nexus after this run. */
  homecoming?: readonly Homecomer[];
  /** ES-19E: how this run stands among today's own. */
  daily?: { best: number; tries: number; improved: boolean } | null;
  /** Sector where the defeated swarm will come back, if it does. */
  echoSector: number | null;
  language: "es" | "en";
}

const OUTCOME_TEXT: Record<ShareOutcome, Record<"es" | "en", string>> = {
  SHARED: { es: "Listo", en: "Done" },
  SAVED: { es: "Imagen guardada en tus descargas", en: "Image saved to your downloads" },
  CANCELLED: { es: "", en: "" },
  UNAVAILABLE: {
    es: "Este dispositivo no permite compartir desde aquí. Puedes hacer una captura de pantalla.",
    en: "This device cannot share from here. You can take a screenshot.",
  },
};

/** What is worth telling about the run: its picture, and the echo it leaves. */
export const RunStoryPanel: React.FC<RunStoryPanelProps> = ({ run, findings = [], creatures = [], homecoming = [], daily = null, echoSector, language }) => {
  const cardRef = useRef<HTMLCanvasElement | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<ShareOutcome | null>(null);
  const es = language === "es";
  // The constellation where something was just found says where to look next.
  const [book] = useState(loadLogbook);
  const last = findings[findings.length - 1];
  const sky = LOGBOOK.find(({ findings: stars }) => last && stars.some(({ id }) => id === last.id));
  const clue = last && Object.keys(book.found).length < FINDINGS.length
    ? (sky && nextStar(book, sky)) ?? LOGBOOK.map((item) => nextStar(book, item)).find(Boolean) ?? null : null;

  useEffect(() => {
    let current = true;
    void renderShareCard(run, language).then((canvas) => {
      if (!current || !canvas) return;
      cardRef.current = canvas;
      setPreview(canvas.toDataURL("image/jpeg", 0.86));
    }).catch(() => undefined);
    return () => { current = false; };
  }, [run, language]);

  return (
    <div data-run-story="true" className="orbi-story">
      {preview && (
        <figure>
          <img
            src={preview} width={1200} height={630}
            alt={es
              ? `Tu enjambre al terminar en el sector ${run.sector}`
              : `Your swarm at the end of sector ${run.sector}`}
          />
          <button
            type="button"
            onClick={() => {
              playClickSound();
              const canvas = cardRef.current;
              if (canvas) void shareImage(canvas, composeShareText(run, language), SHARE_URL).then(setOutcome);
            }}
          >
            <Share2 size={18} aria-hidden="true" />
            {es ? "Compartir mi enjambre" : "Share my swarm"}
          </button>
          {outcome && OUTCOME_TEXT[outcome][language] && <p role="status">{OUTCOME_TEXT[outcome][language]}</p>}
        </figure>
      )}
      {run.daily && daily && (
        <p data-testid="orbi-daily-result">
          <strong>{run.daily.name[language]}</strong>
          {es
            ? `${daily.improved ? "Tu mejor puntaje de hoy" : `Tu mejor de hoy: ${daily.best.toLocaleString("es-CL")}`} · intento ${daily.tries}. Mañana habrá otro universo.`
            : `${daily.improved ? "Your best score today" : `Your best today: ${daily.best.toLocaleString("en-US")}`} · try ${daily.tries}. Tomorrow brings another universe.`}
        </p>
      )}
      {homecoming.length > 0 && (
        <section className="orbi-run-home" data-testid="orbi-run-home">
          <h4>{es ? (run.victory || run.cameHome ? "Vuelven contigo al Nexus" : "Uno logró volver al Nexus")
            : (run.victory || run.cameHome ? "They go back to the Nexus with you" : "One made it back to the Nexus")}</h4>
          <ul>{homecoming.map(({ energy, level, trait, count }) => (
            <li key={energy}>
              <OrbiMini energy={energy} stage={(getEvo8VisualStage(level) - 1) as 0 | 1 | 2 | 3} />
              <span><b>{energy}</b>{trait && <em>{TRAITS[trait].name[language]}</em>}
                {trait && <small>{TRAITS[trait].because(count)[language]}</small>}</span>
            </li>
          ))}</ul>
        </section>
      )}
      {findings.length > 0 && (
        <section className="orbi-run-findings" data-testid="orbi-run-findings">
          <h4>{es ? `Bitácora: ${findings.length} ${findings.length === 1 ? "estrella nueva" : "estrellas nuevas"}`
            : `Logbook: ${findings.length} new ${findings.length === 1 ? "star" : "stars"}`}</h4>
          <ul>
            {findings.slice(0, 8).map((item) => (
              <li key={item.id} style={{ "--star": item.color } as React.CSSProperties}>{item.name[language]}</li>
            ))}
            {findings.length > 8 && <li style={{ "--star": "#c7d2fe" } as React.CSSProperties}>{es ? `y ${findings.length - 8} más` : `and ${findings.length - 8} more`}</li>}
          </ul>
          {clue && <p>{es ? "Próxima pista: " : "Next hint: "}{clue.hint[language]}.</p>}
        </section>
      )}
      {creatures.length > 0 && (
        <section className="orbi-run-creatures" data-testid="orbi-run-creatures">
          <h4>{es ? (creatures.length === 1 ? "Conociste una criatura" : `Conociste ${creatures.length} criaturas`)
            : (creatures.length === 1 ? "You met a creature" : `You met ${creatures.length} creatures`)}</h4>
          <ul>{creatures.slice(0, 5).map((type) => (
            <li key={type}><FoePortrait type={type} /><span>{CREATURES.find((one) => one.type === type)?.name[language]}</span></li>
          ))}</ul>
        </section>
      )}
      {echoSector !== null && (
        <p className="orbi-story-echo">
          <Ghost size={22} aria-hidden="true" />
          <span>{es
            ? `Este enjambre no se fue. En tu próxima partida te espera corrompido cerca del sector ${echoSector}. Si lo vences, su mejor ORBI vuelve contigo.`
            : `This swarm is not gone. In your next run it waits, corrupted, near sector ${echoSector}. Beat it and its best ORBI comes home with you.`}</span>
        </p>
      )}
    </div>
  );
};
export default RunStoryPanel;
