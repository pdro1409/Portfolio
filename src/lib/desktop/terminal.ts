/**
 * Interpretador do Prompt de comando (cmd.exe) do desktop XP.
 *
 * Função pura: recebe a linha digitada e o conteúdo do site e devolve as
 * linhas a imprimir mais um efeito opcional (limpar, fechar, abrir janela,
 * mudar cor). O componente só desenha e executa o efeito. Todo fato pessoal
 * sai de `content.ts` — aqui ficam apenas os textos da "interface" do cmd.
 */
import { PROFILE, type Content, type Locale } from "../../data/content";

export type TerminalApp = "explorer" | "notepad" | "outlook" | "ie";

export type TerminalEffect =
  | { type: "clear" }
  | { type: "exit" }
  | { type: "color"; fg: string; bg: string }
  | { type: "openProject"; slug: string }
  | { type: "openApp"; app: TerminalApp };

export type TerminalResult = { lines: string[]; effect?: TerminalEffect };

export type TerminalContext = {
  content: Content;
  locale: Locale;
  cwd?: string;
  /** Relógio injetado para `date`/`time`; sem ele, usa a hora atual. */
  now?: Date;
};

type Handler = (args: string, ctx: TerminalContext) => TerminalResult;

export const HOME_PATH = "C:\\Documents and Settings\\Pedro";
export const PROMPT = `${HOME_PATH}>`;

/** As 16 cores clássicas do console, na ordem dos dígitos hexadecimais. */
const CMD_PALETTE = [
  "#000000", "#000080", "#008000", "#008080",
  "#800000", "#800080", "#808000", "#C0C0C0",
  "#808080", "#0000FF", "#00FF00", "#00FFFF",
  "#FF0000", "#FF00FF", "#FFFF00", "#FFFFFF",
] as const;

/** `color 07`: cinza-claro sobre preto, o padrão do cmd. */
export const DEFAULT_COLORS = { bg: CMD_PALETTE[0], fg: CMD_PALETTE[7] } as const;

const CITY = "Goiânia"; // mesma cidade de hero.intro e contact.lead

type Strings = {
  version: string;
  hint: string;
  unknown: (token: string) => string;
  help: readonly (readonly [string, string])[];
  whoami: readonly [string, string, string, string];
  dirHeader: string;
  dirCount: (n: number) => string;
  dirHint: (slug: string) => string;
  openUsage: string;
  opening: (title: string) => string;
  fileNotFound: string;
  pathNotFound: string;
  listHint: string;
  askTitle: string;
  askHint: string;
  askUnknown: string;
  colorIntro: readonly string[];
  colorNames: readonly string[];
  colorExample: string;
  dateLabel: string;
  timeLabel: string;
  weekdays: readonly string[];
  echoOn: string;
  sudo: string;
  denied: string;
  doom: string;
};

const PT: Strings = {
  version: "Microsoft Windows XP [versão 5.1.2600]",
  hint: 'Digite "help" para ver os comandos. Ou "ask" para me entrevistar sem marcar reunião.',
  unknown: (t) =>
    `'${t}' não é reconhecido como um comando interno ou externo, um programa operável ou um arquivo em lotes.`,
  help: [
    ["help, ajuda", "Mostra esta lista."],
    ["whoami", "Quem está do outro lado do teclado."],
    ["projetos, dir", "Lista os projetos."],
    ["open <n|nome>", "Abre um projeto pelo número ou pelo nome."],
    ["stack", "As ferramentas que uso."],
    ["contato", "E-mail, LinkedIn e GitHub."],
    ["ask [n]", "Perguntas frequentes, com resposta."],
    ["explorer, notepad", "Abre o programa (também: outlook, iexplore)."],
    ["color [XY]", "Muda as cores do console (ex.: color 0A)."],
    ["date, time", "Data e hora atuais."],
    ["echo <texto>", "Repete o texto."],
    ["ver", "Versão do Windows."],
    ["cls", "Limpa a tela."],
    ["exit", "Fecha o Prompt de comando."],
  ],
  whoami: ["Nome", "Cargo", "Empresa", "Cidade"],
  dirHeader: " Pasta de",
  dirCount: (n) => `${n} pasta(s)`,
  dirHint: (slug) => `Digite "open 1" ou "open ${slug}" para abrir um projeto.`,
  openUsage: "Uso: open <número ou nome do projeto>",
  opening: (title) => `Abrindo ${title}...`,
  fileNotFound: "O sistema não pode encontrar o arquivo especificado.",
  pathNotFound: "O sistema não pode encontrar o caminho especificado.",
  listHint: 'Digite "projetos" para ver a lista.',
  askTitle: "Perguntas frequentes — respondidas sem precisar marcar reunião:",
  askHint: 'Digite "ask 1" para ouvir a resposta.',
  askUnknown: 'Essa pergunta eu ainda não tenho. Digite "ask" para ver a lista.',
  colorIntro: [
    "Define as cores padrão de primeiro e segundo plano do console.",
    "",
    "COLOR [atr]",
    "",
    "  atr   Dois dígitos hexadecimais: o primeiro é o fundo, o segundo o texto.",
    "        Fundo e texto não podem ser da mesma cor.",
    "",
  ],
  colorNames: [
    "Preto", "Azul", "Verde", "Verde-água", "Vermelho", "Roxo", "Amarelo", "Branco",
    "Cinza", "Azul claro", "Verde claro", "Verde-água claro", "Vermelho claro", "Lilás",
    "Amarelo claro", "Branco brilhante",
  ],
  colorExample: 'Exemplo: "COLOR 0A" produz texto verde-claro sobre fundo preto.',
  dateLabel: "A data atual é:",
  timeLabel: "A hora atual é:",
  weekdays: ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"],
  echoOn: "ECHO está ativado.",
  sudo: "Este não é o Linux. Mas boa tentativa.",
  denied: "Acesso negado. Controle de acesso por papel: você é visitante, não administrador.",
  doom: "Ainda carregando o WAD...",
};

