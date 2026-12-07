import { describe, expect, it } from "vitest";
import { getPageMeta } from "./pageMeta";
import { DEFAULT_LOCALE, LOCALES, PAGE_PATHS } from "./routes";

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

  it("serve o inglês sem prefixo e o português em /pt/", () => {
    expect(DEFAULT_LOCALE).toBe("en");
    expect(LOCALES).toEqual(["en", "pt"]);
    expect(PAGE_PATHS).toEqual({
      home: { en: "/", pt: "/pt/" },
      xp: { en: "/xp/", pt: "/pt/xp/" },
    });
  });
});
