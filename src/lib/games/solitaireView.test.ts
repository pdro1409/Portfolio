import { describe, expect, test } from "vitest";
import { FOUNDATION_IDS, SUITS, TABLEAU_IDS, makeCard, type Game, type Pile, type Rank } from "./solitaire";
import {
  CARD_RATIO,
  MAX_CARD_W,
  MIN_CARD_W,
  activate,
  cascadeOrder,
  computeMetrics,
  cornerRank,
  isPicked,
  overlap,
  pileOffsets,
  tableauRoom,
} from "./solitaireView";

const game = (tableau: Pile[] = [], waste: Pile = []): Game => ({
  stock: [],
  waste,
  drawMode: 3,
  score: 0,
  recycles: 0,
  history: [],
  tableau: TABLEAU_IDS.map((_, i) => tableau[i] ?? []),
  foundations: FOUNDATION_IDS.map(() => []),
});

describe("cornerRank", () => {
  test("uses letters for Ace and court cards", () => {
    expect([1, 7, 10, 11, 12, 13].map((r) => cornerRank(r as Rank))).toEqual(["A", "7", "10", "J", "Q", "K"]);
  });
});

describe("computeMetrics", () => {
  test("fits seven cards across the width with the XP proportion", () => {
    const m = computeMetrics(600, 2000);

    expect(m.w * 7 + m.gap * 8).toBeLessThanOrEqual(600);
    expect(m.h).toBe(Math.round(m.w * CARD_RATIO));
  });

  test("is limited by the height on short windows and clamped to a range", () => {
    expect(computeMetrics(1200, 300).w).toBeLessThan(computeMetrics(1200, 900).w);
    expect(computeMetrics(100, 100).w).toBe(MIN_CARD_W);
    expect(computeMetrics(5000, 5000).w).toBe(MAX_CARD_W);
  });

  test("still shows cards at the minimum usable 560x420 window", () => {
    const m = computeMetrics(560, 380);

    expect(m.w).toBeGreaterThanOrEqual(50);
    expect(tableauRoom(m)).toBeGreaterThan(m.h);
  });
});

describe("pileOffsets", () => {
  const column = [
    makeCard("spades", 9),
    makeCard("hearts", 4),
    makeCard("clubs", 8, true),
    makeCard("hearts", 7, true),
  ];

  test("fans face-down cards tighter than face-up ones", () => {
    const offsets = pileOffsets(column, 100, 1000);

    expect(offsets[0]).toBe(0);
    expect(offsets[1] - offsets[0]).toBeLessThan(offsets[3] - offsets[2]);
    expect(offsets).toHaveLength(4);
  });

  test("squeezes a long column into the available height", () => {
    const offsets = pileOffsets(column, 100, 130);

    expect(offsets[3] + 100).toBeLessThanOrEqual(130);
  });

  test("an empty pile has no offsets", () => {
    expect(pileOffsets([], 100, 500)).toEqual([]);
  });
});

describe("activate", () => {
  const start = game([[makeCard("spades", 7, true)]], [makeCard("hearts", 6, true)]);

  test("first click selects a movable card", () => {
    expect(activate(start, null, "waste", 0).selection).toEqual({ pile: "waste", index: 0 });
  });

  test("clicking a face-down card or an empty slot selects nothing", () => {
    const hidden = game([[makeCard("spades", 7)]]);

    expect(activate(hidden, null, "t0", 0).selection).toBeNull();
    expect(activate(start, null, "t3", null).selection).toBeNull();
  });

  test("second click on a valid destination moves and focuses it", () => {
    const outcome = activate(start, { pile: "waste", index: 0 }, "t0", 0);

    expect(outcome.game.tableau[0]).toHaveLength(2);
    expect(outcome.selection).toBeNull();
    expect(outcome.focus).toBe("t0");
  });

  test("clicking the selected card again clears the selection", () => {
    const outcome = activate(start, { pile: "waste", index: 0 }, "waste", 0);

    expect(outcome.selection).toBeNull();
    expect(outcome.game).toBe(start);
  });

  test("an invalid destination selects the clicked card instead", () => {
    const outcome = activate(start, { pile: "t0", index: 0 }, "waste", 0);

    expect(outcome.game).toBe(start);
    expect(outcome.selection).toEqual({ pile: "waste", index: 0 });
  });
});

describe("isPicked and overlap", () => {
  test("marks the picked card and those above it", () => {
    const pick = { pile: "t2" as const, index: 3 };

    expect(isPicked(pick, "t2", 4)).toBe(true);
    expect(isPicked(pick, "t2", 2)).toBe(false);
    expect(isPicked(pick, "t1", 4)).toBe(false);
    expect(isPicked(null, "t2", 4)).toBe(false);
  });

  test("measures the shared area of two boxes", () => {
    const a = { left: 0, top: 0, right: 10, bottom: 10 };

    expect(overlap(a, { left: 5, top: 5, right: 20, bottom: 20 })).toBe(25);
    expect(overlap(a, { left: 20, top: 20, right: 30, bottom: 30 })).toBe(0);
  });
});

describe("cascadeOrder", () => {
  test("goes from King to Ace across the four foundations", () => {
    const full = {
      ...game(),
      foundations: SUITS.map((suit) =>
        Array.from({ length: 13 }, (_, i) => makeCard(suit, (i + 1) as Rank, true)),
      ),
    };

    const order = cascadeOrder(full);

    expect(order).toHaveLength(52);
    expect(order.slice(0, 4).map((e) => [e.card.rank, e.foundation])).toEqual([
      [13, 0],
      [13, 1],
      [13, 2],
      [13, 3],
    ]);
    expect(order[51].card.rank).toBe(1);
  });
});
