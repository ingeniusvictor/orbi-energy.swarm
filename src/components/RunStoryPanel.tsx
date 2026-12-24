import React, { useEffect, useRef, useState } from "react";
import { Share2, Ghost } from "lucide-react";
import { playClickSound } from "../game/audio";
import { composeShareText, renderShareCard, SHARE_URL, type ShareRun } from "../game/shareCard";
import { FINDINGS, loadLogbook, LOGBOOK, nextStar, type Finding } from "../game/logbook";
import { shareImage, type ShareOutcome } from "../game/shareImage";

interface RunStoryPanelProps {
  run: ShareRun;
  /** ES-19F: stars this run lit for the first time. */
  findings?: readonly Finding[];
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
export const RunStoryPanel: React.FC<RunStoryPanelProps> = ({ run, findings = [], daily = null, echoSector, language }) => {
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
    <div data-run-story="true" className="space-y-2">
      {run.daily && daily && (
        <p data-testid="orbi-daily-result" className="px-1 text-center text-sm leading-relaxed text-slate-200">
          <strong className="block text-base text-amber-200">{run.daily.name[language]}</strong>
          {es
            ? `${daily.improved ? "Tu mejor puntaje de hoy" : `Tu mejor de hoy: ${daily.best.toLocaleString("es-CL")}`} · intento ${daily.tries}. Mañana habrá otro universo.`
            : `${daily.improved ? "Your best score today" : `Your best today: ${daily.best.toLocaleString("en-US")}`} · try ${daily.tries}. Tomorrow brings another universe.`}
        </p>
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
      {echoSector !== null && (
        <div className="flex items-start gap-2.5 rounded-xl border border-fuchsia-500/30 bg-fuchsia-950/20 p-3 text-left">
          <Ghost size={18} className="mt-0.5 shrink-0 text-fuchsia-300" aria-hidden="true" />
          <p className="text-xs leading-relaxed text-slate-200">
            {es
              ? `Este enjambre no se fue. En tu próxima partida te espera corrompido cerca del sector ${echoSector}. Si lo vences, su mejor ORBI vuelve contigo.`
              : `This swarm is not gone. In your next run it waits, corrupted, near sector ${echoSector}. Beat it and its best ORBI comes home with you.`}
          </p>
        </div>
      )}
      {preview && (
        <div className="overflow-hidden rounded-xl border border-slate-700/70 bg-slate-950/60">
          <img
            src={preview} width={1200} height={630} className="block h-auto w-full"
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
            className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 bg-cyan-600/20 px-3 py-2.5 text-xs font-bold text-cyan-200 transition hover:bg-cyan-600/35"
          >
            <Share2 size={15} aria-hidden="true" />
            {es ? "Compartir mi enjambre" : "Share my swarm"}
          </button>
          {outcome && OUTCOME_TEXT[outcome][language] && (
            <p role="status" className="px-3 pb-2.5 text-xs text-slate-300">{OUTCOME_TEXT[outcome][language]}</p>
          )}
        </div>
      )}
    </div>
  );
};
export default RunStoryPanel;
