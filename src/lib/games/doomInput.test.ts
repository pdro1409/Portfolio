import { describe, expect, test } from "vitest";
import { SPEED_KEY } from "./doom";
import {
  INITIAL_INPUT,
  MOUSE_EVENTS,
  escapeSeenRecently,
  mouseVerdict,
  planKey,
  type InputState,
  type KeyEmit,
} from "./doomInput";

const W = { key: "w", code: "KeyW", keyCode: 87 };
const S = { key: "s", code: "KeyS", keyCode: 83 };
const speedDown: KeyEmit = { type: "keydown", key: SPEED_KEY, repeat: false };
const speedUp: KeyEmit = { type: "keyup", key: SPEED_KEY, repeat: false };
const walking: InputState = { walking: true, cheat: "" };

describe("planKey — arrows", () => {
  test("ArrowUp is swallowed and replaced by W, then the run key is held again", () => {
    const plan = planKey(INITIAL_INPUT, "keydown", { code: "ArrowUp" });
    expect(plan.swallow).toBe(true);
    expect(plan.now).toEqual([{ type: "keydown", key: W, repeat: false }, speedDown]);
    expect(plan.later).toEqual([]);
  });

  test("releasing ArrowDown releases S and does not touch the run key", () => {
    const plan = planKey(INITIAL_INPUT, "keyup", { code: "ArrowDown" });
    expect(plan.swallow).toBe(true);
    expect(plan.now).toEqual([{ type: "keyup", key: S, repeat: false }]);
  });

  test("auto-repeat of an arrow is forwarded as repeat and does not re-press run", () => {
    const plan = planKey(INITIAL_INPUT, "keydown", { code: "ArrowUp", repeat: true });
    expect(plan.now).toEqual([{ type: "keydown", key: W, repeat: true }]);
  });
});

describe("planKey — always run", () => {
  test("a native movement key passes through and run is re-pressed after it", () => {
    for (const code of ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowLeft", "ArrowRight"]) {
      const plan = planKey(INITIAL_INPUT, "keydown", { code });
      expect(plan.swallow).toBe(false);
      expect(plan.now).toEqual([]);
      expect(plan.later).toEqual([speedDown]);
    }
  });

  test("key repeats and key releases do not re-press run", () => {
    expect(planKey(INITIAL_INPUT, "keydown", { code: "KeyW", repeat: true }).later).toEqual([]);
    expect(planKey(INITIAL_INPUT, "keyup", { code: "KeyW" }).later).toEqual([]);
  });

  test("holding Shift walks: it releases the run key and lets Shift itself through", () => {
    const plan = planKey(INITIAL_INPUT, "keydown", { code: "ShiftLeft", shiftKey: true });
    expect(plan.swallow).toBe(false);
    expect(plan.now).toEqual([speedUp]);
    expect(plan.state).toEqual(walking);
  });

  test("letting go of Shift runs again", () => {
    const plan = planKey(walking, "keyup", { code: "ShiftRight", shiftKey: false });
    expect(plan.now).toEqual([speedDown]);
    expect(plan.state).toEqual(INITIAL_INPUT);
  });

  test("Shift auto-repeat changes nothing", () => {
    const plan = planKey(walking, "keydown", { code: "ShiftLeft", shiftKey: true, repeat: true });
    expect(plan.now).toEqual([]);
    expect(plan.state).toBe(walking);
  });

  test("moving while walking does not re-press run", () => {
    const plan = planKey(walking, "keydown", { code: "KeyW", shiftKey: true });
    expect(plan.now).toEqual([]);
    expect(plan.later).toEqual([]);
  });

  test("resyncs a Shift released outside the game from the event's shiftKey", () => {
    const plan = planKey(walking, "keydown", { code: "KeyW", shiftKey: false });
    expect(plan.state).toEqual(INITIAL_INPUT);
    expect([...plan.now, ...plan.later]).toEqual([speedDown]);
  });

  test("resyncs a Shift pressed outside the game", () => {
    const plan = planKey(INITIAL_INPUT, "keydown", { code: "KeyD", shiftKey: true });
    expect(plan.state).toEqual(walking);
    expect(plan.now).toEqual([speedUp]);
    expect(plan.later).toEqual([]);
  });

  test("never mutates the state it was given", () => {
    const state: InputState = Object.freeze({ walking: false, cheat: "id" });
    planKey(state, "keydown", { code: "ShiftLeft", shiftKey: true });
    planKey(state, "keydown", { code: "KeyD" });
    expect(state).toEqual({ walking: false, cheat: "id" });
  });
});

