import assert from "node:assert/strict";
import test from "node:test";
import { setSoftGlow } from "../src/game/softGlow";

/** Just enough of a 2D context: state, save/restore and a log of what was painted. */
class FakeContext {
  lineWidth = 1; strokeStyle = "#fff"; shadowColor = "#0ff"; globalAlpha = 1; lineJoin = "miter";
  native = 0;
  painted: { what: string; width: number; alpha: number; blur: number }[] = [];
  private kept: Record<string, unknown>[] = [];
  get shadowBlur() { return this.native; }
  set shadowBlur(value: number) { this.native = value; }
  save() { this.kept.push({ native: this.native, lineWidth: this.lineWidth, globalAlpha: this.globalAlpha }); }
  restore() { Object.assign(this, this.kept.pop()); }
  stroke() { this.painted.push({ what: "stroke", width: this.lineWidth, alpha: this.globalAlpha, blur: this.native }); }
  fill() { this.painted.push({ what: "fill", width: 0, alpha: this.globalAlpha, blur: this.native }); }
}
const make = () => {
  const fake = new FakeContext();
  return { fake, ctx: fake as unknown as CanvasRenderingContext2D };
};
const withPath2D = (run: () => void) => {
  const scope = globalThis as { Path2D?: unknown };
  const before = scope.Path2D;
  scope.Path2D ??= class {};
  try { run(); } finally { scope.Path2D = before; }
};

test("a blurred line becomes two halos and the line, never a real blur", () => withPath2D(() => {
  const { fake, ctx } = make();
  setSoftGlow(ctx, true);
  ctx.lineWidth = 3;
  ctx.shadowBlur = 10;
  ctx.stroke();
  assert.equal(fake.painted.length, 3);
  assert.ok(fake.painted.every(({ blur }) => blur === 0));
  assert.ok(fake.painted[0].width > fake.painted[1].width && fake.painted[1].width > 3);
  assert.deepEqual([fake.painted[2].width, fake.painted[2].alpha], [3, 1]);
  assert.deepEqual([ctx.lineWidth, ctx.strokeStyle, ctx.globalAlpha, ctx.lineJoin], [3, "#fff", 1, "miter"]);
}));

test("the asked blur follows save and restore like any other state", () => withPath2D(() => {
  const { fake, ctx } = make();
  setSoftGlow(ctx, true);
  ctx.shadowBlur = 8;
  ctx.save();
  ctx.shadowBlur = 0;
  ctx.fill();
  assert.equal(fake.painted.length, 1);
  ctx.restore();
  assert.equal(ctx.shadowBlur, 8);
  ctx.fill();
  assert.deepEqual(fake.painted.slice(1).map(({ what }) => what), ["stroke", "stroke", "fill"]);
}));

test("ULTRA keeps the real blur and switching leaves nothing behind", () => withPath2D(() => {
  const { fake, ctx } = make();
  setSoftGlow(ctx, true);
  ctx.shadowBlur = 8;
  setSoftGlow(ctx, false);
  assert.equal(ctx.shadowBlur, 0);
  ctx.shadowBlur = 6;
  assert.equal(fake.native, 6);
  ctx.stroke();
  assert.equal(fake.painted.length, 1);
  setSoftGlow(ctx, true);
  assert.deepEqual([fake.native, ctx.shadowBlur], [0, 0]);
}));
