import { describe, expect, test } from "vitest";
import {
  PALETTE,
  PAINT_LABELS,
  TOOL_ORDER,
  HISTORY_LIMIT,
  TOOL_SIZES,
  defaultSizes,
  drawingFileName,
  floodFill,
  hexToRgba,
  isSizedTool,
  normalizeRect,
  pixelAt,
  pushBounded,
  rgbaToHex,
  type PixelBuffer,
} from "./paint";

/** Imagem de teste: cada linha da string é uma linha de pixels, "." branco e "#" preto. */
function bufferFrom(rows: string[]): PixelBuffer {
  const height = rows.length;
  const width = rows[0].length;
  const data = new Uint8ClampedArray(width * height * 4);
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const value = ch === "#" ? 0 : 255;
      data.set([value, value, value, 255], (y * width + x) * 4);
    }),
  );
  return { width, height, data };
}

/** Desenha o buffer de volta como string: "#" preto, "." branco, "r" vermelho. */
function render(buffer: PixelBuffer): string[] {
  return Array.from({ length: buffer.height }, (_, y) =>
    Array.from({ length: buffer.width }, (_, x) => {
      const hex = pixelAt(buffer, x, y);
      if (hex === "#000000") return "#";
      if (hex === "#ffffff") return ".";
      if (hex === "#ff0000") return "r";
      return "?";
    }).join(""),
  );
}

const RED = hexToRgba("#ff0000");

