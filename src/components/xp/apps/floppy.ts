/**
 * Disquete 3½" desenhado em SVG, na proporção real (90 x 94 mm): plástico na
 * cor do projeto com textura e brilho, obturador de metal escovado com a
 * janela mostrando o disco, etiqueta de papel pautada com o nome "à caneta",
 * trava de proteção e furo HD. Vira uma data URL para entrar como ícone.
 */

const escapeXml = (text: string) => text.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const FALLBACK_COLOR = "#4b5563";
/** Quantas letras cabem numa linha da etiqueta. */
const LINE_CHARS = 14;

/** Quebra o título nas linhas da etiqueta, em até duas. */
function labelLines(title: string): string[] {
  const words = title.replace(/—/g, "-").split(/\s+/).filter(Boolean);
  const lines = words.reduce<string[]>((acc, word) => {
    const last = acc[acc.length - 1];
    if (last !== undefined && `${last} ${word}`.length <= LINE_CHARS) {
      return [...acc.slice(0, -1), `${last} ${word}`];
    }
    return [...acc, word];
  }, []);
  return lines.slice(0, 2);
}

/** Corpo com o canto chanfrado no alto à direita, como o disquete de verdade. */
const BODY = "M3 0H85L90 5V91a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3V3a3 3 0 0 1 3-3z";

const DEFS = `<defs>
<linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
<linearGradient id="metal" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#959ca6"/><stop offset=".2" stop-color="#eceff2"/><stop offset=".5" stop-color="#b7bdc5"/><stop offset=".8" stop-color="#f1f3f5"/><stop offset="1" stop-color="#a0a7b0"/></linearGradient>
<pattern id="brush" width="1.1" height="94" patternUnits="userSpaceOnUse"><rect width=".45" height="94" fill="#fff" opacity=".22"/></pattern>
<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .09 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
</defs>`;

/** Trilho rebaixado, obturador de metal e a janela com o disco marrom. */
const SHUTTER = `<rect x="15" width="58" height="31" fill="#000" opacity=".16"/>
<rect x="20" width="50" height="29" rx="1" fill="url(#metal)"/>
<rect x="20" width="50" height="29" rx="1" fill="url(#brush)"/>
<rect x="20" y="28" width="50" height="1" fill="#000" opacity=".25"/>
<rect x="51" y="4" width="11" height="20" rx="1" fill="#241c17"/>
<rect x="52.2" y="5.2" width="8.6" height="17.6" fill="#5e412d"/>
<path d="M7 10l3.5-5 3.5 5z" fill="#000" opacity=".28"/>`;

/** Trava de proteção (esquerda) e furo de alta densidade (direita). */
const HOLES = `<rect x="4" y="85" width="6" height="6" rx=".6" fill="#111" opacity=".6"/>
<rect x="4.8" y="85.8" width="4.4" height="2.4" fill="#2b2b2b"/>
<rect x="80" y="85" width="6" height="6" rx=".6" fill="#111" opacity=".6"/>
<text x="73" y="90.4" font-family="Arial, sans-serif" font-size="3.6" font-weight="700" fill="#000" opacity=".32">HD</text>`;

function label(color: string, title: string): string {
  const writing = labelLines(title)
    .map(
      (text, i) =>
        `<text class="handwriting" x="45" y="${58.6 + i * 9.6}" font-family="Segoe Print, Bradley Hand, Comic Sans MS, cursive" font-size="8.2" fill="#1b2a6b" text-anchor="middle">${escapeXml(text)}</text>`,
    )
    .join("");
  return `<rect x="7" y="38" width="76" height="44" rx="1.5" fill="#000" opacity=".2" transform="translate(.5 .8)"/>
<rect x="7" y="38" width="76" height="44" rx="1.5" fill="#f7f4ea"/>
<rect x="7" y="38" width="76" height="7" rx="1.5" fill="${color}" opacity=".6"/>
<path d="M11 60H79M11 69.6H79M11 79.2H79" stroke="#7ea0d6" stroke-width=".35" opacity=".75"/>
${writing}`;
}

export function floppyIcon(color: string, title: string): string {
  const plastic = HEX_COLOR.test(color) ? color : FALLBACK_COLOR;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 94">
${DEFS}
<path d="${BODY}" fill="${plastic}"/>
<path d="${BODY}" fill="url(#sheen)"/>
<path d="${BODY}" fill="#000" filter="url(#grain)"/>
${SHUTTER}
${label(plastic, title)}
${HOLES}
<path d="${BODY}" fill="none" stroke="#000" stroke-opacity=".35" stroke-width=".8"/>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
