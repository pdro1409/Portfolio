import { describe, expect, test } from "vitest";
import {
  BEGINNER,
  createBoard,
  flagsLeft,
  fromLayout,
  isOver,
  neighbours,
  reveal,
  toggleFlag,
  type Board,
} from "./minesweeper";

/** Gerador determinístico (mulberry32) para o sorteio das minas ser repetível. */
const seeded = (seed: number) => {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const at = (board: Board, row: number, col: number) => row * board.cols + col;
const countMines = (board: Board) => board.cells.filter((c) => c.mine).length;
const states = (board: Board) => board.cells.map((c) => c.state);

describe("createBoard", () => {
  test("creates an empty hidden board waiting for the first click", () => {
    const board = createBoard(BEGINNER.rows, BEGINNER.cols, BEGINNER.mines);

    expect(board.status).toBe("ready");
    expect(board.cells).toHaveLength(81);
    expect(countMines(board)).toBe(0);
    expect(board.cells.every((c) => c.state === "hidden")).toBe(true);
    expect(flagsLeft(board)).toBe(10);
  });

  test("is serializable", () => {
    const board = createBoard(9, 9, 10);

    expect(JSON.parse(JSON.stringify(board))).toEqual(board);
  });
});

describe("neighbours", () => {
  test("a corner has three neighbours and a middle cell has eight", () => {
    const board = createBoard(9, 9, 10);

    expect(neighbours(board, 0).sort((a, b) => a - b)).toEqual([1, 9, 10]);
    expect(neighbours(board, at(board, 4, 4))).toHaveLength(8);
  });
});

describe("first reveal", () => {
  test("places the mines and never on the clicked cell or its neighbours", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const empty = createBoard(9, 9, 10);
      const click = at(empty, 4, 4);
      const board = reveal(empty, click, seeded(seed));

      expect(countMines(board)).toBe(10);
      expect(board.cells[click].mine).toBe(false);
      for (const n of neighbours(board, click)) {
        expect(board.cells[n].mine).toBe(false);
      }
      expect(board.status).not.toBe("lost");
    }
  });

  test("still keeps the clicked cell safe when the board is too crowded for a safe zone", () => {
    const board = reveal(createBoard(3, 3, 8), 4, seeded(7));

    expect(board.cells[4].mine).toBe(false);
    expect(countMines(board)).toBe(8);
    expect(board.status).toBe("won");
  });

  test("computes the adjacent mine count of every cell", () => {
    const board = reveal(createBoard(9, 9, 10), 0, seeded(3));

    board.cells.forEach((cell, i) => {
      const expected = neighbours(board, i).filter((n) => board.cells[n].mine).length;
      expect(cell.adjacent).toBe(expected);
    });
  });

  test("is deterministic for the same random function", () => {
    const a = reveal(createBoard(9, 9, 10), 40, seeded(42));
    const b = reveal(createBoard(9, 9, 10), 40, seeded(42));

    expect(a).toEqual(b);
  });
});

describe("fromLayout", () => {
  test("builds a playing board with mines and adjacency from a text map", () => {
    const board = fromLayout(["*..", "...", "..*"]);

    expect(board.rows).toBe(3);
    expect(board.cols).toBe(3);
    expect(board.mines).toBe(2);
    expect(board.status).toBe("playing");
    expect(board.cells[at(board, 1, 1)].adjacent).toBe(2);
    expect(board.cells[at(board, 0, 2)].adjacent).toBe(0);
  });
});

