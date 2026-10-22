import { describe, expect, test } from "vitest";
import {
  cellAt,
  defaultLayout,
  intersects,
  isInside,
  moveInOrder,
  parseLayout,
  sortIcons,
  place,
  rectFromPoints,
  type Grid,
} from "./iconLayout";

const GRID: Grid = { cellW: 100, cellH: 100, originX: 10, originY: 10, cols: 5, rows: 4 };

describe("defaultLayout", () => {
  test("fills the first column top to bottom, then the next one", () => {
    const layout = defaultLayout(["a", "b", "c", "d", "e"], GRID);

    expect(layout).toEqual({
      a: { col: 0, row: 0 },
      b: { col: 0, row: 1 },
      c: { col: 0, row: 2 },
      d: { col: 0, row: 3 },
      e: { col: 1, row: 0 },
    });
  });
});

describe("cellAt", () => {
  test("snaps a point to the nearest cell", () => {
    expect(cellAt({ x: 240, y: 140 }, GRID)).toEqual({ col: 2, row: 1 });
  });

  test("keeps the cell inside the grid", () => {
    expect(cellAt({ x: -400, y: 9000 }, GRID)).toEqual({ col: 0, row: 3 });
  });
});

describe("place", () => {
  test("moves the icon to the dropped cell", () => {
    const layout = defaultLayout(["a", "b"], GRID);
    const next = place(layout, "a", { x: 330, y: 230 }, GRID);

    expect(next.a).toEqual({ col: 3, row: 2 });
    expect(next.b).toEqual(layout.b);
  });

  test("an occupied cell sends the icon to the nearest free one", () => {
    const layout = defaultLayout(["a", "b"], GRID);
    const next = place(layout, "b", { x: 10, y: 10 }, GRID);

    expect(next.b).not.toEqual(next.a);
    expect(Math.abs(next.b.col) + Math.abs(next.b.row)).toBe(1);
  });

  test("does not mutate the previous layout", () => {
    const layout = defaultLayout(["a"], GRID);
    const snapshot = JSON.stringify(layout);
    place(layout, "a", { x: 400, y: 300 }, GRID);

    expect(JSON.stringify(layout)).toBe(snapshot);
  });
});

describe("parseLayout", () => {
  test("accepts a saved layout and fills in icons it does not know", () => {
    const saved = JSON.stringify({ a: { col: 2, row: 1 } });
    const layout = parseLayout(saved, ["a", "b"], GRID);

    expect(layout.a).toEqual({ col: 2, row: 1 });
    expect(layout.b).toBeDefined();
    expect(layout.b).not.toEqual(layout.a);
  });

  test("ignores garbage, unknown ids and cells outside the grid", () => {
    expect(parseLayout("not json", ["a"], GRID)).toEqual(defaultLayout(["a"], GRID));
    expect(parseLayout(JSON.stringify({ zz: { col: 1, row: 1 } }), ["a"], GRID)).toEqual(
      defaultLayout(["a"], GRID),
    );
    expect(parseLayout(JSON.stringify({ a: { col: 99, row: -1 } }), ["a"], GRID)).toEqual(
      defaultLayout(["a"], GRID),
    );
  });

  test("null storage gives the default layout", () => {
    expect(parseLayout(null, ["a", "b"], GRID)).toEqual(defaultLayout(["a", "b"], GRID));
  });
});

describe("isInside", () => {
  test("tells whether a point is over a rectangle", () => {
    const rect = { x: 10, y: 10, w: 50, h: 50 };

    expect(isInside({ x: 30, y: 30 }, rect)).toBe(true);
    expect(isInside({ x: 70, y: 30 }, rect)).toBe(false);
  });
});

describe("sortIcons", () => {
  const icons = [
    { id: "doc", name: "Sobre mim.txt", kind: "document" as const },
    { id: "disk", name: "CRM", kind: "floppy" as const },
    { id: "pc", name: "Meu computador", kind: "system" as const },
    { id: "bin", name: "Lixeira", kind: "system" as const },
    { id: "dir", name: "Trajetória", kind: "folder" as const },
  ];

  test("by type puts system first, then folders, documents and floppies", () => {
    expect(sortIcons(icons, "type")).toEqual(["bin", "pc", "dir", "doc", "disk"]);
  });

  test("by name ignores accents and case", () => {
    expect(sortIcons(icons, "name")).toEqual(["disk", "bin", "pc", "doc", "dir"]);
  });
});

describe("moveInOrder", () => {
  test("dropping on the first cell moves the icon to the front", () => {
    expect(moveInOrder(["a", "b", "c"], "c", { col: 0, row: 0 }, GRID)).toEqual(["c", "a", "b"]);
  });

  test("dropping past the last icon sends it to the end", () => {
    expect(moveInOrder(["a", "b", "c"], "a", { col: 4, row: 3 }, GRID)).toEqual(["b", "c", "a"]);
  });

  test("the cell maps to a position column by column", () => {
    const order = ["a", "b", "c", "d", "e", "f"];
    expect(moveInOrder(order, "a", { col: 1, row: 0 }, GRID)).toEqual(["b", "c", "d", "e", "a", "f"]);
  });

  test("does not mutate the previous order", () => {
    const order = ["a", "b"];
    moveInOrder(order, "b", { col: 0, row: 0 }, GRID);
    expect(order).toEqual(["a", "b"]);
  });
});

describe("seleção por retângulo", () => {
  test("monta o retângulo de qualquer canto para qualquer canto", () => {
    expect(rectFromPoints({ x: 10, y: 20 }, { x: 50, y: 80 })).toEqual({ x: 10, y: 20, w: 40, h: 60 });
    expect(rectFromPoints({ x: 50, y: 80 }, { x: 10, y: 20 })).toEqual({ x: 10, y: 20, w: 40, h: 60 });
    expect(rectFromPoints({ x: 50, y: 20 }, { x: 10, y: 80 })).toEqual({ x: 10, y: 20, w: 40, h: 60 });
  });

  test("seleciona o ícone que o retângulo só encosta", () => {
    const icon = { x: 100, y: 100, w: 76, h: 60 };
    expect(intersects({ x: 0, y: 0, w: 110, h: 110 }, icon)).toBe(true);
    expect(intersects({ x: 170, y: 150, w: 50, h: 50 }, icon)).toBe(true);
  });

  test("ignora o ícone fora do retângulo", () => {
    const icon = { x: 100, y: 100, w: 76, h: 60 };
    expect(intersects({ x: 0, y: 0, w: 99, h: 300 }, icon)).toBe(false);
    expect(intersects({ x: 0, y: 161, w: 300, h: 20 }, icon)).toBe(false);
  });
});
