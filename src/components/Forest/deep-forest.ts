/**
 * The page ground below the hero: slow banks of night fog, ordered-dithered
 * into a few dark palette steps, with faint trunk silhouettes standing in
 * it. Atmosphere rather than objects, so content always wins. The tile wraps
 * on both axes (every wave has a whole number of periods across it), so it
 * repeats seamlessly at any page height.
 */
import { fogRamp } from "./palette";

type RGB = readonly [number, number, number];

const hex = (h: string): RGB => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];

const W = 320;
const H = 360;

/** 4×4 ordered-dither thresholds in [0, 1). */
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  (v) => (v + 0.5) / 16,
);
const bayer = (x: number, y: number) => B4[((y & 3) << 2) | (x & 3)];

function hash(x: number, s: number) {
  let h = (x * 374761393 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Periodic waves: [x cycles, y cycles, amplitude, phase]. */
const WAVES: [number, number, number, number][] = [
  [1, 1, 1, 0.3],
  [2, -1, 0.7, 2.1],
  [1, 2, 0.6, 4.0],
  [3, 2, 0.35, 1.2],
  [-2, 3, 0.3, 5.3],
  [5, 4, 0.15, 0.7],
];
const AMP = WAVES.reduce((a, w) => a + w[2], 0);

function fog(x: number, y: number) {
  let v = 0;
  for (const [a, b, amp, ph] of WAVES) {
    v += amp * Math.sin(2 * Math.PI * ((a * x) / W + (b * y) / H) + ph);
  }
  return 0.5 + (0.5 * v) / AMP;
}

/** Trunks: [x, width], full height so they wrap vertically. */
const TRUNKS: [number, number][] = [
  [38, 7],
  [131, 4],
  [205, 9],
  [284, 5],
];

export function paintGround(): ImageData {
  const ramp = fogRamp.map(hex);
  const n = ramp.length - 1;
  const data = new Uint8ClampedArray(new ArrayBuffer(W * H * 4));
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const f = fog(x, y);
      // Most of the ground sits on the base step; fog banks lift it.
      let t = 0.7 + f * f * (n - 0.4);
      for (const [tx, tw] of TRUNKS) {
        const d = x - tx;
        if (d < 0 || d >= tw) continue;
        // Trunks read as darker silhouettes that the fog swallows.
        const edge = d === 0 || d === tw - 1 ? 0.5 : 1;
        const bark = hash(tx + d, y >> 3) < 0.15 ? 0.3 : 0;
        t -= (1.6 - f * 1.2) * edge + bark;
      }
      const i = Math.max(0, Math.min(n, Math.floor(t + bayer(x, y))));
      const c = ramp[i];
      const k = (y * W + x) * 4;
      data[k] = c[0];
      data[k + 1] = c[1];
      data[k + 2] = c[2];
      data[k + 3] = 255;
    }
  }
  return new ImageData(data, W, H);
}

function toUrl(img: ImageData): Promise<string> {
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  c.getContext("2d")!.putImageData(img, 0, 0);
  return new Promise((res) =>
    c.toBlob((b) => res(b ? URL.createObjectURL(b) : ""), "image/png"),
  );
}

/**
 * Paints the ground onto `.df-ground` inside `root`, scaled by a whole
 * number of CSS px per art pixel, and drifts it slower than the page. The
 * drift is snapped to whole art pixels so the grid never smears.
 */
export async function mountDeepForest(root: HTMLElement) {
  const ground = root.querySelector<HTMLElement>(".df-ground");
  if (!ground) return;

  ground.style.backgroundImage = `url(${await toUrl(paintGround())})`;
  let s = 1;
  const size = () => {
    s = Math.max(3, Math.round(window.innerHeight / 180));
    ground.style.backgroundSize = `${W * s}px ${H * s}px`;
  };
  size();
  root.dataset.ready = "";

  let t: number | undefined;
  window.addEventListener("resize", () => {
    clearTimeout(t);
    t = window.setTimeout(size, 150);
  });

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let queued = false;
  const drift = () => {
    queued = false;
    const top = root.getBoundingClientRect().top;
    const y = Math.round((-top * 0.3) / s) * s;
    ground.style.transform = `translate3d(0, ${y}px, 0)`;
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
