import { describe, expect, it } from "vitest";
import { content, METRICS, RESUME, type Locale } from "./content";

const LOCALES = ["en", "pt"] as const satisfies readonly Locale[];
const json = (l: Locale) => JSON.stringify(content[l]);

describe("content", () => {
  it("nunca contém número de telefone", () => {
    for (const l of LOCALES) expect(json(l)).not.toMatch(/\(?\d{2}\)?\s?9\d{4}-?\d{4}/);
  });

  it("currículo em PDF na língua da página", () => {
    expect(RESUME).toEqual({ en: "/resume-pedro-augusto.pdf", pt: "/curriculo-pedro-augusto.pdf" });
  });

  it("usa 96 imobiliárias e nunca 76 nem 200+", () => {
    expect(METRICS.agencies).toBe(96);
    for (const l of LOCALES) {
      expect(json(l)).not.toMatch(/\b76\b/);
      expect(json(l)).not.toMatch(/200\+|mais de 200|more than 200/);
    }
  });

  it("CRM fala NestJS, nunca Express", () => {
    for (const l of LOCALES) {
      const crm = content[l].projects.items.find((p) => p.slug === "crm-maquinia")!;
      expect(JSON.stringify(crm)).toContain("NestJS");
      expect(JSON.stringify(crm)).not.toContain("Express");
    }
  });

  it("mesmos slugs de projeto, na mesma ordem, nas duas línguas", () =>
    expect(content.en.projects.items.map((p) => p.slug)).toEqual(
      content.pt.projects.items.map((p) => p.slug),
    ));

  it("grounded-agent é projeto com repo público; D.A não tem repo", () => {
    const en = content.en.projects.items;
    expect(en.find((p) => p.slug === "grounded-agent")?.repo).toBe(
      "https://github.com/pdro1409/grounded-agent",
    );
    expect(en.find((p) => p.slug === "d-a-leiloes")?.repo).toBeUndefined();
  });

  it("cargo atual é AI Engineer na MaquinIA", () => {
    expect(content.en.experience.items[0]).toMatchObject({ company: "MaquinIA", role: "AI Engineer" });
  });

  it("linha do tempo tem rótulo do cargo atual e o marco do grounded-agent nas duas línguas", () => {
    expect(content.en.experience.current).toBe("current");
    expect(content.pt.experience.current).toBe("atual");
    for (const l of LOCALES) expect(content[l].experience.items[0].milestone).toContain("grounded-agent");
  });

  it("system design não cita nada sensível", () => {
    for (const l of LOCALES) {
      const sd = JSON.stringify(content[l].systemDesign);
      expect(sd).not.toMatch(/\bx-[a-z]+(-[a-z]+)+\b/i);
      expect(sd).not.toMatch(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/);
      expect(sd).not.toMatch(/SECURITY DEFINER/i);
    }
  });

  it("system design é o caminho da mensagem: 3 trechos com garantia, só o agente destacado, sem decisões", () => {
    for (const l of LOCALES) {
      const sd = content[l].systemDesign;
      expect(sd.stages).toHaveLength(3);
      expect(sd.stages.filter((s) => s.highlight)).toHaveLength(1);
      expect(sd.stages[1].highlight).toBe(true);
      for (const s of sd.stages) {
        expect(s.steps.length).toBeGreaterThan(0);
        expect(s.guarantee).toBeTruthy();
      }
      expect(sd.foundation.guarantee).toMatch(/RLS|row-level/);
      expect(sd).not.toHaveProperty("decisions");
      expect(sd).not.toHaveProperty("infra");
    }
    expect(content.en.systemDesign.guaranteeLabel).toBe("Guarantee");
    expect(content.pt.systemDesign.guaranteeLabel).toBe("Garantia");
  });

  it("garantia do agente usa os números do eval, formatados por língua", () => {
    expect(content.en.systemDesign.stages[1].guarantee).toContain(`${METRICS.hallucination.from}%`);
    expect(content.pt.systemDesign.stages[1].guarantee).toContain("20,8%");
  });

  it("destaques do GitHub nas duas línguas", () => {
    for (const l of LOCALES)
      expect(content[l].github.featured.map((r) => r.name)).toEqual([
        "grounded-agent",
        "clone-tabnews-ia",
        "ordermanagmentapi",
      ]);
  });

  it("stack.primary/secondary seguem os grupos (compatível com /xp)", () => {
    const s = content.en.stack;
    expect(s.primary).toEqual(s.groups[0].items);
    expect(s.secondary).toEqual(s.groups.slice(1).flatMap((g) => g.items));
  });
});
