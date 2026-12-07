import { describe, expect, it } from "vitest";
import { isInViewport, shouldEnableReveal } from "./reveal";

describe("shouldEnableReveal", () => {
  it("liga só com IntersectionObserver e sem reduce-motion", () => {
    expect(shouldEnableReveal({ reducedMotion: false, hasObserver: true })).toBe(true);
  });

  it("não liga com prefers-reduced-motion: reduce", () => {
    expect(shouldEnableReveal({ reducedMotion: true, hasObserver: true })).toBe(false);
  });

  it("não liga sem IntersectionObserver", () => {
    expect(shouldEnableReveal({ reducedMotion: false, hasObserver: false })).toBe(false);
    expect(shouldEnableReveal({ reducedMotion: true, hasObserver: false })).toBe(false);
  });
});

describe("isInViewport", () => {
  it("elemento cortando a área visível conta como visível", () => {
    expect(isInViewport({ top: 100, bottom: 300 }, 800)).toBe(true);
    expect(isInViewport({ top: -100, bottom: 50 }, 800)).toBe(true);
    expect(isInViewport({ top: 700, bottom: 1200 }, 800)).toBe(true);
  });

  it("elemento abaixo ou acima da tela não conta", () => {
    expect(isInViewport({ top: 900, bottom: 1200 }, 800)).toBe(false);
    expect(isInViewport({ top: 800, bottom: 1000 }, 800)).toBe(false);
    expect(isInViewport({ top: -300, bottom: 0 }, 800)).toBe(false);
  });
});
