import { describe, expect, test } from "vitest";
import { getContent, PROFILE } from "../../data/content";
import {
  run,
  bannerLines,
  PROMPT,
  DEFAULT_COLORS,
  type TerminalContext,
} from "./terminal";

const pt: TerminalContext = { content: getContent("pt"), locale: "pt" };
const en: TerminalContext = { content: getContent("en"), locale: "en" };

const text = (input: string, ctx: TerminalContext = pt) => run(input, ctx).lines.join("\n");

describe("input handling", () => {
  test("empty or blank input prints nothing and has no effect", () => {
    expect(run("", pt)).toEqual({ lines: [] });
    expect(run("   \t ", pt)).toEqual({ lines: [] });
  });

  test("commands are case-insensitive and trimmed", () => {
    expect(run("  HELP  ", pt)).toEqual(run("help", pt));
    expect(run("Projetos", pt)).toEqual(run("projetos", pt));
  });

  test("is pure: same input gives the same output and the context is untouched", () => {
    const ctx = Object.freeze({ ...pt });
    const snapshot = JSON.stringify(ctx);

    expect(run("ask 2", ctx)).toEqual(run("ask 2", ctx));
    expect(JSON.stringify(ctx)).toBe(snapshot);
  });
});

describe("unknown commands", () => {
  test("prints the classic cmd error in Portuguese, keeping the typed token", () => {
    expect(run("xyz", pt).lines).toEqual([
      "'xyz' não é reconhecido como um comando interno ou externo, um programa operável ou um arquivo em lotes.",
    ]);
    expect(text("XyZ --flag")).toContain("'XyZ'");
  });

  test("prints the classic cmd error in English", () => {
    expect(run("xyz", en).lines).toEqual([
      "'xyz' is not recognized as an internal or external command, operable program or batch file.",
    ]);
  });
});

describe("help", () => {
  test.each(["help", "ajuda", "/?"])("%s lists the commands", (cmd) => {
    const out = text(cmd);

    for (const name of ["whoami", "projetos", "open", "stack", "contato", "ask", "color", "cls", "exit"]) {
      expect(out).toContain(name);
    }
  });

  test("lists the English names in English", () => {
    const out = text("help", en);

    expect(out).toContain("projects");
    expect(out).toContain("contact");
  });
});

describe("whoami", () => {
  test("prints name, current role, company and city from the content", () => {
    const out = text("whoami");
    const job = pt.content.experience.items[0];

    expect(out).toContain(PROFILE.name);
    expect(out).toContain(job.role);
    expect(out).toContain(job.company);
    expect(out).toContain("Goiânia");
  });

  test("uses the English role in English", () => {
    expect(text("whoami", en)).toContain(en.content.experience.items[0].role);
  });
});