describe("reveal", () => {
  test("revealing a numbered cell opens only that cell", () => {
    const board = reveal(fromLayout(["*..", "...", "..."]), 1);

    expect(board.cells[1].state).toBe("revealed");
    expect(board.cells.filter((c) => c.state === "revealed")).toHaveLength(1);
    expect(board.status).toBe("playing");
  });

  test("revealing a zero cell flood-fills up to the numbered border", () => {
    const board = reveal(fromLayout(["....", "...*", "..*."]), 0);

    // A borda numerada abre mas não propaga: o canto preso entre as minas fica fechado.
    expect(states(board)).toEqual([
      "revealed", "revealed", "revealed", "hidden",
      "revealed", "revealed", "revealed", "hidden",
      "revealed", "revealed", "hidden", "hidden",
    ]);
    expect(board.status).toBe("playing");
  });

  test("a flood fill that opens every safe cell wins at once", () => {
    const board = reveal(fromLayout(["....", "....", "...*"]), 0);

    expect(board.status).toBe("won");
  });

  test("flood fill stops at numbers and does not cross them", () => {
    const board = reveal(fromLayout(["..*..", "..*..", "..*.."]), 0);

    expect(board.cells[at(board, 0, 0)].state).toBe("revealed");
    expect(board.cells[at(board, 0, 1)].state).toBe("revealed");
    expect(board.cells[at(board, 0, 3)].state).toBe("hidden");
    expect(board.cells[at(board, 2, 4)].state).toBe("hidden");
    expect(board.status).toBe("playing");
  });

  test("flood fill leaves flagged cells alone", () => {
    const flagged = toggleFlag(fromLayout(["....", "...*"]), 1);
    const board = reveal(flagged, 0);

    expect(board.cells[1].state).toBe("flagged");
    expect(board.cells[4].state).toBe("revealed");
  });

  test("revealing a mine loses and shows every mine", () => {
    const board = reveal(fromLayout(["*..", "...", "..*"]), 0);

    expect(board.status).toBe("lost");
    expect(board.exploded).toBe(0);
    expect(board.cells[0].state).toBe("revealed");
    expect(board.cells[8].state).toBe("revealed");
    expect(isOver(board)).toBe(true);
  });

  test("a correctly flagged mine stays flagged after losing", () => {
    const flagged = toggleFlag(fromLayout(["*..", "...", "..*"]), 8);
    const board = reveal(flagged, 0);

    expect(board.cells[8].state).toBe("flagged");
  });

  test("revealing every safe cell wins and flags the remaining mines", () => {
    let board = fromLayout(["*.", ".."]);
    board = reveal(board, 1);
    board = reveal(board, 2);
    expect(board.status).toBe("playing");

    board = reveal(board, 3);

    expect(board.status).toBe("won");
    expect(board.cells[0].state).toBe("flagged");
    expect(flagsLeft(board)).toBe(0);
    expect(isOver(board)).toBe(true);
  });

  test("revealing a flagged cell is a no-op", () => {
    const flagged = toggleFlag(fromLayout(["*..", "..."]), 0);

    expect(reveal(flagged, 0)).toBe(flagged);
  });

  test("revealing an already revealed cell is a no-op", () => {
    const once = reveal(fromLayout(["*..", "..."]), 1);

    expect(reveal(once, 1)).toBe(once);
  });

  test("ignores indexes outside the board", () => {
    const board = fromLayout(["*.", ".."]);

    expect(reveal(board, -1)).toBe(board);
    expect(reveal(board, 4)).toBe(board);
  });
});

describe("toggleFlag", () => {
  test("flags and unflags a hidden cell", () => {
    const board = fromLayout(["*..", "..."]);
    const flagged = toggleFlag(board, 2);

    expect(flagged.cells[2].state).toBe("flagged");
    expect(flagsLeft(flagged)).toBe(0);
    expect(toggleFlag(flagged, 2).cells[2].state).toBe("hidden");
  });

  test("works before the first reveal", () => {
    const board = toggleFlag(createBoard(9, 9, 10), 5);

    expect(board.cells[5].state).toBe("flagged");
    expect(flagsLeft(board)).toBe(9);
  });

  test("flags left can go negative, like the original counter", () => {
    const board = toggleFlag(toggleFlag(fromLayout(["*.."]), 1), 2);

    expect(flagsLeft(board)).toBe(-1);
  });

  test("cannot flag a revealed cell", () => {
    const opened = reveal(fromLayout(["*..", "..."]), 1);

    expect(toggleFlag(opened, 1)).toBe(opened);
  });
});

describe("game over", () => {
  test("reveal and flag are no-ops after losing", () => {
    const lost = reveal(fromLayout(["*..", "..."]), 0);

    expect(reveal(lost, 2)).toBe(lost);
    expect(toggleFlag(lost, 2)).toBe(lost);
  });

  test("reveal and flag are no-ops after winning", () => {
    const won = reveal(fromLayout([".*"]), 0);

    expect(won.status).toBe("won");
    expect(reveal(won, 1)).toBe(won);
    expect(toggleFlag(won, 1)).toBe(won);
  });
});

describe("immutability", () => {
  const deepFreeze = (board: Board): Board => {
    board.cells.forEach((c) => Object.freeze(c));
    Object.freeze(board.cells);
    return Object.freeze(board);
  };

  test("reveal never mutates the input board", () => {
    const empty = deepFreeze(createBoard(9, 9, 10));
    const snapshot = JSON.stringify(empty);
    const started = deepFreeze(reveal(empty, 40, seeded(1)));
    const startedSnapshot = JSON.stringify(started);
    reveal(started, 0, seeded(1));

    expect(JSON.stringify(empty)).toBe(snapshot);
    expect(JSON.stringify(started)).toBe(startedSnapshot);
  });

  test("losing never mutates the input board", () => {
    const board = deepFreeze(fromLayout(["*..", "..*"]));
    const snapshot = JSON.stringify(board);
    reveal(board, 0);

    expect(JSON.stringify(board)).toBe(snapshot);
  });

  test("toggleFlag never mutates the input board", () => {
    const board = deepFreeze(fromLayout(["*..", "..."]));
    const snapshot = JSON.stringify(board);
    const next = toggleFlag(board, 1);

    expect(JSON.stringify(board)).toBe(snapshot);
    expect(next).not.toBe(board);
    expect(next.cells[0]).toBe(board.cells[0]);
  });
});