const EN: Strings = {
  version: "Microsoft Windows XP [Version 5.1.2600]",
  hint: 'Type "help" to see the commands. Or "ask" to interview me without booking a meeting.',
  unknown: (t) =>
    `'${t}' is not recognized as an internal or external command, operable program or batch file.`,
  help: [
    ["help", "Shows this list."],
    ["whoami", "Who is on the other side of the keyboard."],
    ["projects, dir", "Lists the projects."],
    ["open <n|name>", "Opens a project by number or name."],
    ["stack", "The tools I use."],
    ["contact", "Email, LinkedIn and GitHub."],
    ["ask [n]", "Frequently asked questions, answered."],
    ["explorer, notepad", "Opens the program (also: outlook, iexplore)."],
    ["color [XY]", "Changes the console colors (e.g. color 0A)."],
    ["date, time", "Current date and time."],
    ["echo <text>", "Repeats the text."],
    ["ver", "Windows version."],
    ["cls", "Clears the screen."],
    ["exit", "Closes the Command Prompt."],
  ],
  whoami: ["Name", "Role", "Company", "City"],
  dirHeader: " Directory of",
  dirCount: (n) => `${n} Dir(s)`,
  dirHint: (slug) => `Type "open 1" or "open ${slug}" to open a project.`,
  openUsage: "Usage: open <project number or name>",
  opening: (title) => `Opening ${title}...`,
  fileNotFound: "The system cannot find the file specified.",
  pathNotFound: "The system cannot find the path specified.",
  listHint: 'Type "projects" to see the list.',
  askTitle: "Frequently asked questions — answered without booking a meeting:",
  askHint: 'Type "ask 1" to hear the answer.',
  askUnknown: 'I don\'t have that question yet. Type "ask" to see the list.',
  colorIntro: [
    "Sets the default console foreground and background colors.",
    "",
    "COLOR [attr]",
    "",
    "  attr   Two hex digits: the first is the background, the second the text.",
    "         Background and text cannot be the same color.",
    "",
  ],
  colorNames: [
    "Black", "Blue", "Green", "Aqua", "Red", "Purple", "Yellow", "White",
    "Gray", "Light Blue", "Light Green", "Light Aqua", "Light Red", "Light Purple",
    "Light Yellow", "Bright White",
  ],
  colorExample: 'Example: "COLOR 0A" produces light green on black.',
  dateLabel: "The current date is:",
  timeLabel: "The current time is:",
  weekdays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  echoOn: "ECHO is on.",
  sudo: "This isn't Linux. Nice try, though.",
  denied: "Access is denied. Role-based access control: you're a visitor, not an admin.",
  doom: "Still loading the WAD...",
};

const STRINGS: Record<Locale, Strings> = { pt: PT, en: EN };

const t = (ctx: TerminalContext): Strings => STRINGS[ctx.locale];

const print = (...lines: string[]): TerminalResult => ({ lines });

/** Primeiras linhas da janela, como o cmd do XP ao abrir. */
export function bannerLines(locale: Locale): string[] {
  const s = STRINGS[locale];
  return [s.version, "(C) Copyright 1985-2001 Microsoft Corp.", "", s.hint, ""];
}

