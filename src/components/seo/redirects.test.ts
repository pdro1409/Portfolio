import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getUI } from "../xp/ui";
import { PAGE_PATHS } from "./routes";

type Redirect = { source: string; destination: string; permanent: boolean };

const vercel = JSON.parse(
  readFileSync(new URL("../../../vercel.json", import.meta.url), "utf8"),
) as { redirects?: Redirect[] };

describe("redirects do vercel.json", () => {
  it("manda os endereços antigos em /en para as páginas em inglês sem prefixo", () => {
    expect(vercel.redirects).toEqual([
      { source: "/en", destination: "/", permanent: true },
      { source: "/en/", destination: "/", permanent: true },
      { source: "/en/xp", destination: "/xp/", permanent: true },
      { source: "/en/xp/", destination: "/xp/", permanent: true },
    ]);
  });
});

describe("links de idioma do desktop interativo", () => {
  it("saem da tabela de rotas", () => {
    expect(getUI("en").otherLanguageHref).toBe(PAGE_PATHS.xp.pt);
    expect(getUI("pt").otherLanguageHref).toBe(PAGE_PATHS.xp.en);
    expect(getUI("en").simpleHref).toBe(PAGE_PATHS.home.en);
    expect(getUI("pt").simpleHref).toBe(PAGE_PATHS.home.pt);
  });
});
