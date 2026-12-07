import { METRICS, type Locale } from "../../../data/content";

/**
 * Textos dos apps "sociais" (IE com o perfil, Outlook, MSN, Media Player).
 * Os depoimentos são humor assumido: quem "escreve" são as ferramentas, e
 * cada frase se apoia num fato do content.ts.
 */
const text = {
  pt: {
    ie: {
      address: "Endereço",
      go: "Ir",
      nav: ["Voltar", "Avançar", "Parar", "Atualizar", "Página inicial"],
      status: "Concluído",
      profileTitle: "perfil de Pedro Augusto",
      about: "quem sou eu",
      communities: "comunidades",
      testimonials: "depoimentos",
      projects: "meus projetos",
      fans: "fãs",
      fansValue: `${METRICS.agencies} imobiliárias usando o CRM todo dia`,
      relationship: "relacionamento",
      relationshipValue: "sério com TypeScript",
      here: "aqui desde",
      hereValue: "2023",
      openProject: "abrir",
    },
    testimonials: [
      { from: "PostgreSQL", text: "o controle de acesso dele mora em mim. nunca deixou um cliente ver o dado do outro. confio." },
      { from: "Playwright", text: "me roda no caminho crítico antes de cada entrega. às vezes eu acho bug antes do cliente, e ele agradece." },
      { from: "Zod", text: "no D.A ele não deixa passar um dado sem eu olhar. dado errado na entrada é o que quebra o fechamento do mês." },
      { from: "Docker", text: "padronizou os ambientes comigo. agora ninguém fala \"na minha máquina funciona\"." },
      { from: "Redis", text: "montou fila e cache comigo pro sistema aguentar o crescimento. a gente se dá bem." },
    ],
    outlook: {
      title: "Nova mensagem",
      to: "Para:",
      subject: "Assunto:",
      subjectDefault: "Vi seu portfólio",
      body: "Olá, Pedro!\n\n",
      send: "Enviar",
      copy: "Copiar endereço",
      copied: "Endereço copiado",
      sendHint: "Enviar abre o seu programa de e-mail com a mensagem pronta.",
    },
    msn: {
      status: "(Online)",
      personal: `Construindo a IA do CRM que ${METRICS.agencies} imobiliárias usam`,
      online: "Online",
      offline: "Offline",
      nudge: "Chamar a atenção",
      open: "Abrir perfil",
      placeholder: "Digite uma mensagem…",
      chatWith: "Conversa com",
      says: "diz:",
      contacts: {
        linkedin: { name: "LinkedIn", note: "vagas, recomendações, carreira", hello: "Oi! O Pedro está aberto a vagas de AI Engineer, remoto ou em Goiânia. Quer ver o perfil completo?" },
        github: { name: "GitHub", note: "código aberto e commits", hello: "E aí! O código aberto dele está aqui, incluindo o grounded-agent e este site. Quer dar uma olhada?" },
        email: { name: "E-mail", note: "o jeito mais rápido", hello: "Prefere e-mail? Escreve para ele, a resposta costuma ser rápida." },
      },
      reply: "Abre aí que eu já te passo o link 👉",
    },
    wmp: {
      nowPlaying: "Reproduzindo agora",
      noMedia: "Nenhuma mídia carregada ainda.",
      noMediaHint: "A trilha sonora chega quando o link do vídeo for configurado.",
      library: "Biblioteca de mídia",
    },
  },
  en: {
    ie: {
      address: "Address",
      go: "Go",
      nav: ["Back", "Forward", "Stop", "Refresh", "Home"],
      status: "Done",
      profileTitle: "Pedro Augusto's profile",
      about: "about me",
      communities: "communities",
      testimonials: "testimonials",
      projects: "my projects",
      fans: "fans",
      fansValue: `${METRICS.agencies} real estate agencies using the CRM every day`,
      relationship: "relationship",
      relationshipValue: "serious with TypeScript",
      here: "member since",
      hereValue: "2023",
      openProject: "open",
    },
    testimonials: [
      { from: "PostgreSQL", text: "his access control lives inside me. never once let a client see another client's data. trusted." },
      { from: "Playwright", text: "runs me across the critical path before every release. sometimes I find the bug before the client does." },
      { from: "Zod", text: "on D.A he won't let a single value in without me checking it. bad input is what breaks month-end." },
      { from: "Docker", text: "standardized every environment with me. nobody says \"works on my machine\" anymore." },
      { from: "Redis", text: "built queues and caching with me so the system holds up as it grows. we get along." },
    ],
    outlook: {
      title: "New Message",
      to: "To:",
      subject: "Subject:",
      subjectDefault: "Saw your portfolio",
      body: "Hi Pedro,\n\n",
      send: "Send",
      copy: "Copy address",
      copied: "Address copied",
      sendHint: "Send opens your email app with the message ready to go.",
    },
    msn: {
      status: "(Online)",
      personal: `Building the AI of the CRM ${METRICS.agencies} real estate agencies use`,
      online: "Online",
      offline: "Offline",
      nudge: "Send a nudge",
      open: "Open profile",
      placeholder: "Type a message…",
      chatWith: "Chatting with",
      says: "says:",
      contacts: {
        linkedin: { name: "LinkedIn", note: "roles, recommendations, career", hello: "Hi! Pedro is open to AI Engineer roles, remote or in Goiânia. Want to see the full profile?" },
        github: { name: "GitHub", note: "open source and commits", hello: "Hey! His open source code lives here, including grounded-agent and this very site. Take a look?" },
        email: { name: "Email", note: "the fastest way", hello: "Rather use email? Write to him, replies are usually quick." },
      },
      reply: "Open it and I'll pass you the link 👉",
    },
    wmp: {
      nowPlaying: "Now Playing",
      noMedia: "No media loaded yet.",
      noMediaHint: "The soundtrack arrives once the video link is set.",
      library: "Media Library",
    },
  },
} as const;

export type SocialText = (typeof text)[Locale];

export const getSocialText = (locale: Locale): SocialText => text[locale];
