/**
 * Flat, modern plant graphics that dissolve into pixels toward their tips —
 * crisp vector up close, breaking into the pixel forest as they recede.
 *
 * Plants are built from three primitives in a local frame (x runs from the
 * base toward the tip): pointed "blades" made of two quadratic curves, round
 * "discs", and "slits" torn into the leaf. They're then placed on the page
 * frame (rotated, scaled, optionally mirrored). Because each blade edge is a
 * parabola, we can test points against the exact vector shape and sample it
 * onto a pixel grid for the dissolve.
 */

type Pt = readonly [number, number];
type Fill = "a" | "b" | "rib";

interface Blade {
  kind: "blade";
  a: Pt;
  b: Pt;
  /** Control points of the two edges. */
  cu: Pt;
  cl: Pt;
  fill: Fill;
}
interface Disc {
  kind: "disc";
  c: Pt;
  r: number;
  fill: Fill;
}
type Shape = Blade | Disc;
interface Slit {
  a: Pt;
  b: Pt;
  w: number;
}

interface Local {
  shapes: Shape[];
  slits: Slit[];
  /** Extent along local x, used for the dissolve. */
  len: number;
}

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A blade from a to b whose edges bulge by `up` and `down` (perpendicular). */
function blade(a: Pt, b: Pt, up: number, down: number, fill: Fill): Blade {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = Math.hypot(dx, dy) || 1;
  const n: Pt = [-dy / l, dx / l];
  const m: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return {
    kind: "blade",
    a,
    b,
    cu: [m[0] + n[0] * up, m[1] + n[1] * up],
    cl: [m[0] + n[0] * down, m[1] + n[1] * down],
    fill,
  };
}

/** Point and tangent on a symmetric quadratic arc from (0,0) to (len,0). */
function arc(len: number, bend: number, u: number) {
  return {
    p: [u * len, 2 * u * (1 - u) * bend] as Pt,
    t: Math.atan2(2 * bend * (1 - 2 * u), len),
  };
}

/** A fern frond: a curved rachis with paired leaflets swept toward the tip. */
function frond(seed: number): Local {
  const rnd = rng(seed);
  const len = 1000;
  const bend = -110;
  const shapes: Shape[] = [];
  const n = 19;
  for (let i = 0; i < n; i++) {
    const u = 0.06 + (0.9 * i) / n;
    const { p, t } = arc(len, bend, u);
    // Longest leaflets a third of the way up, tapering to the tip.
    const size = 300 * (1 - u) ** 0.7 * Math.min(1, 0.45 + u * 2.5);
    for (const side of [-1, 1]) {
      const ang = t + side * (1.0 + rnd() * 0.12);
      const l = size * (0.92 + rnd() * 0.12);
      const tip: Pt = [p[0] + Math.cos(ang) * l, p[1] + Math.sin(ang) * l];
      const w = l * 0.17;
      // Leaflets droop slightly: bend both edges the same way.
      shapes.push(
        blade(p, tip, w + side * 8, -w + side * 8, i % 2 ? "a" : "b"),
      );
    }
  }
  shapes.push(blade([0, 0], [len, 0], bend + 7, bend - 7, "rib"));
  return { shapes, slits: [], len };
}

/** A broad, torn banana-style leaf on a short stalk. */
function broad(seed: number): Local {
  const rnd = rng(seed);
  const len = 1000;
  const up = 560;
  const down = -400;
  const shapes: Shape[] = [
    blade([-260, 30], [0, 0], 8, -8, "rib"),
    blade([0, 0], [len, 0], up, down, "a"),
    blade(
      [0, 0],
      [len * 0.97, 0],
      (up + down) / 2 + 9,
      (up + down) / 2 - 9,
      "rib",
    ),
  ];
  const mid = (up + down) / 2;
  const slits: Slit[] = [];
  for (const [edge, count] of [
    [up, 5],
    [down, 4],
  ] as const) {
    for (let k = 0; k < count; k++) {
      if (rnd() < 0.2) continue;
      const u = 0.18 + (0.66 * (k + rnd() * 0.6)) / count;
      const e: Pt = [u * len, 2 * u * (1 - u) * edge];
      // Tears run back toward the midrib and stop short of it.
      const ui = u - 0.07;
      const ribY = 2 * ui * (1 - ui) * mid;
      const reach = 0.45 + rnd() * 0.3;
      const inner: Pt = [
        ui * len,
        ribY + (2 * ui * (1 - ui) * edge - ribY) * (1 - reach),
      ];
      slits.push({
        a: [e[0] + (e[0] - inner[0]) * 0.1, e[1] + (e[1] - inner[1]) * 0.1],
        b: inner,
        w: 9 + rnd() * 7,
      });
    }
  }
  return { shapes, slits, len };
}

