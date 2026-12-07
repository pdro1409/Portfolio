import type { HeroMetric, Locale } from "../data/content";

const INTL_LOCALE: Record<Locale, string> = { en: "en-US", pt: "pt-BR" };

/** Formata uma métrica do hero na convenção numérica da língua (23,000 / 23.000; 4.1 / 4,1). */
export function formatMetric(
  value: number,
  m: Pick<HeroMetric, "prefix" | "suffix" | "decimals">,
  locale: Locale,
): string {
  const decimals = m.decimals ?? 0;
  const number = new Intl.NumberFormat(INTL_LOCALE[locale], {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
  return `${m.prefix ?? ""}${number}${m.suffix ?? ""}`;
}

/**
 * Valor de um quadro da contagem: de `from` (padrão 0) até `target`, com ease-out cúbico.
 * `progress` é limitado a 0..1, então o valor nunca sai do intervalo entre `from` e `target`.
 */
export function frameValue(target: number, progress: number, from = 0): number {
  if (progress <= 0) return from;
  if (progress >= 1) return target;
  const eased = 1 - (1 - progress) ** 3;
  return from + (target - from) * eased;
}
