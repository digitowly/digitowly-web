/**
 * The brush the painted scenes share: seeded randomness, colour helpers,
 * and strokes made of bristles that read as dry gouache.
 */

export type RGB = [number, number, number];

export const hex = (h: string): RGB => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];
export const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick along a colour ramp (darkest first), blending neighbours. */
export function ramp(cols: RGB[], t: number): RGB {
  const x = clamp01(t) * (cols.length - 1);
  const i = Math.min(cols.length - 2, Math.floor(x));
  return mix(cols[i], cols[i + 1], x - i);
}

export type Ctx = CanvasRenderingContext2D;

/**
 * One brush stroke from (x0, y0) to (x1, y1), bowed by `bend`, made of
 * several bristles. Bristles start and stop at slightly different points
 * and vary in strength, which gives the dry, streaky edge of gouache.
 */
export function stroke(
  ctx: Ctx,
  rnd: () => number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  width: number,
  color: RGB,
  alpha: number,
  bend = 0,
) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const n = Math.max(3, Math.min(6, Math.round(width / 6)));
  const lw = (width / n) * 1.9;
  ctx.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const o = (i / (n - 1) - 0.5) * width;
    const a0 = rnd() * 0.1;
    const a1 = 1 - rnd() * 0.18;
    const j = (rnd() - 0.5) * 14;
    const c = color.map((v) => Math.round(v + j)) as RGB;
    const sx = x0 + dx * a0 + nx * o;
    const sy = y0 + dy * a0 + ny * o;
    const ex = x0 + dx * a1 + nx * o;
    const ey = y0 + dy * a1 + ny * o;
    const mx = (sx + ex) / 2 + nx * bend;
    const my = (sy + ey) / 2 + ny * bend;
    ctx.strokeStyle = `rgb(${c[0]} ${c[1]} ${c[2]} / ${alpha * (0.7 + rnd() * 0.35)})`;
    ctx.lineWidth = lw * (0.7 + rnd() * 0.6);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.stroke();
  }
}

/** A short dab in a random direction around (x, y). */
export function dab(
  ctx: Ctx,
  rnd: () => number,
  x: number,
  y: number,
  size: number,
  angle: number,
  color: RGB,
  alpha: number,
) {
  const ca = Math.cos(angle) * size * 0.5;
  const sa = Math.sin(angle) * size * 0.5;
  stroke(
    ctx,
    rnd,
    x - ca,
    y - sa,
    x + ca,
    y + sa,
    size * 0.45,
    color,
    alpha,
    (rnd() - 0.5) * size * 0.3,
  );
}

/** A flat, slightly lumpy shape: the solid base a painter blocks in first. */
export function shape(
  ctx: Ctx,
  rnd: () => number,
  cx: number,
  cy: number,
  r: number,
  color: RGB,
  squash = 0.85,
) {
  const p1 = rnd() * 6;
  const p2 = rnd() * 6;
  const p3 = rnd() * 6;
  ctx.fillStyle = `rgb(${color.map(Math.round).join(" ")})`;
  ctx.beginPath();
  for (let i = 0; i <= 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const k =
      1 +
      0.1 * Math.sin(a * 3 + p1) +
      0.07 * Math.sin(a * 5 + p2) +
      0.05 * Math.sin(a * 8 + p3);
    const x = cx + Math.cos(a) * r * k;
    const y = cy + Math.sin(a) * r * k * squash;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.fill();
}

const yieldToMain = (): Promise<void> => {
  const s = (globalThis as { scheduler?: { yield?: () => Promise<void> } })
    .scheduler;
  return s?.yield ? s.yield() : new Promise((r) => setTimeout(r, 0));
};

/**
 * Runs a step-by-step painter, handing control back to the browser every
 * `budget` ms so a big painting never blocks the page in one long task.
 * Resolves to false if `cancelled()` turns true between slices.
 */
export async function runSliced(
  steps: Iterator<unknown>,
  cancelled: () => boolean = () => false,
  budget = 12,
): Promise<boolean> {
  let t = performance.now();
  while (!steps.next().done) {
    if (performance.now() - t > budget) {
      await yieldToMain();
      if (cancelled()) return false;
      t = performance.now();
    }
  }
  return true;
}
