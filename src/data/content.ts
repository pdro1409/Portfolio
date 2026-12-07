export type Locale = "pt" | "en";

export type Project = {
  slug: string;
  title: string;
  /** Nome curto, para rótulos apertados como a etiqueta do disquete. */
  shortTitle?: string;
  /** Onde e quando: "MaquinIA, 2026" */
  context: string;
  story: string[];
  stack: string[];
  image: string;
  imageAlt: string;
  accent: string;
  live?: string;
  repo?: string;
  closedSource?: string;
  /** Telas extras embaixo da principal; note diz de onde elas vêm. */
  gallery?: { note: string; shots: { src: string; alt: string; caption: string }[] };
};

/** Uma tecnologia da vitrine. `icon` é o slug em /assets/icons/<slug>.svg. */
export type Tech = { name: string; icon?: string };

export type Job = {
  company: string;
  role: string;
  period: string;
  story: string[];
  stack: string[];
  /** Sub-marco na linha do tempo (ex.: o grounded-agent dentro da MaquinIA). */
  milestone?: string;
};

/** Métrica da faixa do hero. O componente formata o número por língua. */
export type HeroMetric = {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  /** Valor de partida, para métricas que mostram uma queda (20,8% → 4,1%). */
  from?: number;
  label: string;
};

/** Um trecho do caminho da mensagem no system design: passos e a garantia que o trecho dá. */
export type FlowStage = {
  name: string;
  steps: { name: string; detail: string }[];
  guarantee: string;
  highlight?: boolean;
};

/** `name` é o repositório em github.com/pdro1409; a descrição é nossa, não a da API. */
export type FeaturedRepo = { name: string; description: string };

export type StackGroup = { title: string; items: Tech[]; note?: string };

export type Content = {
  meta: { title: string; description: string; ogAlt: string };
  nav: {
    work: string;
    design: string;
    path: string;
    tools: string;
    contact: string;
    otherLang: string;
    otherLangAria: string;
    menu: string;
    skip: string;
  };
  hero: {
    role: string;
    statement: string;
    intro: string;
    metrics: HeroMetric[];
    designCta: string;
    photoAlt: string;
    resume: string;
    linkedin: string;
  };
  projects: { title: string; lead: string; items: Project[]; live: string; code: string };
  systemDesign: {
    title: string;
    lead: string;
    authorship: string;
    diagramLabel: string;
    guaranteeLabel: string;
    /** Trechos do caminho de uma mensagem; só o do agente leva o sinal. */
    stages: FlowStage[];
    foundation: { name: string; detail: string; guarantee: string; stack: string[] };
  };
  experience: {
    title: string;
    lead: string;
    /** Rótulo do cargo atual na linha do tempo. */
    current: string;
    items: Job[];
  };
  now: { title: string; lead: string; note: string; link: string };
  github: { title: string; lead: string; featured: FeaturedRepo[]; updated: string };
  stack: {
    title: string;
    lead: string;
    groups: StackGroup[];
    /** Para o /xp: os itens do primeiro grupo (IA). */
    primary: Tech[];
    secondaryLead: string;
    /** Para o /xp: os itens dos demais grupos. */
    secondary: Tech[];
  };
  about: {
    title: string;
    body: string[];
    education: { label: string; degree: string; school: string; period: string };
    languages: { label: string; items: { name: string; level: string }[] };
  };
  contact: { title: string; lead: string; copy: string; copied: string; resume: string };
  footer: { note: string; source: string };
  /** Faixa "Ler em português", mostrada só na versão EN. */
  langBanner: { text: string; cta: string; dismiss: string };
};

export const PROFILE = {
  name: "Pedro Augusto",
  email: "panuness1010@gmail.com",
  linkedin: "https://www.linkedin.com/in/pdro1409p/",
  github: "https://github.com/pdro1409",
  domain: "https://devpdro.com.br",
  source: "https://github.com/pdro1409/Portfolio",
} as const;

/** Currículo em PDF na língua da página. */
export const RESUME: Record<Locale, string> = {
  en: "/resume-pedro-augusto.pdf",
  pt: "/curriculo-pedro-augusto.pdf",
};

/**
 * Números do trabalho na MaquinIA, num lugar só. Seguem o currículo como está escrito
 * (com 96 imobiliárias). `asOf` serve para lembrar quando atualizar; não aparece no site.
 */
export const METRICS = {
  asOf: "2026-12",
  agencies: 96,
  leadsPerMonth: "~29k",
  messagesPerMonth: "~260k",
  agentLeadsPerMonth: 23000,
  firstResponseMedianSeconds: 20,
  evalCases: 102,
  hallucination: { from: 20.8, to: 4.1 },
  approval: { from: 67.6, to: 84.3 },
  costPerTurnReduction: 56,
  photosClassified: 177000,
  audiosPerMonth: "~28k",
  leadScoresPerMonth: "~6k",
  leadsInDb: "~325k",
  propertiesInDb: "~73k",
} as const satisfies {
  asOf: string;
  agencies: number;
  leadsPerMonth: string;
  messagesPerMonth: string;
  agentLeadsPerMonth: number;
  firstResponseMedianSeconds: number;
  evalCases: number;
  hallucination: { from: number; to: number };
  approval: { from: number; to: number };
  costPerTurnReduction: number;
  photosClassified: number;
  audiosPerMonth: string;
  leadScoresPerMonth: string;
  leadsInDb: string;
  propertiesInDb: string;
};

