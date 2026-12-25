/** ES-14H: these browser checks measure combat screens, not the one-time story
 * that opens a player's first Campaign. Marking it as seen uses the same key
 * the game writes; no gameplay rule changes. `tests/first-night.test.ts` and
 * the simulator cover the story itself. */
export function withStorySeen(browser) {
  const open = browser.newContext.bind(browser);
  browser.newContext = async (...options) => {
    const context = await open(...options);
    await context.addInitScript(() => {
      try { localStorage.setItem("orbi_energy_swarm_first_night_v1", "1"); } catch { /* opaque origin */ }
    });
    return context;
  };
  return browser;
}
