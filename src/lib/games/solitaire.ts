/**
 * Motor da Paciência (Klondike), igual à do Windows XP.
 *
 * Estado puro e imutável: cada jogada devolve um jogo novo e o componente só
 * desenha. O embaralhamento recebe a função aleatória por parâmetro para os
 * testes serem determinísticos. Toda pilha guarda o topo no fim do array.
 */

export type Suit = "spades" | "hearts" | "diamonds" | "clubs";

export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;

export type Card = { id: string; suit: Suit; rank: Rank; faceUp: boolean };

export type Pile = readonly Card[];

export type DrawMode = 1 | 3;

export type Random = () => number;

export const TABLEAU_IDS = ["t0", "t1", "t2", "t3", "t4", "t5", "t6"] as const;
export const FOUNDATION_IDS = ["f0", "f1", "f2", "f3"] as const;

export type TableauId = (typeof TABLEAU_IDS)[number];
export type FoundationId = (typeof FOUNDATION_IDS)[number];
export type PileId = "stock" | "waste" | TableauId | FoundationId;

/** Foto do jogo sem o histórico, que é o que o desfazer guarda. */
export type Snapshot = {
  tableau: readonly Pile[];
  foundations: readonly Pile[];
  stock: Pile;
  waste: Pile;
  drawMode: DrawMode;
  score: number;
  /** Quantas vezes o descarte já voltou para o monte nesta partida. */
  recycles: number;
};

export type Game = Snapshot & { history: readonly Snapshot[] };

export type CardLocation = { pile: PileId; index: number };

