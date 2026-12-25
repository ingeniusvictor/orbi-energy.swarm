import React from "react";
import { resolvePremiumEnemySpriteUrl } from "../../game/premiumEnemySprites";
import { EnemyType } from "../../game/types";
import { woundMask } from "../../game/bossBreakage";
import { publicUrl } from "./forgedUrl";

/** Two campaign foes already had an approved picture of their own. */
const PAINTED: ReadonlySet<EnemyType> = new Set([EnemyType.DISRUPTOR, EnemyType.BLACKOUT_ELITE]);
const TONES: Partial<Record<EnemyType, string>> = {
  [EnemyType.DRONE]: "#c084fc", [EnemyType.DISRUPTOR]: "#c026d3",
  [EnemyType.BLACKOUT_ELITE]: "#fb7185", [EnemyType.BOSS_DEVOURER]: "#e879f9",
};
export const foePortraitTone = (type: EnemyType): string => TONES[type] ?? "#a5b4fc";

export const foePortraitUrl = (type: EnemyType, base = publicUrl("")): string =>
  (PAINTED.has(type) ? resolvePremiumEnemySpriteUrl(type, base) : null)
  ?? `${base}assets/forged/portraits/${type === EnemyType.CORRUPTED_ORBI ? "CORRUPTION_SHELL" : type}.webp`;

/** ES-20B: a creature seen from the front. Each file is its own, so only the one met is downloaded. */
export const FoePortrait: React.FC<{ type: EnemyType; className?: string; broken?: number }> = ({ type, className = "", broken = 0 }) => (
  <img className={`orbi-foe-portrait ${className}`} src={foePortraitUrl(type)} alt="" aria-hidden="true"
    style={broken > 0 ? { maskImage: woundMask(broken), WebkitMaskImage: woundMask(broken), maskComposite: "add", WebkitMaskComposite: "source-over" } : undefined}
    width={560} height={560} decoding="async" draggable={false} />
);
