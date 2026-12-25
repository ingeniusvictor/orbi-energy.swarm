/** ES-25A: whoever has a story carries a golden spark around, at home and in battle. */
export const drawMemorySpark = (ctx: CanvasRenderingContext2D, radius: number, index: number, time: number): void => {
  const turn = time * .0021 + index * 1.3, reach = radius * 1.36;
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = "#ffd166";
  for (let tail = 0; tail < 3; tail += 1) {
    ctx.globalAlpha = .62 - tail * .2;
    ctx.lineWidth = 1.7 - tail * .4;
    ctx.beginPath();
    ctx.arc(0, 0, reach, turn - .28 * (tail + 1), turn - .28 * tail);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#fff6d6";
  ctx.beginPath();
  ctx.arc(Math.cos(turn) * reach, Math.sin(turn) * reach, 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};
