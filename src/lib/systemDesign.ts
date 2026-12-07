/** Ajudantes de texto da seção System design (sem DOM, para testar sem navegador). */

export type InlineSegment = { text: string; code: boolean };

/** Quebra o texto em trechos, marcando como código o que está entre crases. Crase sem par fica como texto. */
export function splitInlineCode(text: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(/`([^`]+)`/g)) {
    if (match.index > last) segments.push({ text: text.slice(last, match.index), code: false });
    segments.push({ text: match[1], code: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) segments.push({ text: text.slice(last), code: false });
  return segments;
}

/**
 * Detalhe da camada NestJS: "A · b · c … Nota." vira os módulos (chips) e a nota.
 * As reticências dizem que a lista continua. Devolve null quando o detalhe não tem lista de módulos.
 */
export function splitModules(detail: string): { modules: string[]; note: string } | null {
  const cut = detail.indexOf(" … ");
  if (cut === -1) return null;
  const list = detail.slice(0, cut);
  if (!list.includes(" · ")) return null;
  return { modules: list.split(" · ").map((m) => m.trim()), note: detail.slice(cut + 3).trim() };
}

/** A camada da API NestJS é a única destacada no diagrama. */
export function isHighlightLayer(name: string): boolean {
  return name.includes("NestJS");
}
