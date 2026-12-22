/**
 * The painted SVGs (plants, treeline, hills) use SVG filters for their
 * rough brush edges. Browsers re-run those filters on every repaint, which
 * makes scrolling stutter badly. So once the page has loaded, each one is
 * swapped for an <img> of the same SVG: an image is filtered once, when it
 * is decoded, and after that it's as cheap to scroll as any picture.
 */
export function rasterizePainted() {
  for (const svg of document.querySelectorAll<SVGSVGElement>(
    "svg[data-paint]:not([data-rasterized])",
  )) {
    svg.dataset.rasterized = "";
    // Inside a standalone image `currentColor` has nothing to inherit.
    const clone = svg.cloneNode(true) as SVGSVGElement;
    // The inline style (size, offset) belongs on the <img>, not inside it.
    clone.removeAttribute("style");
    const computed = getComputedStyle(svg);
    clone.style.color = computed.color;
    // Fill set by a class (e.g. Tailwind's fill-current) is lost with the
    // class, so carry the computed value over too.
    clone.style.fill = computed.fill;
    clone.removeAttribute("class");
    clone.removeAttribute("data-paint");
    clone.removeAttribute("data-rasterized");
    const blob = new Blob([new XMLSerializer().serializeToString(clone)], {
      type: "image/svg+xml",
    });
    const img = new Image();
    img.alt = "";
    img.decoding = "async";
    img.setAttribute("aria-hidden", "true");
    img.className = svg.getAttribute("class") ?? "";
    const style = svg.getAttribute("style");
    if (style) img.setAttribute("style", style);
    img.src = URL.createObjectURL(blob);
    img.decode().then(
      () => svg.replaceWith(img),
      () => {},
    );
  }
}
