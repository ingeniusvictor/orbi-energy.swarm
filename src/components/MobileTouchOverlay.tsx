import React, { useCallback, useEffect, useRef, useState } from "react";
import type { AnalogVector } from "../game/analogJoystick";
import { ChevronsRight, Orbit, Zap } from "lucide-react";
import { useGameTranslation } from "../i18n";
import { PlayMark, playLabel, type PlayView } from "./PlayMark";
import { projectAnalogJoystick, NEUTRAL_ANALOG_VECTOR } from "../game/analogJoystick";

interface MobileTouchOverlayProps {
  onVectorChange: (vector: AnalogVector) => void;
  onDash: () => void;
  onOverdrive: () => void;
  onConvergence: () => void;
  convergenceReady: boolean;
  convergenceChanneling: boolean;
  convergenceUsedThisWave: boolean;
  convergenceCooldownRemainingMs: number;
  overdriveReady: boolean;
  overdriveActive: boolean;
  overdriveRemainingMs: number;
  dashActive: boolean;
  dashReady: boolean;
  dashCooldownRemainingMs: number;
  /** ES-20B: resonance gathered so far, which is what Overdrive waits for. */
  overdriveCharge?: number;
  /** ES-26B: the learned play, once there is one. */
  play?: PlayView;
  onPlay?: () => void;
  disabled?: boolean;
}

