/** ES-22C — follows the stored solution of a laboratory puzzle, step by step, on the real engine. */
export const LAB_SOLVER = (index) => {
  const sim = () => window.__ORBI_SIM__, C = { x: 800, y: 480 };
  sim().startLab(index);
  const log = { formation: 0, goal: null, mode: new Set(), done: new Set(), signals: 0 };
  window.__labPlay = (decisions) => {
    for (let n = 0; n < decisions; n += 1) {
      const game = sim(), lab = game.labRef.current;
      if (!lab?.puzzle || lab.solvedMs >= 0) return;
      const player = game.playerPosRef.current, keys = game.keysPressedRef.current;
      const foes = game.enemiesRef.current.filter((enemy) => !enemy.isDead);
      lab.puzzle.solution.forEach((move, order) => {
        if (lab.ageMs < move.at || log.done.has(order)) return;
        // A formation is asked for until the swarm takes it.
        if (move.do === "FORM" && game.activeFormationRef.current !== move.formation) { game.triggerFormationChange(move.formation); return; }
        log.done.add(order);
        const mx = move.x ?? 0, my = move.y ?? 0;
        const x = C.x + (lab.upright ? -my : mx), y = C.y + (lab.upright ? mx : my);
        if (move.do === "MOVE") log.goal = { x, y };
        else if (move.do === "GUARD") game.holdAt(x, y);
        else if (move.do === "FORM") return;
        else if (move.do === "LIGHT") game.lightPlant(move.plant);
        else if (move.do === "SIGNAL") {
          const target = foes.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
          game.sendSignal(target?.x ?? x, target?.y ?? y);
        } else log.mode.add(move.do);
      });
      const other = () => { log.formation += 1; game.triggerFormationChange(log.formation % 2 ? "CIRCLE" : "DELTA"); };
      if (log.mode.has("PERFECT") && game.projectilesRef.current.some((shot) => !shot.fromPlayer && shot.life > 0 &&
        Math.hypot(shot.x - player.x, shot.y - player.y) < 44)) other();
      if (log.mode.has("BREATH") && game.breathRef.current.charges > 0) game.handleBreath();
      if (log.mode.has("CONVERGE")) game.handleConvergenceActivation();
      const holder = game.duoRef.current.plan?.holder;
      if ((log.mode.has("BREAK") || log.mode.has("RAM")) && holder) {
        log.goal = { x: holder.x, y: holder.y };
        const dx = holder.x - player.x, dy = holder.y - player.y, d = Math.hypot(dx, dy) || 1;
        // The Dash leaves in one of eight ways: it is only worth it when one of them passes close to the holder.
        const turn = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4), miss = Math.abs(dx * Math.sin(turn) - dy * Math.cos(turn));
        if (log.mode.has("RAM") && d < 160 && miss < 24) {
          keys.D = Math.cos(turn) > 0.3; keys.A = Math.cos(turn) < -0.3; keys.S = Math.sin(turn) > 0.3; keys.W = Math.sin(turn) < -0.3;
          game.handleDashActivation();
        }
      }
      if (log.mode.has("FETCH")) {
        const mission = game.missionRef.current, held = mission.nodes.filter((node) => node.carried);
        const free = mission.nodes.filter((node) => !node.carried && !node.done)
          .sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y))[0];
        if (held.length === 0) log.goal = free ? { x: free.x, y: free.y } : null;
        else {
          // Line up with the portal at the distance of a throw, and go.
          const { anchor } = mission, dx = player.x - anchor.x, dy = player.y - anchor.y, d = Math.hypot(dx, dy) || 1;
          log.goal = { x: anchor.x + dx / d * 178, y: anchor.y + dy / d * 178 };
          const ready = game.propulsionDashRef.current.cooldownUntilMs <= game.timeElapsedRef.current;
          if (Math.abs(d - 178) < 24 && ready) { log.goal = { x: anchor.x, y: anchor.y }; log.aimed = (log.aimed ?? 0) + 1; if (log.aimed > 3) game.handleDashActivation(); }
          else log.aimed = 0;
        }
      }
      let ax = 0, ay = 0;
      if (log.goal) {
        const dx = log.goal.x - player.x, dy = log.goal.y - player.y;
        ax = Math.abs(dx) > 9 ? dx : 0; ay = Math.abs(dy) > 9 ? dy : 0;
      } else if (log.mode.has("DODGE")) {
        ax = (C.x - player.x) * 0.004; ay = (C.y - player.y) * 0.004;
        for (const foe of foes) {
          const dx = player.x - foe.x, dy = player.y - foe.y, d = Math.hypot(dx, dy) || 1;
          if (d < 170) { ax += dx / d * (1 - d / 170) * 4; ay += dy / d * (1 - d / 170) * 4; }
        }
        if (Math.abs(ax) < 0.2) ax = 0;
        if (Math.abs(ay) < 0.2) ay = 0;
      }
      keys.D = ax > 0; keys.A = ax < 0; keys.S = ay > 0; keys.W = ay < 0;
      window.__simStep(3);
    }
  };
};

/** Tries the twenty puzzles in a page that has the simulated clock and the game open. */
export const solveLab = async (page, { seconds = 60, only = "", onSolved = () => {} } = {}) => {
  const count = await page.evaluate(() => { window.__ORBI_SIM_SKIP_RENDER__ = true; window.__simManual(); return window.__ORBI_SIM__.labPuzzles.length; });
  const results = [];
  for (let index = 0; index < count; index += 1) {
    const id = await page.evaluate((at) => window.__ORBI_SIM__.labPuzzles[at].id, index);
    if (only && !only.split(",").includes(id)) continue;
    await page.evaluate(LAB_SOLVER, index);
    await page.waitForTimeout(80);
    let state;
    do {
      await page.evaluate(() => window.__labPlay(20));
      await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 0)));
      state = await page.evaluate(() => {
        const game = window.__ORBI_SIM__, lab = game.labRef.current;
        return { solved: lab.solvedMs >= 0, ms: lab.ageMs, tally: Object.fromEntries(lab.tally), shield: Math.round(game.shieldRef.current),
          over: game.isGameOver, kept: JSON.parse(localStorage.getItem("orbi_energy_swarm_stats_v2") ?? "{}").totalNanoCredits ?? 0 };
      });
    } while (!state.solved && state.ms < seconds * 1000 && !state.over);
    results.push({ id, ...state });
    onSolved({ id, ...state });
  }
  return results;
};
