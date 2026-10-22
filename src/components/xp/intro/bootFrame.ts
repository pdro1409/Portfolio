/**
 * A tela de boot do XP existe duas vezes: dentro do monitor do PC e em
 * tela cheia logo depois da aproximação. As medidas ficam aqui para as duas
 * baterem pixel a pixel e a troca não aparecer.
 */
export const BOOT_FRAME = {
  /** Tela 4:3, como os monitores CRT da época (1024x768). */
  width: 1024,
  height: 768,
  splash: "/xp/boot/splash.png",
} as const;

/** A imagem original tem 640x480; a barrinha de progresso fica nesta área. */
export const SPLASH = {
  width: 640,
  height: 480,
  bar: { x: 258, y: 353, w: 120, h: 10 },
} as const;

/** No fim do mergulho a tela fica um pouco maior que a janela, para cobrir. */
export const SCREEN_COVER = 0.97;

/** Quantos pixels da janela vale um pixel do quadro quando a tela cobre tudo. */
export function frameScale(viewportW: number, viewportH: number): number {
  return Math.max(viewportW / BOOT_FRAME.width, viewportH / BOOT_FRAME.height) / SCREEN_COVER;
}
