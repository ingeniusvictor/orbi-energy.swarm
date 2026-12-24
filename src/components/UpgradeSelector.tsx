import React, { useEffect, useRef } from "react";
import { RefreshCw } from "lucide-react";
import { RELIC_COLUMNS, RELIC_ROWS, RELIC_TONES, UPGRADE_RELICS } from "../game/upgradeRelics";
import { UpgradeDefinition } from "../game/upgrades";
import { useGameTranslation } from "../i18n";

interface UpgradeSelectorProps {
  choices: UpgradeDefinition[];
  onSelect: (upgrade: UpgradeDefinition) => void;
  onReroll: () => void;
  rerollsRemaining: number;
  activeRunUpgrades: Record<string, number>;
}

/** ES-17B: three bodies float over the fight. Nothing is boxed: the body is the option. */
export const UpgradeSelector: React.FC<UpgradeSelectorProps> = ({
  choices,
  onSelect,
  onReroll,
  rerollsRemaining,
  activeRunUpgrades
}) => {
  const { language, t } = useGameTranslation();
  const dialogRef = useRef<HTMLDivElement>(null);
  const es = language === "es";

  useEffect(() => {
    const firstEnabledControl =
      dialogRef.current?.querySelector<HTMLButtonElement>(
        "button:not(:disabled)",
      );
    (firstEnabledControl ?? dialogRef.current)?.focus();
  }, [choices, rerollsRemaining]);

  return (
    <div
      id="orbi-relics"
      className="orbi-upgrade-selector"
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      tabIndex={-1}
      aria-labelledby="upgrade-selector-title"
      aria-describedby="upgrade-selector-description"
    >
      <div className="orbi-upgrade-shell">
        <header className="orbi-upgrade-heading">
          <h2 id="upgrade-selector-title">{t("upgrades.chooseTitle")}</h2>
          <p id="upgrade-selector-description">
            {es ? "ENERGY absorberá su poder hasta que termine la partida."
              : "ENERGY will absorb its power until the run ends."}
          </p>
        </header>

        <div className="orbi-upgrade-choices" data-option-count={choices.length}>
          {choices.map((upgrade) => {
            const stacks = activeRunUpgrades[upgrade.id] || 0;
            const isMaxed = stacks >= upgrade.maxStacks;
            const relic = UPGRADE_RELICS[upgrade.id];
            const index = choices.indexOf(upgrade);
            const column = relic.cell % RELIC_COLUMNS;
            const row = Math.floor(relic.cell / RELIC_COLUMNS);
            const next = Math.min(upgrade.maxStacks, stacks + 1);
            // A reroll brings new bodies, so each one plays its arrival again.
            return (
              <button
                key={`${upgrade.id}-${rerollsRemaining}`}
                type="button"
                data-orbi-category={upgrade.category}
                disabled={isMaxed}
                onClick={() => onSelect(upgrade)}
                className="orbi-upgrade-choice"
                style={{ "--relic-tone": RELIC_TONES[upgrade.category], "--relic-order": index } as React.CSSProperties}
              >
                <div className="orbi-relic" aria-hidden="true">
                  <div className="orbi-relic-orbit" />
                  <div className="orbi-relic-body" style={{
                    backgroundImage: `url('${import.meta.env.BASE_URL}assets/forged/relics.webp')`,
                    backgroundSize: `${RELIC_COLUMNS * 100}% ${RELIC_ROWS * 100}%`,
                    backgroundPosition: `${column / (RELIC_COLUMNS - 1) * 100}% ${row / (RELIC_ROWS - 1) * 100}%`,
                  }} />
                  <div className="orbi-relic-orbit" data-front="true" />
                </div>
                <div className="orbi-relic-words">
                  <em>{relic.body[language]} · {t(`upgrades.categories.${upgrade.category}`)}</em>
                  <h3>{t(`upgrades.items.${upgrade.id}.name`)}</h3>
                  <strong>
                    {stacks > 0 && !isMaxed && <s>{relic.value(stacks, language)}</s>}
                    {stacks > 0 && !isMaxed && <i aria-hidden="true">→</i>}
                    {relic.value(next, language)}
                  </strong>
                  <span>{relic.metric[language]}</span>
                  <p>{relic.extra[language]}</p>
                  <ol aria-label={isMaxed ? t("upgrades.maxLevel") : `${t("upgrades.stack")} ${next} / ${upgrade.maxStacks}`}>
                    {Array.from({ length: upgrade.maxStacks }, (_, level) => (
                      <li key={level} data-state={level < stacks ? "had" : level === stacks ? "new" : "ahead"} />
                    ))}
                  </ol>
                </div>
                <kbd aria-hidden="true">{index + 1}</kbd>
              </button>
            );
          })}
        </div>

        <div className="orbi-upgrade-reroll">
          <button type="button" disabled={rerollsRemaining <= 0} onClick={onReroll}>
            <RefreshCw size={16} aria-hidden="true" />
            {t("upgrades.reroll")}
            <b>{rerollsRemaining}</b>
          </button>
        </div>
      </div>
    </div>
  );
};
export default UpgradeSelector;
