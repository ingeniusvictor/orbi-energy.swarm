export const PHOTO_FILTER_ORDER = [
  "ORIGINAL",
  "NEON_NOIR",
  "SOLAR_FILM",
  "CYANOTYPE",
  "MONOCHROME",
] as const;

export type PhotoFilterId = (typeof PHOTO_FILTER_ORDER)[number];

export interface PhotoFilterProfile {
  id: PhotoFilterId;
  label: string;
  description: string;
  name: Readonly<Record<"es" | "en", string>>;
  /** The same light the style sheet puts on the stage, for the picture that is saved. */
  filter: string;
}

export const DEFAULT_PHOTO_FILTER_ID: PhotoFilterId = "ORIGINAL";

const PHOTO_FILTER_PROFILE_MAP: Record<PhotoFilterId, PhotoFilterProfile> = {
  ORIGINAL: {
    id: "ORIGINAL",
    label: "ORIGINAL",
    description: "Unmodified battlefield presentation.",
    name: { es: "Original", en: "Original" },
    filter: "none",
  },
  NEON_NOIR: {
    id: "NEON_NOIR",
    label: "NEON NOIR",
    description: "Deep blacks with restrained cyan-violet energy.",
    name: { es: "Noche neón", en: "Neon night" },
    filter: "brightness(0.86) contrast(1.2) saturate(1.28) hue-rotate(-8deg)",
  },
  SOLAR_FILM: {
    id: "SOLAR_FILM",
    label: "SOLAR FILM",
    description: "Warm amber cinematic response.",
    name: { es: "Cine solar", en: "Solar film" },
    filter: "brightness(1.03) contrast(1.08) saturate(1.2) sepia(0.2) hue-rotate(-7deg)",
  },
  CYANOTYPE: {
    id: "CYANOTYPE",
    label: "CYANOTYPE",
    description: "Cool blue-cyan photographic treatment.",
    name: { es: "Otro universo", en: "Another universe" },
    filter: "brightness(0.94) contrast(1.12) saturate(1.34) sepia(0.12) hue-rotate(132deg)",
  },
  MONOCHROME: {
    id: "MONOCHROME",
    label: "MONOCHROME",
    description: "High-contrast grayscale capture treatment.",
    name: { es: "Blanco y negro", en: "Black and white" },
    filter: "grayscale(1) brightness(0.96) contrast(1.18)",
  },
};

export const PHOTO_FILTER_PROFILES: readonly PhotoFilterProfile[] =
  PHOTO_FILTER_ORDER.map((id) => PHOTO_FILTER_PROFILE_MAP[id]);

export function getPhotoFilterProfile(
  id: PhotoFilterId,
): PhotoFilterProfile {
  return PHOTO_FILTER_PROFILE_MAP[id];
}

export function cyclePhotoFilter(
  current: PhotoFilterId,
  direction: -1 | 1,
): PhotoFilterId {
  const currentIndex = PHOTO_FILTER_ORDER.indexOf(current);
  const nextIndex =
    (currentIndex + direction + PHOTO_FILTER_ORDER.length) %
    PHOTO_FILTER_ORDER.length;
  return PHOTO_FILTER_ORDER[nextIndex];
}
