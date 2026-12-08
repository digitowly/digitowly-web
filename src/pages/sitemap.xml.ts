import type { APIRoute } from "astro";

/**
 * A plain sitemap built from the page files, so new pages show up
 * automatically. The 404 page is left out.
 */
const pages = import.meta.glob("./**/*.astro");

export const GET: APIRoute = ({ site }) => {
  const paths = Object.keys(pages)
    .map((file) =>
      file
        .replace(/^\.\//, "/")
        .replace(/\.astro$/, "")
        .replace(/\/index$/, "/"),
    )
    .filter((path) => !/\/404$|\[/.test(path))
    .sort();

  const urls = paths
    .map((path) => `  <url><loc>${new URL(path, site)}</loc></url>`)
    .join("\n");

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`,
    { headers: { "Content-Type": "application/xml; charset=utf-8" } },
  );
};
