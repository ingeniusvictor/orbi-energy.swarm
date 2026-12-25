import React from "react";

/** ES-26B: what the swarm has learned, as a constellation of three: change, change, Dash. */
export interface PlayView { known: boolean; ready: boolean; step: number }
const STARS = [[9, 34], [22, 15], [38, 25]] as const;
export const PlayMark: React.FC<{ step: number }> = ({ step }) => (
  <svg viewBox="0 0 48 48" aria-hidden="true" className="orbi-play-mark">
    <path d="M9 34 L22 15 L38 25" fill="none" stroke="currentColor" strokeWidth="2.4" strokeDasharray="1 5" strokeLinecap="round" />
    {STARS.map(([x, y], index) => (
      <path key={x} d={`M${x} ${y - 7} L${x + 2} ${y - 2} L${x + 7} ${y} L${x + 2} ${y + 2} L${x} ${y + 7} L${x - 2} ${y + 2} L${x - 7} ${y} L${x - 2} ${y - 2} Z`}
        fill={step < 0 || index < step ? "#ffe9a8" : "currentColor"} opacity={step >= 0 && index >= step ? 0.4 : 1} />
    ))}
  </svg>
);
export const playStatus = ({ ready, step }: PlayView, language: "es" | "en"): string =>
  step >= 0 ? (language === "es" ? "EN MARCHA" : "UNDER WAY") : ready ? (language === "es" ? "LISTO" : "READY") : language === "es" ? "ESPERA AL DASH" : "WAITING FOR THE DASH";
export const playLabel = (view: PlayView, language: "es" | "en"): string => language === "es"
  ? `Repetir tu jugada: ${playStatus(view, language)}. Dos formaciones y un Dash, con tu ritmo. Tecla C.`
  : `Repeat your play: ${playStatus(view, language)}. Two formations and a Dash, with your rhythm. C key.`;
