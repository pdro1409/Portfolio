import { describe, expect, test } from "vitest";
import {
  initialDesktop,
  windowsReducer,
  topWindow,
  clampToBounds,
  taskbarAction,
  MIN_WIDTH,
  MIN_HEIGHT,
  type DesktopState,
} from "./windows";

const BOUNDS = { x: 0, y: 20, w: 800, h: 580 };

const open = (state: DesktopState, id: string, x = 40, y = 60) =>
  windowsReducer(state, {
    type: "open",
    id,
    app: "notepad",
    rect: { x, y, w: 300, h: 200 },
  });

describe("open", () => {
  test("adds the window on top and focuses it", () => {
    const state = open(open(initialDesktop, "a"), "b");

    expect(state.windows.map((w) => w.id)).toEqual(["a", "b"]);
    expect(topWindow(state)?.id).toBe("b");
  });

  test("reopening an existing window focuses it instead of duplicating it", () => {
    const state = open(open(open(initialDesktop, "a"), "b"), "a");

    expect(state.windows).toHaveLength(2);
    expect(topWindow(state)?.id).toBe("a");
  });

  test("reopening a minimized window brings it back from the taskbar", () => {
    const minimized = windowsReducer(open(initialDesktop, "a"), {
      type: "minimize",
      id: "a",
    });
    const state = open(minimized, "a");

    expect(state.windows[0].minimized).toBe(false);
    expect(topWindow(state)?.id).toBe("a");
  });

  test("does not mutate the previous state", () => {
    const before = open(initialDesktop, "a");
    const snapshot = JSON.stringify(before);
    open(before, "b");

    expect(JSON.stringify(before)).toBe(snapshot);
  });
});

describe("close", () => {
  test("removes the window and hands focus to the next one on top", () => {
    const state = windowsReducer(open(open(initialDesktop, "a"), "b"), {
      type: "close",
      id: "b",
    });

    expect(state.windows.map((w) => w.id)).toEqual(["a"]);
    expect(topWindow(state)?.id).toBe("a");
  });

  test("closing the last window leaves an empty desktop", () => {
    const state = windowsReducer(open(initialDesktop, "a"), {
      type: "close",
      id: "a",
    });

    expect(state.windows).toEqual([]);
    expect(topWindow(state)).toBeUndefined();
  });
});

describe("focus", () => {
  test("brings a window behind to the front", () => {
    const state = windowsReducer(open(open(initialDesktop, "a"), "b"), {
      type: "focus",
      id: "a",
    });

    expect(topWindow(state)?.id).toBe("a");
  });

  test("ignores unknown ids", () => {
    const before = open(initialDesktop, "a");
    const state = windowsReducer(before, { type: "focus", id: "nope" });

    expect(state).toBe(before);
  });
});

describe("move and resize", () => {
  test("move sets the new position", () => {
    const state = windowsReducer(open(initialDesktop, "a"), {
      type: "move",
      id: "a",
      x: 120,
      y: 90,
    });

    expect(state.windows[0]).toMatchObject({ x: 120, y: 90 });
  });

  test("resize never goes below the minimum size", () => {
    const state = windowsReducer(open(initialDesktop, "a"), {
      type: "resize",
      id: "a",
      w: 10,
      h: 10,
    });

    expect(state.windows[0]).toMatchObject({ w: MIN_WIDTH, h: MIN_HEIGHT });
  });
});

describe("zoom", () => {
  test("zoom fills the bounds and a second zoom restores the old frame", () => {
    const opened = open(initialDesktop, "a", 40, 60);
    const zoomed = windowsReducer(opened, {
      type: "toggleZoom",
      id: "a",
      bounds: BOUNDS,
    });

    expect(zoomed.windows[0]).toMatchObject({ ...BOUNDS, zoomed: true });

    const restored = windowsReducer(zoomed, {
      type: "toggleZoom",
      id: "a",
      bounds: BOUNDS,
    });

    expect(restored.windows[0]).toMatchObject({
      x: 40,
      y: 60,
      w: 300,
      h: 200,
      zoomed: false,
    });
  });
});

describe("navigate", () => {
  test("changes what the window shows without moving or duplicating it", () => {
    const opened = windowsReducer(initialDesktop, {
      type: "open",
      id: "explorer",
      app: "explorer",
      payload: "disk",
      rect: { x: 40, y: 60, w: 300, h: 200 },
    });
    const state = windowsReducer(opened, {
      type: "navigate",
      id: "explorer",
      payload: "projects",
    });

    expect(state.windows).toHaveLength(1);
    expect(state.windows[0]).toMatchObject({ payload: "projects", x: 40, y: 60 });
  });
});

describe("minimize", () => {
  test("sends the window to the taskbar and focuses the next visible one", () => {
    const state = windowsReducer(open(open(initialDesktop, "a"), "b"), {
      type: "minimize",
      id: "b",
    });

    expect(state.windows.find((w) => w.id === "b")?.minimized).toBe(true);
    expect(topWindow(state)?.id).toBe("a");
  });

  test("with every window minimized nothing has focus", () => {
    const state = windowsReducer(open(initialDesktop, "a"), {
      type: "minimize",
      id: "a",
    });

    expect(topWindow(state)).toBeUndefined();
  });

  test("restore puts the window back on top", () => {
    const minimized = windowsReducer(open(open(initialDesktop, "a"), "b"), {
      type: "minimize",
      id: "a",
    });
    const state = windowsReducer(minimized, { type: "restore", id: "a" });

    expect(state.windows.find((w) => w.id === "a")?.minimized).toBe(false);
    expect(topWindow(state)?.id).toBe("a");
  });
});

describe("clampToBounds", () => {
  test("keeps the title bar inside the screen", () => {
    const rect = clampToBounds({ x: -500, y: -40, w: 300, h: 200 }, BOUNDS);

    // Sobra um pedaço da janela visível para ainda dar para arrastar.
    expect(rect.x).toBeGreaterThanOrEqual(BOUNDS.x - 300 + 48);
    expect(rect.y).toBe(BOUNDS.y);
  });

  test("does not let the window fall off the bottom or right", () => {
    const rect = clampToBounds({ x: 2000, y: 2000, w: 300, h: 200 }, BOUNDS);

    expect(rect.x).toBeLessThanOrEqual(BOUNDS.x + BOUNDS.w - 48);
    expect(rect.y).toBeLessThanOrEqual(BOUNDS.y + BOUNDS.h - 20);
  });

  test("leaves a window that is already inside untouched", () => {
    const inside = { x: 100, y: 100, w: 300, h: 200 };

    expect(clampToBounds(inside, BOUNDS)).toEqual(inside);
  });
});

describe("taskbarAction", () => {
  test("the front window's button minimizes it", () => {
    const state = open(open(initialDesktop, "a"), "b");

    expect(taskbarAction(state, "b")).toEqual({ type: "minimize", id: "b" });
  });

  test("a minimized window's button restores it", () => {
    const state = windowsReducer(open(initialDesktop, "a"), { type: "minimize", id: "a" });

    expect(taskbarAction(state, "a")).toEqual({ type: "restore", id: "a" });
  });

  test("a window behind is brought to the front", () => {
    const state = open(open(initialDesktop, "a"), "b");

    expect(taskbarAction(state, "a")).toEqual({ type: "focus", id: "a" });
  });
});
