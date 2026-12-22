/**
 * A painterly forest at dusk, in a gouache style: everything is built from
 * brush strokes, and each stroke is a bundle of thin "bristles" with their
 * own opacity and length, so it reads as dry paint rather than vector
 * shapes. Foliage is lit the illustrator's way: blue-green in shadow,
 * yellow-green where the light hits. Seeded, so it paints the same scene
 * on every visit; only a few specks of dust drift in the light shaft.
 */
import { palette } from "./palette";
import {
  type Ctx,
  type RGB,
  clamp01,
  dab,
  hex,
  mix,
  ramp,
  rng,
  runSliced,
  shape,
  stroke,
} from "./brush";

const C = {
  skyTop: hex("#17303f"),
  skyMid: hex("#2f5a62"),
  skyLow: hex("#8fa58e"),
  glow: hex("#f4e4b4"),
  haze: [hex("#3c6668"), hex("#5b8582"), hex("#86a69a")],
  leaf: [
    hex("#14302c"),
    hex("#1f4740"),
    hex("#35604a"),
    hex("#6c8a4e"),
    hex("#b3b45c"),
    hex("#e6d88a"),
  ],
  trunk: [hex("#0f1f1c"), hex("#1d3330"), hex("#3a4e3e")],
  ground: [hex("#0d1d18"), hex("#183229"), hex("#2e4b33"), hex("#7f8a4c")],
  front: [hex("#081511"), hex("#0d1f19"), hex("#173229"), hex("#2c4b38")],
  page: hex(palette.ground),
};

/**
 * Paints the scene step by step: it yields after every row or clump so the
 * caller can spread the work over several tasks (see `runSliced`).
 */
