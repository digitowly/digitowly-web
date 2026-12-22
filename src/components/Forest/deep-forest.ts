/**
 * The page ground below the hero: dark, calm gouache. Nothing but broad,
 * overlapping brush strokes in a few near-black greens and a hint of
 * night blue, so it feels painted and alive without any shapes that repeat
 * or compete with the content. It's a square tile that wraps on both axes
 * (strokes crossing an edge are also painted on the far side), so it
 * repeats seamlessly at any page height.
 */
import { type Ctx, type RGB, hex, mix, rng, runSliced, stroke } from "./brush";
import { palette } from "./palette";

/** Tile size in CSS px. Large, so the repeat is hard to spot. */
const T = 1400;

const C = {
  ground: hex(palette.ground),
  tints: [
    hex("#10231b"),
    hex("#132a21"),
    hex("#11222a"),
    hex("#172e25"),
  ] as RGB[],
  deep: hex("#07110d"),
};

/**
 * Runs `paint` at every offset where a stroke near (x, y) would cross the
 * tile's edges, each time with the same random sequence so the copies
 * match exactly.
 */
function wrapped(
  ctx: Ctx,
  x: number,
  y: number,
  reach: number,
  seed: number,
  paint: (r: () => number) => void,
) {
  const xs = [0];
  const ys = [0];
  if (x - reach < 0) xs.push(T);
  if (x + reach > T) xs.push(-T);
  if (y - reach < 0) ys.push(T);
  if (y + reach > T) ys.push(-T);
  for (const ox of xs) {
    for (const oy of ys) {
      ctx.save();
      ctx.translate(ox, oy);
      paint(rng(seed));
      ctx.restore();
    }
  }
}

/** Paints the tile step by step, yielding between strokes (see `runSliced`). */
export function* paintGround(ctx: Ctx) {
  const rnd = rng(311);
  ctx.fillStyle = `rgb(${C.ground.join(" ")})`;
  ctx.fillRect(0, 0, T, T);

  // Layers of strokes, broad and faint first, then narrower and a little
  // stronger, all running roughly sideways like a wash laid in with a flat
  // brush. A few near-black strokes deepen the shadows between them.
  function* pass(
    count: number,
    width: [number, number],
    length: [number, number],
    alpha: [number, number],
    tint: () => RGB,
  ) {
    for (let i = 0; i < count; i++) {
      const x = rnd() * T;
      const y = rnd() * T;
      const l = length[0] + rnd() * (length[1] - length[0]);
      const w = width[0] + rnd() * (width[1] - width[0]);
      const tilt = (rnd() - 0.5) * 0.22;
      const c = tint();
      const a = alpha[0] + rnd() * (alpha[1] - alpha[0]);
      const dx = (Math.cos(tilt) * l) / 2;
      const dy = (Math.sin(tilt) * l) / 2;
      wrapped(ctx, x, y, l / 2 + w, Math.floor(rnd() * 1e9), (r) =>
        stroke(
          ctx,
          r,
          x - dx,
          y - dy,
          x + dx,
          y + dy,
          w,
          c,
          a,
          (r() - 0.5) * w * 0.8,
        ),
      );
      yield;
    }
  }
  const tint = () =>
    mix(
      C.ground,
      C.tints[Math.floor(rnd() * C.tints.length)],
      0.5 + rnd() * 0.5,
    );

  yield* pass(70, [110, 220], [500, 1100], [0.22, 0.4], tint);
  yield* pass(26, [80, 160], [400, 900], [0.25, 0.4], () => C.deep);
  yield* pass(90, [30, 70], [180, 520], [0.12, 0.26], tint);

  // Paper grain, kept inside the tile so the seams match.
  for (let i = 0; i < (T * T) / 140; i++) {
    const v = rnd() < 0.5 ? 255 : 0;
    ctx.fillStyle = `rgb(${v} ${v} ${v} / ${0.015 + rnd() * 0.025})`;
    ctx.fillRect(rnd() * (T - 2), rnd() * (T - 2), 1 + rnd(), 1 + rnd());
    if (i % 512 === 0) yield;
  }
}

/**
 * Paints the tile onto `.df-ground` inside `root` and drifts it slower
 * than the page for a little depth.
 */
export async function mountDeepForest(root: HTMLElement) {
  const ground = root.querySelector<HTMLElement>(".df-ground");
  if (!ground) return;

  // A dark, soft wash: 1x is plenty and a quarter of the work of 2x.
  const dpr = 1;
  const c = document.createElement("canvas");
  c.width = Math.round(T * dpr);
  c.height = Math.round(T * dpr);
  const ctx = c.getContext("2d");
  if (!ctx) return;
  ctx.scale(dpr, dpr);
  await runSliced(paintGround(ctx));
  const url = await new Promise<string>((res) =>
    c.toBlob((b) => res(b ? URL.createObjectURL(b) : ""), "image/webp", 0.9),
  );
  ground.style.backgroundImage = `url(${url})`;
  ground.style.backgroundSize = `${T}px ${T}px`;
  root.dataset.ready = "";

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let queued = false;
  const drift = () => {
    queued = false;
    const top = root.getBoundingClientRect().top;
    ground.style.transform = `translate3d(0, ${(-top * 0.3).toFixed(1)}px, 0)`;
  };
  window.addEventListener(
    "scroll",
    () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(drift);
      }
    },
    { passive: true },
  );
  drift();
}
