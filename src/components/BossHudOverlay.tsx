import { calmText, localizeBossText } from "../game/combatText";
import { isDuelBoss } from "../game/duelBosses";
import React from "react";
import { BLACKOUT_DEVOURER_CANON } from "../game/waveDirector";
import {ARCHON_ATTACK_NAMES} from "../game/asteriaThresholdArchon";
import {OMEGA_ATTACK_NAMES} from "../game/ferrumOmegaFoundry";
import {SOLFERNAX_ATTACK_NAMES} from "../game/pyraSolfernax";
import { getBossChassisProfile } from "../game/bossChassis";
import { getInfiniteBossFamilyProfile } from "../game/infiniteBossFamily";
import type {
  BossChassisId,
  InfiniteBossIdentity,
} from "../game/types";
import { getBossCounterHint, resolveBossAttackId } from "../game/bossTelegraphGuide";
import { PIECES } from "../game/theHunt";
import { useGameTranslation } from "../i18n";

type BossLabelsMode = "FULL" | "IMPORTANT" | "OFF";

interface BossHudOverlayProps {
  bossPhase: number;
  bossHp: number;
  bossMaxHp: number;
  bossIntroTime: number | null;
  bossTransitionName: string | null;
  bossAttackName: string | null;
  /** Only bosses that choose among several attacks announce the following one. */
  bossNextAttackName?: string | null;
  bossShieldNodes: number;
  isCoreExposed: boolean;
  bossLabelsMode: BossLabelsMode;
  bossChassis?: BossChassisId;
  infiniteBossIdentity?: InfiniteBossIdentity;
  /** ES-23C: the boss of an expedition has a name, wounds that stay and a moment to run away. */
  quarry?: { name: string; broken: number } | null;
  fleesInS?: number | null;
  onSkipIntro: () => void;
}

const isImportantBossAttack = (attackName: string) => {
  const normalized = attackName.toLowerCase();
  return ["devourer_charge", "singularity_pulse", "rotating_eclipse_lanes",
    "telescopic", "beacon", "overload", "piston", "assembly", "conveyor",
    "molten", "thermal", "collapse"].some(
    (id) =>
      normalized.includes(id.replace(/_/g, " ")) ||
      normalized.includes("carga") ||
      normalized.includes("eclipse") ||
      normalized.includes("pulso") ||
      normalized.includes("singularidad") ||
      normalized.includes("charge") ||
      normalized.includes("pulse") ||
      normalized.includes("lane"),
  );
};