/** A eucalyptus sprig: a thin arched stem with alternating round leaves. */
function sprig(seed: number): Local {
  const rnd = rng(seed);
  const len = 1000;
  const bend = 120;
  const shapes: Shape[] = [blade([0, 0], [len, 0], bend + 5, bend - 5, "rib")];
  let side = 1;
  for (let u = 0.07; u < 0.97; u += 0.085 + rnd() * 0.02) {
    const { p, t } = arc(len, bend, u);
    const r = 72 * (1 - u * 0.55) * (0.9 + rnd() * 0.2);
    const off = r * 0.78;
    shapes.push({
      kind: "disc",
      c: [p[0] - Math.sin(t) * off * side, p[1] + Math.cos(t) * off * side],
      r,
      fill: side > 0 ? "a" : "b",
    });
    side = -side;
  }
  return { shapes, slits: [], len };
}

const KINDS = { frond, broad, sprig };
export type BotanicalKind = keyof typeof KINDS;

export interface Placement {
  kind: BotanicalKind;
  seed?: number;
  /** Rotation in degrees (the plant grows along +x before rotating). */
  angle?: number;
  /** Final size of the plant's length, in px at design scale. */
  size?: number;
  mirror?: boolean;
  /** Where along the plant (0 = base, 1 = tip) pixels take over. */
  dissolve?: number;
  /** Pixel cell size in design px. */
  cell?: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  fill: Fill;
}

export interface Botanical {
  viewBox: [number, number, number, number];
  paths: { d: string; fill: Fill }[];
  slits: { d: string; w: number }[];
  clip: string;
  pixels: Rect[];
  cell: number;
}

