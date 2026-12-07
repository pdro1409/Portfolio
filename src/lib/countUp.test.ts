import { describe, expect, it } from "vitest";
import { formatMetric, frameValue } from "./countUp";

describe("formatMetric", () => {
  it("formata milhar por língua", () => {
    expect(formatMetric(23000, { prefix: "~" }, "en")).toBe("~23,000");
    expect(formatMetric(23000, { prefix: "~" }, "pt")).toBe("~23.000");
  });

  it("respeita casas decimais e sufixo", () => {
    expect(formatMetric(4.1, { suffix: "%", decimals: 1 }, "pt")).toBe("4,1%");
    expect(formatMetric(4.1, { suffix: "%", decimals: 1 }, "en")).toBe("4.1%");
  });

  it("aplica prefixo e sufixo", () => {
    expect(formatMetric(56, { prefix: "−", suffix: "%" }, "en")).toBe("−56%");
  });
});

describe("frameValue", () => {
  it("vai de 0 ao alvo", () => {
    expect(frameValue(100, 0)).toBe(0);
    expect(frameValue(100, 1)).toBe(100);
  });

  it("conta para baixo a partir de from", () => {
    expect(frameValue(4.1, 1, 20.8)).toBe(4.1);
    expect(frameValue(4.1, 0, 20.8)).toBe(20.8);
  });

  it("limita progress fora de 0..1", () => {
    expect(frameValue(100, 1.5)).toBe(100);
    expect(frameValue(100, -0.5)).toBe(0);
  });

  it("usa ease-out (passa da metade antes da metade do tempo)", () => {
    expect(frameValue(100, 0.5)).toBeGreaterThan(50);
    const down = frameValue(4.1, 0.5, 20.8);
    expect(down).toBeLessThan((20.8 + 4.1) / 2);
    expect(down).toBeGreaterThanOrEqual(4.1);
  });
});
