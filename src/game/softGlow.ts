/**
 * ES-20A — light around a line without blurring.
 *
 * `shadowBlur` makes the canvas render, blur and paint again every shape that
 * uses it, and warnings, thrusters and trails use it dozens of times a frame.
 * On the battlefield's own context the same words now mean two wider, fainter
 * strokes in the shadow's colour. The callers do not change, and ULTRA keeps
 * the real blur.
 */
interface Glow { on: boolean; blur: number; kept: number[] }
const glows = new WeakMap<object, Glow>();

const install = (ctx: CanvasRenderingContext2D): Glow | null => {
  const proto = Object.getPrototypeOf(ctx) as CanvasRenderingContext2D;
  const native = Object.getOwnPropertyDescriptor(proto, "shadowBlur");
  if (!native?.get || !native.set) return null;
  const glow: Glow = { on: false, blur: 0, kept: [] };
  const { stroke, fill, save, restore, reset } = proto;
  Object.defineProperty(ctx, "shadowBlur", {
    configurable: true,
    get: () => glow.on ? glow.blur : native.get!.call(ctx),
    set: (value: number) => {
      if (!glow.on) native.set!.call(ctx, value);
      else if (Number.isFinite(value) && value >= 0) glow.blur = value;
    },
  });
  ctx.save = () => { glow.kept.push(glow.blur); save.call(ctx); };
  ctx.restore = () => { glow.blur = glow.kept.pop() ?? glow.blur; restore.call(ctx); };
  if (reset) ctx.reset = () => { glow.kept = []; glow.blur = 0; reset.call(ctx); };
  /** Two halos under the shape that is about to be painted. */
  const halo = (path: Path2D | undefined, body: number) => {
    const { lineWidth, strokeStyle, globalAlpha, lineJoin } = ctx;
    ctx.strokeStyle = ctx.shadowColor;
    ctx.lineJoin = "round";
    for (const [reach, share] of [[1.15, 0.16], [0.5, 0.26]] as const) {
      ctx.lineWidth = body + glow.blur * reach;
      ctx.globalAlpha = globalAlpha * share;
      if (path) stroke.call(ctx, path); else (stroke as () => void).call(ctx);
    }
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = strokeStyle;
    ctx.globalAlpha = globalAlpha;
    ctx.lineJoin = lineJoin;
  };
  ctx.stroke = ((path?: Path2D) => {
    if (glow.on && glow.blur > 0.5) halo(path, ctx.lineWidth);
    if (path) stroke.call(ctx, path); else (stroke as () => void).call(ctx);
  }) as CanvasRenderingContext2D["stroke"];
  ctx.fill = ((...args: unknown[]) => {
    if (glow.on && glow.blur > 0.5) halo(args[0] instanceof Path2D ? args[0] : undefined, 0);
    (fill as (...rest: unknown[]) => void).apply(ctx, args);
  }) as CanvasRenderingContext2D["fill"];
  return glow;
};

/** Call it with the battlefield's context before painting; it installs itself once. */
export const setSoftGlow = (ctx: CanvasRenderingContext2D, on: boolean): void => {
  let glow = glows.get(ctx);
  if (!glow) {
    const made = install(ctx);
    if (!made) return;
    glows.set(ctx, made);
    glow = made;
  }
  if (glow.on === on) return;
  ctx.shadowBlur = 0;
  glow.on = on;
  glow.blur = 0;
  glow.kept = [];
};
