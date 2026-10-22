import {
  absoluteUrl,
  DEFAULT_LOCALE,
  HREFLANG,
  LOCALES,
  PAGE_PATHS,
  type LocalizedPaths,
} from "./routes";

export type SitemapInput = {
  site: URL | string;
  /** Data W3C (ISO 8601) da última alteração. */
  lastmod: string;
};

const XML_ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};

const escapeXml = (value: string): string =>
  value.replace(/[&<>"']/g, (char) => XML_ESCAPES[char]);

function alternateLinks(paths: LocalizedPaths, site: URL | string): string[] {
  const perLocale = LOCALES.map(
    (locale) =>
      `<xhtml:link rel="alternate" hreflang="${HREFLANG[locale]}" href="${escapeXml(absoluteUrl(paths[locale], site))}"/>`,
  );
  const fallback = `<xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(absoluteUrl(paths[DEFAULT_LOCALE], site))}"/>`;
  return [...perLocale, fallback];
}

function urlEntry(path: string, paths: LocalizedPaths, input: SitemapInput): string {
  const lines = [
    `<loc>${escapeXml(absoluteUrl(path, input.site))}</loc>`,
    `<lastmod>${escapeXml(input.lastmod)}</lastmod>`,
    ...alternateLinks(paths, input.site),
  ];
  return `  <url>\n${lines.map((line) => `    ${line}`).join("\n")}\n  </url>`;
}

/**
 * Sitemap com cada página nas duas línguas, e cada uma apontando para as
 * versões irmãs via xhtml:link — o formato que o Google usa para hreflang.
 */
export function buildSitemap(input: SitemapInput): string {
  const entries = Object.values(PAGE_PATHS).flatMap((paths) =>
    LOCALES.map((locale) => urlEntry(paths[locale], paths, input)),
  );

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...entries,
    "</urlset>",
    "",
  ].join("\n");
}
