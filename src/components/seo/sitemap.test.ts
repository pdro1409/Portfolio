import { describe, expect, it } from "vitest";
import { buildSitemap } from "./sitemap";

const SITE = "https://devpdro.com.br";
const LASTMOD = "2026-10-22T10:00:00-03:00";

const locs = (xml: string): string[] =>
  [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);

describe("buildSitemap", () => {
  const xml = buildSitemap({ site: SITE, lastmod: LASTMOD });

  it("lista o portfólio e o desktop interativo nas duas línguas", () => {
    expect(locs(xml)).toEqual([
      `${SITE}/`,
      `${SITE}/en/`,
      `${SITE}/xp/`,
      `${SITE}/en/xp/`,
    ]);
  });

  it("declara os namespaces e a data de alteração em cada url", () => {
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    expect(xml.match(/<lastmod>/g)).toHaveLength(4);
    expect(xml).toContain(`<lastmod>${LASTMOD}</lastmod>`);
  });

  it("liga cada página às versões irmãs, com x-default no português", () => {
    const xpEntry = xml.split("<url>").find((entry) => entry.includes(`<loc>${SITE}/en/xp/</loc>`));

    expect(xpEntry).toContain(`hreflang="pt-BR" href="${SITE}/xp/"`);
    expect(xpEntry).toContain(`hreflang="en" href="${SITE}/en/xp/"`);
    expect(xpEntry).toContain(`hreflang="x-default" href="${SITE}/xp/"`);
  });
});