function hash(x: number, y: number) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function makeBotanical(p: Placement): Botanical {
  const local = KINDS[p.kind](p.seed ?? 1);
  const size = p.size ?? 600;
  const k = size / local.len;
  const ang = ((p.angle ?? 0) * Math.PI) / 180;
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const my = p.mirror ? -1 : 1;
  const fwd = (q: Pt): Pt => {
    const x = q[0] * k;
    const y = q[1] * k * my;
    return [x * ca - y * sa, x * sa + y * ca];
  };
  const back = (q: Pt): Pt => {
    const x = q[0] * ca + q[1] * sa;
    const y = -q[0] * sa + q[1] * ca;
    return [x / k, (y / k) * my];
  };

  const shapes: Shape[] = local.shapes.map((s) =>
    s.kind === "disc"
      ? { ...s, c: fwd(s.c), r: s.r * k }
      : { ...s, a: fwd(s.a), b: fwd(s.b), cu: fwd(s.cu), cl: fwd(s.cl) },
  );
  const slits = local.slits.map((s) => ({
    a: fwd(s.a),
    b: fwd(s.b),
    w: s.w * k,
  }));

  // Bounds from every point that shapes the outline (control points bound
  // the curves), padded for drifting pixels.
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  const grow = (q: Pt, r = 0) => {
    x0 = Math.min(x0, q[0] - r);
    y0 = Math.min(y0, q[1] - r);
    x1 = Math.max(x1, q[0] + r);
    y1 = Math.max(y1, q[1] + r);
  };
  for (const s of shapes) {
    if (s.kind === "disc") grow(s.c, s.r);
    else [s.a, s.b, s.cu, s.cl].forEach((q) => grow(q));
  }
  const cell = p.cell ?? 6;
  const pad = cell * 8;
  x0 = Math.floor((x0 - pad) / cell) * cell;
  y0 = Math.floor((y0 - pad) / cell) * cell;
  x1 = Math.ceil((x1 + pad) / cell) * cell;
  y1 = Math.ceil((y1 + pad) / cell) * cell;

  const f = (n: number) => +n.toFixed(1);
  const paths = shapes.map((s) => {
    if (s.kind === "disc") {
      const [cx, cy] = s.c;
      return {
        d: `M${f(cx - s.r)} ${f(cy)}a${f(s.r)} ${f(s.r)} 0 1 0 ${f(2 * s.r)} 0a${f(s.r)} ${f(s.r)} 0 1 0 ${f(-2 * s.r)} 0Z`,
        fill: s.fill,
      };
    }
    return {
      d: `M${f(s.a[0])} ${f(s.a[1])}Q${f(s.cu[0])} ${f(s.cu[1])} ${f(s.b[0])} ${f(s.b[1])}Q${f(s.cl[0])} ${f(s.cl[1])} ${f(s.a[0])} ${f(s.a[1])}Z`,
      fill: s.fill,
    };
  });
  // Ribs on top.
  paths.sort((p1, p2) => +(p1.fill === "rib") - +(p2.fill === "rib"));

  // Which fill covers point q (topmost wins), or null.
  const sample = (q: Pt): Fill | null => {
    for (const s of slits) {
      const vx = s.b[0] - s.a[0];
      const vy = s.b[1] - s.a[1];
      const t = Math.max(
        0,
        Math.min(
          1,
          ((q[0] - s.a[0]) * vx + (q[1] - s.a[1]) * vy) / (vx * vx + vy * vy),
        ),
      );
      if (Math.hypot(q[0] - s.a[0] - vx * t, q[1] - s.a[1] - vy * t) < s.w / 2)
        return null;
    }
    let hit: Fill | null = null;
    for (const s of shapes) {
      let inside: boolean;
      if (s.kind === "disc") {
        inside = Math.hypot(q[0] - s.c[0], q[1] - s.c[1]) <= s.r;
      } else {
        const dx = s.b[0] - s.a[0];
        const dy = s.b[1] - s.a[1];
        const l2 = dx * dx + dy * dy;
        const l = Math.sqrt(l2);
        const u = ((q[0] - s.a[0]) * dx + (q[1] - s.a[1]) * dy) / l2;
        if (u < 0 || u > 1) continue;
        const nx = -dy / l;
        const ny = dx / l;
        const mx = (s.a[0] + s.b[0]) / 2;
        const my2 = (s.a[1] + s.b[1]) / 2;
        let up = (s.cu[0] - mx) * nx + (s.cu[1] - my2) * ny;
        let dn = (s.cl[0] - mx) * nx + (s.cl[1] - my2) * ny;
        if (up < dn) [up, dn] = [dn, up];
        const v = (q[0] - s.a[0]) * nx + (q[1] - s.a[1]) * ny;
        const g = 2 * u * (1 - u);
        inside = v <= g * up && v >= g * dn;
      }
      if (inside && (hit === null || s.fill === "rib" || hit !== "rib"))
        hit = s.fill;
    }
    return hit;
  };

  const t0 = p.dissolve ?? 0.7;
  const cutX = t0 * local.len;
  const pixels: Rect[] = [];
  const cols = Math.round((x1 - x0) / cell);
  const rows = Math.round((y1 - y0) / cell);
  const grid: (Fill | null)[][] = Array.from({ length: rows }, () =>
    Array(cols).fill(null),
  );
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const q: Pt = [x0 + (i + 0.5) * cell, y0 + (j + 0.5) * cell];
      const lx = back(q)[0];
      if (lx < cutX - cell) continue;
      const fill = sample(q);
      if (!fill) continue;
      // Density fades from solid at the cut to sparse at the tip.
      const d = Math.max(0, (lx - cutX) / (local.len - cutX));
      // Solid just past the cut, then crumbling apart toward the tip.
      const keep = d < 0.12 ? 1 : 1 - ((d - 0.12) / 0.88) ** 0.9 * 0.9;
      if (hash(i + 7919, j) < keep) grid[j][i] = fill;
      // A few pixels break off and drift outward along the plant.
      if (d > 0.15 && hash(i, j) < 0.035 * d) {
        const [ox, oy] = fwd([1, 0]);
        const len = Math.hypot(ox, oy);
        const steps = 2 + Math.floor(hash(j, i) * 5 * d);
        const di = Math.round((ox / len) * steps);
        const dj = Math.round((oy / len) * steps);
        const ii = i + di;
        const jj = j + dj;
        if (ii >= 0 && jj >= 0 && ii < cols && jj < rows) grid[jj][ii] = fill;
      }
    }
  }
  for (let j = 0; j < rows; j++) {
    let i = 0;
    while (i < cols) {
      const fill = grid[j][i];
      if (!fill) {
        i++;
        continue;
      }
      let e = i;
      while (e < cols && grid[j][e] === fill) e++;
      pixels.push({
        x: x0 + i * cell,
        y: y0 + j * cell,
        w: (e - i) * cell,
        fill,
      });
      i = e;
    }
  }

  // The vector part covers everything before the cut (overlapping the
  // first row of pixels so there's no gap).
  const big = local.len * 4;
  const cx = cutX - cell * 0.5;
  const clip = [
    [-big, -big],
    [cx, -big],
    [cx, big],
    [-big, big],
  ]
    .map((q) =>
      fwd(q as unknown as Pt)
        .map(f)
        .join(","),
    )
    .join(" ");

  return {
    viewBox: [x0, y0, x1 - x0, y1 - y0],
    paths,
    slits: slits.map((s) => ({
      d: `M${f(s.a[0])} ${f(s.a[1])}L${f(s.b[0])} ${f(s.b[1])}`,
      w: f(s.w),
    })),
    clip,
    pixels,
    cell,
  };
}