export const BossHudOverlay: React.FC<BossHudOverlayProps> = ({
  bossPhase,
  bossHp,
  bossMaxHp,
  bossIntroTime,
  bossTransitionName,
  bossAttackName,
  bossNextAttackName = null,
  bossShieldNodes,
  isCoreExposed,
  bossLabelsMode,
  bossChassis = "DEVOURER",
  infiniteBossIdentity,
  quarry = null,
  fleesInS = null,
  onSkipIntro,
}) => {
  const { language } = useGameTranslation();
  const es = language === "es";
  const chassis = getBossChassisProfile(bossChassis);
  const family =
    bossChassis === "DEVOURER" && infiniteBossIdentity
      ? getInfiniteBossFamilyProfile(infiniteBossIdentity)
      : null;
  const displayName = family?.displayName ?? chassis.displayName;
  const spoken = (text: string) => calmText(localizeBossText(text, language));
  const healthRatio = bossMaxHp > 0 ? bossHp / bossMaxHp : 0;
  const bossAttackId = resolveBossAttackId(
    bossAttackName,
    BLACKOUT_DEVOURER_CANON.attacks,
  );
  const archonHint=bossChassis==="ASTERIA_ARCHON" && bossAttackName
    ?bossAttackName===ARCHON_ATTACK_NAMES[1]
      ?(language==="es"?"Sal de la línea que dibuja":"Leave the line it draws")
      :bossAttackName===ARCHON_ATTACK_NAMES[2]
        ?(language==="es"?"Quédate entre las líneas":"Stay between the lines")
        :bossAttackName===ARCHON_ATTACK_NAMES[3]
          ?(language==="es"?"Cruza la onda y vuelve al núcleo":"Cross the wave and go back to the core")
          :null:null;
  const omegaHint=bossChassis==="FERRUM_OMEGA" && bossAttackName
    ?bossAttackName===OMEGA_ATTACK_NAMES[1]
      ?(language==="es"?"Sal de las dos diagonales":"Leave both diagonals")
      :bossAttackName===OMEGA_ATTACK_NAMES[2]
        ?(language==="es"?"Destruye los engranajes":"Destroy the gears")
        :bossAttackName===OMEGA_ATTACK_NAMES[3]
          ?(language==="es"?"Quédate entre las corrientes":"Stay between the currents")
          :null:null;
  const pyraHint=bossChassis==="PYRA_SOLFERNAX" && bossAttackName
    ?bossAttackName===SOLFERNAX_ATTACK_NAMES[1]
      ?(language==="es"?"Quédate entre los rayos":
        "Stay between the rays")
      :bossAttackName===SOLFERNAX_ATTACK_NAMES[2]
        ?(language==="es"?"Cruza por el centro":
          "Cross through the middle")
        :bossAttackName===SOLFERNAX_ATTACK_NAMES[3]
          ?(language==="es"?"Evita los dos arcos: el anillo no se cierra":
            "Avoid both arcs: the ring never closes")
          :null:null;
  const counterHint = pyraHint ?? omegaHint ?? archonHint ?? getBossCounterHint(bossAttackId, language);
  const healthPercent = Math.max(0, Math.min(100, Math.round(healthRatio * 100)));
  const showAttack =
    Boolean(bossAttackName) &&
    bossLabelsMode !== "OFF" &&
    (bossLabelsMode === "FULL" || isDuelBoss(bossChassis) ||
      (bossAttackName ? isImportantBossAttack(bossAttackName) : false));

  return (
    <div
      className="orbi-boss-hud pointer-events-none"
      role="region"
      aria-labelledby="orbi-boss-title"
      data-boss-chassis={bossChassis}
      data-open={isCoreExposed}
    >
      <div className="orbi-boss-heading">
        <h2 id="orbi-boss-title" className="orbi-boss-title">{quarry?.name ?? localizeBossText(displayName, language)}</h2>
        <span className="orbi-boss-phase">{es ? <>Fase {bossPhase}</> : <>Phase {bossPhase}</>}</span>
        {quarry && <span className="orbi-boss-pieces" data-testid="orbi-boss-pieces"
          aria-label={es ? `Piezas arrancadas: ${quarry.broken} de ${PIECES}` : `Pieces torn off: ${quarry.broken} of ${PIECES}`}>
          {Array.from({ length: PIECES }, (_, index) => <i key={index} data-broken={index < quarry.broken} />)}
        </span>}
      </div>

      <div
        className="orbi-boss-health"
        role="progressbar"
        aria-label={language === "es" ? "Integridad del jefe" : "Boss integrity"}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={healthPercent}
        aria-valuetext={`${healthPercent}%`}
      >
        <div className="orbi-boss-health-segment">
          <div
            className="orbi-boss-health-fill orbi-boss-health-fill--phase1"
            style={{ width: `${Math.max(0, Math.min(100, (healthRatio - 0.7) / 0.3 * 100))}%` }}
          />
        </div>
        <div className="orbi-boss-health-segment">
          <div
            className="orbi-boss-health-fill orbi-boss-health-fill--phase2"
            style={{ width: `${Math.max(0, Math.min(100, (healthRatio - 0.35) / 0.35 * 100))}%` }}
          />
        </div>
        <div className="orbi-boss-health-segment">
          <div
            className="orbi-boss-health-fill orbi-boss-health-fill--phase3"
            style={{ width: `${Math.max(0, Math.min(100, healthRatio / 0.35 * 100))}%` }}
          />
        </div>
      </div>

      <div className="sr-only" role="status" aria-live="assertive" aria-atomic="true">
        {bossTransitionName
          ? `${language === "es" ? "Mutación" : "Mutation"}: ${bossTransitionName}`
          : showAttack && bossAttackName
            ? `${language === "es" ? "Ataque" : "Attack"}: ${bossAttackName}${counterHint ? `. ${language === "es" ? "Respuesta" : "Counter"}: ${counterHint}` : ""}`
            : isCoreExposed
              ? (language === "es" ? "Núcleo expuesto. Daño aumentado." : "Core exposed. Increased damage.")
              : `${language === "es" ? "Fase" : "Phase"} ${bossPhase}`}
      </div>

      <div className="orbi-boss-alerts">
        {bossIntroTime !== null && (
          <div className="orbi-boss-alert--intro pointer-events-auto">
            <button type="button" onClick={onSkipIntro}>{es ? "Empezar ya" : "Start now"}</button>
          </div>
        )}

        {bossTransitionName !== null && (
          <strong className="orbi-boss-alert--transition">{spoken(bossTransitionName)}</strong>
        )}

        {fleesInS === 0 ? (
          <strong className="orbi-boss-alert--flees">{es ? `${quarry?.name} huye` : `${quarry?.name} runs away`}</strong>
        ) : isCoreExposed ? (
          <div className="orbi-boss-alert--critical">{es ? "Núcleo abierto: golpea" : "Core open: strike"}</div>
        ) : showAttack && bossAttackName && (
          <div className="orbi-boss-alert--attack">
            <strong>{spoken(bossAttackName)}</strong>
            {counterHint && <span className="orbi-boss-counter-hint">. {counterHint}</span>}
            {bossNextAttackName && bossAttackId && (
              <div className="orbi-boss-next-attack">{es ? "Luego: " : "Then: "}{spoken(bossNextAttackName).toLowerCase()}</div>
            )}
          </div>
        )}

        {fleesInS !== null && fleesInS > 0 && fleesInS <= 15 && (
          <div className="orbi-boss-alert--flees">{es ? `Huye en ${fleesInS} s` : `Runs away in ${fleesInS} s`}</div>
        )}

        {bossShieldNodes > 0 && !isCoreExposed && (
          <div className="orbi-boss-alert--shield">
            {localizeBossText(chassis.weakpoints.hudLabel, language).toLowerCase().replace(/^./, (first) => first.toUpperCase())}: <strong>{bossShieldNodes}</strong>
          </div>
        )}
      </div>
    </div>
  );
};

export default BossHudOverlay;
