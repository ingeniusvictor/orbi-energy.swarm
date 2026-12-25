import React from "react";
import { FORGED_ORBI_ROWS } from "../../game/forgedOrbis";
import { forgedImage } from "./forgedUrl";
import type { OrbiEnergyId } from "../../game/types";

const sheet = forgedImage("orbis");

/** An ORBI in the menus, cut from the same sheet the battlefield uses: its core over its body. */
export const OrbiMini: React.FC<{ energy: OrbiEnergyId; stage?: 0 | 1 | 2 | 3; style?: React.CSSProperties }> =
  ({ energy, stage = 2, style }) => {
    const cell = (column: number) => `${column * 25}% ${FORGED_ORBI_ROWS[energy] * 100 / 9}%`;
    return (
      <span className="orbi-mini" aria-hidden="true" style={{ ...style, backgroundImage: `${sheet}, ${sheet}`,
        backgroundPosition: `${cell(4)}, ${cell(stage)}` }} />
    );
  };
