import type { APIRoute } from "astro";
import { PROFILE } from "../data/content";
import { getLastModified } from "../components/seo/lastModified";
import { buildSitemap } from "../components/seo/sitemap";

// Gerado no build, como o resto do site: vira dist/sitemap.xml.
export const prerender = true;

export const GET: APIRoute = ({ site }) => {
  const xml = buildSitemap({ site: site ?? PROFILE.domain, lastmod: getLastModified() });
  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
};
