import type { Locale } from "../data/content";

/** Chave no localStorage que guarda o "fechar" da faixa "Ler em português". */
export const PT_BANNER_KEY = "pt-banner-dismissed";

/**
 * A faixa só aparece na página EN, para quem tem português como primeira língua
 * do navegador e ainda não a fechou. Sem redirecionamento automático: só um convite.
 */
export const shouldShowPtBanner = (
  pageLocale: Locale,
  languages: readonly string[],
  dismissed: boolean,
): boolean => {
  if (pageLocale !== "en" || dismissed) return false;
  const first = languages[0]?.toLowerCase();
  return first === "pt" || Boolean(first?.startsWith("pt-"));
};
