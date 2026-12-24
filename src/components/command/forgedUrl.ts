/** Where the game's own pictures live. Outside a Vite build (the tests) there is no base to read. */
const BASE = (import.meta as ImportMeta & { env?: { BASE_URL?: string } }).env?.BASE_URL ?? "/";
/** `portraits/DRONE` → its address, whatever folder the game is served from. */
export const forgedUrl = (name: string): string => `${BASE}assets/forged/${name}.webp`;
export const forgedImage = (name: string): string => `url('${forgedUrl(name)}')`;
export const publicUrl = (path: string): string => `${BASE}${path}`;