describe("PALETTE", () => {
  test("has the 28 classic XP colors, two rows of 14", () => {
    expect(PALETTE).toHaveLength(28);
  });

  test("every color is a 6-digit lowercase hex", () => {
    PALETTE.forEach((c) => expect(c).toMatch(/^#[0-9a-f]{6}$/));
  });

  test("starts with black on the top row and white on the bottom row", () => {
    expect(PALETTE[0]).toBe("#000000");
    expect(PALETTE[14]).toBe("#ffffff");
  });
});

describe("hexToRgba / rgbaToHex", () => {
  test("parses a hex color into opaque rgba", () => {
    expect(hexToRgba("#ff8000")).toEqual([255, 128, 0, 255]);
  });

  test("accepts uppercase hex", () => {
    expect(hexToRgba("#00FF7F")).toEqual([0, 255, 127, 255]);
  });

  test("rejects invalid input", () => {
    expect(() => hexToRgba("red")).toThrow();
    expect(() => hexToRgba("#fff")).toThrow();
  });

  test("formats rgb back to lowercase hex", () => {
    expect(rgbaToHex(255, 128, 0)).toBe("#ff8000");
    expect(rgbaToHex(0, 0, 0)).toBe("#000000");
  });
});

describe("pixelAt", () => {
  test("reads the color of a pixel as hex", () => {
    const buffer = bufferFrom([".#"]);
    expect(pixelAt(buffer, 0, 0)).toBe("#ffffff");
    expect(pixelAt(buffer, 1, 0)).toBe("#000000");
  });

  test("returns null outside the image", () => {
    const buffer = bufferFrom(["."]);
    expect(pixelAt(buffer, -1, 0)).toBeNull();
    expect(pixelAt(buffer, 0, 1)).toBeNull();
  });
});

describe("floodFill", () => {
  test("fills the whole connected region of the clicked color", () => {
    const buffer = bufferFrom([
      "..#..",
      "..#..",
      "..#..",
    ]);

    const changed = floodFill(buffer, 0, 0, RED);

    expect(changed).toBe(true);
    expect(render(buffer)).toEqual([
      "rr#..",
      "rr#..",
      "rr#..",
    ]);
  });

  test("follows the region around corners (concave shapes)", () => {
    const buffer = bufferFrom([
      ".....",
      ".###.",
      ".#.#.",
      ".#...",
    ]);

    floodFill(buffer, 0, 0, RED);

    expect(render(buffer)).toEqual([
      "rrrrr",
      "r###r",
      "r#r#r",
      "r#rrr",
    ]);
  });

  test("does not leak through diagonal gaps (4-connectivity)", () => {
    const buffer = bufferFrom([
      ".#",
      "#.",
    ]);

    floodFill(buffer, 0, 0, RED);

    expect(render(buffer)).toEqual(["r#", "#."]);
  });

  test("returns false and leaves the image alone when the color is the same", () => {
    const buffer = bufferFrom(["##"]);
    const before = buffer.data.slice();

    expect(floodFill(buffer, 0, 0, hexToRgba("#000000"))).toBe(false);
    expect(buffer.data).toEqual(before);
  });

  test("returns false when the seed is outside the image", () => {
    const buffer = bufferFrom([".."]);
    expect(floodFill(buffer, 5, 0, RED)).toBe(false);
    expect(floodFill(buffer, 0, -1, RED)).toBe(false);
  });

  test("tolerance absorbs anti-aliased neighbours", () => {
    const buffer = bufferFrom(["..."]);
    buffer.data.set([240, 240, 240, 255], 4);

    floodFill(buffer, 0, 0, RED, 32);

    expect(render(buffer)).toEqual(["rrr"]);
  });

  test("without tolerance a slightly different pixel is a wall", () => {
    const buffer = bufferFrom(["..."]);
    buffer.data.set([240, 240, 240, 255], 4);

    floodFill(buffer, 0, 0, RED);

    expect(render(buffer)).toEqual(["r?."]);
  });

  test("terminates when the fill color is within tolerance of the target", () => {
    const buffer = bufferFrom(["...", "..."]);

    floodFill(buffer, 1, 1, [250, 250, 250, 255], 32);

    expect(pixelAt(buffer, 0, 0)).toBe("#fafafa");
    expect(pixelAt(buffer, 2, 1)).toBe("#fafafa");
  });
});

describe("pushBounded", () => {
  test("appends without mutating the original list", () => {
    const list = [1, 2];
    const next = pushBounded(list, 3, 5);

    expect(next).toEqual([1, 2, 3]);
    expect(list).toEqual([1, 2]);
  });

  test("drops the oldest items past the limit", () => {
    expect(pushBounded([1, 2, 3], 4, 3)).toEqual([2, 3, 4]);
  });

  test("keeps a sane default history limit", () => {
    expect(HISTORY_LIMIT).toBe(20);
  });
});

describe("normalizeRect", () => {
  test("works whichever corner the drag started from", () => {
    expect(normalizeRect({ x: 10, y: 20 }, { x: 4, y: 5 })).toEqual({
      x: 4,
      y: 5,
      w: 6,
      h: 15,
    });
    expect(normalizeRect({ x: 1, y: 1 }, { x: 3, y: 4 })).toEqual({
      x: 1,
      y: 1,
      w: 2,
      h: 3,
    });
  });
});

describe("tool sizes", () => {
  test("brush offers the three XP sizes", () => {
    expect(TOOL_SIZES.brush).toEqual([2, 5, 9]);
  });

  test("pencil is always 1px", () => {
    expect(TOOL_SIZES.pencil).toEqual([1]);
  });

  test("defaults pick a size each tool actually offers", () => {
    const sizes = defaultSizes();
    (Object.keys(sizes) as (keyof typeof sizes)[]).forEach((tool) =>
      expect(TOOL_SIZES[tool]).toContain(sizes[tool]),
    );
  });

  test("only tools with sizes are sized tools", () => {
    expect(isSizedTool("brush")).toBe(true);
    expect(isSizedTool("fill")).toBe(false);
    expect(isSizedTool("picker")).toBe(false);
  });
});

describe("drawingFileName", () => {
  test("is localized", () => {
    expect(drawingFileName("pt")).toBe("meu-desenho.png");
    expect(drawingFileName("en")).toBe("my-drawing.png");
  });
});

describe("TOOL_ORDER", () => {
  test("lists every tool exactly once", () => {
    expect([...TOOL_ORDER].sort()).toEqual(Object.keys(TOOL_SIZES).sort());
  });
});

describe("PAINT_LABELS", () => {
  test("pt and en carry the same keys", () => {
    expect(Object.keys(PAINT_LABELS.pt).sort()).toEqual(Object.keys(PAINT_LABELS.en).sort());
  });

  test("every tool has a non-empty name in both languages", () => {
    TOOL_ORDER.forEach((tool) => {
      expect(PAINT_LABELS.pt.toolNames[tool]).toBeTruthy();
      expect(PAINT_LABELS.en.toolNames[tool]).toBeTruthy();
    });
  });

  test("menus are localized", () => {
    expect(PAINT_LABELS.pt.file).toBe("Arquivo");
    expect(PAINT_LABELS.en.file).toBe("File");
  });
});
