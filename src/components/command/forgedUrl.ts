/** Where the game's own pictures live. Outside a Vite build (the tests) there is no base to read. */
const BASE = (import.meta as ImportMeta & { env?: { BASE_URL?: string } }).env?.BASE_URL ?? "/";
/** `portraits/DRONE` → its address, whatever folder the game is served from. */
export const forgedUrl = (name: string): string => `${BASE}assets/forged/${name}.webp`;
/** Whole address: a custom property is read from the style sheet's folder, not from the page's. */
const whole = (address: string): string => typeof document === "undefined" ? address : new URL(address, document.baseURI).href;
export const forgedImage = (name: string): string => `url('${whole(forgedUrl(name))}')`;
export const publicUrl = (path: string): string => `${BASE}${path}`;
export const publicImage = (path: string): string => `url('${whole(publicUrl(path))}')`;
