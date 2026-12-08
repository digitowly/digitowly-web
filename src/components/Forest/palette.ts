/**
 * The forest's one palette, shared by the canvas painters, the SVG plants
 * and (mirrored as `@theme` tokens in global.css) the CSS. Keep the two in
 * sync: if a hex changes here, change it there too.
 *
 * Rule of thumb: greens are the world, cream is text, and amber is the only
 * warm colour — it marks what's alive or clickable.
 */
export const palette = {
  /** Page ground below the hero. `--color-ground` */
  ground: "#0b1813",
  /** Hero base and dark slabs. `--color-forest` */
  forest: "#10241e",
  /** Deep slab surface. `--color-slab` */
  slab: "#0f211a",
  /** Flat ink for the vector plants, and its midrib. `--color-leaf` */
  leaf: "#17402f",
  leafRib: "#1f5642",
  cream: "#f2dca0",
  amber: "#ffa800",
  owl: "#37dd6e",
} as const;

/** Fog steps for the dithered page ground, darkest first. */
export const fogRamp = ["#091510", "#0b1813", "#0e1d17", "#12241c", "#172c22"];

/** Greens for leaves painted into the hero, darkest first. */
export const leafRamp = [
  "#0a1913",
  "#10291f",
  "#17392b",
  "#1f4a36",
  "#295c42",
  "#36704f",
];
