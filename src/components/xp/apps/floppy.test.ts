import { describe, expect, test } from "vitest";
import { floppyIcon } from "./floppy";

const svgOf = (url: string) => decodeURIComponent(url.replace("data:image/svg+xml;charset=utf-8,", ""));

describe("disquete 3½\" desenhado em SVG", () => {
  test("vira uma data URL de SVG", () => {
    expect(floppyIcon("#6d28d9", "CRM")).toMatch(/^data:image\/svg\+xml;charset=utf-8,/);
  });

  test("tem a proporção de um disquete de verdade (90 x 94 mm)", () => {
    expect(svgOf(floppyIcon("#6d28d9", "CRM"))).toContain('viewBox="0 0 90 94"');
  });

  test("pinta o plástico com a cor do projeto", () => {
    expect(svgOf(floppyIcon("#15803d", "D.A"))).toContain("#15803d");
  });

  test("escreve o título na etiqueta em até duas linhas", () => {
    const svg = svgOf(floppyIcon("#000000", "Sites Renderer de imobiliárias inteiras"));
    expect(svg).toContain(">Sites Renderer<");
    expect(svg.match(/class="handwriting"/g)).toHaveLength(2);
  });

  test("escapa o título para não quebrar o SVG", () => {
    const svg = svgOf(floppyIcon("#000000", "A<B & \"C\""));
    expect(svg).not.toContain("A<B");
    expect(svg).toContain("A&#60;B");
  });

  test("ignora uma cor que não seja hexadecimal", () => {
    const svg = svgOf(floppyIcon('red" onload="x', "CRM"));
    expect(svg).not.toContain("onload");
  });
});