// Formatação dos números dentro da prosa. A faixa do hero é formatada pelo componente.
const M = METRICS;
/** "~29k" → "~29 mil". */
const mil = (approx: string) => approx.replace(/k$/, " mil");
/** 20.8 → "20,8". */
const dec = (n: number) => String(n).replace(".", ",");
/** 23000 → "23k" / "23 mil". */
const kEn = (n: number) => `${n / 1000}k`;
const kPt = (n: number) => `${n / 1000} mil`;

const heroMetrics = (labels: { agent: string; hallucination: string; cost: string }): HeroMetric[] => [
  { value: M.agentLeadsPerMonth, prefix: "~", label: labels.agent },
  {
    value: M.hallucination.to,
    from: M.hallucination.from,
    suffix: "%",
    decimals: 1,
    label: labels.hallucination,
  },
  { value: M.costPerTurnReduction, prefix: "−", suffix: "%", label: labels.cost },
];

/** Os três primeiros grupos da vitrine; o /xp lê `primary` (IA) e `secondary` (o resto). */
const stackGroups = (titles: {
  ai: string;
  backend: string;
  front: string;
  aiItems: string[];
  note: string;
}): StackGroup[] => [
  {
    title: titles.ai,
    items: [
      ...titles.aiItems.map((name) => ({ name })),
      { name: "OpenAI API" },
      { name: "Claude API" },
      { name: "Gemini" },
      { name: "OpenRouter" },
      { name: "LangChain" },
    ],
    note: titles.note,
  },
  {
    title: titles.backend,
    items: [
      { name: "TypeScript", icon: "ts-icon" },
      { name: "Node.js", icon: "node-icon" },
      { name: "NestJS", icon: "nestjs" },
      { name: "Python", icon: "python" },
      { name: "BullMQ" },
      { name: "Prisma" },
      { name: "PostgreSQL", icon: "postgresql" },
      { name: "Supabase", icon: "supabase" },
      { name: "Redis / Valkey", icon: "redis" },
      { name: "RLS / multi-tenant" },
      { name: "Docker", icon: "docker" },
      { name: "Oracle Cloud" },
      { name: "Cloudflare" },
      { name: "CI/CD" },
    ],
  },
  {
    title: titles.front,
    items: [
      { name: "React", icon: "react-icon" },
      { name: "Next.js", icon: "next-icon" },
      { name: "Tailwind", icon: "tailwind-icon" },
      { name: "Astro", icon: "astro-icon" },
    ],
  },
];

const STACK_EN = stackGroups({
  ai: "AI",
  backend: "Backend, data and infra",
  front: "Front end",
  aiItems: [
    "LLM agents",
    "Tool calling",
    "Structured outputs",
    "RAG (pgvector, hybrid retrieval)",
    "LLM-as-judge evals",
    "Guardrails",
    "MCP",
    "Computer vision",
    "Speech-to-text",
  ],
  note: "LangChain: used it too.",
});

const STACK_PT = stackGroups({
  ai: "IA",
  backend: "Backend, dados e infra",
  front: "Front",
  aiItems: [
    "Agentes LLM",
    "Tool calling",
    "Saída estruturada",
    "RAG (pgvector, busca híbrida)",
    "Evals com LLM como juiz",
    "Guardrails",
    "MCP",
    "Visão computacional",
    "Transcrição de áudio",
  ],
  note: "LangChain: também já usei.",
});

const GROUNDED_AGENT_REPO = "https://github.com/pdro1409/grounded-agent";

