import { afterEach, describe, expect, it, vi } from "vitest";
import type { FeaturedRepo } from "../data/content";
import { buscarCommits, buscarRepos, cabecalhos } from "./github";

const FEATURED: FeaturedRepo[] = [
  { name: "grounded-agent", description: "Descrição curada do grounded-agent." },
  { name: "clone-tabnews-ia", description: "Descrição curada do clone." },
  { name: "ordermanagmentapi", description: "Descrição curada da API." },
];

function respostaJson(corpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("buscarRepos", () => {
  it("API ok: preenche linguagem e atualização, mantém a descrição curada", async () => {
    const fetcher = vi.fn(async () =>
      respostaJson({
        language: "Python",
        pushed_at: "2026-11-30T12:00:00Z",
        description: "descrição da API que não deve aparecer",
      }),
    );

    const [repo] = await buscarRepos([FEATURED[0]], fetcher as typeof fetch);

    expect(repo).toEqual({
      name: "grounded-agent",
      description: "Descrição curada do grounded-agent.",
      url: "https://github.com/pdro1409/grounded-agent",
      language: "Python",
      updatedAt: "2026-11-30T12:00:00Z",
    });
    expect(fetcher).toHaveBeenCalledWith(
      "https://api.github.com/repos/pdro1409/grounded-agent",
      expect.objectContaining({
        headers: expect.objectContaining({
          Accept: "application/vnd.github+json",
          "User-Agent": "devpdro-portfolio",
        }),
      }),
    );
  });

  it("API 403: item presente, sem metadados", async () => {
    const fetcher = vi.fn(async () => respostaJson({ message: "rate limit" }, 403));

    const repos = await buscarRepos([FEATURED[0]], fetcher as typeof fetch);

    expect(repos).toEqual([
      {
        name: "grounded-agent",
        description: "Descrição curada do grounded-agent.",
        url: "https://github.com/pdro1409/grounded-agent",
      },
    ]);
  });

  it("exceção do fetch: item presente, sem metadados, sem lançar", async () => {
    const fetcher = vi.fn(async () => {
      throw new Error("sem rede");
    });

    const repos = await buscarRepos(FEATURED, fetcher as typeof fetch);

    expect(repos).toHaveLength(3);
    for (const repo of repos) {
      expect(repo.language).toBeUndefined();
      expect(repo.updatedAt).toBeUndefined();
    }
  });

  it("JSON sem language: item presente, sem linguagem", async () => {
    const fetcher = vi.fn(async () => respostaJson({ language: null }));

    const [repo] = await buscarRepos([FEATURED[1]], fetcher as typeof fetch);

    expect(repo.name).toBe("clone-tabnews-ia");
    expect(repo.description).toBe("Descrição curada do clone.");
    expect(repo.language).toBeUndefined();
    expect(repo.updatedAt).toBeUndefined();
  });

  it("devolve na mesma ordem de featured, mesmo com respostas fora de ordem", async () => {
    const atrasos: Record<string, number> = {
      "grounded-agent": 30,
      "clone-tabnews-ia": 0,
      ordermanagmentapi: 10,
    };
    const fetcher = vi.fn(async (url: string) => {
      const nome = url.split("/").pop() ?? "";
      await new Promise((r) => setTimeout(r, atrasos[nome]));
      return respostaJson({ language: "TypeScript", pushed_at: "2026-11-01T00:00:00Z" });
    });

    const repos = await buscarRepos(FEATURED, fetcher as unknown as typeof fetch);

    expect(repos.map((r) => r.name)).toEqual([
      "grounded-agent",
      "clone-tabnews-ia",
      "ordermanagmentapi",
    ]);
  });
});

type ItemBusca = {
  html_url: string;
  author: { login: string } | null;
  repository: { name: string; full_name: string; private: boolean; owner: { login: string } };
  commit: { message: string; author: { date: string } };
};

function item(repo: string, sha: string, message: string, date: string): ItemBusca {
  return {
    html_url: `https://github.com/pdro1409/${repo}/commit/${sha}`,
    author: { login: "pdro1409" },
    repository: {
      name: repo,
      full_name: `pdro1409/${repo}`,
      private: false,
      owner: { login: "pdro1409" },
    },
    commit: { message, author: { date } },
  };
}

describe("buscarCommits (GET /search/commits)", () => {
  it("consulta a busca de commits do autor, com os cabeçalhos certos", async () => {
    const fetcher = vi.fn(async () => respostaJson({ total_count: 0, items: [] }));

    await buscarCommits(fetcher as typeof fetch);

    expect(fetcher).toHaveBeenCalledWith(
      "https://api.github.com/search/commits?q=author:pdro1409+user:pdro1409+is:public&sort=author-date&order=desc&per_page=20",
      expect.objectContaining({
        headers: expect.objectContaining({
          Accept: "application/vnd.github+json",
          "User-Agent": "devpdro-portfolio",
        }),
      }),
    );
  });

  it("mapeia, pula merge, tira repetidos, mantém a ordem e para em 5", async () => {
    const items = [
      item("grounded-agent", "a1", "feat: guardrail de grounding\n\ncorpo longo", "2026-12-03T10:00:00.000-03:00"),
      item("Portfolio", "a2", "Merge pull request #2 from pdro1409/x", "2026-12-03T09:00:00.000-03:00"),
      item("clone-tabnews-ia", "a3", "Configura hook de pre-commit", "2026-12-02T10:00:00.000-03:00"),
      item("clone-tabnews-ia", "a4", "Configura hook de pre-commit", "2026-12-02T09:00:00.000-03:00"),
      item("ordermanagmentapi", "a5", "test: pedidos", "2026-12-01T10:00:00.000-03:00"),
      item("pdro1409", "a6", "Update README.md", "2026-11-30T10:00:00.000-03:00"),
      item("Portfolio", "a7", "feat: seção GitHub", "2026-11-29T10:00:00.000-03:00"),
      item("Portfolio", "a8", "sexto commit, fora do limite", "2026-11-28T10:00:00.000-03:00"),
    ];
    const fetcher = vi.fn(async () => respostaJson({ total_count: items.length, items }));

    const commits = await buscarCommits(fetcher as typeof fetch);

    expect(commits).toHaveLength(5);
    expect(commits[0]).toEqual({
      mensagem: "feat: guardrail de grounding",
      repositorio: "grounded-agent",
      url: "https://github.com/pdro1409/grounded-agent/commit/a1",
      data: "2026-12-03T10:00:00.000-03:00",
    });
    expect(commits.map((c) => c.mensagem)).toEqual([
      "feat: guardrail de grounding",
      "Configura hook de pre-commit",
      "test: pedidos",
      "Update README.md",
      "feat: seção GitHub",
    ]);
    expect(commits[1].url).toBe("https://github.com/pdro1409/clone-tabnews-ia/commit/a3");
  });

  it("403 devolve lista vazia", async () => {
    const fetcher = vi.fn(async () => respostaJson({ message: "rate limit" }, 403));
    expect(await buscarCommits(fetcher as typeof fetch)).toEqual([]);
  });

  it("exceção do fetcher devolve lista vazia", async () => {
    const fetcher = vi.fn(async () => {
      throw new Error("sem rede");
    });
    expect(await buscarCommits(fetcher as typeof fetch)).toEqual([]);
  });

  it("JSON fora do formato devolve lista vazia", async () => {
    for (const corpo of [{ items: "x" }, [], null, { items: [{ sem: "campos" }] }]) {
      const fetcher = vi.fn(async () => respostaJson(corpo));
      expect(await buscarCommits(fetcher as typeof fetch)).toEqual([]);
    }
  });

  it("corpo que não é JSON devolve lista vazia", async () => {
    const fetcher = vi.fn(async () => new Response("<html>", { status: 200 }));
    expect(await buscarCommits(fetcher as typeof fetch)).toEqual([]);
  });
});

describe("buscarCommits: só commits públicos do próprio Pedro", () => {
  async function filtra(...items: unknown[]) {
    const fetcher = vi.fn(async () => respostaJson({ items }));
    return (await buscarCommits(fetcher as typeof fetch)).map((c) => c.mensagem);
  }
  const ok = () => item("Portfolio", "ok", "commit válido", "2026-12-01T10:00:00Z");

  it("descarta repositório privado ou sem a flag private", async () => {
    const privado = item("segredo", "p1", "mensagem privada", "2026-12-03T10:00:00Z");
    privado.repository.private = true;
    const semFlag = item("segredo", "p2", "sem flag", "2026-12-03T09:00:00Z") as Partial<ItemBusca>;
    delete (semFlag.repository as Partial<ItemBusca["repository"]>).private;
    expect(await filtra(privado, semFlag, ok())).toEqual(["commit válido"]);
  });

  it("descarta repositório de outro dono", async () => {
    const alheio = item("repo-alheio", "o1", "commit em repo de outro", "2026-12-03T10:00:00Z");
    alheio.repository.owner.login = "outra-pessoa";
    alheio.html_url = "https://github.com/outra-pessoa/repo-alheio/commit/o1";
    expect(await filtra(alheio, ok())).toEqual(["commit válido"]);
  });

  it("descarta autor com outro login ou sem login", async () => {
    const outro = item("Portfolio", "a1", "autor falso", "2026-12-03T10:00:00Z");
    outro.author = { login: "impostor" };
    const semAutor = item("Portfolio", "a2", "sem autor", "2026-12-03T09:00:00Z");
    semAutor.author = null;
    expect(await filtra(outro, semAutor, ok())).toEqual(["commit válido"]);
  });

  it("aceita login com caixa diferente", async () => {
    const caixa = item("Portfolio", "c1", "caixa alta", "2026-12-03T10:00:00Z");
    caixa.author = { login: "PDRO1409" };
    caixa.repository.owner.login = "Pdro1409";
    expect(await filtra(caixa)).toEqual(["caixa alta"]);
  });

  it("descarta html_url fora de https://github.com/", async () => {
    const fora = item("Portfolio", "u1", "link estranho", "2026-12-03T10:00:00Z");
    fora.html_url = "https://evil.example.test/pdro1409/Portfolio/commit/u1";
    const js = item("Portfolio", "u2", "link js", "2026-12-03T09:00:00Z");
    js.html_url = "javascript:alert(1)";
    const prefixo = item("Portfolio", "u3", "prefixo enganoso", "2026-12-03T08:00:00Z");
    prefixo.html_url = "https://github.com.example.test/x";
    expect(await filtra(fora, js, prefixo, ok())).toEqual(["commit válido"]);
  });
});

describe("buscarCommits: no máximo 2 por repositório", () => {
  it("pula o terceiro commit do mesmo repo e continua até 5", async () => {
    const items = [
      item("Portfolio", "b1", "p1", "2026-12-03T10:00:00Z"),
      item("Portfolio", "b2", "p2", "2026-12-03T09:00:00Z"),
      item("Portfolio", "b3", "p3", "2026-12-03T08:00:00Z"),
      item("grounded-agent", "b4", "g1", "2026-12-02T10:00:00Z"),
      item("grounded-agent", "b5", "g2", "2026-12-02T09:00:00Z"),
      item("grounded-agent", "b6", "g3", "2026-12-02T08:00:00Z"),
      item("clone-tabnews-ia", "b7", "c1", "2026-12-01T10:00:00Z"),
      item("clone-tabnews-ia", "b8", "c2", "2026-12-01T09:00:00Z"),
    ];
    const fetcher = vi.fn(async () => respostaJson({ items }));

    const commits = await buscarCommits(fetcher as typeof fetch);

    expect(commits.map((c) => c.mensagem)).toEqual(["p1", "p2", "g1", "g2", "c1"]);
  });
});

describe("token do GitHub", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("sem GITHUB_TOKEN: sem Authorization", () => {
    vi.stubEnv("GITHUB_TOKEN", "");
    expect(cabecalhos()).not.toHaveProperty("Authorization");
  });

  it("com GITHUB_TOKEN: manda Bearer nas duas chamadas", async () => {
    vi.stubEnv("GITHUB_TOKEN", "token-de-teste");
    const fetcher = vi.fn(async () => respostaJson({ items: [] }));

    await buscarCommits(fetcher as typeof fetch);
    await buscarRepos([FEATURED[0]], fetcher as typeof fetch);

    for (const [, init] of fetcher.mock.calls as unknown as [string, RequestInit][])
      expect(init.headers).toMatchObject({ Authorization: "Bearer token-de-teste" });
  });
});

