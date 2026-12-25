import React, { useState, useRef, useEffect } from "react";
import { Award, MessageCircle, Users, Wrench } from "lucide-react";
import { GameStats, OrbiMember, DialogueMessage, type OrbiEnergyId } from "../game/types";
import { UPGRADES } from "../game/constants";
import { playClickSound } from "../game/audio";
import { useGameTranslation, formatNumber } from "../i18n";
import { OrbiMini } from "./command/OrbiMini";

interface CompanionPanelProps {
  /** Actual E5/E8 10→20→30 gameplay slot authority, not legacy upgrade slots. */
  doctrineCapacity: number;
  stats: GameStats;
  swarm: OrbiMember[];
  dialogueLog: DialogueMessage[];
  upgradesLevel: Record<string, number>;
  nanoCredits: number;
  onBuyUpgrade: (upgradeId: string) => void;
}

const FULL_SWARM = 30;
type Tab = "SWARM" | "CIV" | "LOG" | "RELICS";
type Words = Readonly<Record<"es" | "en", string>>;
/** The five lasting improvements, in the words of what each level really does. */
const WORKSHOP: Readonly<Record<string, { energy: OrbiEnergyId; name: Words; effect: Words }>> = {
  hydrogen_deflector: {
    energy: "H2NOVA", name: { es: "Escudo de hidrógeno", en: "Hydrogen shield" },
    effect: { es: "15 más de escudo máximo, y recuperas 5 más al terminar cada sector", en: "15 more maximum shield, and 5 more restored after each sector" },
  },
  quantum_core: {
    energy: "QUANTUM", name: { es: "Núcleo cuántico", en: "Quantum core" },
    effect: { es: "ENERGY vuela 10% más rápido y sus ORBI la siguen de más cerca", en: "ENERGY flies 10% faster and its ORBI follow more closely" },
  },
  fusion_resonator: {
    energy: "ATON", name: { es: "Resonador de fusión", en: "Fusion resonator" },
    effect: { es: "Los cristales de energía llenan la Sobrecarga 40% más", en: "Energy crystals fill the Overload 40% more" },
  },
  nano_catalyst: {
    energy: "MAGNE", name: { es: "Catalizador nano", en: "Nano catalyst" },
    effect: { es: "Los cristales y los ORBI sueltos vienen a ti desde más lejos", en: "Crystals and loose ORBI come to you from farther away" },
  },
  mitosis_relic: {
    energy: "KINETRIX", name: { es: "Mitosis", en: "Mitosis" },
    effect: { es: "Uno de cada diez disparos sale doble", en: "One in ten shots comes out double" },
  },
};
const SENDERS: Readonly<Record<DialogueMessage["sender"], Words>> = {
  FOTON: { es: "ENERGY", en: "ENERGY" }, COMPANION: { es: "LUX-8", en: "LUX-8" }, SYSTEM: { es: "Nave", en: "Ship" },
};