export const content: Record<Locale, Content> = {
  en: {
    meta: {
      title: "Pedro Augusto — AI Engineer · LLM agents in production",
      description: `AI Engineer in Goiânia, Brazil. I build LLM agents that run in production for ${M.agencies} real estate agencies: evals, RAG, guardrails and a NestJS backend.`,
      ogAlt: "Pedro Augusto, AI Engineer",
    },
    nav: {
      work: "Work",
      design: "System design",
      path: "Path",
      tools: "Stack",
      contact: "Contact",
      otherLang: "Português",
      otherLangAria: "Ler esta página em português",
      menu: "Menu",
      skip: "Skip to content",
    },
    hero: {
      role: "AI Engineer · LLM agents in production",
      statement: "I put AI agents in front of real customers, and measure every change before it ships.",
      intro: `I'm Pedro Augusto, AI Engineer at MaquinIA in Goiânia, Brazil. I lead the AI and the architecture of a CRM used by ${M.agencies} real estate agencies that receive ${M.leadsPerMonth} leads and ${M.messagesPerMonth} WhatsApp messages a month. The model interprets and writes, business rules live in testable code, and evals decide what ships.`,
      metrics: heroMetrics({
        agent: "leads a month handled by the agent",
        hallucination: `hallucination rate on a ${M.evalCases}-case eval`,
        cost: "cost per agent turn",
      }),
      designCta: "See the system design",
      photoAlt: "Pedro Augusto",
      resume: "Download résumé",
      linkedin: "LinkedIn",
    },
    projects: {
      title: "Work",
      lead: "Four projects: three in production and one open source. What I did on each, and what it changed.",
      live: "Visit",
      code: "Read the code",
      items: [
        {
          slug: "crm-maquinia",
          title: "CRM MaquinIA",
          context: "MaquinIA, 2026",
          story: [
            `The CRM ${M.agencies} real estate agencies run on, with ${M.leadsPerMonth} leads and ${M.messagesPerMonth} WhatsApp messages a month. I lead its AI and its architecture — designed by me, built with the team: a NestJS modular monolith over multi-tenant PostgreSQL, with row-level security per account. The system design section below shows how it fits together.`,
            `At its centre is a 24/7 agent on WhatsApp and on the agencies' websites. It qualifies the lead, searches the catalogue, answers questions, books viewings and hands off to the right broker: ~${kEn(M.agentLeadsPerMonth)} leads a month, with a ~${M.firstResponseMedianSeconds} s median first response.`,
            `Version 2 of the agent was driven by evals. Each turn became Understand (LLM → JSON) → code (search, RAG, rules) → Respond, with a fact check on every number cited. On the same ${M.evalCases}-case eval, judged by an LLM, hallucination fell from ${M.hallucination.from}% to ${M.hallucination.to}%, approval rose from ${M.approval.from}% to ${M.approval.to}% and cost per turn dropped ${M.costPerTurnReduction}%.`,
            `Retrieval is multi-tenant RAG on pgvector: the per-account search filters by account and inventory first, then ranks by exact distance; the HNSW index is kept for a future global search. Beyond chat, a broker copilot built with the team keeps the pipeline up to date from the conversation, a vision model classified ${kEn(M.photosClassified)} property photos by room (under 1% corrected by brokers), and every month ${M.audiosPerMonth} voice messages are transcribed and ${M.leadScoresPerMonth} leads scored.`,
          ],
          stack: [
            "TypeScript",
            "NestJS",
            "PostgreSQL (RLS)",
            "Supabase",
            "pgvector",
            "BullMQ",
            "OpenAI · Claude · Gemini",
            "WhatsApp API",
            "Docker",
            "Oracle Cloud",
          ],
          image: "/assets/projects/crm-maquinia.png",
          imageAlt: "CRM MaquinIA screen",
          gallery: {
            note: "Screens from the redesign prototype",
            shots: [
              { src: "/assets/projects/crm-maquinia/imoveis.webp", alt: "Property portfolio as cards, with filters and indicators", caption: "Property portfolio" },
              { src: "/assets/projects/crm-maquinia/imovel-detalhe.webp", alt: "An apartment's record with gallery, prices and owner", caption: "Property record" },
              { src: "/assets/projects/crm-maquinia/leads.webp", alt: "Leads list with funnel stage, score and owner", caption: "Leads and funnel" },
              { src: "/assets/projects/crm-maquinia/integracoes.webp", alt: "Integrations with real-estate portals and publishing status", caption: "Portal integrations" },
            ],
          },
          accent: "#6d28d9",
          live: "https://app.maquinia.com.br/",
          closedSource: "Closed source — it is the company's product.",
        },
        {
          slug: "grounded-agent",
          title: "grounded-agent",
          context: "Open source, 2026",
          story: [
            "A small, runnable version of the pattern I use in production. The LLM turns the customer's message into JSON-schema output and writes the reply; plain, unit-tested Python decides whether to search, answer, book, ask or hand off. Missing data is never guessed: it becomes a hand-off.",
            "A deterministic guardrail checks every number and property code in the draft against the facts. A blocked draft gets one retry with feedback, then falls back to a template. Against a responder that invents numbers on purpose, 16 of 16 drafts were blocked before reaching the customer.",
            "Intent, decision and grounding evals run in CI, with an offline mode that needs no API key.",
          ],
          stack: ["Python", "Claude API", "JSON schema", "pytest", "CI"],
          image: "/assets/projects/grounded-agent.svg",
          imageAlt: "The grounded-agent pipeline: Understand (LLM), Decide (code), Respond (LLM), Guardrail (code)",
          accent: "#1a1d1a",
          repo: GROUNDED_AGENT_REPO,
        },
        {
          slug: "sites-renderer",
          title: "Sites Renderer",
          context: "MaquinIA, 2026",
          story: [
            "Every agency wanted its own website, and maintaining dozens of near-identical projects was choking delivery. I wrote a Next.js engine that assembles each site from the agency's own data: property search by region on Mapbox, forms validated with React Hook Form and Zod, images optimized through sharp, and fonts served from our own domain so the site opens fast on a phone.",
            "One codebase serves every agency, and the same lead agent that works on WhatsApp answers on the site. What used to be a new project per contract became configuration.",
          ],
          stack: ["Next.js", "React", "Mapbox", "Zod", "Testing Library", "sharp"],
          image: "/assets/projects/sites-renderer.png",
          imageAlt: "Sites Renderer screen",
          gallery: {
            note: "Screens from the demo site, generated by the engine",
            shots: [
              { src: "/assets/projects/sites-renderer/home.webp", alt: "An agency's home page with voice search and an AI assistant", caption: "Home page" },
              { src: "/assets/projects/sites-renderer/busca-mapa.webp", alt: "Property search by neighbourhood on a Mapbox map, with draw-an-area", caption: "Map search" },
              { src: "/assets/projects/sites-renderer/imovel.webp", alt: "A property page with price, chat with the AI and visit pre-booking", caption: "Property page" },
              { src: "/assets/projects/sites-renderer/destaques.webp", alt: "Featured listings with AI suggestions and price per square metre", caption: "AI picks" },
            ],
          },
          accent: "#4338ca",
          live: "https://exemplo.app.maquinia.com.br/",
          closedSource: "Closed source — it is the company's product.",
        },
        {
          slug: "d-a-leiloes",
          title: "D.A — financial control",
          shortTitle: "D.A Finance",
          context: "Own project, 2026",
          story: [
            "An auction business tracked money across parallel spreadsheets, with no reliable history and everyone seeing everything. I built the app that took its place: Next.js 16 with Server Actions, role-based auth on Supabase with RLS, and Zod validation at every entry point — because bad data on the way in is what breaks the month-end close.",
            "I worked in vertical slices, each shipped as a pull request and covered by Vitest with coverage reporting.",
          ],
          stack: ["Next.js 16", "React 19", "TypeScript", "Supabase", "Zod", "Vitest"],
          image: "/assets/projects/d-a-leiloes.png",
          imageAlt: "D.A financial control screen",
          accent: "#15803d",
          closedSource: "Private repository.",
        },
      ],
    },
    systemDesign: {
      title: "System design · CRM MaquinIA",
      lead: "The path of one lead message, from arrival to reply, and what each stretch guarantees. The model interprets and writes; tested code makes the decisions.",
      authorship: "Architecture designed by me, built with the team",
      diagramLabel: "Path of a lead message through the CRM MaquinIA, from arrival to reply",
      guaranteeLabel: "Guarantee",
      stages: [
        {
          name: "In",
          steps: [
            { name: "Arrives", detail: "WhatsApp, real estate portals and agency websites, through signed webhooks" },
            { name: "Groups", detail: "Messages in a row wait 10 s and become a single turn" },
          ],
          guarantee: "A burst of messages gets one reply, not five.",
        },
        {
          name: "Agent",
          highlight: true,
          steps: [
            { name: "Understand", detail: "An LLM reads the conversation and returns JSON: intent and filters" },
            { name: "Decide in code", detail: "Per-account search, RAG and business rules — no LLM" },
            { name: "Respond", detail: "An LLM writes using only the facts the code returned" },
            { name: "Fact check", detail: "Blocks any draft that cites something outside those facts" },
          ],
          guarantee: `Nothing invented: on a ${M.evalCases}-case eval, hallucination fell from ${M.hallucination.from}% to ${M.hallucination.to}%.`,
        },
        {
          name: "Out",
          steps: [
            { name: "Queues", detail: "Send queue in Postgres, written in the same transaction as the reply" },
            { name: "Sends", detail: "Fair dispatcher per number → that number's engine (WAHA, Evolution or Meta)" },
          ],
          guarantee: "No message is lost or sent twice.",
        },
      ],
      foundation: {
        name: "Underneath it all",
        detail: "A NestJS modular monolith over multi-tenant PostgreSQL. Modules talk through events, background work runs on queues, and SSE keeps the broker's screen live.",
        guarantee: "Every transaction runs with the user's context, so row-level security filters even what comes through the API: a bug cannot leak data between agencies.",
        stack: ["NestJS", "PostgreSQL", "pgvector", "BullMQ", "SSE"],
      },
    },
    experience: {
      title: "Path",
      lead: "From fixing records in a government system to owning the AI of a product.",
      current: "current",
      items: [
        {
          company: "MaquinIA",
          role: "AI Engineer",
          period: "Mar 2026 — present",
          story: [
            `I own the AI and the architecture of the CRM used by ${M.agencies} real estate agencies. The 24/7 lead agent handles ~${kEn(M.agentLeadsPerMonth)} leads a month with a ~${M.firstResponseMedianSeconds} s median first response. I redesigned it around evals — Understand → code → Respond, with a fact check — and on a ${M.evalCases}-case eval hallucination fell from ${M.hallucination.from}% to ${M.hallucination.to}% while cost per turn dropped ${M.costPerTurnReduction}%.`,
            "I built the multi-tenant RAG on pgvector and the instructions each agency writes for its own agent, where system rules always win and an LLM flags conflicts on save. With the team, I built the broker copilot that keeps the CRM up to date from the WhatsApp conversation: deal stage, pipeline, fields, documents and summaries.",
            `AI beyond chat: a vision model classified ${kEn(M.photosClassified)} property photos by room, and every month ${M.audiosPerMonth} voice messages are transcribed and ${M.leadScoresPerMonth} leads scored. OpenAI, Claude and Gemini are picked per task by quality, cost and latency, and internal agents handle code review and production monitoring.`,
            `Underneath, product engineering: multi-tenant PostgreSQL with RLS (${M.leadsInDb} leads, ${M.propertiesInDb} properties), a NestJS API in TypeScript with queues and async processing, WhatsApp and portal integrations, and CI.`,
          ],
          stack: ["TypeScript", "NestJS", "PostgreSQL", "pgvector", "BullMQ", "OpenAI", "Claude", "Gemini"],
          milestone: "Open-sourced the pattern as grounded-agent: 16 of 16 invented drafts blocked.",
        },
        {
          company: "BecoDiagonal",
          role: "Junior Developer",
          period: "Jul 2025 — Jan 2026",
          story: [
            "I automated internal processes with LLMs and MCP (Model Context Protocol), connecting models to the company's tools.",
            "I built and launched the store's digital catalogue end to end, in React, Node.js and PHP/Laravel, working directly with the client and the product team.",
          ],
          stack: ["LLMs", "MCP", "React", "Node.js", "PHP", "Laravel"],
        },
        {
          company: "JUCETINS — Tocantins State Commercial Registry",
          role: "Intern",
          period: "Nov 2023 — Jul 2025",
          story: [
            "Where I learned to take data seriously. I analyzed and fixed data inconsistencies in MySQL and MariaDB, supported the people who used the internal systems and helped improve processes. This is where I understood what one wrong record costs, before I learned to build systems that prevent it.",
          ],
          stack: ["MySQL", "MariaDB", "SQL"],
        },
      ],
    },
    now: {
      title: "What I'm working on",
      lead: "My latest public commits, straight from GitHub.",
      note: "For the context behind the private work, see",
      link: "my GitHub",
    },
    github: {
      title: "On GitHub",
      lead: "Most of my work lives in private company repositories. These are the public ones worth opening.",
      featured: [
        {
          name: "grounded-agent",
          description: "An LLM customer-service agent that can't send a number it can't trace back to the data. Rules in code, a grounding guardrail, evals in CI.",
        },
        {
          name: "clone-tabnews-ia",
          description: "Study repository, following the curso.dev/ia course.",
        },
        {
          name: "ordermanagmentapi",
          description: "Order management API in Node.js and TypeScript, with PostgreSQL on Docker Compose and tests.",
        },
      ],
      updated: "updated",
    },
    stack: {
      title: "Stack",
      lead: "AI, where most of my work is:",
      groups: STACK_EN,
      primary: STACK_EN[0].items,
      secondaryLead: "And the backend, data, infra and front end underneath:",
      secondary: STACK_EN.slice(1).flatMap((group) => group.items),
    },
    about: {
      title: "About",
      body: [
        "I like the part of AI work that comes after the demo: deciding what the model may decide and what stays in code, and proving a change made things better before a customer sees it.",
        "I work end to end, from how an agency actually runs its day to the database, the API and the deploy. A lot of what I've built came from watching how brokers really work. I ship in vertical slices: every piece arrives complete, with tests, through a pull request. Systems with real users don't forgive sloppiness, and I've seen up close what one wrong record costs.",
      ],
      education: {
        label: "Education",
        degree: "BSc in Software Engineering",
        school: "UNIALFA — Centro Universitário Alves Faria",
        period: "2025 — 2029 (in progress)",
      },
      languages: {
        label: "Languages",
        items: [
          { name: "Portuguese", level: "native" },
          { name: "English", level: "intermediate, technical reading and writing" },
        ],
      },
    },
    contact: {
      title: "Let's talk",
      lead: "I'm open to AI Engineer roles, remote or in Goiânia. Write to me.",
      copy: "Copy",
      copied: "Copied",
      resume: "Download résumé",
    },
    footer: {
      note: "Built with Astro, React and Tailwind, in Goiânia.",
      source: "Source of this site",
    },
    // A faixa aparece para quem tem o navegador em português, então fala português.
    langBanner: {
      text: "Este site também está em português.",
      cta: "Ler em português",
      dismiss: "Fechar",
    },
  },

  pt: {
    meta: {
      title: "Pedro Augusto — AI Engineer · agentes LLM em produção",
      description: `AI Engineer em Goiânia. Construo agentes LLM que rodam em produção para ${M.agencies} imobiliárias: evals, RAG, guardrails e um backend em NestJS.`,
      ogAlt: "Pedro Augusto, AI Engineer",
    },
    nav: {
      work: "Trabalhos",
      design: "System design",
      path: "Trajetória",
      tools: "Stack",
      contact: "Contato",
      otherLang: "English",
      otherLangAria: "Read this page in English",
      menu: "Menu",
      skip: "Pular para o conteúdo",
    },
    hero: {
      role: "AI Engineer · agentes LLM em produção",
      statement: "Coloco agentes de IA para atender cliente de verdade, e meço cada mudança antes de ir ao ar.",
      intro: `Sou Pedro Augusto, AI Engineer na MaquinIA, em Goiânia. Respondo pela IA e pela arquitetura de um CRM usado por ${M.agencies} imobiliárias que recebem ${mil(M.leadsPerMonth)} leads e ${mil(M.messagesPerMonth)} mensagens de WhatsApp por mês. O modelo interpreta e redige, as regras de negócio ficam em código testável, e os evals decidem o que vai ao ar.`,
      metrics: heroMetrics({
        agent: "leads por mês atendidos pelo agente",
        hallucination: `taxa de invenção num eval de ${M.evalCases} casos`,
        cost: "custo por turno do agente",
      }),
      designCta: "Ver o system design",
      photoAlt: "Pedro Augusto",
      resume: "Baixar currículo",
      linkedin: "LinkedIn",
    },
    projects: {
      title: "Trabalhos",
      lead: "Quatro projetos: três em produção e um open source. O que fiz em cada um, e o que mudou depois.",
      live: "Ver no ar",
      code: "Ver código",
      items: [
        {
          slug: "crm-maquinia",
          title: "CRM MaquinIA",
          context: "MaquinIA, 2026",
          story: [
            `O CRM em que ${M.agencies} imobiliárias trabalham, com ${mil(M.leadsPerMonth)} leads e ${mil(M.messagesPerMonth)} mensagens de WhatsApp por mês. Respondo pela IA e pela arquitetura — desenhada por mim, implementada com o time: um monólito modular em NestJS sobre PostgreSQL multi-tenant, com isolamento por conta via RLS. A seção de system design, logo abaixo, mostra como as peças se encaixam.`,
            `No centro está um agente que atende 24 horas no WhatsApp e no site das imobiliárias. Ele qualifica o lead, busca imóveis no catálogo, responde dúvidas, agenda visitas e transfere para o corretor certo: ~${kPt(M.agentLeadsPerMonth)} leads por mês, com primeira resposta em ~${M.firstResponseMedianSeconds} s (mediana).`,
            `A versão 2 do agente foi guiada por evals. O turno virou Entender (LLM → JSON) → código (busca, RAG, regras) → Responder, com uma trava de fatos que confere cada número citado. No mesmo eval de ${M.evalCases} casos, com LLM como juiz, a invenção caiu de ${dec(M.hallucination.from)}% para ${dec(M.hallucination.to)}%, a aprovação subiu de ${dec(M.approval.from)}% para ${dec(M.approval.to)}% e o custo por turno caiu ${M.costPerTurnReduction}%.`,
            `A recuperação é um RAG multi-tenant em pgvector: a busca por conta filtra primeiro conta e estoque, depois ordena por distância exata; o índice HNSW fica reservado para uma busca global futura. Além do chat, um copiloto do corretor, feito com o time, mantém o funil atualizado a partir da conversa, um modelo de visão classificou ${kPt(M.photosClassified)} fotos de imóveis por ambiente (menos de 1% corrigidas pelo corretor), e todo mês ${mil(M.audiosPerMonth)} áudios são transcritos e ${mil(M.leadScoresPerMonth)} leads recebem score.`,
          ],
          stack: [
            "TypeScript",
            "NestJS",
            "PostgreSQL (RLS)",
            "Supabase",
            "pgvector",
            "BullMQ",
            "OpenAI · Claude · Gemini",
            "WhatsApp API",
            "Docker",
            "Oracle Cloud",
          ],
          image: "/assets/projects/crm-maquinia.png",
          imageAlt: "Tela do CRM MaquinIA",
          gallery: {
            note: "Telas do protótipo do redesign",
            shots: [
              { src: "/assets/projects/crm-maquinia/imoveis.webp", alt: "Carteira de imóveis em cards, com filtros e indicadores", caption: "Carteira de imóveis" },
              { src: "/assets/projects/crm-maquinia/imovel-detalhe.webp", alt: "Ficha de um apartamento com galeria, valores e proprietário", caption: "Ficha do imóvel" },
              { src: "/assets/projects/crm-maquinia/leads.webp", alt: "Lista de interessados com etapa do funil, score e responsável", caption: "Interessados e funil" },
              { src: "/assets/projects/crm-maquinia/integracoes.webp", alt: "Integrações com os portais imobiliários e status de publicação", caption: "Integração com portais" },
            ],
          },
          accent: "#6d28d9",
          live: "https://app.maquinia.com.br/",
          closedSource: "Código fechado — é o produto da empresa.",
        },
        {
          slug: "grounded-agent",
          title: "grounded-agent",
          context: "Open source, 2026",
          story: [
            "Uma versão pequena e executável do padrão que uso em produção. O LLM transforma a mensagem do cliente em saída em JSON schema e redige a resposta; código Python simples, com teste unitário, decide se busca, responde, agenda, pergunta ou transfere. Dado que falta nunca é chutado: vira transferência para uma pessoa.",
            "Um guardrail determinístico confere cada número e código de imóvel do rascunho contra os fatos. Rascunho bloqueado ganha uma nova tentativa com o motivo; se falhar de novo, sai uma resposta pronta. Com um responder que inventa números de propósito, 16 de 16 rascunhos foram bloqueados antes de chegar ao cliente.",
            "Evals de intenção, decisão e grounding rodam no CI, com um modo offline que não precisa de chave de API.",
          ],
          stack: ["Python", "Claude API", "JSON schema", "pytest", "CI"],
          image: "/assets/projects/grounded-agent.svg",
          imageAlt: "O pipeline do grounded-agent: Understand (LLM), Decide (código), Respond (LLM), Guardrail (código)",
          accent: "#1a1d1a",
          repo: GROUNDED_AGENT_REPO,
        },
        {
          slug: "sites-renderer",
          title: "Sites Renderer",
          context: "MaquinIA, 2026",
          story: [
            "Cada imobiliária pedia o próprio site, e manter dezenas de projetos quase iguais travava a entrega. Escrevi um motor em Next.js que monta cada site a partir dos dados da própria imobiliária: busca de imóvel por região no Mapbox, formulários com React Hook Form e Zod, imagens otimizadas com sharp e fontes servidas do nosso domínio, para o site abrir rápido no celular.",
            "Um código-base atende todas as imobiliárias, e o mesmo agente que atende no WhatsApp responde no site. O que era um projeto novo por contrato virou configuração.",
          ],
          stack: ["Next.js", "React", "Mapbox", "Zod", "Testing Library", "sharp"],
          image: "/assets/projects/sites-renderer.png",
          imageAlt: "Tela do Sites Renderer",
          gallery: {
            note: "Telas do site de demonstração, gerado pelo motor",
            shots: [
              { src: "/assets/projects/sites-renderer/home.webp", alt: "Página inicial de uma imobiliária com busca por voz e assistente de IA", caption: "Página inicial" },
              { src: "/assets/projects/sites-renderer/busca-mapa.webp", alt: "Busca de imóveis por bairro no mapa do Mapbox, com a opção de desenhar a área", caption: "Busca no mapa" },
              { src: "/assets/projects/sites-renderer/imovel.webp", alt: "Página de um imóvel com preço, conversa com a IA e pré-agendamento de visita", caption: "Página do imóvel" },
              { src: "/assets/projects/sites-renderer/destaques.webp", alt: "Imóveis em destaque com sugestões da IA e preço por metro quadrado", caption: "Destaques da IA" },
            ],
          },
          accent: "#4338ca",
          live: "https://exemplo.app.maquinia.com.br/",
          closedSource: "Código fechado — é o produto da empresa.",
        },
        {
          slug: "d-a-leiloes",
          title: "D.A — controle financeiro",
          shortTitle: "D.A Financeiro",
          context: "Projeto próprio, 2026",
          story: [
            "Uma operação de leilões controlava dinheiro em planilhas paralelas, sem histórico confiável e com todo mundo enxergando tudo. Construí o app que ocupou esse lugar: Next.js 16 com Server Actions, permissão por perfil no Supabase com RLS e validação com Zod em toda entrada — porque dado ruim na entrada é o que quebra o fechamento do mês.",
            "Entreguei em fatias verticais, cada uma por pull request e coberta por Vitest com relatório de cobertura.",
          ],
          stack: ["Next.js 16", "React 19", "TypeScript", "Supabase", "Zod", "Vitest"],
          image: "/assets/projects/d-a-leiloes.png",
          imageAlt: "Tela do D.A controle financeiro",
          accent: "#15803d",
          closedSource: "Repositório privado.",
        },
      ],
    },
    systemDesign: {
      title: "System design · CRM MaquinIA",
      lead: "O caminho de uma mensagem do lead, da chegada à resposta, e o que garante cada trecho. O modelo interpreta e redige; quem decide é código testado.",
      authorship: "Arquitetura desenhada por mim, implementada com o time",
      diagramLabel: "Caminho de uma mensagem do lead pelo CRM MaquinIA, da chegada à resposta",
      guaranteeLabel: "Garantia",
      stages: [
        {
          name: "Entrada",
          steps: [
            { name: "Chega", detail: "WhatsApp, portais imobiliários e site da imobiliária, por webhook assinado" },
            { name: "Agrupa", detail: "Mensagens seguidas esperam 10 s e viram um turno só" },
          ],
          guarantee: "Uma rajada de mensagens recebe uma resposta, não cinco.",
        },
        {
          name: "Agente",
          highlight: true,
          steps: [
            { name: "Entender", detail: "Um LLM lê a conversa e devolve JSON: intenção e filtros" },
            { name: "Decidir em código", detail: "Busca por conta, RAG e regras de negócio — sem LLM" },
            { name: "Responder", detail: "Um LLM redige só com os fatos que o código devolveu" },
            { name: "Trava de fatos", detail: "Bloqueia o rascunho que cita algo fora desses fatos" },
          ],
          guarantee: `Nada inventado: num eval de ${M.evalCases} casos, a invenção caiu de ${dec(M.hallucination.from)}% para ${dec(M.hallucination.to)}%.`,
        },
        {
          name: "Saída",
          steps: [
            { name: "Enfileira", detail: "Fila de envio no Postgres, gravada na mesma transação da resposta" },
            { name: "Envia", detail: "Despachante justo por número → motor do número (WAHA, Evolution ou Meta)" },
          ],
          guarantee: "Nenhuma mensagem se perde nem sai duas vezes.",
        },
      ],
      foundation: {
        name: "Por baixo de tudo",
        detail: "Um monólito modular em NestJS sobre PostgreSQL multi-tenant. Os módulos conversam por eventos, o trabalho pesado roda em filas e o SSE mantém a tela do corretor ao vivo.",
        guarantee: "Cada transação roda com o contexto do usuário, então a RLS filtra até o que passa pela API: um bug não vaza dado entre imobiliárias.",
        stack: ["NestJS", "PostgreSQL", "pgvector", "BullMQ", "SSE"],
      },
    },
    experience: {
      title: "Trajetória",
      lead: "De corrigir registro em sistema público a responder pela IA de um produto.",
      current: "atual",
      items: [
        {
          company: "MaquinIA",
          role: "AI Engineer",
          period: "mar 2026 — hoje",
          story: [
            `Respondo pela IA e pela arquitetura do CRM usado por ${M.agencies} imobiliárias. O agente de atendimento 24h atende ~${kPt(M.agentLeadsPerMonth)} leads por mês, com primeira resposta em ~${M.firstResponseMedianSeconds} s (mediana). Redesenhei o agente em torno de evals — Entender → código → Responder, com trava de fatos — e, num eval de ${M.evalCases} casos, a invenção caiu de ${dec(M.hallucination.from)}% para ${dec(M.hallucination.to)}% e o custo por turno caiu ${M.costPerTurnReduction}%.`,
            "Construí o RAG multi-tenant em pgvector e as instruções que cada imobiliária escreve para o próprio agente, em que as regras do sistema sempre vencem e um LLM aponta conflitos ao salvar. Com o time, fiz o copiloto do corretor, que mantém o CRM atualizado a partir da conversa no WhatsApp: estágio da negociação, funil, campos, documentos e resumos.",
            `IA além do chat: um modelo de visão classificou ${kPt(M.photosClassified)} fotos de imóveis por ambiente, e todo mês ${mil(M.audiosPerMonth)} áudios são transcritos e ${mil(M.leadScoresPerMonth)} leads recebem score. OpenAI, Claude e Gemini são escolhidos por tarefa, por qualidade, custo e latência, e agentes internos fazem revisão de código e monitoramento em produção.`,
            `Por baixo, engenharia de produto: PostgreSQL multi-tenant com RLS (${mil(M.leadsInDb)} leads, ${mil(M.propertiesInDb)} imóveis), API em NestJS e TypeScript com filas e processamento assíncrono, integrações com WhatsApp e portais, e CI.`,
          ],
          stack: ["TypeScript", "NestJS", "PostgreSQL", "pgvector", "BullMQ", "OpenAI", "Claude", "Gemini"],
          milestone: "Abri o padrão como open source no grounded-agent: 16 de 16 rascunhos inventados bloqueados.",
        },
        {
          company: "BecoDiagonal",
          role: "Desenvolvedor Júnior",
          period: "jul 2025 — jan 2026",
          story: [
            "Automatizei processos internos com LLMs e MCP (Model Context Protocol), conectando os modelos às ferramentas da empresa.",
            "Desenvolvi e lancei o catálogo digital da loja de ponta a ponta, em React, Node.js e PHP/Laravel, trabalhando direto com o cliente e o time de produto.",
          ],
          stack: ["LLMs", "MCP", "React", "Node.js", "PHP", "Laravel"],
        },
        {
          company: "JUCETINS — Junta Comercial do Tocantins",
          role: "Estagiário",
          period: "nov 2023 — jul 2025",
          story: [
            "Onde eu aprendi a levar dado a sério. Analisei e corrigi inconsistências de dados em MySQL e MariaDB, dei suporte a quem usava os sistemas internos e ajudei a melhorar processos. Foi aqui que entendi o custo de um dado errado, antes de aprender a construir o sistema que o evita.",
          ],
          stack: ["MySQL", "MariaDB", "SQL"],
        },
      ],
    },
    now: {
      title: "No que estou mexendo",
      lead: "Meus commits públicos mais recentes, direto do GitHub.",
      note: "Para o contexto do trabalho privado, veja o",
      link: "meu GitHub",
    },
    github: {
      title: "No GitHub",
      lead: "Boa parte do meu trabalho vive em repositório privado de empresa. Estes são os públicos que valem abrir.",
      featured: [
        {
          name: "grounded-agent",
          description: "Um agente LLM de atendimento que não consegue enviar um número que não esteja nos dados. Regras em código, guardrail de grounding, evals no CI.",
        },
        {
          name: "clone-tabnews-ia",
          description: "Repositório de estudo, acompanhando o curso.dev/ia.",
        },
        {
          name: "ordermanagmentapi",
          description: "API de gerenciamento de pedidos em Node.js e TypeScript, com PostgreSQL no Docker Compose e testes.",
        },
      ],
      updated: "atualizado",
    },
    stack: {
      title: "Stack",
      lead: "IA, onde está a maior parte do meu trabalho:",
      groups: STACK_PT,
      primary: STACK_PT[0].items,
      secondaryLead: "E o backend, os dados, a infra e o front por baixo:",
      secondary: STACK_PT.slice(1).flatMap((group) => group.items),
    },
    about: {
      title: "Sobre",
      body: [
        "Gosto da parte do trabalho com IA que vem depois da demo: decidir o que o modelo pode decidir e o que fica no código, e provar que uma mudança melhorou as coisas antes de o cliente ver.",
        "Trabalho de ponta a ponta, da rotina de uma imobiliária ao banco, à API e ao deploy. Muito do que construí veio de ver como o corretor trabalha de verdade. Entrego em fatias verticais: cada pedaço nasce completo, com teste, e passa por pull request. Sistema com usuário de verdade não perdoa desleixo, e eu já vi de perto o estrago que um dado errado faz.",
      ],
      education: {
        label: "Formação",
        degree: "Bacharelado em Engenharia de Software",
        school: "UNIALFA — Centro Universitário Alves Faria",
        period: "2025 — 2029 (em andamento)",
      },
      languages: {
        label: "Idiomas",
        items: [
          { name: "Português", level: "nativo" },
          { name: "Inglês", level: "intermediário, leitura e escrita técnicas" },
        ],
      },
    },
    contact: {
      title: "Vamos conversar",
      lead: "Estou aberto a vagas de AI Engineer, remoto ou em Goiânia. Me escreva.",
      copy: "Copiar",
      copied: "Copiado",
      resume: "Baixar currículo",
    },
    footer: {
      note: "Feito em Astro, React e Tailwind, em Goiânia.",
      source: "Código deste site",
    },
    langBanner: {
      text: "Este site também está em português.",
      cta: "Ler em português",
      dismiss: "Fechar",
    },
  },
};

export const getContent = (locale: Locale): Content => content[locale];
