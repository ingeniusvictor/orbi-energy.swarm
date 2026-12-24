import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const resultScreen = readFileSync(
  new URL("../src/components/ResultScreen.tsx", import.meta.url),
  "utf8",
);

// ES-20B: the same promise, said once and in plain words.
test("the result says what is kept and what stays in the run, in both languages", () => {
  assert.match(resultScreen, /Se conservan tus créditos, récords, Bitácora y lo que sabes de cada jefe/);
  assert.match(resultScreen, /Your credits, records, Logbook and boss knowledge are kept/);
  assert.match(resultScreen, /Las mejoras y los ORBI de esta partida se quedan aquí/);
  assert.match(resultScreen, /The upgrades and ORBI of this run stay here/);
});
