/**
 * Câmera entre as duas vistas: de fora (o PC na mesa, com o XP rodando
 * pequeno dentro do monitor) e de dentro (o XP em tela cheia).
 *
 * Uma única variável t vai de 0 (fora) a 1 (dentro). Dela saem os dois
 * transforms: o do palco com o PC e o da camada do XP. Como os dois vêm da
 * mesma conta, o desktop nunca descola da tela no meio da animação.
 * Todos os transforms usam origem no canto (0 0).
 */

export type Box = { x: number; y: number; w: number; h: number };
export type Size = { w: number; h: number };
export type Transform = { x: number; y: number; scale: number };

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Quanto a tela do monitor precisa crescer para cobrir a janela (com a folga do vidro). */
export function zoomFactor(screen: Box, viewport: Size, cover: number): number {
  return Math.max(viewport.w / screen.w, viewport.h / screen.h) / cover;
}

/**
 * screen: retângulo da tela do monitor com o palco parado (vista de fora).
 * O desktop tem o tamanho da janela e fica centrado na tela, na escala 1/z.
 */
export function cameraAt(t: number, screen: Box, viewport: Size, cover: number): { stage: Transform; desk: Transform } {
  const z = zoomFactor(screen, viewport, cover);
  // Zoom geométrico: a aproximação parece ter velocidade constante.
  const k = z ** t;
  const cx = screen.x + screen.w / 2;
  const cy = screen.y + screen.h / 2;
  const vx = viewport.w / 2;
  const vy = viewport.h / 2;
  // Onde o centro da tela está na janela neste instante.
  const px = lerp(cx, vx, t);
  const py = lerp(cy, vy, t);
  const m = k / z;
  return {
    stage: { x: px - k * cx, y: py - k * cy, scale: k },
    desk: { x: px - m * vx, y: py - m * vy, scale: m },
  };
}

export function toCss({ x, y, scale }: Transform): string {
  return `translate(${x}px, ${y}px) scale(${scale})`;
}

/** Aceleração e freio suaves, como o movimento de câmera da entrada. */
export function easeInOut(t: number): number {
  return t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
}
