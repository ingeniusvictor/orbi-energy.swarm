import React from "react";

interface BreathButtonProps {
  charges: number;
  language: "es" | "en";
  touch: boolean;
  onRelease: () => void;
}

/** ES-18B: only on screen while there is a breath to let go. */
export const BreathButton: React.FC<BreathButtonProps> = ({ charges, language, touch, onRelease }) => {
  if (charges <= 0) return null;
  const es = language === "es";
  return (
    <button
      type="button"
      className="orbi-breath"
      data-touch={touch ? "true" : "false"}
      data-testid="orbi-breath"
      aria-label={es ? `Respiro: frena el tiempo. ${charges} disponible${charges > 1 ? "s" : ""}`
        : `Breath: slows time. ${charges} available`}
      onPointerDown={(event) => { event.preventDefault(); event.stopPropagation(); onRelease(); }}
      onClick={(event) => { if (event.detail === 0) onRelease(); }}
    >
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="6" />
        <ellipse cx="24" cy="24" rx="20" ry="7" transform="rotate(-24 24 24)" />
        <path d="M24 4 A20 20 0 0 1 44 24" />
        <path d="M24 44 A20 20 0 0 1 4 24" />
      </svg>
      <strong>{es ? "Respiro" : "Breath"}</strong>
      {charges > 1 && <i>×{charges}</i>}
      {!touch && <kbd>F</kbd>}
    </button>
  );
};
