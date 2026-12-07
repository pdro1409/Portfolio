import { describe, expect, it } from "vitest";
import { shouldShowPtBanner } from "./langBanner";

describe("shouldShowPtBanner", () => {
  it("mostra na página EN quando a primeira língua do navegador é português", () => {
    expect(shouldShowPtBanner("en", ["pt-BR", "en"], false)).toBe(true);
    expect(shouldShowPtBanner("en", ["pt"], false)).toBe(true);
  });

  it("só a primeira língua conta", () => {
    expect(shouldShowPtBanner("en", ["en-US", "pt-BR"], false)).toBe(false);
  });

  it("não mostra depois de fechada", () => {
    expect(shouldShowPtBanner("en", ["pt-BR"], true)).toBe(false);
  });

  it("nunca mostra na página PT", () => {
    expect(shouldShowPtBanner("pt", ["pt-BR"], false)).toBe(false);
  });

  it("não mostra sem língua informada", () => {
    expect(shouldShowPtBanner("en", [], false)).toBe(false);
  });
});
