import { describe, expect, it } from "vitest";
import { getContent, PROFILE } from "../../data/content";
import { buildStructuredData, serializeJsonLd } from "./structuredData";

const SITE = "https://devpdro.com.br";

type Node = Record<string, unknown>;

const graphOf = (data: Node): Node[] => data["@graph"] as Node[];
const nodeOfType = (data: Node, type: string): Node | undefined =>
  graphOf(data).find((node) => node["@type"] === type);

const build = (locale: "pt" | "en", kind: "home" | "xp") => {
  const content = getContent(locale);
  return buildStructuredData({
    content,
    locale,
    kind,
    site: SITE,
    title: content.meta.title,
    description: content.meta.description,
    dateModified: "2026-10-22T10:00:00-03:00",
  });
};

describe("buildStructuredData", () => {
  it("descreve a pessoa com perfis, empresa atual, faculdade e habilidades", () => {
    const person = nodeOfType(build("pt", "home"), "Person");

    expect(person).toMatchObject({
      "@id": `${SITE}/#person`,
      name: PROFILE.name,
      givenName: "Pedro",
      familyName: "Augusto",
      sameAs: [PROFILE.linkedin, PROFILE.github],
      worksFor: { "@type": "Organization", name: "MaquinIA" },
      alumniOf: {
        "@type": "CollegeOrUniversity",
        name: "Centro Universitário Alves Faria",
        alternateName: "UNIALFA",
      },
      image: { url: `${SITE}/assets/me.jpg` },
      address: { addressLocality: "Goiânia" },
    });
    expect(person?.knowsAbout).toEqual(expect.arrayContaining(["TypeScript", "React", "Node.js"]));
    // Habilidades são nomes, não os objetos com ícone da vitrine.
    expect((person?.knowsAbout as unknown[]).every((skill) => typeof skill === "string")).toBe(true);
  });

  it("marca a home como ProfilePage com a pessoa como entidade principal", () => {
    const page = nodeOfType(build("pt", "home"), "ProfilePage");

    expect(page).toMatchObject({
      url: `${SITE}/pt/`,
      inLanguage: "pt-BR",
      mainEntity: { "@id": `${SITE}/#person` },
      isPartOf: { "@id": `${SITE}/#website` },
    });
  });

  it("lista os projetos de content.ts com link e imagem absolutos", () => {
    const content = getContent("pt");
    const list = nodeOfType(build("pt", "home"), "ItemList");
    const items = (list?.itemListElement as Node[]).map((entry) => entry.item as Node);

    expect(list?.numberOfItems).toBe(content.projects.items.length);
    expect(items.map((item) => item.name)).toEqual(
      content.projects.items.map((project) => project.title),
    );
    for (const [index, project] of content.projects.items.entries()) {
      expect(items[index].image).toBe(`${SITE}${project.image}`);
      expect(items[index].url).toBe(project.live ?? project.repo);
    }
  });

  it("não lista projetos nem ProfilePage no desktop interativo", () => {
    const data = build("pt", "xp");

    expect(nodeOfType(data, "ItemList")).toBeUndefined();
    expect(nodeOfType(data, "WebPage")).toMatchObject({ url: `${SITE}/pt/xp/` });
    expect(nodeOfType(build("en", "xp"), "WebPage")).toMatchObject({ url: `${SITE}/xp/` });
  });

  it("serializa sem permitir fechar a tag script", () => {
    const json = serializeJsonLd({ text: "</script><b>" });

    expect(json).not.toContain("</script>");
    expect(JSON.parse(json)).toEqual({ text: "</script><b>" });
  });
});