export function* paintScene(ctx: Ctx, W: number, H: number) {
  const rnd = rng(2026);
  // Scene unit: on tall phone screens it grows with the height so trees
  // keep their proportions instead of stretching into lollipops.
  const U = Math.min(Math.max(W, H * 0.65), H * 1.5);
  // The light comes from the upper right, a little above the canvas.
  const Lx = W * 0.72;
  const Ly = -H * 0.05;
  const horizon = H * 0.6;
  const groundY = H * 0.8;

  // How much light reaches a point: strongest in a wedge falling down and
  // to the left from the light source.
  const shaft = (x: number, y: number) => {
    const ax = x - Lx;
    const ay = y - Ly;
    const d = Math.abs(Math.atan2(ay, ax) - Math.PI * 0.62) / 0.22;
    return clamp01(1 - d * d) * clamp01(1.1 - ay / (H * 1.1));
  };

  // ── Sky: a gradient blocked in, then broad, calm strokes ─────────────
  const sky = (x: number, y: number) => {
    const t = y / horizon;
    const base =
      t < 0.55
        ? mix(C.skyTop, C.skyMid, t / 0.55)
        : mix(C.skyMid, C.skyLow, (t - 0.55) / 0.45);
    const g = clamp01(1 - Math.hypot(x - Lx, (y - Ly) * 1.3) / (U * 0.75));
    return mix(base, C.glow, g * g * 0.85);
  };
  const grad = ctx.createLinearGradient(0, 0, 0, horizon);
  grad.addColorStop(0, `rgb(${C.skyTop.join(" ")})`);
  grad.addColorStop(0.55, `rgb(${C.skyMid.join(" ")})`);
  grad.addColorStop(1, `rgb(${C.skyLow.join(" ")})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  const skyW = U * 0.07;
  for (let y = -skyW; y < horizon + skyW; y += skyW * 0.5) {
    for (let x = -U * 0.15; x < W; x += U * (0.16 + rnd() * 0.14)) {
      const l = U * (0.2 + rnd() * 0.25);
      const yy = y + (rnd() - 0.5) * skyW * 0.6;
      const c = sky(x + l / 2, yy);
      stroke(
        ctx,
        rnd,
        x,
        yy,
        x + l,
        yy + (rnd() - 0.5) * skyW * 0.4,
        skyW,
        c,
        0.55,
        (rnd() - 0.5) * skyW * 0.6,
      );
    }
    yield;
  }

  // A clump of foliage: a flat shadow shape, a lit shape nudged toward
  // the light, then broad dabs for texture.
  const blob = (
    cx: number,
    cy: number,
    r: number,
    count: number,
    shade: (x: number, y: number, lit: number) => RGB,
    alpha: number,
    size: number,
  ) => {
    shape(ctx, rnd, cx, cy, r, shade(cx, cy, 0.2));
    shape(
      ctx,
      rnd,
      cx + r * 0.18,
      cy - r * 0.2,
      r * 0.72,
      shade(cx + r * 0.2, cy - r * 0.3, 0.6),
    );
    for (let i = 0; i < count; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * r;
      const x = cx + Math.cos(a) * d;
      const y = cy + Math.sin(a) * d * 0.85;
      // Facing the light (up and right) means brighter.
      const nx = (x - cx) / r;
      const ny = (y - cy) / r;
      const lit = clamp01(0.5 + nx * 0.35 - ny * 0.55 + (rnd() - 0.5) * 0.2);
      dab(
        ctx,
        rnd,
        x,
        y,
        size * (0.8 + rnd() * 0.5),
        a + Math.PI / 2 + (rnd() - 0.5) * 0.8,
        shade(x, y, lit),
        alpha,
      );
    }
  };

  yield;
  // ── Far canopy, lost in haze (two rows, the back one paler) ──────────
  for (const [row, fade] of [
    [0, 0.55],
    [1, 0.3],
  ] as const) {
    for (let x = -U * 0.08; x < W + U * 0.1; x += U * (0.07 + rnd() * 0.05)) {
      const r = U * (0.06 + rnd() * 0.05);
      const cy = horizon - U * 0.03 * (1 - row) - r * (0.1 + rnd() * 0.7);
      blob(
        x,
        cy,
        r,
        22,
        (px, py, lit) =>
          mix(ramp(C.haze, lit), sky(px, py), fade + shaft(px, py) * 0.25),
        0.8,
        U * 0.045,
      );
    }
    yield;
  }
  // The shaded forest floor under the far trees.
  ctx.fillStyle = `rgb(${mix(C.haze[0], C.ground[1], 0.6).map(Math.round).join(" ")})`;
  ctx.fillRect(0, horizon, W, H - horizon);
  for (let y = horizon - U * 0.01; y < groundY; y += U * 0.02) {
    for (let x = -U * 0.1; x < W; x += U * 0.14) {
      const t = clamp01((y - horizon) / (groundY - horizon));
      const c = mix(
        mix(C.haze[0], C.ground[1], 0.5 + t * 0.5),
        C.leaf[3],
        shaft(x, y) * 0.35,
      );
      stroke(
        ctx,
        rnd,
        x,
        y,
        x + U * 0.18,
        y + (rnd() - 0.5) * U * 0.01,
        U * 0.035,
        c,
        0.8,
      );
    }
    yield;
  }

  yield;
  // ── Light shaft: thin veils that stop short of the ground ────────────
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < 80; i++) {
    const ang = Math.PI * 0.62 + (rnd() - 0.5) * 0.5;
    const r0 = U * (0.05 + rnd() * 0.15);
    const reach = (groundY - U * 0.04 - Ly) / Math.sin(ang);
    const r1 = Math.min(reach, r0 + U * (0.45 + rnd() * 0.5));
    stroke(
      ctx,
      rnd,
      Lx + Math.cos(ang) * r0,
      Ly + Math.sin(ang) * r0,
      Lx + Math.cos(ang) * r1,
      Ly + Math.sin(ang) * r1,
      U * (0.03 + rnd() * 0.04),
      C.glow,
      0.022 + rnd() * 0.03,
    );
    yield;
  }
  ctx.globalCompositeOperation = "source-over";

  yield;
  // ── Mid trees ────────────────────────────────────────────────────────
  const trees = [
    { x: 0.2, h: 0.5, r: 0.11 },
    { x: 0.38, h: 0.4, r: 0.085 },
    { x: 0.55, h: 0.46, r: 0.095 },
    { x: 0.71, h: 0.54, r: 0.12 },
    { x: 0.88, h: 0.42, r: 0.09 },
  ];
  for (const t of trees) {
    const tx = W * t.x + (rnd() - 0.5) * U * 0.03;
    const r = U * t.r;
    const top = groundY - U * t.h;
    // Trunk: a few long strokes, lighter on the side facing the light.
    for (let k = 0; k < 4; k++) {
      const off = (k / 3 - 0.5) * U * 0.02;
      const c = ramp(
        C.trunk,
        (k / 3) * 0.8 + shaft(tx, groundY - U * 0.15) * 0.4,
      );
      stroke(
        ctx,
        rnd,
        tx + off,
        groundY + U * 0.02,
        tx + off * 0.6,
        top + r * 0.8,
        U * 0.014,
        c,
        0.95,
        (rnd() - 0.5) * U * 0.01,
      );
    }
    const clumps = 3 + Math.floor(rnd() * 2);
    for (let c = 0; c < clumps; c++) {
      const cx = tx + (rnd() - 0.5) * r * 1.2;
      const cy = top + r * 0.3 + rnd() * r * 0.8;
      const cr = r * (0.55 + rnd() * 0.4);
      blob(
        cx,
        cy,
        cr,
        45,
        (px, py, lit) =>
          ramp(C.leaf, clamp01(lit * 0.75 + shaft(px, py) * 0.6)),
        0.9,
        U * 0.04,
      );
    }
    yield;
  }

  yield;
  // ── Ground ───────────────────────────────────────────────────────────
  ctx.fillStyle = `rgb(${C.ground[1].join(" ")})`;
  ctx.fillRect(0, groundY, W, H - groundY);
  for (let y = groundY - U * 0.02; y < H + U * 0.05; y += U * 0.018) {
    for (let x = -U * 0.1; x < W; x += U * (0.035 + rnd() * 0.04)) {
      const depth = clamp01((y - groundY) / (H - groundY));
      const lit = shaft(x, y) * (1 - depth) * 0.9;
      const c = ramp(
        C.ground,
        clamp01(0.35 - depth * 0.3 + lit + (rnd() - 0.5) * 0.12),
      );
      const l = U * (0.04 + rnd() * 0.07);
      const yy = y + (rnd() - 0.5) * U * 0.012;
      stroke(
        ctx,
        rnd,
        x,
        yy,
        x + l,
        yy + (rnd() - 0.5) * l * 0.35,
        U * (0.018 + rnd() * 0.012),
        c,
        0.85,
        (rnd() - 0.5) * l * 0.25,
      );
    }
    yield;
  }
  // Where the light lands: a warm patch on the forest floor.
  for (let i = 0; i < 18; i++) {
    const x =
      Lx +
      Math.cos(Math.PI * 0.62) * ((groundY - Ly) / Math.sin(Math.PI * 0.62)) +
      (rnd() - 0.5) * U * 0.22;
    const y = groundY + (rnd() - 0.3) * U * 0.05;
    stroke(
      ctx,
      rnd,
      x,
      y,
      x + U * (0.06 + rnd() * 0.08),
      y + (rnd() - 0.5) * U * 0.006,
      U * 0.016,
      C.leaf[4],
      0.45,
    );
    yield;
  }

  yield;
  // ── Foreground framing foliage ───────────────────────────────────────
  const framing = [
    { x: 0, y: 0.05, r: 0.3 },
    { x: -0.02, y: 0.45, r: 0.22 },
    { x: 1.02, y: 0.0, r: 0.26 },
    { x: 1.04, y: 0.62, r: 0.24 },
  ];
  for (const f of framing) {
    blob(
      W * f.x,
      H * f.y,
      Math.min(U, W * 1.1) * f.r,
      130,
      (px, py, lit) => ramp(C.front, clamp01(lit * 0.45 + shaft(px, py) * 0.5)),
      0.95,
      U * 0.06,
    );
    yield;
  }

  yield;
  // ── Sink into the page colour at the bottom ──────────────────────────
  // More and more broad strokes of the forest colour, so the scene meets
  // the dark page below with a painted edge instead of a gradient.
  const fadeTop = H * 0.55;
  for (let y = fadeTop; y < H + U * 0.04; y += U * 0.014) {
    const t = clamp01((y - fadeTop) / (H * 0.4));
    const cover = t * t;
    for (let x = -U * 0.1; x < W; x += U * 0.06) {
      if (rnd() > cover * 1.3) continue;
      // Vary length, tilt and position so the strokes don't line up into
      // stripes.
      const yy = y + (rnd() - 0.5) * U * 0.03;
      stroke(
        ctx,
        rnd,
        x,
        yy,
        x + U * (0.06 + rnd() * 0.16),
        yy + (rnd() - 0.5) * U * 0.025,
        U * (0.022 + rnd() * 0.016),
        C.page,
        0.35 + cover * 0.65,
        (rnd() - 0.5) * U * 0.015,
      );
    }
    yield;
  }
  // The last stretch melts into the exact page colour, so there's no edge
  // where the hero ends and the forest below begins.
  const melt = ctx.createLinearGradient(0, H * 0.8, 0, H);
  melt.addColorStop(0, `rgb(${C.page.join(" ")} / 0)`);
  melt.addColorStop(1, `rgb(${C.page.join(" ")} / 1)`);
  ctx.fillStyle = melt;
  ctx.fillRect(0, H * 0.8, W, H * 0.2);

  yield;
  // ── Paper grain ──────────────────────────────────────────────────────
  const grains = Math.round((W * H) / 90);
  for (let i = 0; i < grains; i++) {
    const v = rnd() < 0.5 ? 255 : 0;
    ctx.fillStyle = `rgb(${v} ${v} ${v} / ${0.025 + rnd() * 0.04})`;
    ctx.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 1.5, 1 + rnd() * 1.5);
    if (i % 512 === 0) yield;
  }
}

interface Speck {
  x: number;
  y: number;
  vy: number;
  r: number;
  ph: number;
}

/**
 * Paints the scene once into an offscreen canvas at device resolution,
 * then drifts a few specks of dust through the light. Pauses off screen
 * and when reduced motion is requested.
 */
export function mountPainted(canvas: HTMLCanvasElement) {
  const host = canvas.parentElement;
  const ctx = canvas.getContext("2d");
  if (!host || !ctx) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let base: HTMLCanvasElement | null = null;
  let specks: Speck[] = [];
  let visible = true;
  let frame = 0;
  let last = 0;

  const draw = (now: number) => {
    if (!base) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(base, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const t = now / 1000;
    for (const s of specks) {
      const y = (((s.y - t * s.vy) % H) + H) % H;
      const x = s.x + Math.sin(t * 0.3 + s.ph) * 8;
      const a = 0.25 + 0.35 * Math.sin(t * 0.8 + s.ph);
      if (a <= 0) continue;
      ctx.fillStyle = `rgb(244 228 180 / ${a})`;
      ctx.beginPath();
      ctx.arc(x, y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const loop = (now: number) => {
    frame = 0;
    if (!visible || document.hidden) return;
    if (now - last > 33) {
      last = now;
      draw(now);
    }
    frame = requestAnimationFrame(loop);
  };
  const start = () => {
    if (reduce || frame) return;
    frame = requestAnimationFrame(loop);
  };

  let job = 0;
  const layout = async () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h || (w === W && h === H)) return;
    const id = ++job;
    // The scene is soft paint, so 1.5x is as sharp as it ever looks and
    // saves almost half the pixels on 2x/3x phones.
    const d = Math.min(1.5, window.devicePixelRatio || 1);
    const off = document.createElement("canvas");
    off.width = Math.round(w * d);
    off.height = Math.round(h * d);
    const o = off.getContext("2d");
    if (!o) return;
    o.scale(d, d);
    // Painted in slices and only swapped in once done, so a resize
    // mid-paint just starts over and the old picture stays up meanwhile.
    if (!(await runSliced(paintScene(o, w, h), () => id !== job))) return;
    W = w;
    H = h;
    dpr = d;
    canvas.width = off.width;
    canvas.height = off.height;
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    base = off;
    const r = rng(7);
    // Specks only where the light shaft is.
    specks = Array.from({ length: 26 }, () => {
      const y = r() * H * 0.8;
      return {
        x: W * 0.72 - y * (0.35 + r() * 0.5),
        y,
        vy: 4 + r() * 8,
        r: 0.8 + r() * 1.4,
        ph: r() * 10,
      };
    });
    draw(performance.now());
    canvas.dataset.ready = "";
  };

  void layout().then(start);

  let t: number | undefined;
  new ResizeObserver(() => {
    clearTimeout(t);
    t = window.setTimeout(() => void layout(), 150);
  }).observe(host);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) start();
  }).observe(host);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) start();
  });
}
