import React from "react";
import { forgedImage } from "./forgedUrl";
import { RELIC_COLUMNS, RELIC_ROWS, UPGRADE_RELICS } from "../../game/upgradeRelics";
import { t } from "../../i18n";

/** An upgrade of the run as the body it was when chosen, with its name and how many times. */
export const RelicBadge: React.FC<{ id: string; stacks: number }> = ({ id, stacks }) => {
  const cell = UPGRADE_RELICS[id as keyof typeof UPGRADE_RELICS]?.cell;
  if (cell === undefined) return null;
  return (
    <li className="orbi-relic-badge">
      <span aria-hidden="true" style={{
        backgroundImage: forgedImage("relics"),
        backgroundSize: `${RELIC_COLUMNS * 100}% ${RELIC_ROWS * 100}%`,
        backgroundPosition: `${cell % RELIC_COLUMNS / (RELIC_COLUMNS - 1) * 100}% ${Math.floor(cell / RELIC_COLUMNS) / (RELIC_ROWS - 1) * 100}%`,
      }} />
      <b>{t(`upgrades.items.${id}.name`)}</b>{stacks > 1 && <i>×{stacks}</i>}
    </li>
  );
};