describe("projects", () => {
  test.each(["projetos", "projects", "dir"])("%s lists every project numbered", (cmd) => {
    const out = text(cmd);

    pt.content.projects.items.forEach((p, i) => {
      expect(out).toMatch(new RegExp(`${i + 1}\\D.*${p.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
      expect(out).toContain(p.context);
    });
  });
});

describe("open", () => {
  const [first, second] = pt.content.projects.items;

  test("opens a project by number", () => {
    expect(run("open 1", pt).effect).toEqual({ type: "openProject", slug: first.slug });
    expect(run("abrir 2", pt).effect).toEqual({ type: "openProject", slug: second.slug });
  });

  test("opens a project by slug, ignoring case", () => {
    expect(run(`open ${second.slug.toUpperCase()}`, pt).effect).toEqual({
      type: "openProject",
      slug: second.slug,
    });
  });

  test("announces which project is opening", () => {
    expect(text("open 1")).toContain(first.title);
  });

  test("unknown project prints an error and has no effect", () => {
    const result = run("open 99", pt);

    expect(result.effect).toBeUndefined();
    expect(result.lines.join("\n")).toContain("O sistema não pode encontrar o arquivo especificado.");
    expect(run("open nada", en).lines.join("\n")).toContain("The system cannot find the file specified.");
  });

  test("open with no argument prints usage and has no effect", () => {
    const result = run("open", pt);

    expect(result.effect).toBeUndefined();
    expect(result.lines.length).toBeGreaterThan(0);
  });
});

describe("stack", () => {
  test("prints primary and secondary stack", () => {
    const out = text("stack");

    for (const tech of [...pt.content.stack.primary, ...pt.content.stack.secondary]) {
      expect(out).toContain(tech.name);
    }
    expect(out).toContain(pt.content.stack.lead);
  });
});

describe("contact", () => {
  test.each(["contato", "contact"])("%s prints email, LinkedIn and GitHub with no effect", (cmd) => {
    const result = run(cmd, pt);
    const out = result.lines.join("\n");

    expect(out).toContain(PROFILE.email);
    expect(out).toContain(PROFILE.linkedin);
    expect(out).toContain(PROFILE.github);
    expect(result.effect).toBeUndefined();
  });
});

describe("ask", () => {
  test("with no argument lists numbered questions", () => {
    const out = text("ask");

    expect(out).toContain("1");
    expect(out).toContain("Qual sua stack favorita?");
    expect(out).toContain("Onde você estudou?");
    expect(text("perguntar")).toBe(out);
  });

  test("lists the questions in English", () => {
    expect(text("ask", en)).toContain("Where did you study?");
  });

  test("answers come only from the content", () => {
    const { content } = pt;

    for (const tech of content.stack.primary) expect(text("ask 1")).toContain(tech.name);
    expect(text("ask 2")).toContain(content.experience.items[0].story[0]);
    expect(text("ask 3")).toContain(content.about.education.degree);
    expect(text("ask 3")).toContain(content.about.education.school);
    for (const lang of content.about.languages.items) {
      expect(text("ask 4")).toContain(lang.name);
      expect(text("ask 4")).toContain(lang.level);
    }
    expect(text("ask 5")).toContain(content.about.body[0]);
    expect(text("ask 6")).toContain(content.about.body[1]);
  });

  test("answers in English", () => {
    expect(text("ask 6", en)).toContain(en.content.about.body[1]);
  });

  test("unknown question prints a hint", () => {
    const result = run("ask 99", pt);

    expect(result.lines.length).toBeGreaterThan(0);
    expect(result.lines.join("\n")).toContain("ask");
  });
});

describe("screen and session", () => {
  test.each(["cls", "clear"])("%s clears the screen", (cmd) => {
    expect(run(cmd, pt)).toEqual({ lines: [], effect: { type: "clear" } });
  });

  test("exit closes the window", () => {
    expect(run("exit", pt)).toEqual({ lines: [], effect: { type: "exit" } });
  });
});

describe("color", () => {
  test("XY sets background X and foreground Y from the cmd palette", () => {
    expect(run("color 0A", pt)).toEqual({
      lines: [],
      effect: { type: "color", bg: "#000000", fg: "#00FF00" },
    });
    expect(run("color 1f", pt).effect).toEqual({ type: "color", bg: "#000080", fg: "#FFFFFF" });
  });

  test("a single digit sets only the foreground over black", () => {
    expect(run("color e", pt).effect).toEqual({ type: "color", bg: "#000000", fg: "#FFFF00" });
  });

  test("color alone resets to 07", () => {
    expect(run("color", pt).effect).toEqual({ type: "color", ...DEFAULT_COLORS });
    expect(DEFAULT_COLORS).toEqual({ bg: "#000000", fg: "#C0C0C0" });
  });

  test.each(["color zz", "color 123", "color 77"])("%s prints the help and changes nothing", (cmd) => {
    const result = run(cmd, pt);

    expect(result.effect).toBeUndefined();
    expect(result.lines.join("\n")).toContain("COLOR");
  });
});

describe("ver", () => {
  test("prints the Windows XP version in each locale", () => {
    expect(text("ver")).toContain("Microsoft Windows XP [versão 5.1.2600]");
    expect(text("ver", en)).toContain("Microsoft Windows XP [Version 5.1.2600]");
  });
});

describe("date and time", () => {
  const now = new Date(2026, 9, 21, 14, 5, 9);

  test("date uses the injected clock and the locale format", () => {
    expect(text("date", { ...pt, now })).toBe("A data atual é: qua 21/10/2026");
    expect(text("date", { ...en, now })).toBe("The current date is: Wed 10/21/2026");
  });

  test("time uses the injected clock and the locale format", () => {
    expect(text("time", { ...pt, now })).toBe("A hora atual é: 14:05:09,00");
    expect(text("time", { ...en, now })).toBe("The current time is: 14:05:09.00");
  });
});

describe("echo", () => {
  test("repeats the text as typed", () => {
    expect(run("echo Olá,   Mundo", pt).lines).toEqual(["Olá,   Mundo"]);
  });

  test("echo alone reports the echo state like cmd", () => {
    expect(run("echo", pt).lines).toEqual(["ECHO está ativado."]);
    expect(run("echo", en).lines).toEqual(["ECHO is on."]);
  });
});

describe("apps", () => {
  test.each([
    ["explorer", "explorer"],
    ["notepad", "notepad"],
    ["outlook", "outlook"],
    ["iexplore", "ie"],
    ["start iexplore", "ie"],
  ])("%s opens the %s app", (cmd, app) => {
    expect(run(cmd, pt).effect).toEqual({ type: "openApp", app });
  });

  test("start with an unknown program cannot find it", () => {
    const result = run("start paint", pt);

    expect(result.effect).toBeUndefined();
    expect(result.lines).toEqual(["O sistema não pode encontrar o arquivo especificado."]);
  });
});

describe("cd", () => {
  test("cd alone prints the current folder", () => {
    expect(run("cd", pt).lines).toEqual(["C:\\Documents and Settings\\Pedro"]);
    expect(run("cd", { ...pt, cwd: "C:\\" }).lines).toEqual(["C:\\"]);
  });

  test("cd elsewhere cannot find the path", () => {
    expect(run("cd windows", en).lines).toEqual(["The system cannot find the path specified."]);
  });
});

describe("easter eggs", () => {
  test("sudo is not a thing here", () => {
    expect(run("sudo make me a sandwich", pt).lines).toEqual(["Este não é o Linux. Mas boa tentativa."]);
    expect(run("sudo", en).lines.length).toBe(1);
  });

  test.each(["rm -rf /", "RM -RF /", "del /s /q c:\\"])("%s is refused", (cmd) => {
    const result = run(cmd, pt);

    expect(result.effect).toBeUndefined();
    expect(result.lines.join("\n")).toContain("Acesso negado");
  });

  test("doom is still loading", () => {
    expect(run("doom", pt).lines).toEqual(["Ainda carregando o WAD..."]);
    expect(run("DOOM", en).lines).toEqual(["Still loading the WAD..."]);
  });
});

describe("banner", () => {
  test("starts with the cmd banner and a help hint", () => {
    const lines = bannerLines("pt");

    expect(lines[0]).toBe("Microsoft Windows XP [versão 5.1.2600]");
    expect(lines[1]).toBe("(C) Copyright 1985-2001 Microsoft Corp.");
    expect(lines.join("\n")).toContain("help");
    expect(bannerLines("en")[0]).toBe("Microsoft Windows XP [Version 5.1.2600]");
  });

  test("the prompt is the XP user folder", () => {
    expect(PROMPT).toBe("C:\\Documents and Settings\\Pedro>");
  });
});
