import { getContent, type Locale } from "../../data/content";
import type { PageKind } from "./routes";

export type PageMeta = {
  title: string;
  description: string;
  ogAlt: string;
};

/**
 * Título e descrição próprios do desktop interativo. Ficam aqui, e não em
 * content.ts, porque só existem para o head dessas páginas.
 */
const XP_META: Readonly<Record<Locale, Omit<PageMeta, "ogAlt">>> = {
  pt: {
    title: "Pedro Augusto — portfólio interativo (Windows XP)",
    description:
      "Versão interativa do portfólio de Pedro Augusto, desenvolvedor full stack em Goiânia: um desktop no estilo Windows XP com projetos, currículo e jogos.",
  },
  en: {
    title: "Pedro Augusto — interactive portfolio (Windows XP)",
    description:
      "Interactive version of the portfolio of Pedro Augusto, full stack developer in Goiânia, Brazil: a Windows XP-style desktop with projects, résumé and games.",
  },
};

export function getPageMeta(locale: Locale, kind: PageKind): PageMeta {
  const { meta } = getContent(locale);
  if (kind === "home") return meta;
  return { ...XP_META[locale], ogAlt: meta.ogAlt };
}
