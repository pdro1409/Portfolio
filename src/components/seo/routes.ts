import type { Locale } from "../../data/content";

/** Tipo de página: o portfólio em texto ("home") ou o desktop interativo ("xp"). */
export type PageKind = "home" | "xp";

/** Caminho da mesma página em cada língua. */
export type LocalizedPaths = Readonly<Record<Locale, string>>;

export const LOCALES: readonly Locale[] = ["pt", "en"];

/** Português é a língua padrão: é para ele que o x-default aponta. */
export const DEFAULT_LOCALE: Locale = "pt";

/**
 * Fonte única dos endereços do site. Head, hreflang e sitemap saem daqui,
 * então uma página nova só precisa ser registrada neste objeto.
 * Todos terminam em barra, igual ao que o build estático gera.
 */
export const PAGE_PATHS: Readonly<Record<PageKind, LocalizedPaths>> = {
  home: { pt: "/", en: "/en/" },
  xp: { pt: "/xp/", en: "/en/xp/" },
};

/** Código de língua para hreflang e inLanguage. */
export const HREFLANG: Readonly<Record<Locale, string>> = {
  pt: "pt-BR",
  en: "en",
};

/** Código de língua no formato do Open Graph. */
export const OG_LOCALE: Readonly<Record<Locale, string>> = {
  pt: "pt_BR",
  en: "en_US",
};

/** Imagem de compartilhamento. As dimensões precisam bater com o arquivo. */
export const OG_IMAGE = {
  path: "/og.png",
  width: 1200,
  height: 630,
  type: "image/png",
} as const;

/** Foto do hero, reaproveitada como imagem da pessoa nos dados estruturados. */
export const PROFILE_PHOTO = {
  path: "/assets/me.jpg",
  width: 680,
  height: 850,
} as const;

export const absoluteUrl = (path: string, site: URL | string): string =>
  new URL(path, site).href;
