import { useEffect, useRef } from "react";
import { isRed, type Card, type Game } from "../../../lib/games/solitaire";
import {
  BASE_CARD_W,
  SUIT_GLYPH,
  cascadeOrder,
  cornerRank,
  type Metrics,
} from "../../../lib/games/solitaireView";

/*
 * Vitória da Paciência: a cascata de cartas quicando que deixa rastro, como
 * no XP, desenhada num canvas por cima da mesa. Quem prefere menos movimento
 * pula direto para a mensagem.
 */

type Sprite = { card: Card; x: number; y: number; vx: number; vy: number };

const GRAVITY = 0.55;
const BOUNCE = 0.78;
const FRAME_MS = 1000 / 60;
/** Um quadro muito atrasado (aba em segundo plano) não teleporta a carta. */
const MAX_DT = 3;
const FONT = "Tahoma, Verdana, sans-serif";

export const prefersReducedMotion = (): boolean =>
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function drawCard(ctx: CanvasRenderingContext2D, card: Card, x: number, y: number, m: Metrics) {
  const pad = m.w * 0.08;
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "#000";
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, m.w - 1, m.h - 1, m.w * 0.06);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = isRed(card) ? "#d0021b" : "#000";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.font = `bold ${Math.round(m.w * 0.2)}px ${FONT}`;
  ctx.fillText(cornerRank(card.rank), x + pad, y + pad * 0.7);
  ctx.font = `${Math.round(m.w * 0.18)}px ${FONT}`;
  ctx.fillText(SUIT_GLYPH[card.suit], x + pad, y + pad + m.w * 0.2);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `${Math.round(m.w * 0.5)}px ${FONT}`;
  ctx.fillText(SUIT_GLYPH[card.suit], x + m.w / 2, y + m.h / 2);
}

/** Sai para um lado sorteado, com um pulinho para cima. */
function launch(card: Card, x: number, y: number, m: Metrics): Sprite {
  const scale = m.w / BASE_CARD_W;
  const direction = Math.random() < 0.5 ? -1 : 1;
  return { card, x, y, vx: direction * (2 + Math.random() * 4) * scale, vy: -Math.random() * 8 * scale };
}

function advance(s: Sprite, floor: number, dt: number, m: Metrics): Sprite {
  const vy = s.vy + GRAVITY * (m.w / BASE_CARD_W) * dt;
  const y = s.y + vy * dt;
  const bounced = y > floor;
  return { ...s, x: s.x + s.vx * dt, y: bounced ? floor : y, vy: bounced ? -vy * BOUNCE : vy };
}

/** Prepara o canvas na resolução da tela, sem apagar entre quadros (o rastro). */
function setupCanvas(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const dpr = window.devicePixelRatio || 1;
  const { width, height } = canvas.getBoundingClientRect();
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.scale(dpr, dpr);
  return ctx;
}

/** Onde cada fundação está, relativo ao canvas. */
function foundationOrigin(canvas: HTMLCanvasElement, foundation: number) {
  const base = canvas.getBoundingClientRect();
  const slot = canvas.parentElement?.querySelector(`[data-pile="f${foundation}"]`);
  const r = slot?.getBoundingClientRect();
  return r ? { x: r.left - base.left, y: r.top - base.top } : { x: 0, y: 0 };
}

/** Roda a animação; devolve a função que a interrompe. */
function runCascade(canvas: HTMLCanvasElement, game: Game, m: Metrics, onDone: () => void): () => void {
  const ctx = setupCanvas(canvas);
  if (!ctx) {
    onDone();
    return () => undefined;
  }
  const { width, height } = canvas.getBoundingClientRect();
  const queue = cascadeOrder(game);
  const spawn = (i: number): Sprite | null => {
    const entry = queue[i];
    if (!entry) return null;
    const at = foundationOrigin(canvas, entry.foundation);
    return launch(entry.card, at.x, at.y, m);
  };
  let index = 0;
  let sprite = spawn(0);
  let last = performance.now();
  let frame = 0;
  const step = (now: number) => {
    if (!sprite) return onDone();
    const dt = Math.min(MAX_DT, (now - last) / FRAME_MS);
    last = now;
    sprite = advance(sprite, height - m.h, dt, m);
    drawCard(ctx, sprite.card, sprite.x, sprite.y, m);
    // Saiu pela lateral: a próxima carta pula da fundação.
    if (sprite.x + m.w < 0 || sprite.x > width) {
      index += 1;
      sprite = spawn(index);
    }
    frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}

type CascadeProps = { game: Game; metrics: Metrics; label: string; onDone: () => void };

export function WinCascade({ game, metrics, label, onDone }: CascadeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  // Roda uma vez por vitória: redimensionar a janela não reinicia a cascata.
  const initial = useRef({ game, metrics });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { game: won, metrics: size } = initial.current;
    const stop = runCascade(canvas, won, size, () => done.current());
    // Esc ou Enter pulam a animação, como o clique no canvas. Espaço fica de
    // fora porque o keyup dele cairia no botão do diálogo que acabou de abrir.
    const skip = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Enter") done.current();
    };
    window.addEventListener("keydown", skip);
    return () => {
      stop();
      window.removeEventListener("keydown", skip);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="sol-cascade"
      title={label}
      aria-label={label}
      onPointerDown={() => done.current()}
    />
  );
}

type DialogText = { won: string; final: string; again: string; close: string };

type DialogProps = { text: DialogText; onDeal: () => void; onClose: () => void };

export function WinDialog({ text, onDeal, onClose }: DialogProps) {
  const primary = useRef<HTMLButtonElement>(null);

  useEffect(() => primary.current?.focus(), []);

  return (
    <div className="sol-dialog" role="alertdialog" aria-labelledby="sol-won" aria-describedby="sol-final">
      <p id="sol-won" className="sol-dialog-title">
        {text.won}
      </p>
      <p id="sol-final">{text.final}</p>
      <div className="sol-dialog-actions">
        <button ref={primary} type="button" onClick={onDeal}>
          {text.again}
        </button>
        <button type="button" onClick={onClose}>
          {text.close}
        </button>
      </div>
    </div>
  );
}
