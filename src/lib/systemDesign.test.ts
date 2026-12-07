import { describe, expect, it } from "vitest";
import { content } from "../data/content";
import { isHighlightLayer, splitInlineCode, splitModules } from "./systemDesign";

describe("splitInlineCode", () => {
  it("separa trechos entre crases como código", () =>
    expect(splitInlineCode("um 4xx com `code` e `hint`.")).toEqual([
      { text: "um 4xx com ", code: false },
      { text: "code", code: true },
      { text: " e ", code: false },
      { text: "hint", code: true },
      { text: ".", code: false },
    ]));

  it("texto sem crase volta inteiro", () =>
    expect(splitInlineCode("sem código")).toEqual([{ text: "sem código", code: false }]));

  it("crase sem par fica como texto", () =>
    expect(splitInlineCode("a `b")).toEqual([{ text: "a `b", code: false }]));
});

describe("splitModules", () => {
  it("separa a lista de módulos da nota depois das reticências", () =>
    expect(splitModules("Imóveis · leads · WhatsApp … Cada módulo expõe uma fachada.")).toEqual({
      modules: ["Imóveis", "leads", "WhatsApp"],
      note: "Cada módulo expõe uma fachada.",
    }));

  it("detalhe sem lista de módulos devolve null", () =>
    expect(splitModules("Cloudflare (DNS, TLS, WAF) → load balancer")).toBeNull());

  it("a camada NestJS do conteúdo vira chips nas duas línguas", () => {
    for (const l of ["en", "pt"] as const) {
      const layer = content[l].systemDesign.layers.find((x) => isHighlightLayer(x.name))!;
      const split = splitModules(layer.detail)!;
      expect(split.modules.length).toBeGreaterThanOrEqual(8);
      expect(split.note).toMatch(/outbox/);
    }
  });
});

describe("isHighlightLayer", () => {
  it("só a camada da API NestJS é destacada", () => {
    for (const l of ["en", "pt"] as const)
      expect(content[l].systemDesign.layers.filter((x) => isHighlightLayer(x.name))).toHaveLength(1);
  });
});
