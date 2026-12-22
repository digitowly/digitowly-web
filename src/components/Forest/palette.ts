/**
 * The forest's core colours, shared by the painted scenes and (mirrored
 * as `@theme` tokens in global.css) the CSS. Keep the two in sync: if a hex
 * changes here, change it there too.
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
  slab: "#0e1d17",
  cream: "#f2dca0",
  amber: "#ffa800",
  owl: "#37dd6e",
} as const;
