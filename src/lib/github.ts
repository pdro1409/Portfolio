import { PROFILE, type FeaturedRepo } from "../data/content";

export type Commit = {
  mensagem: string;
  repositorio: string;
  url: string;
  data: string;
};

const USUARIO = PROFILE.github.split("/").pop() ?? "pdro1409";
const LIMITE = 5;
const LIMITE_POR_REPO = 2;

const TIMEOUT_MS = 6000;

/**
 * Cabeçalhos da API. Com GITHUB_TOKEN no ambiente do build, vai também o Bearer
 * (limite maior); sem ele, a API pública. O token nunca é logado.
 */
export function cabecalhos(): Record<string, string> {
  const base: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "devpdro-portfolio",
  };
  const token =
    (typeof process !== "undefined" ? process.env?.GITHUB_TOKEN : undefined) ||
    (import.meta.env?.GITHUB_TOKEN as string | undefined);
  if (token) base.Authorization = `Bearer ${token}`;
  return base;
}

/*
 * Cache por módulo: o build gera EN e PT no mesmo processo, e as duas páginas
 * dividem as mesmas requisições. Só vale sem fetcher injetado, então os testes
 * (que sempre injetam) nunca se enxergam.
 */
let commitsEmCache: Promise<Commit[]> | undefined;
const metadadosEmCache = new Map<string, Promise<RespostaRepo | null>>();

type ItemBuscaCommit = {
  html_url?: string;
  author?: { login?: string } | null;
  repository?: { name?: string; private?: boolean; owner?: { login?: string } };
  commit?: { message?: string; author?: { date?: string } };
};

const mesmoUsuario = (login: unknown): boolean =>
  typeof login === "string" && login.toLowerCase() === USUARIO.toLowerCase();

/**
 * Só entra commit público, em repositório do próprio usuário, com o login do
 * GitHub dele como autor e link para github.com. Com GITHUB_TOKEN, a busca
 * também enxergaria repositórios privados; e qualquer um pode assinar um commit
 * com o e-mail público dele num repo próprio. O filtro da query não basta.
 */
function commitPublicoDoUsuario(item: ItemBuscaCommit): boolean {
  return (
    item?.repository?.private === false &&
    mesmoUsuario(item.repository.owner?.login) &&
    mesmoUsuario(item.author?.login) &&
    typeof item.html_url === "string" &&
    item.html_url.startsWith("https://github.com/")
  );
}

/**
 * Últimos commits públicos, lidos no build pela busca de commits do GitHub.
 *
 * A API de eventos parou de trazer os commits nos PushEvents, por isso a busca:
 * uma requisição, já ordenada pela data do autor. A query pede só repositórios
 * públicos do próprio usuário (`user:` e `is:public`), e cada item ainda passa
 * por `commitPublicoDoUsuario`, porque com GITHUB_TOKEN a busca também vê
 * repositórios privados. Qualquer falha — rede, limite de requisições, formato inesperado —
 * devolve lista vazia, e a lista some em vez de quebrar o build.
 */
export function buscarCommits(fetcher?: typeof fetch): Promise<Commit[]> {
  if (fetcher) return lerCommits(fetcher);
  commitsEmCache ??= lerCommits(fetch);
  return commitsEmCache;
}

async function lerCommits(fetcher: typeof fetch): Promise<Commit[]> {
  try {
    const usuario = encodeURIComponent(USUARIO);
    const q = [`author:${usuario}`, `user:${usuario}`, "is:public"].join("+");
    const resposta = await fetcher(
      `https://api.github.com/search/commits?q=${q}&sort=author-date&order=desc&per_page=20`,
      { headers: cabecalhos(), signal: AbortSignal.timeout(TIMEOUT_MS) },
    );

    if (!resposta.ok) return [];

    const corpo = (await resposta.json()) as { items?: ItemBuscaCommit[] } | null;
    const itens = corpo?.items;
    if (!Array.isArray(itens)) return [];

    const commits: Commit[] = [];
    const vistos = new Set<string>();
    const porRepo = new Map<string, number>();

    for (const item of itens) {
      if (!commitPublicoDoUsuario(item)) continue;
      const repositorio = item?.repository?.name;
      const url = item?.html_url;
      const data = item?.commit?.author?.date;
      const bruta = item?.commit?.message;
      if (!repositorio || !url || !data || typeof bruta !== "string") continue;

      // Só a primeira linha interessa, e merge não conta como trabalho.
      const mensagem = bruta.split("\n")[0].trim();
      if (!mensagem || mensagem.startsWith("Merge ")) continue;
      if (vistos.has(mensagem)) continue;
      // No máximo dois por repositório, para a lista não virar um repo só.
      const doRepo = porRepo.get(repositorio) ?? 0;
      if (doRepo >= LIMITE_POR_REPO) continue;
      vistos.add(mensagem);
      porRepo.set(repositorio, doRepo + 1);

      commits.push({ mensagem, repositorio, url, data });
      if (commits.length >= LIMITE) break;
    }

    return commits;
  } catch {
    return [];
  }
}

export type RepoInfo = {
  name: string;
  description: string;
  url: string;
  language?: string;
  updatedAt?: string;
};

type RespostaRepo = { language?: string | null; pushed_at?: string | null };

/**
 * Repositórios em destaque: a lista e a descrição são curadas em content.ts;
 * da API (pública, ou com GITHUB_TOKEN se houver) vêm só linguagem e data do último push.
 *
 * Sempre devolve um item por repositório, na ordem de `featured`. Qualquer
 * falha da API (rede, 403 de limite, formato inesperado) só esconde os
 * metadados daquele item — a seção não depende da API para aparecer.
 */
export async function buscarRepos(
  featured: FeaturedRepo[],
  fetcher?: typeof fetch,
): Promise<RepoInfo[]> {
  return Promise.all(
    featured.map(async ({ name, description }) => {
      const info: RepoInfo = {
        name,
        description,
        url: `https://github.com/${USUARIO}/${name}`,
      };
      const meta = await buscarMetadados(name, fetcher);
      if (meta?.language) info.language = meta.language;
      if (meta?.pushed_at) info.updatedAt = meta.pushed_at;
      return info;
    }),
  );
}

function buscarMetadados(nome: string, fetcher?: typeof fetch): Promise<RespostaRepo | null> {
  if (fetcher) return lerMetadados(nome, fetcher);
  let emCache = metadadosEmCache.get(nome);
  if (!emCache) {
    emCache = lerMetadados(nome, fetch);
    metadadosEmCache.set(nome, emCache);
  }
  return emCache;
}

async function lerMetadados(nome: string, fetcher: typeof fetch): Promise<RespostaRepo | null> {
  try {
    const resposta = await fetcher(`https://api.github.com/repos/${USUARIO}/${nome}`, {
      headers: cabecalhos(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!resposta.ok) return null;
    const corpo = (await resposta.json()) as RespostaRepo;
    return corpo && typeof corpo === "object" ? corpo : null;
  } catch {
    return null;
  }
}

/** "há 3 dias" / "3 days ago", a partir da data do commit. */
export function tempoRelativo(iso: string, locale: "pt" | "en"): string {
  const dias = Math.round((Date.now() - new Date(iso).getTime()) / 86_400_000);
  const formatador = new Intl.RelativeTimeFormat(
    locale === "pt" ? "pt-BR" : "en",
    { numeric: "auto" },
  );

  if (dias < 1) return formatador.format(0, "day");
  if (dias < 30) return formatador.format(-dias, "day");
  return formatador.format(-Math.round(dias / 30), "month");
}