export const MobileTouchOverlay: React.FC<MobileTouchOverlayProps> = ({
  onVectorChange, onDash, onOverdrive, onConvergence, convergenceReady, convergenceChanneling,
  convergenceUsedThisWave, convergenceCooldownRemainingMs,
  overdriveReady, overdriveActive, overdriveRemainingMs, dashActive, dashReady, dashCooldownRemainingMs, overdriveCharge = 0, play, onPlay, disabled = false,
}) => {
  const { language } = useGameTranslation();
  const dashStatus = dashActive ? (language === "es" ? "IMPULSO" : "BOOST")
    : dashReady ? (language === "es" ? "LISTO" : "READY")
    : `${Math.ceil(dashCooldownRemainingMs / 1000)}s`;
  const overdriveStatus = overdriveActive ? (language === "es" ? "ACTIVO" : "ACTIVE")
    : overdriveReady ? (language === "es" ? "LISTO" : "READY")
    : overdriveRemainingMs > 0 ? `${Math.ceil(overdriveRemainingMs / 1000)}s` : (language === "es" ? "CARGANDO" : "CHARGING");
  const convergenceStatus = convergenceChanneling ? (language === "es" ? "CARGA" : "CHARGE")
    : convergenceUsedThisWave ? (language === "es" ? "USADO" : "USED")
    : convergenceCooldownRemainingMs > 0 ? `${Math.ceil(convergenceCooldownRemainingMs / 1000)}s`
    : convergenceReady ? (language === "es" ? "LISTO" : "READY")
    : (language === "es" ? "BLOQUEADO" : "LOCKED");
  const activePointer = useRef<number | null>(null);
  const latestCallback = useRef(onVectorChange);
  const [vector, setVector] = useState<AnalogVector>({ x: 0, y: 0 });
  const [engaged, setEngaged] = useState(false);
  latestCallback.current = onVectorChange;

  const release = useCallback(() => {
    activePointer.current = null;
    setEngaged(false);
    setVector({ x: 0, y: 0 });
    latestCallback.current(NEUTRAL_ANALOG_VECTOR);
  }, []);

  useEffect(() => { if (disabled) release(); }, [disabled, release]);
  useEffect(() => {
    window.addEventListener("blur", release);
    return () => { window.removeEventListener("blur", release); release(); };
  }, [release]);

  const update = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const next = projectAnalogJoystick(
      event.clientX - (rect.left + rect.width / 2),
      event.clientY - (rect.top + rect.height / 2),
      Math.min(rect.width, rect.height) * 0.34,
    );
    setVector(next);
    latestCallback.current(next);
  };
  const begin = (event: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || activePointer.current !== null) return;
    event.preventDefault(); event.stopPropagation();
    activePointer.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    setEngaged(true); update(event);
  };
  const move = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerId !== activePointer.current) return;
    event.preventDefault(); event.stopPropagation(); update(event);
  };
  const finish = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerId !== activePointer.current) return;
    event.preventDefault(); event.stopPropagation(); release();
  };
  return (
    <div className="orbi-touch-overlay" data-mobile-touch-overlay>
      <div className="orbi-analog-joystick"
        data-testid="orbi-analog-joystick"
        data-engaged={engaged ? "true" : "false"}
        data-disabled={disabled ? "true" : "false"}
        role="group" aria-label="Joystick analógico de movimiento 360 grados"
        onPointerDown={begin} onPointerMove={move}
        onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
        onContextMenu={event => event.preventDefault()}>
        <div className="orbi-analog-joystick__rings" aria-hidden="true" />
        <div className="orbi-analog-joystick__thumb" aria-hidden="true"
          style={{ transform: `translate(calc(-50% + ${vector.x * 40}px), calc(-50% + ${vector.y * 40}px))` }}>
          <span />
        </div>
      </div>
      {/* UX12: independent touch pointer IDs on joystick and abilities. */}
      <div className="orbi-touch-abilities" data-testid="orbi-touch-abilities" data-play={play?.known ? "true" : undefined} role="group"
        aria-label={language === "es" ? "Habilidades de combate" : "Combat abilities"}>
        <button type="button" className="orbi-touch-skill orbi-touch-overdrive"
          style={{ "--ready": `${overdriveReady || overdriveActive ? 100 : Math.max(0, Math.min(100, overdriveCharge))}%`, "--tone": "#ff9d5c" } as React.CSSProperties}
          data-testid="orbi-touch-overdrive" data-ready={overdriveReady ? "true" : "false"}
          data-active={overdriveActive ? "true" : "false"} disabled={disabled || !overdriveReady}
          onPointerDown={event => {
            event.stopPropagation();
            if (event.pointerType !== "mouse") {
              event.preventDefault();
              if (!disabled && overdriveReady) onOverdrive();
            }
          }}
          onClick={event => {
            event.stopPropagation();
            if (event.detail === 0 || (event.nativeEvent as PointerEvent).pointerType === "mouse") onOverdrive();
          }}
          aria-label={language === "es" ? `Activar Overdrive. ${overdriveStatus}` : `Activate Overdrive. ${overdriveStatus}`}>
          <Zap size={25} aria-hidden="true"/>
          <strong>Overdrive</strong>{!overdriveReady && overdriveRemainingMs > 0 && <span>{Math.ceil(overdriveRemainingMs / 1000)}</span>}
        </button>
        <button type="button" className="orbi-touch-skill orbi-touch-dash"
          style={{ "--ready": `${dashReady ? 100 : Math.max(0, 100 - dashCooldownRemainingMs / 180)}%`, "--tone": "#67e8f9" } as React.CSSProperties}
          data-testid="orbi-touch-dash"
          data-active={dashActive ? "true" : "false"} disabled={disabled || !dashReady}
          onPointerDown={event => {
            event.stopPropagation();
            if (event.pointerType !== "mouse") {
              event.preventDefault();
              if (!disabled && dashReady) onDash();
            }
          }}
          onClick={event => {
            event.stopPropagation();
            if (event.detail === 0 || (event.nativeEvent as PointerEvent).pointerType === "mouse") onDash();
          }}
          aria-label={language === "es" ? `Activar Dash de propulsión. ${dashStatus}` : `Activate propulsion Dash. ${dashStatus}`}>
          <ChevronsRight size={25} aria-hidden="true" />
          <strong>Dash</strong>{!dashReady && !dashActive && <span>{Math.ceil(dashCooldownRemainingMs / 1000)}</span>}
        </button>
        <button type="button" className="orbi-touch-skill orbi-touch-convergence"
          style={{ "--ready": `${convergenceReady ? 100 : convergenceCooldownRemainingMs > 0 ? Math.max(0, 100 - convergenceCooldownRemainingMs / 600) : 0}%`, "--tone": "#a5b4fc" } as React.CSSProperties}
          data-testid="orbi-touch-convergence"
          data-ready={convergenceReady ? "true" : "false"}
          data-channeling={convergenceChanneling ? "true" : "false"}
          disabled={disabled || !convergenceReady}
          onPointerDown={event => {
            event.stopPropagation();
            if (event.pointerType !== "mouse") {
              event.preventDefault();
              if (!disabled && convergenceReady) onConvergence();
            }
          }}
          onClick={event => {
            event.stopPropagation();
            if (event.detail === 0 || (event.nativeEvent as PointerEvent).pointerType === "mouse") onConvergence();
          }}
          aria-label={language === "es" ? `Convergencia ORBI. ${convergenceStatus}. Tecla Q.` :
            `ORBI Convergence. ${convergenceStatus}. Q key.`}>
          <Orbit size={24} aria-hidden="true"/>
          <strong>{language === "es" ? "Convergencia" : "Convergence"}</strong>{convergenceCooldownRemainingMs > 0 && <span>{Math.ceil(convergenceCooldownRemainingMs / 1000)}</span>}
        </button>
        {play?.known && onPlay && (
          <button type="button" className="orbi-touch-skill orbi-touch-play"
            style={{ "--ready": play.ready || play.step >= 0 ? "100%" : "0%", "--tone": "#ffd166" } as React.CSSProperties}
            data-testid="orbi-touch-play" data-ready={play.ready ? "true" : "false"} data-active={play.step >= 0 ? "true" : "false"}
            disabled={disabled || !play.ready}
            onPointerDown={event => {
              event.stopPropagation();
              if (event.pointerType !== "mouse") {
                event.preventDefault();
                if (!disabled && play.ready) onPlay();
              }
            }}
            onClick={event => {
              event.stopPropagation();
              if (event.detail === 0 || (event.nativeEvent as PointerEvent).pointerType === "mouse") onPlay();
            }}
            aria-label={playLabel(play, language)}>
            <PlayMark step={play.step} />
            <strong>{language === "es" ? "Jugada" : "Combo"}</strong>
          </button>
        )}
      </div>
    </div>
  );
};
export default MobileTouchOverlay;