/* ---------- Perguntas: só perguntas que o content.ts responde ---------- */

type Question = { pt: string; en: string; answer: (c: Content) => string[] };

const techNames = (items: Content["stack"]["primary"]) => items.map((i) => i.name).join(", ");

const QUESTIONS: readonly Question[] = [
  {
    pt: "Qual sua stack favorita?",
    en: "What's your favorite stack?",
    answer: (c) => [`${c.stack.lead} ${techNames(c.stack.primary)}.`],
  },
  {
    pt: "O que você está construindo agora?",
    en: "What are you building right now?",
    answer: (c) => [c.experience.items[0]?.story[0] ?? ""],
  },
  {
    pt: "Onde você estudou?",
    en: "Where did you study?",
    answer: ({ about: { education: e } }) => [`${e.degree} — ${e.school} (${e.period})`],
  },
  {
    pt: "Que idiomas você fala?",
    en: "Which languages do you speak?",
    answer: (c) => c.about.languages.items.map((l) => `${l.name} (${l.level})`),
  },
  {
    pt: "O que você gosta no trabalho com IA?",
    en: "What do you like about AI work?",
    answer: (c) => [c.about.body[0] ?? ""],
  },
  {
    pt: "Como você trabalha?",
    en: "How do you work?",
    answer: (c) => [c.about.body[1] ?? ""],
  },
  {
    pt: "Está aberto a propostas?",
    en: "Are you open to offers?",
    answer: (c) => [c.contact.lead, PROFILE.email],
  },
];

const ask: Handler = (args, ctx) => {
  const s = t(ctx);
  if (!args) {
    const list = QUESTIONS.map((q, i) => `  ${String(i + 1).padStart(2)}. ${q[ctx.locale]}`);
    return print(s.askTitle, "", ...list, "", s.askHint);
  }
  const question = /^\d+$/.test(args) ? QUESTIONS[Number(args) - 1] : undefined;
  if (!question) return print(s.askUnknown);
  return print(`> ${question[ctx.locale]}`, "", ...question.answer(ctx.content));
};

/* ---------- Comandos de conteúdo ---------- */

const help: Handler = (_args, ctx) => {
  const rows = t(ctx).help;
  const width = Math.max(...rows.map(([name]) => name.length)) + 3;
  return print(...rows.map(([name, desc]) => `${name.padEnd(width)}${desc}`));
};

const whoami: Handler = (_args, ctx) => {
  const [nameLabel, roleLabel, companyLabel, cityLabel] = t(ctx).whoami;
  const job = ctx.content.experience.items[0];
  const row = (label: string, value: string) => `${`${label}:`.padEnd(10)}${value}`;
  return print(
    row(nameLabel, PROFILE.name),
    row(roleLabel, job ? `${job.role} (${job.period})` : ""),
    row(companyLabel, job?.company ?? ""),
    row(cityLabel, CITY),
  );
};

const projects: Handler = (_args, ctx) => {
  const s = t(ctx);
  const { title, items } = ctx.content.projects;
  const width = Math.max(...items.map((p) => p.title.length));
  const rows = items.map(
    (p, i) => `  ${String(i + 1).padStart(2)}  <DIR>  ${p.title.padEnd(width)}  ${p.context}`,
  );
  const hint = items[0] ? ["", s.dirHint(items[0].slug)] : [];
  return print(
    `${s.dirHeader} ${HOME_PATH}\\${title}`,
    "",
    ...rows,
    `${" ".repeat(15)}${s.dirCount(items.length)}`,
    ...hint,
  );
};

const open: Handler = (args, ctx) => {
  const s = t(ctx);
  if (!args) return print(s.openUsage, s.listHint);
  const items = ctx.content.projects.items;
  const wanted = args.toLowerCase();
  const project = /^\d+$/.test(wanted)
    ? items[Number(wanted) - 1]
    : items.find((p) => p.slug.toLowerCase() === wanted);
  if (!project) return print(s.fileNotFound, s.listHint);
  return { lines: [s.opening(project.title)], effect: { type: "openProject", slug: project.slug } };
};

const stack: Handler = (_args, ctx) => {
  const { lead, primary, secondaryLead, secondary } = ctx.content.stack;
  return print(lead, `  ${techNames(primary)}`, "", secondaryLead, `  ${techNames(secondary)}`);
};

const contact: Handler = (_args, ctx) =>
  print(
    ctx.content.contact.lead,
    "",
    `  E-mail    ${PROFILE.email}`,
    `  LinkedIn  ${PROFILE.linkedin}`,
    `  GitHub    ${PROFILE.github}`,
  );

/* ---------- Comandos do sistema ---------- */

