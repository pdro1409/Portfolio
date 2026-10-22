/**
 * Motor do Campo minado, igual ao do Windows XP.
 *
 * Estado puro e imutável: cada jogada devolve um tabuleiro novo e o
 * componente só desenha. As minas só são sorteadas no primeiro clique, para
 * o primeiro clique nunca explodir; o sorteio recebe a função aleatória por
 * parâmetro para os testes serem determinísticos.
 */

export type CellState = "hidden" | "revealed" | "flagged";

export type Cell = { mine: boolean; adjacent: number; state: CellState };

export type GameStatus = "ready" | "playing" | "won" | "lost";

export type Board = {
  rows: number;
  cols: number;
  mines: number;
  cells: readonly Cell[];
  status: GameStatus;
  /** A mina clicada que perdeu o jogo, pintada de vermelho como no original. */
  exploded: number | null;
};

export type Random = () => number;

export const BEGINNER = { rows: 9, cols: 9, mines: 10 } as const;

const HIDDEN: Cell = { mine: false, adjacent: 0, state: "hidden" };

export function createBoard(rows: number, cols: number, mines: number): Board {
  const size = rows * cols;
  return {
    rows,
    cols,
    // Sempre sobra ao menos uma casa livre para o primeiro clique.
    mines: Math.max(0, Math.min(mines, size - 1)),
    cells: Array.from({ length: size }, () => HIDDEN),
    status: "ready",
    exploded: null,
  };
}

export function neighbours(board: Pick<Board, "rows" | "cols">, index: number): number[] {
  const row = Math.floor(index / board.cols);
  const col = index % board.cols;
  const result: number[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const r = row + dr;
      const c = col + dc;
      const inside = r >= 0 && r < board.rows && c >= 0 && c < board.cols;
      if ((dr !== 0 || dc !== 0) && inside) result.push(r * board.cols + c);
    }
  }
  return result;
}

/** Recalcula os números de cada casa a partir de onde estão as minas. */
const withAdjacency = (board: Board): Board => ({
  ...board,
  cells: board.cells.map((cell, i) => ({
    ...cell,
    adjacent: neighbours(board, i).filter((n) => board.cells[n].mine).length,
  })),
});

/**
 * Tabuleiro a partir de um mapa de texto ("*" é mina), já em jogo.
 * Serve para montar cenários conhecidos sem depender do sorteio.
 */
export function fromLayout(layout: readonly string[]): Board {
  const rows = layout.length;
  const cols = layout[0]?.length ?? 0;
  const cells = layout.join("").split("").map((ch) => ({ ...HIDDEN, mine: ch === "*" }));
  const mines = cells.filter((c) => c.mine).length;
  return withAdjacency({ rows, cols, mines, cells, status: "playing", exploded: null });
}

/**
 * Sorteia as minas longe do primeiro clique. Com o vizinho também livre o
 * primeiro clique costuma abrir uma área; se o tabuleiro estiver cheio
 * demais para isso, protege só a casa clicada.
 */
function placeMines(board: Board, first: number, random: Random): Board {
  const zone = new Set([first, ...neighbours(board, first)]);
  const roomy = board.cells.length - zone.size >= board.mines;
  const blocked = roomy ? zone : new Set([first]);
  const pool = board.cells.map((_, i) => i).filter((i) => !blocked.has(i));

  // Fisher-Yates parcial: só as primeiras posições interessam.
  for (let i = 0; i < board.mines; i++) {
    const j = i + Math.floor(random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const chosen = new Set(pool.slice(0, board.mines));

  return withAdjacency({
    ...board,
    status: "playing",
    cells: board.cells.map((cell, i) => ({ ...cell, mine: chosen.has(i) })),
  });
}

/** Abre a casa e, se for zero, inunda até a borda numerada. */
function floodOpen(board: Board, start: number): Board {
  const cells = [...board.cells];
  const stack = [start];
  while (stack.length > 0) {
    const i = stack.pop() as number;
    if (cells[i].state !== "hidden") continue;
    cells[i] = { ...cells[i], state: "revealed" };
    if (cells[i].adjacent === 0) stack.push(...neighbours(board, i));
  }
  return { ...board, cells };
}

/** Perdeu: mostra todas as minas, mas a bandeira certa continua de pé. */
const lose = (board: Board, exploded: number): Board => ({
  ...board,
  status: "lost",
  exploded,
  cells: board.cells.map((cell) =>
    cell.mine && cell.state === "hidden" ? { ...cell, state: "revealed" } : cell,
  ),
});

/** Ganhou quando só restam minas fechadas; elas viram bandeiras, como no XP. */
function settleWin(board: Board): Board {
  const cleared = board.cells.every((c) => c.mine || c.state === "revealed");
  if (!cleared) return board;
  return {
    ...board,
    status: "won",
    cells: board.cells.map((cell) => (cell.mine ? { ...cell, state: "flagged" } : cell)),
  };
}

export const isOver = (board: Board): boolean =>
  board.status === "won" || board.status === "lost";

const isInside = (board: Board, index: number): boolean =>
  Number.isInteger(index) && index >= 0 && index < board.cells.length;

export function reveal(board: Board, index: number, random: Random = Math.random): Board {
  if (isOver(board) || !isInside(board, index)) return board;
  if (board.cells[index].state !== "hidden") return board;

  const started = board.status === "ready" ? placeMines(board, index, random) : board;
  if (started.cells[index].mine) return lose(started, index);
  return settleWin(floodOpen(started, index));
}

export function toggleFlag(board: Board, index: number): Board {
  if (isOver(board) || !isInside(board, index)) return board;
  const cell = board.cells[index];
  if (cell.state === "revealed") return board;

  const state: CellState = cell.state === "flagged" ? "hidden" : "flagged";
  return {
    ...board,
    cells: board.cells.map((c, i) => (i === index ? { ...c, state } : c)),
  };
}

/** Pode ficar negativo, como o contador do original quando sobram bandeiras. */
export const flagsLeft = (board: Board): number =>
  board.mines - board.cells.filter((c) => c.state === "flagged").length;
