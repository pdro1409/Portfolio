import { describe, expect, it } from "vitest";
import { getPageMeta } from "./pageMeta";
import { LOCALES } from "./routes";

const PAGE_KINDS = ["home", "xp"] as const;

describe("getPageMeta", () => {
  for (const locale of LOCALES) {
    for (const kind of PAGE_KINDS) {
      it(`mantém título e descrição de ${kind}/${locale} no tamanho que o Google exibe`, () => {
        const meta = getPageMeta(locale, kind);

        expect(meta.title.length).toBeGreaterThanOrEqual(45);
        expect(meta.title.length).toBeLessThanOrEqual(60);
        expect(meta.description.length).toBeGreaterThanOrEqual(130);
        expect(meta.description.length).toBeLessThanOrEqual(160);
        expect(meta.ogAlt).not.toBe("");
      });
    }
  }

  it("dá ao desktop interativo um título diferente do portfólio em texto", () => {
    for (const locale of LOCALES) {
      expect(getPageMeta(locale, "xp").title).not.toBe(
        getPageMeta(locale, "home").title,
      );
    }
  });
});