export const SUITS: readonly Suit[] = ["spades", "hearts", "diamonds", "clubs"];
const RANKS: readonly Rank[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
const KING: Rank = 13;
const ACE: Rank = 1;
const FULL_SUIT = 13;

/** Pontuação padrão do XP. */
export const SCORE = {
  wasteToTableau: 5,
  wasteToFoundation: 10,
  tableauToFoundation: 10,
  flip: 5,
  foundationToTableau: -15,
} as const;

/**
 * Como na ajuda do XP: no Comprar 1 cada volta depois da primeira custa 100;
 * no Comprar 3 só a partir da quarta volta pelo monte, custando 20. "free" é
 * quantas reciclagens saem de graça.
 */
export const RECYCLE_PENALTY: Record<DrawMode, { free: number; points: number }> = {
  1: { free: 0, points: 100 },
  3: { free: 2, points: 20 },
};

export const makeCard = (suit: Suit, rank: Rank, faceUp = false): Card => ({
  id: `${suit}-${rank}`,
  suit,
  rank,
  faceUp,
});

export const isRed = (card: Card): boolean => card.suit === "hearts" || card.suit === "diamonds";

export const isTableau = (pile: PileId): pile is TableauId =>
  (TABLEAU_IDS as readonly string[]).includes(pile);

export const isFoundation = (pile: PileId): pile is FoundationId =>
  (FOUNDATION_IDS as readonly string[]).includes(pile);

export const isPileId = (value: string): value is PileId =>
  value === "stock" || value === "waste" || isTableau(value as PileId) || isFoundation(value as PileId);

const pileIndex = (pile: TableauId | FoundationId): number => Number(pile.slice(1));

const top = (pile: Pile): Card | undefined => pile[pile.length - 1];

const turn = (card: Card, faceUp: boolean): Card =>
  card.faceUp === faceUp ? card : { ...card, faceUp };

/** Placar nunca fica negativo, como no XP. */
const addScore = (score: number, delta: number): number => Math.max(0, score + delta);

/** Fisher-Yates numa cópia: o baralho de entrada fica intacto. */
function shuffle(cards: Pile, random: Random): Card[] {
  const result = [...cards];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export const createDeck = (): Card[] =>
  SUITS.flatMap((suit) => RANKS.map((rank) => makeCard(suit, rank)));

export function deal(drawMode: DrawMode = 3, random: Random = Math.random): Game {
  const deck = shuffle(createDeck(), random);
  // A pilha i começa depois das 1 + 2 + ... + i cartas das anteriores.
  const tableau = TABLEAU_IDS.map((_, i) => {
    const start = (i * (i + 1)) / 2;
    return deck.slice(start, start + i + 1).map((card, j) => turn(card, j === i));
  });
  const dealt = (TABLEAU_IDS.length * (TABLEAU_IDS.length + 1)) / 2;
  return {
    tableau,
    foundations: FOUNDATION_IDS.map(() => []),
    stock: deck.slice(dealt),
    waste: [],
    drawMode,
    score: 0,
    recycles: 0,
    history: [],
  };
}

export function pileCards(game: Snapshot, pile: PileId): Pile {
  if (pile === "stock") return game.stock;
  if (pile === "waste") return game.waste;
  if (isTableau(pile)) return game.tableau[pileIndex(pile)];
  return game.foundations[pileIndex(pile)];
}

/** Troca uma pilha por outra, devolvendo um jogo novo. */
function withPile(game: Game, pile: PileId, cards: Pile): Game {
  if (pile === "stock") return { ...game, stock: cards };
  if (pile === "waste") return { ...game, waste: cards };
  const index = pileIndex(pile);
  if (isTableau(pile)) {
    return { ...game, tableau: game.tableau.map((p, i) => (i === index ? cards : p)) };
  }
  return { ...game, foundations: game.foundations.map((p, i) => (i === index ? cards : p)) };
}

const snapshot = ({ history: _history, ...rest }: Game): Snapshot => rest;

/** Guarda o estado anterior para o desfazer. */
const commit = (before: Game, after: Game): Game => ({
  ...after,
  history: [...before.history, snapshot(before)],
});

/** Em sequência: descendo de um em um e alternando a cor. */
function isSequence(cards: Pile): boolean {
  return cards.every((card, i) => {
    if (!card.faceUp) return false;
    const below = cards[i - 1];
    return !below || (below.rank === card.rank + 1 && isRed(below) !== isRed(card));
  });
}

/** Dá para pegar a carta (e o que está em cima dela) desta pilha? */
export function canPickUp(game: Snapshot, pile: PileId, index: number): boolean {
  if (pile === "stock") return false;
  const cards = pileCards(game, pile);
  if (!Number.isInteger(index) || index < 0 || index >= cards.length) return false;
  if (isTableau(pile)) return isSequence(cards.slice(index));
  // No descarte e nas fundações só a carta de cima se mexe.
  return index === cards.length - 1 && cards[index].faceUp;
}

function fitsTableau(target: Pile, card: Card): boolean {
  const base = top(target);
  if (!base) return card.rank === KING;
  return base.faceUp && base.rank === card.rank + 1 && isRed(base) !== isRed(card);
}

function fitsFoundation(target: Pile, card: Card): boolean {
  const base = top(target);
  if (!base) return card.rank === ACE;
  return base.suit === card.suit && card.rank === base.rank + 1;
}

export function canMove(game: Snapshot, from: PileId, index: number, to: PileId): boolean {
  if (from === to || !canPickUp(game, from, index)) return false;
  const moving = pileCards(game, from).slice(index);
  const target = pileCards(game, to);
  if (isTableau(to)) return fitsTableau(target, moving[0]);
  if (isFoundation(to)) {
    return !isFoundation(from) && moving.length === 1 && fitsFoundation(target, moving[0]);
  }
  return false;
}

function moveScore(from: PileId, to: PileId): number {
  if (from === "waste") return isTableau(to) ? SCORE.wasteToTableau : SCORE.wasteToFoundation;
  if (isTableau(from) && isFoundation(to)) return SCORE.tableauToFoundation;
  if (isFoundation(from) && isTableau(to)) return SCORE.foundationToTableau;
  return 0;
}

/** Vira a carta de cima de uma pilha do tableau que ficou de costas (+5). */
function flipExposed(game: Game, pile: PileId): Game {
  if (!isTableau(pile)) return game;
  const cards = pileCards(game, pile);
  const last = top(cards);
  if (!last || last.faceUp) return game;
  const flipped = withPile(game, pile, [...cards.slice(0, -1), turn(last, true)]);
  return { ...flipped, score: addScore(flipped.score, SCORE.flip) };
}

/** Jogada inválida devolve o mesmo objeto, sem entrar no histórico. */
export function move(game: Game, from: PileId, index: number, to: PileId): Game {
  if (!canMove(game, from, index, to)) return game;
  const source = pileCards(game, from);
  const moved = withPile(
    withPile(game, from, source.slice(0, index)),
    to,
    [...pileCards(game, to), ...source.slice(index)],
  );
  const scored = { ...moved, score: addScore(moved.score, moveScore(from, to)) };
  return commit(game, flipExposed(scored, from));
}

/** O descarte volta de costas para o monte, na mesma ordem de antes. */
function recycle(game: Game): Game {
  const rule = RECYCLE_PENALTY[game.drawMode];
  const penalty = game.recycles >= rule.free ? rule.points : 0;
  return {
    ...game,
    stock: [...game.waste].reverse().map((card) => turn(card, false)),
    waste: [],
    recycles: game.recycles + 1,
    score: addScore(game.score, -penalty),
  };
}

/** Clique no monte: compra 1 ou 3 cartas, ou recicla o descarte se acabou. */
export function draw(game: Game): Game {
  if (game.stock.length === 0) {
    return game.waste.length === 0 ? game : commit(game, recycle(game));
  }
  const count = Math.min(game.drawMode, game.stock.length);
  // A carta de cima sai primeiro, então a última comprada fica no topo.
  const drawn = game.stock.slice(-count).reverse().map((card) => turn(card, true));
  return commit(game, {
    ...game,
    stock: game.stock.slice(0, -count),
    waste: [...game.waste, ...drawn],
  });
}

const ALL_PILES: readonly PileId[] = ["stock", "waste", ...TABLEAU_IDS, ...FOUNDATION_IDS];

export function findCard(game: Snapshot, cardId: string): CardLocation | null {
  for (const pile of ALL_PILES) {
    const index = pileCards(game, pile).findIndex((card) => card.id === cardId);
    if (index >= 0) return { pile, index };
  }
  return null;
}

/** Fundação para onde a carta pode subir, ou null. */
export function foundationTarget(game: Snapshot, cardId: string): FoundationId | null {
  const at = findCard(game, cardId);
  if (!at || isFoundation(at.pile)) return null;
  return FOUNDATION_IDS.find((f) => canMove(game, at.pile, at.index, f)) ?? null;
}

/** Duplo clique: manda a carta para a fundação, se der. */
export function autoMove(game: Game, cardId: string): Game {
  const target = foundationTarget(game, cardId);
  const at = findCard(game, cardId);
  if (!target || !at) return game;
  return move(game, at.pile, at.index, target);
}

export const isWon = (game: Snapshot): boolean =>
  game.foundations.every((pile) => pile.length === FULL_SUIT);

export const canUndo = (game: Game): boolean => game.history.length > 0;

export function undo(game: Game): Game {
  const previous = game.history[game.history.length - 1];
  if (!previous) return game;
  return { ...previous, history: game.history.slice(0, -1) };
}
