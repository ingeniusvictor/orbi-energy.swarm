export type BossHintLanguage = "es" | "en";

const BOSS_COUNTER_HINTS: Record<
  string,
  Record<BossHintLanguage, string>
> = {
  devourer_beam: {
    es: "Muévete de lado, lejos del rayo",
    en: "Move sideways, away from the beam",
  },
  gravity_well: {
    es: "Sal del campo antes de que se cierre",
    en: "Leave the field before it closes",
  },
  orbital_shards: {
    es: "Sigue moviéndote de lado",
    en: "Keep moving sideways",
  },
  blackout_sweep: {
    es: "Busca el pasillo libre",
    en: "Find the free lane",
  },
  singularity_pulse: {
    es: "Aléjate del núcleo",
    en: "Get away from the core",
  },
  rotating_eclipse_lanes: {
    es: "Gira junto con el pasillo libre",
    en: "Turn along with the free lane",
  },
  devourer_charge: {
    es: "Hazte a un lado cuando fije su rumbo",
    en: "Step aside once it locks its course",
  },
};

export const resolveBossAttackId = (
  attackName: string | null | undefined,
  attacks: readonly { id: string; displayName: string }[],
) => {
  if (!attackName) return null;
  const normalized = attackName.trim().toLowerCase();

  return (
    attacks.find(
      (attack) =>
        attack.id.toLowerCase() === normalized ||
        attack.displayName.trim().toLowerCase() === normalized,
    )?.id ?? null
  );
};

export const getBossCounterHint = (
  attackId: string | null | undefined,
  language: BossHintLanguage,
) => {
  if (!attackId) return null;
  return BOSS_COUNTER_HINTS[attackId]?.[language] ?? null;
};
