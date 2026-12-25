import { useEffect, useRef } from "react";
import type { AnalogVector } from "../game/analogJoystick";
import {
  FIGHT_KEYS, headingOf, justPressed, nearestInDirection, readPad, RESTING_PAD, type Heading, type PadFrame,
} from "../game/gamepad";

interface GamepadOptions {
  /** True while the stick flies ENERGY; false while it walks through a screen. */
  fighting: () => boolean;
  onVector: (vector: AnalogVector) => void;
  onFormation: (step: -1 | 1) => void;
}

const FIRST_REPEAT_MS = 380;
const NEXT_REPEAT_MS = 130;
const REACHABLE = "button:not(:disabled), a[href], [role='radio']:not(:disabled), summary, input:not(:disabled)";
const WAY_BACK = ".orbi-cmd-back, .orbi-ux10c-back, .orbi-expedition-leave, .orbi-web-photo-return";

const FIRST_STOP = "[data-testid='orbi-mobile-menu-main-play'], [data-testid='orbi-expedition-travel']";

const press = (key: string) => {
  for (const type of ["keydown", "keyup"]) window.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true }));
};

/** Buttons a person could touch right now: visible, and with nothing on top of them. */
const reachable = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(REACHABLE)].filter((element) => {
  if (element.tabIndex < 0) return false;
  const box = element.getBoundingClientRect();
  if (box.width < 2 && box.height < 2 && !element.firstElementChild) return false;
  const target = box.width < 2 ? element.firstElementChild!.getBoundingClientRect() : box;
  const x = (target.left + target.right) / 2, y = (target.top + target.bottom) / 2;
  if (x < 0 || x > window.innerWidth) return false;
  // Further down a list that scrolls: it cannot be probed, but it can be walked to.
  if (y < 0 || y > window.innerHeight) return Boolean(element.closest("[role='dialog']"));
  const hit = document.elementFromPoint(x, y);
  return hit !== null && (element.contains(hit) || hit.contains(element));
});

const boxOf = (element: HTMLElement) => {
  const box = element.getBoundingClientRect();
  return box.width >= 2 || !element.firstElementChild ? box : element.firstElementChild.getBoundingClientRect();
};
const settle = (element: HTMLElement) => {
  document.documentElement.dataset.input = "pad";
  element.focus({ preventScroll: true });
  element.scrollIntoView({ block: "nearest", inline: "nearest" });
};
const walk = (heading: Heading): void => {
  const all = reachable();
  if (all.length === 0) return;
  const here = document.activeElement instanceof HTMLElement && all.includes(document.activeElement) ? document.activeElement : null;
  // A screen begins at what is largest in it: the way in, the way to play.
  if (!here) {
    const size = (element: HTMLElement) => { const box = boxOf(element); return box.width * box.height; };
    settle(all.find((element) => element.matches(FIRST_STOP)) ?? all.reduce((largest, element) => size(element) > size(largest) * 1.05 ? element : largest));
    return;
  }
  const others = all.filter((element) => element !== here);
  const next = nearestInDirection(boxOf(here), others.map(boxOf), heading);
  if (next >= 0) settle(others[next]);
};
const choose = (): void => {
  const here = document.activeElement;
  if (here instanceof HTMLElement && here !== document.body && reachable().includes(here)) here.click();
  else walk("DOWN");
};
const goBack = (): void => {
  const way = reachable().find((element) => element.matches(WAY_BACK));
  if (way) way.click(); else press("Escape");
};

/** ES-20E: any controller, in the fight and in every screen. Costs nothing until one is connected. */
export const useGamepad = (options: GamepadOptions): void => {
  const latest = useRef(options);
  latest.current = options;
  useEffect(() => {
    if (typeof navigator.getGamepads !== "function") return;
    let frame = 0, before: PadFrame = RESTING_PAD, flying = false, heading: Heading | null = null, repeatAt = 0;
    const look = () => {
      const pad = [...navigator.getGamepads()].find((one) => one?.connected && one.mapping === "standard")
        ?? [...navigator.getGamepads()].find((one) => one?.connected);
      if (!pad) { frame = 0; if (flying) latest.current.onVector({ x: 0, y: 0 }); flying = false; before = RESTING_PAD; return; }
      frame = requestAnimationFrame(look);
      const now = readPad(pad);
      const pressed = justPressed(before, now);
      const { fighting, onVector, onFormation } = latest.current;
      if (pressed.length > 0) document.documentElement.dataset.input = "pad";
      if (fighting()) {
        const moving = now.stick.x !== 0 || now.stick.y !== 0;
        if (moving || flying) onVector(now.stick);
        flying = moving;
        for (const button of pressed) {
          if (button === "LB" || button === "RB") onFormation(button === "LB" ? -1 : 1);
          else if (FIGHT_KEYS[button]) press(FIGHT_KEYS[button]);
        }
      } else {
        if (flying) { onVector({ x: 0, y: 0 }); flying = false; }
        const clock = performance.now();
        const wanted = headingOf(now.stick);
        if (wanted && (wanted !== heading || clock >= repeatAt)) {
          repeatAt = clock + (wanted === heading ? NEXT_REPEAT_MS : FIRST_REPEAT_MS);
          walk(wanted);
        }
        heading = wanted;
        for (const button of pressed) {
          if (button === "A") choose();
          else if (button === "B") goBack();
          else if (button === "START") press("P");
        }
      }
      before = now;
    };
    const wake = () => { if (!frame) frame = requestAnimationFrame(look); };
    const pointer = () => { delete document.documentElement.dataset.input; };
    window.addEventListener("gamepadconnected", wake);
    window.addEventListener("pointerdown", pointer, { passive: true });
    if ([...navigator.getGamepads()].some(Boolean)) wake();
    return () => {
      window.removeEventListener("gamepadconnected", wake);
      window.removeEventListener("pointerdown", pointer);
      cancelAnimationFrame(frame);
    };
  }, []);
};