/** ES-20B: who flies with you, what you can improve, what has been said and how far you have come. */
export const CompanionPanel: React.FC<CompanionPanelProps> = ({
  doctrineCapacity, stats, swarm, dialogueLog, upgradesLevel, nanoCredits, onBuyUpgrade,
}) => {
  const { language } = useGameTranslation();
  const es = language === "es";
  const [activeTab, setActiveTab] = useState<Tab>("SWARM");
  const logContainerRef = useRef<HTMLDivElement>(null);
  const capacityLimit = doctrineCapacity; // Reflect E5/E8 doctrine; upgrades no longer mint capacity.
  const priceOf = (id: string, cost: number) => Math.round(cost * (1 + (upgradesLevel[id] || 0) * 0.5));
  const canImprove = UPGRADES.some(({ id, cost }) => nanoCredits >= priceOf(id, cost));

  const clickTab = (tab: Tab) => {
    playClickSound();
    setActiveTab(tab);
  };

  // Scroll to bottom of log when dialogue updates
  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [dialogueLog, activeTab]);

  const spoken = (log: DialogueMessage): string => {
    if (log.sender === "SYSTEM") {
      if (log.text.includes("Wave") && log.text.includes("Complete")) {
        const wave = log.text.replace(/^\D+/g, "").split(" ")[0];
        return es ? `Sector ${wave} completado` : `Sector ${wave} completed`;
      }
      if (log.text.includes("Critical Shield Failure")) return es ? "El escudo no resistió" : "The shield gave way";
    }
    if (log.text.includes("Entering Sector")) {
      const sector = log.text.split(" ").pop();
      return es ? `Entrando al sector ${sector}` : `Entering sector ${sector}`;
    }
    return log.text;
  };

  return (
    <div className="orbi-companion-panel w-full lg:w-[330px] shrink-0 select-none flex flex-col h-[460px] lg:h-[min(82dvh,820px)] min-h-0">
      <div className="orbi-companion-tabs" role="group" aria-label={es ? "Páginas del equipo" : "Team pages"}>
        <button type="button" aria-pressed={activeTab === "SWARM"} onClick={() => clickTab("SWARM")}>
          <Users size={17} aria-hidden="true" />{es ? "Enjambre" : "Swarm"}
        </button>
        <button type="button" aria-pressed={activeTab === "RELICS"} data-news={canImprove} onClick={() => clickTab("RELICS")}>
          <Wrench size={17} aria-hidden="true" />{es ? "Taller" : "Workshop"}
        </button>
        <button type="button" aria-pressed={activeTab === "LOG"} onClick={() => clickTab("LOG")}>
          <MessageCircle size={17} aria-hidden="true" />{es ? "Mensajes" : "Messages"}
        </button>
        <button type="button" aria-pressed={activeTab === "CIV"} onClick={() => clickTab("CIV")}>
          <Award size={17} aria-hidden="true" />{es ? "Récords" : "Records"}
        </button>
      </div>

      <div className="orbi-companion-body flex-1 overflow-y-auto">
        {activeTab === "SWARM" && (
          <section>
            <p className="orbi-team-count"><strong>{swarm.length} / {capacityLimit}</strong> {es ? "ORBI vuelan contigo" : "ORBI fly with you"}</p>
            {swarm.length === 0 ? (
              <p>{es ? "Todavía no llevas ORBI. Toca un núcleo y te seguirá." : "No ORBI yet. Touch a core and it will follow you."}</p>
            ) : (
              <ul data-swarm-roster-list>
                {swarm.map((member, idx) => (
                  <li key={member.id} style={{ "--seat": member.color } as React.CSSProperties}>
                    <OrbiMini energy={member.energyId ?? "FOTON"}
                      stage={Math.max(0, Math.min(3, (member.evolutionStage ?? 1) - 1)) as 0 | 1 | 2 | 3} />
                    <span>
                      <strong>{member.energyId ?? member.name}</strong>
                      <small>{es ? "Nivel" : "Level"} {member.level || 1}</small>
                    </span>
                    <i aria-hidden="true">{idx + 1}</i>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {activeTab === "RELICS" && (
          <section className="orbi-workshop">
            <p className="orbi-team-count"><strong>{formatNumber(nanoCredits)}</strong> {es ? "nano créditos. Lo que mejores aquí se queda para siempre." : "nano credits. What you improve here is yours for good."}</p>
            <ul>
              {UPGRADES.map((upgrade) => {
                const level = upgradesLevel[upgrade.id] || 0;
                const cost = priceOf(upgrade.id, upgrade.cost);
                const words = WORKSHOP[upgrade.id];
                return (
                  <li key={upgrade.id}>
                    <OrbiMini energy={words?.energy ?? "FOTON"} stage={Math.min(3, level) as 0 | 1 | 2 | 3} />
                    <span>
                      <strong>{words?.name[language] ?? upgrade.name}{level > 0 && <em>{es ? "nivel" : "level"} {level}</em>}</strong>
                      <small>{words?.effect[language] ?? upgrade.desc}</small>
                    </span>
                    <button type="button" disabled={nanoCredits < cost}
                      aria-label={es ? `Mejorar ${words?.name.es ?? upgrade.name} por ${cost} créditos` : `Improve ${words?.name.en ?? upgrade.name} for ${cost} credits`}
                      onClick={() => { playClickSound(); onBuyUpgrade(upgrade.id); }}>
                      {cost}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {activeTab === "LOG" && (
          <div
            ref={logContainerRef}
            className="orbi-team-log"
            role="log"
            aria-live="polite"
            aria-relevant="additions text"
            aria-label={es ? "Registro de comunicaciones LUX-8" : "LUX-8 communications log"}
          >
            {dialogueLog.map((log) => (
              <p key={log.id} data-sender={log.sender}>
                <strong>{SENDERS[log.sender][language]}</strong> <time>{log.timestamp}</time>
                <span>{spoken(log)}</span>
              </p>
            ))}
          </div>
        )}

        {activeTab === "CIV" && (
          <section>
            <dl className="orbi-end-facts">
              {([
                [formatNumber(stats.highScore), es ? "mejor puntuación" : "best score"],
                [formatNumber(stats.totalRuns), es ? "partidas" : "runs"],
                [formatNumber(stats.totalVictories), es ? "victorias" : "victories"],
                [formatNumber(stats.totalEnemiesDestroyed), es ? "enemigos vencidos" : "foes defeated"],
                [formatNumber(stats.totalResourcesCollected), es ? "cristales reunidos" : "crystals gathered"],
              ] as const).map(([value, label]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
            <ul className="orbi-feats">
              <li data-done={stats.bossDefeated}>{es ? "Vencer al Devorador Blackout" : "Beat the Blackout Devourer"}
                <small>{stats.bossDefeated ? (es ? "logrado" : "done") : (es ? "pendiente" : "to do")}</small></li>
              {/* The swarm holds 30 at most: the old goal of 50 could never be met. */}
              <li data-done={stats.bestSwarmSize >= FULL_SWARM}>{es ? `Volar con ${FULL_SWARM} ORBI a la vez` : `Fly with ${FULL_SWARM} ORBI at once`}
                <small>{Math.min(FULL_SWARM, stats.bestSwarmSize)} / {FULL_SWARM}</small></li>
            </ul>
          </section>
        )}
      </div>
    </div>
  );
};
export default CompanionPanel;
