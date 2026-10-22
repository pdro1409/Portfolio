import { describe, expect, test } from "vitest";
import {
  FOUNDATION_IDS,
  RECYCLE_PENALTY,
  TABLEAU_IDS,
  autoMove,
  canMove,
  canPickUp,
  canUndo,
  deal,
  draw,
  findCard,
  foundationTarget,
  isPileId,
  isRed,
  isWon,
  makeCard,
  move,
  pileCards,
  undo,
  type Card,
  type Game,
  type Pile,
  type Rank,
  type Suit,
} from "./solitaire";

/** Gerador determinístico (mulberry32) para o embaralhamento ser repetível. */
const seeded = (seed: number) => {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const SUITS: Record<string, Suit> = { S: "spades", H: "hearts", D: "diamonds", C: "clubs" };
const RANKS: Record<string, Rank> = { A: 1, J: 11, Q: 12, K: 13 };

/** "10H" vira o 10 de copas; facilita montar cenários legíveis. */
const parse = (code: string): [Suit, Rank] => {
  const suit = SUITS[code.slice(-1)];
  const raw = code.slice(0, -1);
  const rank = (RANKS[raw] ?? Number(raw)) as Rank;
  return [suit, rank];
};

const up = (code: string): Card => makeCard(...parse(code), true);
const down = (code: string): Card => makeCard(...parse(code), false);

const fullSuit = (suit: Suit): Pile =>
  Array.from({ length: 13 }, (_, i) => makeCard(suit, (i + 1) as Rank, true));

type Setup = Partial<Omit<Game, "tableau" | "foundations">> & {
  tableau?: Pile[];
  foundations?: Pile[];
};

/** Mesa vazia com só o que o teste precisa; as pilhas que faltam ficam vazias. */
const setup = ({ tableau = [], foundations = [], ...rest }: Setup = {}): Game => ({
  stock: [],
  waste: [],
  drawMode: 3,
  score: 0,
  recycles: 0,
  history: [],
  ...rest,
  tableau: TABLEAU_IDS.map((_, i) => tableau[i] ?? []),
  foundations: FOUNDATION_IDS.map((_, i) => foundations[i] ?? []),
});

const ids = (pile: Pile) => pile.map((c) => c.id);

/** Congela tudo, para qualquer mutação explodir em modo estrito. */
const deepFreeze = <T>(value: T): T => {
  if (value && typeof value === "object") {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
};

describe("deal", () => {
  test("lays out seven tableau piles with only the last card face up", () => {
    const game = deal(3, seeded(1));

    game.tableau.forEach((pile, i) => {
      expect(pile).toHaveLength(i + 1);
      expect(pile.slice(0, -1).every((c) => !c.faceUp)).toBe(true);
      expect(pile[pile.length - 1].faceUp).toBe(true);
    });
  });

  test("puts the other 24 cards face down in the stock and starts clean", () => {
    const game = deal(3, seeded(1));

    expect(game.stock).toHaveLength(24);
    expect(game.stock.every((c) => !c.faceUp)).toBe(true);
    expect(game.waste).toHaveLength(0);
    expect(game.foundations.every((f) => f.length === 0)).toBe(true);
    expect(game.score).toBe(0);
    expect(game.recycles).toBe(0);
    expect(canUndo(game)).toBe(false);
  });

  test("uses all 52 distinct cards, 13 of each suit", () => {
    const game = deal(3, seeded(2));
    const all = [...game.stock, ...game.tableau.flat()];

    expect(new Set(ids(all)).size).toBe(52);
    for (const suit of Object.values(SUITS)) {
      expect(all.filter((c) => c.suit === suit)).toHaveLength(13);
    }
  });

  test("is deterministic for the same random source and varies between seeds", () => {
    expect(deal(3, seeded(5))).toEqual(deal(3, seeded(5)));
    expect(ids(deal(3, seeded(5)).stock)).not.toEqual(ids(deal(3, seeded(6)).stock));
  });

  test("defaults to Draw Three like XP and accepts Draw One", () => {
    expect(deal(undefined, seeded(1)).drawMode).toBe(3);
    expect(deal(1, seeded(1)).drawMode).toBe(1);
  });
});

describe("draw", () => {
  test("Draw One turns a single card face up onto the waste", () => {
    const game = setup({ drawMode: 1, stock: [down("2C"), down("3C"), down("4C")] });

    const next = draw(game);

    expect(ids(next.stock)).toEqual(ids([down("2C"), down("3C")]));
    expect(ids(next.waste)).toEqual([up("4C").id]);
    expect(next.waste[0].faceUp).toBe(true);
  });

  test("Draw Three turns three cards, the third one drawn ending on top", () => {
    const game = setup({ stock: [down("AC"), down("2C"), down("3C"), down("4C")] });

    const next = draw(game);

    expect(ids(next.stock)).toEqual([up("AC").id]);
    expect(ids(next.waste)).toEqual(ids([up("4C"), up("3C"), up("2C")]));
    expect(next.waste.every((c) => c.faceUp)).toBe(true);
  });

  test("Draw Three with fewer than three cards draws what is left", () => {
    const game = setup({ stock: [down("AC"), down("2C")] });

    const next = draw(game);

    expect(next.stock).toHaveLength(0);
    expect(ids(next.waste)).toEqual(ids([up("2C"), up("AC")]));
  });

  test("recycles the waste face down into the stock in the original order", () => {
    const start = setup({ drawMode: 1, stock: [down("AC"), down("2C"), down("3C")] });
    const drained = draw(draw(draw(start)));

    const recycled = draw(drained);

    expect(recycled.waste).toHaveLength(0);
    expect(ids(recycled.stock)).toEqual(ids(start.stock));
    expect(recycled.stock.every((c) => !c.faceUp)).toBe(true);
    expect(recycled.recycles).toBe(1);
  });

  test("charges -100 per recycle in Draw One, never below zero", () => {
    const game = setup({ drawMode: 1, score: 150, waste: [up("AC")] });

    const once = draw(game);
    const twice = draw(draw(once));

    expect(RECYCLE_PENALTY[1]).toEqual({ free: 0, points: 100 });
    expect(once.score).toBe(50);
    expect(twice.score).toBe(0);
  });

  test("lets Draw Three go through the deck three times before charging -20", () => {
    const pass = (g: Game) => draw(draw(g));
    const game = setup({ drawMode: 3, score: 100, waste: [up("AC")] });

    const second = pass(game);
    const third = pass(second);
    const fourth = pass(third);

    expect(second.score).toBe(100);
    expect(third.score).toBe(100);
    expect(fourth.score).toBe(80);
    expect(fourth.recycles).toBe(3);
  });

  test("does nothing when both stock and waste are empty", () => {
    const game = setup();

    expect(draw(game)).toBe(game);
  });
});

describe("moves to the tableau", () => {
  test("builds down in alternating colours from the waste for +5", () => {
    const game = setup({ waste: [up("6H")], tableau: [[up("7S")]] });

    expect(canMove(game, "waste", 0, "t0")).toBe(true);
    const next = move(game, "waste", 0, "t0");

    expect(ids(next.tableau[0])).toEqual(ids([up("7S"), up("6H")]));
    expect(next.waste).toHaveLength(0);
    expect(next.score).toBe(5);
  });

  test("rejects the same colour or the wrong rank", () => {
    const sameColour = setup({ waste: [up("6C")], tableau: [[up("7S")]] });
    const wrongRank = setup({ waste: [up("5H")], tableau: [[up("7S")]] });

    expect(canMove(sameColour, "waste", 0, "t0")).toBe(false);
    expect(canMove(wrongRank, "waste", 0, "t0")).toBe(false);
    expect(move(sameColour, "waste", 0, "t0")).toBe(sameColour);
  });

  test("only accepts a King on an empty pile", () => {
    const king = setup({ waste: [up("KD")] });
    const queen = setup({ waste: [up("QD")] });

    expect(canMove(king, "waste", 0, "t3")).toBe(true);
    expect(canMove(queen, "waste", 0, "t3")).toBe(false);
  });

  test("rejects building on a face-down card", () => {
    const game = setup({ waste: [up("6H")], tableau: [[down("7S")]] });

    expect(canMove(game, "waste", 0, "t0")).toBe(false);
  });

  test("moves a face-up sequence and flips the newly exposed card for +5", () => {
    const game = setup({
      tableau: [[down("2D"), up("9S"), up("8H"), up("7C")], [up("10H")]],
    });

    const next = move(game, "t0", 1, "t1");

    expect(ids(next.tableau[1])).toEqual(ids([up("10H"), up("9S"), up("8H"), up("7C")]));
    expect(next.tableau[0]).toEqual([up("2D")]);
    expect(next.score).toBe(5);
  });

  test("moving between tableau piles without a flip scores nothing", () => {
    const game = setup({ tableau: [[up("9S")], [up("10H")]] });

    expect(move(game, "t0", 0, "t1").score).toBe(0);
  });

  test("cannot pick up a face-down card or a broken sequence", () => {
    const faceDown = setup({ tableau: [[down("9S"), up("8H")], [up("10H")]] });
    const broken = setup({ tableau: [[up("9S"), up("8S")], [up("10H")]] });

    expect(canPickUp(faceDown, "t0", 0)).toBe(false);
    expect(canMove(faceDown, "t0", 0, "t1")).toBe(false);
    expect(canPickUp(broken, "t0", 0)).toBe(false);
    expect(canMove(broken, "t0", 0, "t1")).toBe(false);
  });

  test("brings a card back from the foundation for -15, never below zero", () => {
    const rich = setup({ score: 40, foundations: [[up("AS"), up("2S")]], tableau: [[up("3H")]] });
    const poor = setup({ score: 5, foundations: [[up("AS"), up("2S")]], tableau: [[up("3H")]] });

    const next = move(rich, "f0", 1, "t0");

    expect(ids(next.foundations[0])).toEqual([up("AS").id]);
    expect(ids(next.tableau[0])).toEqual(ids([up("3H"), up("2S")]));
    expect(next.score).toBe(25);
    expect(move(poor, "f0", 1, "t0").score).toBe(0);
  });
});

describe("moves to the foundations", () => {
  test("starts a foundation with an Ace from the waste for +10", () => {
    const game = setup({ waste: [up("AH")] });

    const next = move(game, "waste", 0, "f2");

    expect(ids(next.foundations[2])).toEqual([up("AH").id]);
    expect(next.score).toBe(10);
  });

  test("builds up by suit and rejects other suits or skipped ranks", () => {
    const game = setup({ foundations: [[up("AH")]], waste: [up("2H")] });
    const otherSuit = setup({ foundations: [[up("AH")]], waste: [up("2D")] });
    const skipped = setup({ foundations: [[up("AH")]], waste: [up("3H")] });

    expect(canMove(game, "waste", 0, "f0")).toBe(true);
    expect(canMove(otherSuit, "waste", 0, "f0")).toBe(false);
    expect(canMove(skipped, "waste", 0, "f0")).toBe(false);
  });

  test("rejects anything but an Ace on an empty foundation", () => {
    const game = setup({ waste: [up("2H")] });

    expect(canMove(game, "waste", 0, "f0")).toBe(false);
  });

  test("tableau to foundation scores +10 and the flip +5", () => {
    const game = setup({ tableau: [[down("9C"), up("AS")]] });

    const next = move(game, "t0", 1, "f0");

    expect(ids(next.foundations[0])).toEqual([up("AS").id]);
    expect(next.tableau[0]).toEqual([up("9C")]);
    expect(next.score).toBe(15);
  });

  test("only single cards go to a foundation", () => {
    const game = setup({ foundations: [[up("AS")]], tableau: [[up("2S"), up("AH")]] });

    expect(canMove(game, "t0", 0, "f0")).toBe(false);
  });

  test("moving between foundations is not allowed", () => {
    const game = setup({ foundations: [[up("AS")]] });

    expect(canMove(game, "f0", 0, "f1")).toBe(false);
  });
});

describe("illegal sources and targets", () => {
  test("only the top waste card can be played", () => {
    const game = setup({ waste: [up("KS"), up("2C")] });

    expect(canPickUp(game, "waste", 0)).toBe(false);
    expect(canMove(game, "waste", 0, "t0")).toBe(false);
  });

  test("cards cannot be moved out of the stock nor onto the stock or waste", () => {
    const game = setup({ stock: [down("KS")], waste: [up("2C")], tableau: [[up("3D")]] });

    expect(canPickUp(game, "stock", 0)).toBe(false);
    expect(canMove(game, "stock", 0, "t1")).toBe(false);
    expect(canMove(game, "t0", 0, "waste")).toBe(false);
    expect(canMove(game, "t0", 0, "stock")).toBe(false);
  });

  test("moving onto the same pile or with an index out of range does nothing", () => {
    const game = setup({ tableau: [[up("KS")]] });

    expect(canMove(game, "t0", 0, "t0")).toBe(false);
    expect(canMove(game, "t0", 5, "t1")).toBe(false);
    expect(canMove(game, "t0", -1, "t1")).toBe(false);
    expect(move(game, "t0", 5, "t1")).toBe(game);
  });
});

describe("autoMove", () => {
  test("sends an Ace from the waste to the first empty foundation", () => {
    const game = setup({ waste: [up("AD")], foundations: [[up("AS")]] });

    const next = autoMove(game, up("AD").id);

    expect(ids(next.foundations[1])).toEqual([up("AD").id]);
    expect(next.score).toBe(10);
  });

  test("finds the foundation of the same suit for a tableau card", () => {
    const game = setup({
      foundations: [[up("AS")], [up("AH")]],
      tableau: [[down("5C"), up("2H")]],
    });

    const next = autoMove(game, up("2H").id);

    expect(ids(next.foundations[1])).toEqual(ids([up("AH"), up("2H")]));
    expect(next.tableau[0]).toEqual([up("5C")]);
    expect(next.score).toBe(15);
  });

  test("leaves the game alone when there is no foundation move", () => {
    const noTarget = setup({ waste: [up("5D")] });
    const buried = setup({ tableau: [[up("AS"), up("KH")]] });

    expect(autoMove(noTarget, up("5D").id)).toBe(noTarget);
    expect(autoMove(buried, up("AS").id)).toBe(buried);
    expect(autoMove(noTarget, "nope")).toBe(noTarget);
  });

  test("ignores cards that are already on a foundation", () => {
    const game = setup({ foundations: [[up("AS")]] });

    expect(autoMove(game, up("AS").id)).toBe(game);
  });
});

describe("findCard and pileCards", () => {
  test("locates a card by id", () => {
    const game = setup({ waste: [up("2C")], tableau: [[], [down("9D"), up("4S")]] });

    expect(findCard(game, up("4S").id)).toEqual({ pile: "t1", index: 1 });
    expect(findCard(game, up("2C").id)).toEqual({ pile: "waste", index: 0 });
    expect(findCard(game, "missing")).toBeNull();
    expect(pileCards(game, "t1")).toBe(game.tableau[1]);
  });
});

describe("foundationTarget", () => {
  test("names the foundation a card would go to, or null", () => {
    const game = setup({ foundations: [[up("AC")]], waste: [up("2C")], tableau: [[up("9D")]] });

    expect(foundationTarget(game, up("2C").id)).toBe("f0");
    expect(foundationTarget(game, up("9D").id)).toBeNull();
    expect(foundationTarget(game, up("AC").id)).toBeNull();
  });
});

describe("isPileId", () => {
  test("accepts only the known pile ids", () => {
    expect(["stock", "waste", "t0", "t6", "f3"].every(isPileId)).toBe(true);
    expect(["t7", "f4", "", "foundation"].some(isPileId)).toBe(false);
  });
});

describe("isWon", () => {
  test("is false for a fresh deal and true once every foundation is complete", () => {
    const suits = Object.values(SUITS);
    const won = setup({ foundations: suits.map(fullSuit) });

    expect(isWon(deal(3, seeded(3)))).toBe(false);
    expect(isWon(won)).toBe(true);
  });

  test("the last King played wins the game", () => {
    const [spades, ...others] = Object.values(SUITS).map(fullSuit);
    const game = setup({
      foundations: [spades.slice(0, 12), ...others],
      waste: [spades[12]],
    });

    expect(isWon(game)).toBe(false);
    expect(isWon(autoMove(game, spades[12].id))).toBe(true);
  });
});

describe("undo", () => {
  test("restores piles and score from before the last move", () => {
    const game = setup({ waste: [up("AH")], score: 20 });
    const moved = move(game, "waste", 0, "f0");

    expect(canUndo(moved)).toBe(true);
    const back = undo(moved);

    expect(back.waste).toEqual(game.waste);
    expect(back.foundations).toEqual(game.foundations);
    expect(back.score).toBe(20);
    expect(canUndo(back)).toBe(false);
  });

  test("restores the stock after a draw and a recycle", () => {
    const game = setup({ drawMode: 1, stock: [down("AC")], score: 200 });
    const drawn = draw(game);
    const recycled = draw(drawn);

    expect(undo(recycled)).toEqual(drawn);
    expect(undo(undo(recycled))).toEqual(game);
  });

  test("does nothing when there is no move to undo", () => {
    const game = setup();

    expect(undo(game)).toBe(game);
  });
});

describe("colours", () => {
  test("hearts and diamonds are red", () => {
    expect(isRed(up("AH"))).toBe(true);
    expect(isRed(up("AD"))).toBe(true);
    expect(isRed(up("AS"))).toBe(false);
    expect(isRed(up("AC"))).toBe(false);
  });
});

describe("immutability", () => {
  test("no operation mutates the game it receives", () => {
    const game = deepFreeze(
      setup({
        drawMode: 1,
        stock: [down("9H")],
        waste: [up("AH")],
        foundations: [[up("AS")]],
        tableau: [[down("4C"), up("KD")], [up("2S")]],
        score: 300,
      }),
    );
    const snapshot = JSON.stringify(game);

    const results = [
      draw(game),
      draw(draw(draw(game))),
      move(game, "t0", 1, "t2"),
      move(game, "f0", 0, "t1"),
      autoMove(game, up("AH").id),
      autoMove(game, up("2S").id),
      undo(move(game, "waste", 0, "f1")),
    ];

    expect(results).toHaveLength(7);
    expect(JSON.stringify(game)).toBe(snapshot);
  });

  test("the deal itself can be frozen and played", () => {
    const game = deepFreeze(deal(1, seeded(9)));

    expect(() => draw(game)).not.toThrow();
  });
});
