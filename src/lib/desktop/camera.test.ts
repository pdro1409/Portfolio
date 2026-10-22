import { describe, expect, test } from "vitest";
import { cameraAt, toCss, type Transform } from "./camera";

// Monitor de 400x300 com o centro em (500, 350), numa janela de 1600x900.
const screen = { x: 300, y: 200, w: 400, h: 300 };
const viewport = { w: 1600, h: 900 };
const cover = 0.97;

const apply = (t: Transform, p: { x: number; y: number }) => ({ x: t.x + t.scale * p.x, y: t.y + t.scale * p.y });

describe("câmera entre a vista de fora e a de dentro", () => {
  test("de fora, o PC fica parado e o desktop encolhe para dentro da tela", () => {
    const { stage, desk } = cameraAt(0, screen, viewport, cover);
    expect(stage).toEqual({ x: 0, y: 0, scale: 1 });
    // O centro do desktop cai no centro da tela do monitor.
    const center = apply(desk, { x: 800, y: 450 });
    expect(center.x).toBeCloseTo(500);
    expect(center.y).toBeCloseTo(350);
    // E cabe dentro dela (com a folga do vidro).
    expect(desk.scale * viewport.w).toBeCloseTo(screen.w * cover);
    expect(desk.scale * viewport.h).toBeLessThanOrEqual(screen.h);
  });

  test("de dentro, o desktop ocupa a janela sem transformação", () => {
    const { desk } = cameraAt(1, screen, viewport, cover);
    expect(desk.x).toBeCloseTo(0);
    expect(desk.y).toBeCloseTo(0);
    expect(desk.scale).toBeCloseTo(1);
  });

  test("de dentro, a tela do PC cobre a janela inteira", () => {
    const { stage } = cameraAt(1, screen, viewport, cover);
    const topLeft = apply(stage, { x: screen.x, y: screen.y });
    const bottomRight = apply(stage, { x: screen.x + screen.w, y: screen.y + screen.h });
    expect(topLeft.x).toBeLessThanOrEqual(0);
    expect(topLeft.y).toBeLessThanOrEqual(0);
    expect(bottomRight.x).toBeGreaterThanOrEqual(viewport.w);
    expect(bottomRight.y).toBeGreaterThanOrEqual(viewport.h);
  });

  test("no meio do caminho, o desktop continua grudado na tela do monitor", () => {
    for (const t of [0.25, 0.5, 0.8]) {
      const { stage, desk } = cameraAt(t, screen, viewport, cover);
      const screenCenter = apply(stage, { x: 500, y: 350 });
      const deskCenter = apply(desk, { x: 800, y: 450 });
      expect(deskCenter.x).toBeCloseTo(screenCenter.x);
      expect(deskCenter.y).toBeCloseTo(screenCenter.y);
      // A proporção entre os dois não muda: os dois andam como uma coisa só.
      expect(desk.scale / stage.scale).toBeCloseTo(cameraAt(0, screen, viewport, cover).desk.scale);
    }
  });

  test("vira um transform de CSS com origem no canto", () => {
    expect(toCss({ x: 10, y: -5, scale: 2 })).toBe("translate(10px, -5px) scale(2)");
  });
});