describe("fetcher injetado não usa cache", () => {
  it("cada chamada com fetcher próprio chega ao fetcher", async () => {
    const a = vi.fn(async () => respostaJson({ language: "Python" }));
    const b = vi.fn(async () => respostaJson({ language: "Go" }));

    const [ra] = await buscarRepos([FEATURED[0]], a as typeof fetch);
    const [rb] = await buscarRepos([FEATURED[0]], b as typeof fetch);

    expect(ra.language).toBe("Python");
    expect(rb.language).toBe("Go");
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
  });
});

describe("sem fetcher injetado: uma requisição por build", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("EN e PT dividem a mesma busca de commits e de metadados", async () => {
    vi.resetModules();
    const fetchFalso = vi.fn(async (url: string) =>
      url.includes("/search/commits")
        ? respostaJson({ items: [item("Portfolio", "c1", "um", "2026-12-03T10:00:00Z")] })
        : respostaJson({ language: "Python" }),
    );
    vi.stubGlobal("fetch", fetchFalso);
    const gh = await import("./github");

    const [c1, c2] = await Promise.all([gh.buscarCommits(), gh.buscarCommits()]);
    const [r1, r2] = await Promise.all([
      gh.buscarRepos([FEATURED[0]]),
      gh.buscarRepos([{ ...FEATURED[0], description: "Descrição em outra língua." }]),
    ]);

    expect(c1).toEqual(c2);
    expect(r1[0].language).toBe("Python");
    expect(r2[0].description).toBe("Descrição em outra língua.");
    expect(fetchFalso).toHaveBeenCalledTimes(2);
  });
});
