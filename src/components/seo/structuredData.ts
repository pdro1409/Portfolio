import { PROFILE, type Content, type Locale, type Project } from "../../data/content";
import {
  absoluteUrl,
  HREFLANG,
  LOCALES,
  PAGE_PATHS,
  PROFILE_PHOTO,
  type PageKind,
} from "./routes";

type JsonLdNode = Readonly<Record<string, unknown>>;

export type StructuredDataInput = {
  content: Content;
  locale: Locale;
  kind: PageKind;
  site: URL | string;
  title: string;
  description: string;
  /** Data ISO da última alteração do site. */
  dateModified?: string;
};

const JOB_TITLE: Readonly<Record<Locale, string>> = {
  pt: "Desenvolvedor full stack",
  en: "Full stack developer",
};

/** "UNIALFA — Centro Universitário Alves Faria" vira sigla e nome completo. */
function splitSchoolName(school: string): { name: string; alternateName?: string } {
  const [short, full] = school.split(" — ");
  return full ? { name: full, alternateName: short } : { name: short };
}

function buildPerson(input: StructuredDataInput, ids: NodeIds): JsonLdNode {
  const { content, locale, site } = input;
  const [givenName, ...familyNames] = PROFILE.name.split(" ");
  // Os cargos vêm do mais recente para o mais antigo: o primeiro é o atual.
  const currentJob = content.experience.items[0];
  const skills = [...content.stack.primary, ...content.stack.secondary].map(
    (tech) => tech.name,
  );

  return {
    "@type": "Person",
    "@id": ids.person,
    name: PROFILE.name,
    givenName,
    familyName: familyNames.join(" "),
    jobTitle: JOB_TITLE[locale],
    description: content.meta.description,
    url: absoluteUrl(PAGE_PATHS.home[locale], site),
    image: {
      "@type": "ImageObject",
      url: absoluteUrl(PROFILE_PHOTO.path, site),
      width: PROFILE_PHOTO.width,
      height: PROFILE_PHOTO.height,
    },
    email: `mailto:${PROFILE.email}`,
    sameAs: [PROFILE.linkedin, PROFILE.github],
    address: {
      "@type": "PostalAddress",
      addressLocality: "Goiânia",
      addressRegion: "GO",
      addressCountry: "BR",
    },
    worksFor: currentJob && { "@type": "Organization", name: currentJob.company },
    alumniOf: {
      "@type": "CollegeOrUniversity",
      ...splitSchoolName(content.about.education.school),
    },
    knowsAbout: [...new Set(skills)],
    knowsLanguage: content.about.languages.items.map((language) => language.name),
  };
}

function buildWebSite(input: StructuredDataInput, ids: NodeIds): JsonLdNode {
  return {
    "@type": "WebSite",
    "@id": ids.website,
    url: absoluteUrl("/", input.site),
    name: PROFILE.name,
    alternateName: "devpdro",
    inLanguage: LOCALES.map((locale) => HREFLANG[locale]),
    publisher: { "@id": ids.person },
  };
}

function buildPage(input: StructuredDataInput, ids: NodeIds): JsonLdNode {
  const isHome = input.kind === "home";
  return {
    "@type": isHome ? "ProfilePage" : "WebPage",
    "@id": ids.page,
    url: ids.pageUrl,
    name: input.title,
    description: input.description,
    inLanguage: HREFLANG[input.locale],
    isPartOf: { "@id": ids.website },
    about: { "@id": ids.person },
    mainEntity: isHome ? { "@id": ids.person } : undefined,
    hasPart: isHome ? { "@id": ids.projects } : undefined,
    primaryImageOfPage: absoluteUrl(PROFILE_PHOTO.path, input.site),
    dateModified: input.dateModified,
  };
}

function buildProject(project: Project, input: StructuredDataInput, ids: NodeIds): JsonLdNode {
  return {
    "@type": "CreativeWork",
    "@id": `${ids.pageUrl}#${project.slug}`,
    name: project.title,
    description: project.story[0],
    image: absoluteUrl(project.image, input.site),
    url: project.live ?? project.repo,
    // Repositório público vira um nó de código-fonte ligado ao projeto.
    workExample: project.repo
      ? { "@type": "SoftwareSourceCode", codeRepository: project.repo }
      : undefined,
    keywords: project.stack.join(", "),
    creator: { "@id": ids.person },
    inLanguage: HREFLANG[input.locale],
  };
}

function buildProjectList(input: StructuredDataInput, ids: NodeIds): JsonLdNode {
  const { items, title } = input.content.projects;
  return {
    "@type": "ItemList",
    "@id": ids.projects,
    name: title,
    numberOfItems: items.length,
    itemListElement: items.map((project, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: buildProject(project, input, ids),
    })),
  };
}

type NodeIds = {
  person: string;
  website: string;
  pageUrl: string;
  page: string;
  projects: string;
};

/**
 * Grafo schema.org da página: pessoa, site, a página em si e, na home,
 * a lista de projetos. Tudo derivado de content.ts para não sair de sincronia.
 */
export function buildStructuredData(input: StructuredDataInput): JsonLdNode {
  const pageUrl = absoluteUrl(PAGE_PATHS[input.kind][input.locale], input.site);
  const ids: NodeIds = {
    person: absoluteUrl("/#person", input.site),
    website: absoluteUrl("/#website", input.site),
    pageUrl,
    page: `${pageUrl}#webpage`,
    projects: `${pageUrl}#projects`,
  };

  const graph = [
    buildPerson(input, ids),
    buildWebSite(input, ids),
    buildPage(input, ids),
    ...(input.kind === "home" ? [buildProjectList(input, ids)] : []),
  ];

  return { "@context": "https://schema.org", "@graph": graph };
}

/**
 * Serializa para dentro de <script>. Trocar "<" por < impede que um
 * texto com "</script>" feche a tag antes da hora; o JSON continua válido.
 */
export const serializeJsonLd = (data: JsonLdNode): string =>
  JSON.stringify(data).replace(/</g, "\\u003c");