const colorHelp = (s: Strings): TerminalResult => {
  const half = s.colorNames.length / 2;
  const table = s.colorNames.slice(0, half).map((name, i) => {
    const right = s.colorNames[i + half] ?? "";
    return `    ${i.toString(16).toUpperCase()} = ${name.padEnd(18)}${(i + half).toString(16).toUpperCase()} = ${right}`;
  });
  return print(...s.colorIntro, ...table, "", s.colorExample);
};

/** Como no cmd: um dígito muda só o texto; dois são fundo e texto. */
const color: Handler = (args, ctx) => {
  if (!args) return { lines: [], effect: { type: "color", ...DEFAULT_COLORS } };
  if (!/^[0-9a-f]{1,2}$/i.test(args)) return colorHelp(t(ctx));
  const digits = args.length === 1 ? `0${args}` : args;
  const bg = parseInt(digits[0], 16);
  const fg = parseInt(digits[1], 16);
  if (bg === fg) return colorHelp(t(ctx));
  return { lines: [], effect: { type: "color", bg: CMD_PALETTE[bg], fg: CMD_PALETTE[fg] } };
};

const pad2 = (n: number) => String(n).padStart(2, "0");

const date: Handler = (_args, ctx) => {
  const s = t(ctx);
  const now = ctx.now ?? new Date();
  const [dd, mm, yyyy] = [pad2(now.getDate()), pad2(now.getMonth() + 1), now.getFullYear()];
  const body = ctx.locale === "pt" ? `${dd}/${mm}/${yyyy}` : `${mm}/${dd}/${yyyy}`;
  return print(`${s.dateLabel} ${s.weekdays[now.getDay()]} ${body}`);
};

const time: Handler = (_args, ctx) => {
  const now = ctx.now ?? new Date();
  const decimal = ctx.locale === "pt" ? "," : ".";
  const clock = [now.getHours(), now.getMinutes(), now.getSeconds()].map(pad2).join(":");
  const hundredths = pad2(Math.floor(now.getMilliseconds() / 10));
  return print(`${t(ctx).timeLabel} ${clock}${decimal}${hundredths}`);
};

const cd: Handler = (args, ctx) =>
  args ? print(t(ctx).pathNotFound) : print(ctx.cwd ?? HOME_PATH);

/** Programas que o cmd sabe chamar pelo nome, como no Executar do XP. */
const APPS: Record<string, TerminalApp> = {
  explorer: "explorer",
  notepad: "notepad",
  outlook: "outlook",
  msimn: "outlook",
  iexplore: "ie",
};

const launch = (app: TerminalApp): TerminalResult => ({ lines: [], effect: { type: "openApp", app } });

const start: Handler = (args, ctx) => {
  const app = APPS[args.toLowerCase()];
  return app ? launch(app) : print(t(ctx).fileNotFound);
};

const COMMANDS: Record<string, Handler> = {
  help, ajuda: help, "/?": help,
  whoami,
  projetos: projects, projects, dir: projects,
  open, abrir: open,
  stack,
  contato: contact, contact,
  ask, perguntar: ask,
  cls: () => ({ lines: [], effect: { type: "clear" } }),
  clear: () => ({ lines: [], effect: { type: "clear" } }),
  exit: () => ({ lines: [], effect: { type: "exit" } }),
  color,
  ver: (_args, ctx) => print(t(ctx).version),
  date,
  time,
  echo: (args, ctx) => print(args || t(ctx).echoOn),
  cd,
  start,
  ...Object.fromEntries(Object.entries(APPS).map(([name, app]) => [name, () => launch(app)])),
  sudo: (_args, ctx) => print(t(ctx).sudo),
  doom: (_args, ctx) => print(t(ctx).doom),
};

/** Apagar o disco não é um comando, é um pedido de desculpas futuro. */
const DESTRUCTIVE = [/^rm\s+-(rf|fr)\b/i, /^del\s+\/[sq]\s+\/[sq]\b/i, /^format\s+c:/i];

export function run(input: string, ctx: TerminalContext): TerminalResult {
  const line = input.trim();
  if (!line) return { lines: [] };
  if (DESTRUCTIVE.some((re) => re.test(line))) return print(t(ctx).denied);

  const space = line.search(/\s/);
  const token = space === -1 ? line : line.slice(0, space);
  const args = space === -1 ? "" : line.slice(space).trim();
  const handler = Object.hasOwn(COMMANDS, token.toLowerCase())
    ? COMMANDS[token.toLowerCase()]
    : undefined;

  return handler ? handler(args, ctx) : print(t(ctx).unknown(token));
}