/** Digita uma sequência como o jogador e junta tudo que a página injetaria. */
function typeWord(word: string, start: InputState = INITIAL_INPUT) {
  let state = start;
  const injected: KeyEmit[] = [];
  for (const char of word) {
    const code = /\d/.test(char) ? `Digit${char}` : `Key${char.toUpperCase()}`;
    const plan = planKey(state, "keydown", { code });
    injected.push(...plan.now, ...plan.later);
    state = planKey(plan.state, "keyup", { code }).state;
  }
  return { state, injected };
}

describe("planKey — cheat codes", () => {
  // Qualquer tecla errada zera o cheat no Doom, inclusive o "correr" que a página injeta.
  test.each(["iddqd", "idkfa", "idfa", "idspispopd", "idclip", "idchoppers", "idbeholds", "idbeholda", "idclev13", "idmus21", "idmypos"])(
    "typing %s injects nothing between its letters",
    (cheat) => {
      expect(typeWord(cheat).injected).toEqual([]);
    },
  );

  test("after the cheat, moving presses run again", () => {
    const { state } = typeWord("iddqd");
    expect(planKey(state, "keydown", { code: "KeyW" }).later).toEqual([speedDown]);
  });

  test("a stray I before moving does not block running", () => {
    const { state } = typeWord("i");
    expect(planKey(state, "keydown", { code: "KeyW" }).later).toEqual([speedDown]);
  });

  test("a non-letter key interrupts the cheat, just like in the engine", () => {
    const { state } = typeWord("id");
    const afterArrow = planKey(state, "keydown", { code: "ArrowLeft" });
    expect(afterArrow.state.cheat).toBe("");
    expect(afterArrow.later).toEqual([speedDown]);
  });
});

describe("planKey — everything else", () => {
  test("physical Ctrl is swallowed: it is the hidden run key and fires nothing", () => {
    for (const code of ["ControlLeft", "ControlRight"]) {
      const plan = planKey(INITIAL_INPUT, "keydown", { code });
      expect(plan.swallow).toBe(true);
      expect(plan.now).toEqual([]);
      expect(plan.later).toEqual([]);
    }
  });

  test("cheat letters, digits, Space, F, Tab and Esc go to the engine untouched", () => {
    for (const code of ["KeyI", "KeyQ", "KeyK", "KeyF", "KeyP", "Digit3", "Space", "Tab", "Escape"]) {
      const plan = planKey(INITIAL_INPUT, "keydown", { code });
      expect(plan.swallow).toBe(false);
      expect(plan.now).toEqual([]);
      expect(plan.later).toEqual([]);
    }
  });
});

describe("mouseVerdict", () => {
  test("with the pointer captured every mouse event reaches the engine", () => {
    for (const type of MOUSE_EVENTS) expect(mouseVerdict(type, true)).toBe("pass");
  });

  test("a press on the free cursor captures it instead of firing", () => {
    expect(mouseVerdict("mousedown", false)).toBe("capture");
  });

  test("a free cursor neither turns the player nor changes weapons", () => {
    for (const type of ["mousemove", "mouseenter", "mouseleave", "wheel", "touchstart", "touchmove"]) {
      expect(mouseVerdict(type, false)).toBe("block");
    }
  });

  test("button releases always pass so a shot never sticks after Esc frees the cursor", () => {
    expect(mouseVerdict("mouseup", false)).toBe("pass");
  });

  test("listens to every event it has a rule for", () => {
    for (const type of ["mousedown", "mouseup", "mousemove", "wheel", "mouseenter", "mouseleave"]) {
      expect(MOUSE_EVENTS).toContain(type);
    }
  });
});

describe("escapeSeenRecently", () => {
  test("an Esc that reached the page just before the cursor was freed counts", () => {
    expect(escapeSeenRecently(1000, 1100)).toBe(true);
  });

  test("no Esc, or an old one, means the browser kept it (Chrome) and the menu key must be sent", () => {
    expect(escapeSeenRecently(null, 1100)).toBe(false);
    expect(escapeSeenRecently(1000, 5000)).toBe(false);
  });
});
