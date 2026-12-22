/**
 * Plant shapes for the painted botanicals (see Botanical.astro).
 *
 * Plants are built from three primitives in a local frame (x runs from the
 * base toward the tip): pointed "blades" made of two quadratic curves, round
 * "discs", and "slits" torn into the leaf. They're then placed on the page
 * frame (rotated, scaled, optionally mirrored) and returned as SVG paths.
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
  /** Extent along local x. */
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
}

export interface Botanical {
  viewBox: [number, number, number, number];
  paths: { d: string; fill: Fill }[];
  slits: { d: string; w: number }[];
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
  // the curves).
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
  // A little room for the paint filter's wobbly edges.
  const pad = 16;
  x0 = Math.floor(x0 - pad);
  y0 = Math.floor(y0 - pad);
  x1 = Math.ceil(x1 + pad);
  y1 = Math.ceil(y1 + pad);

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

  return {
    viewBox: [x0, y0, x1 - x0, y1 - y0],
    paths,
    slits: slits.map((s) => ({
      d: `M${f(s.a[0])} ${f(s.a[1])}L${f(s.b[0])} ${f(s.b[1])}`,
      w: f(s.w),
    })),
  };
}
