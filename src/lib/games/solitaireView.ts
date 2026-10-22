/**
 * Contas de tela da Paciência que não dependem de React nem do DOM: tamanho
 * das cartas, leque das colunas e a seleção por clique. Ficam aqui para
 * serem testadas sem navegador.
 */
import {
  canMove,
  canPickUp,
  move,
  type Card,
  type Game,
  type Pile,
  type PileId,
  type Rank,
  type Suit,
} from "./solitaire";

export const SUIT_GLYPH: Record<Suit, string> = {
  spades: "♠",
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣",
};

const CORNER: Partial<Record<Rank, string>> = { 1: "A", 11: "J", 12: "Q", 13: "K" };

export const cornerRank = (rank: Rank): string => CORNER[rank] ?? String(rank);

/** Proporção das cartas do XP (71×96). */
export const CARD_RATIO = 96 / 71;
/** Largura das cartas do XP, base para escalar velocidades e fontes. */
export const BASE_CARD_W = 71;
export const MIN_CARD_W = 36;
export const MAX_CARD_W = 120;
/** Quanto de cada carta aparece no leque, em fração da altura. */
const DOWN_STEP = 0.11;
const UP_STEP = 0.26;
/** Nunca aperta o leque a ponto de esconder o naipe do canto. */
const MIN_SQUEEZE = 0.3;
const COLUMNS = 7;

export type Metrics = { w: number; h: number; gap: number; height: number };

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Sete colunas na largura; duas fileiras de cartas e um leque na altura. */
export function computeMetrics(width: number, height: number): Metrics {
  const gap = Math.round(clamp(width * 0.018, 4, 16));
  const byWidth = (width - gap * (COLUMNS + 1)) / COLUMNS;
  const byHeight = (height - gap * 3) / 2.6 / CARD_RATIO;
  const w = Math.floor(clamp(Math.min(byWidth, byHeight), MIN_CARD_W, MAX_CARD_W));
  return { w, h: Math.round(w * CARD_RATIO), gap, height };
}

/** Altura livre para as colunas, abaixo da fileira do monte e das fundações. */
export const tableauRoom = (m: Metrics): number => m.height - m.h - m.gap * 3;

/** Topo de cada carta na coluna; aperta o leque quando a coluna não cabe. */
export function pileOffsets(pile: Pile, h: number, available: number): number[] {
  if (pile.length === 0) return [];
  const steps = pile.slice(0, -1).map((c) => h * (c.faceUp ? UP_STEP : DOWN_STEP));
  const total = steps.reduce((sum, s) => sum + s, 0);
  const room = Math.max(0, available - h);
  const squeeze = total > room ? Math.max(MIN_SQUEEZE, room / total) : 1;
  return steps
    .reduce<number[]>((acc, s) => [...acc, acc[acc.length - 1] + s * squeeze], [0])
    .map(Math.round);
}

export type Pick = { pile: PileId; index: number };

export type Outcome = { game: Game; selection: Pick | null; focus: PileId | null };

/**
 * Primeiro clique escolhe a carta, o segundo escolhe o destino. Clicar de
 * novo na mesma carta desfaz a seleção; clicar numa carta que não aceita a
 * jogada troca a seleção por ela. `index` null é uma casa vazia.
 */
export function activate(
  game: Game,
  selection: Pick | null,
  pile: PileId,
  index: number | null,
): Outcome {
  if (selection && selection.pile === pile && selection.index === index) {
    return { game, selection: null, focus: null };
  }
  if (selection && canMove(game, selection.pile, selection.index, pile)) {
    return { game: move(game, selection.pile, selection.index, pile), selection: null, focus: pile };
  }
  const canSelect = index !== null && canPickUp(game, pile, index);
  return { game, selection: canSelect ? { pile, index } : null, focus: null };
}

/** A carta escolhida e as que estão por cima dela na coluna. */
export const isPicked = (pick: Pick | null, pile: PileId, index: number): boolean =>
  pick !== null && pick.pile === pile && index >= pick.index;

export type Box = { left: number; top: number; right: number; bottom: number };

export const overlap = (a: Box, b: Box): number =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
  Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

/** Ordem da cascata de vitória: do Rei ao Ás, uma fundação de cada vez. */
export function cascadeOrder(game: Game): { card: Card; foundation: number }[] {
  const fromTop = Array.from({ length: 13 }, (_, i) => 12 - i);
  return fromTop.flatMap((r) =>
    game.foundations
      .map((pile, foundation) => ({ card: pile[r], foundation }))
      .filter((entry): entry is { card: Card; foundation: number } => entry.card !== undefined),
  );
}
