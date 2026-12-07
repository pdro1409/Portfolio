import { RESUME, type Content, type Locale } from "../../../data/content";
import type { AppId, Rect, WindowAction, WindowState } from "../../../lib/desktop/windows";
import type { WindowKind } from "../desktop/Window";
import type { UI } from "../ui";
import { CommandPrompt } from "./CommandPrompt";
import { DisplayProperties } from "./DisplayProperties";
import { Doom } from "./Doom";
import { Notepad, ProjectDoc, jobText, readmeText } from "./Documents";
import { Explorer, type Entry, type Place } from "./Explorer";
import { floppyIcon } from "./floppy";
import { Internet } from "./Internet";
import { MediaPlayer } from "./MediaPlayer";
import { Messenger } from "./Messenger";
import { Minesweeper } from "./Minesweeper";
import { Outlook } from "./Outlook";
import { Paint } from "./Paint";
import { Solitaire } from "./Solitaire";
import { SystemProperties } from "./SystemProperties";

export type OpenApp = (app: AppId, payload?: string) => void;

export type AppContext = { content: Content; ui: UI; locale: Locale; open: OpenApp };

export const ICON = (name: string) => `/xp/icons/${name}.png`;

/** Projetos e empresas abrem uma janela cada; o resto é uma janela por app. */
export const windowId = (app: AppId, payload?: string): string =>
  payload ? `${app}:${payload}` : app;

export const openResume = (locale: Locale): void => {
  window.open(RESUME[locale], "_blank", "noopener");
};

const jobPayload = (i: number) => `job-${i}`;
const jobIndex = (payload?: string) => Number(payload?.replace("job-", ""));

/** Cada projeto é um disquete na cor dele; abrir o disquete abre o projeto. */
export function projectFloppies({ content, open }: AppContext): Entry[] {
  return content.projects.items.map((p) => ({
    id: `floppy:${p.slug}`,
    label: p.shortTitle ?? p.title,
    icon: floppyIcon(p.accent, p.shortTitle ?? p.title),
    onOpen: () => open("project", p.slug),
  }));
}

function folderTitle(folder: string | undefined, { content, ui }: AppContext): string {
  if (folder === "projects") return ui.projectsFolder;
  if (folder === "path") return ui.careerFolder;
  if (folder === "recycle") return ui.recycleBin;
  if (folder === "a") return ui.floppyDrive;
  return ui.myComputer;
}

function folderIcon(folder: string | undefined): string {
  if (folder === "recycle") return ICON("recycle-empty");
  if (folder === "a") return ICON("floppy-drive");
  if (folder === "projects" || folder === "path") return ICON("folder");
  return ICON("my-computer");
}

/** O que aparece dentro de "Meu computador". */
function computerEntries(ctx: AppContext): Entry[] {
  const { content, ui, locale, open } = ctx;
  return [
    { id: "a", label: ui.floppyDrive, icon: ICON("floppy-drive"), onOpen: () => open("explorer", "a") },
    { id: "projects", label: ui.projectsFolder, icon: ICON("my-documents"), onOpen: () => open("explorer", "projects") },
    { id: "path", label: ui.careerFolder, icon: ICON("folder"), onOpen: () => open("explorer", "path") },
    { id: "readme", label: ui.readme, icon: ICON("text"), onOpen: () => open("notepad", "readme") },
    { id: "resume", label: ui.resume, icon: ICON("pdf"), onOpen: () => openResume(locale) },
  ];
}

function folderEntries(folder: string | undefined, ctx: AppContext): Entry[] {
  const { content, open } = ctx;
  if (folder === "projects") return projectFloppies(ctx);
  if (folder === "path") {
    return content.experience.items.map((job, i) => ({
      id: jobPayload(i),
      label: `${job.company}.txt`,
      icon: ICON("text"),
      onOpen: () => open("notepad", jobPayload(i)),
    }));
  }
  if (folder === "recycle" || folder === "a") return [];
  return computerEntries(ctx);
}

const APP_TITLES: Partial<Record<AppId, (ui: UI) => string>> = {
  ie: (ui) => ui.apps.ie,
  outlook: (ui) => ui.apps.outlook,
  msn: (ui) => ui.apps.msn,
  wmp: (ui) => ui.apps.wmp,
  paint: (ui) => `${ui.untitled} - ${ui.apps.paint}`,
  cmd: (ui) => ui.apps.cmd,
  minesweeper: (ui) => ui.apps.minesweeper,
  solitaire: (ui) => ui.apps.solitaire,
  doom: (ui) => ui.apps.doom,
  display: (ui) => ui.displayProperties,
  system: (ui) => ui.systemProperties,
};

export function windowTitle(win: WindowState, ctx: AppContext): string {
  const { content, ui } = ctx;
  const fixed = APP_TITLES[win.app];
  if (fixed) return fixed(ui);
  if (win.app === "explorer") return folderTitle(win.payload, ctx);
  if (win.app === "project") {
    return content.projects.items.find((p) => p.slug === win.payload)?.title ?? "";
  }
  const file =
    win.payload === "readme"
      ? ui.readme
      : `${content.experience.items[jobIndex(win.payload)]?.company ?? ""}.txt`;
  return `${file} - ${ui.apps.notepad}`;
}

const APP_ICONS: Record<AppId, string> = {
  explorer: ICON("my-computer"),
  notepad: ICON("notepad"),
  project: ICON("floppy-drive"),
  system: ICON("system"),
  ie: ICON("ie"),
  outlook: ICON("outlook"),
  msn: ICON("msn"),
  wmp: ICON("wmp"),
  paint: ICON("paint"),
  cmd: ICON("cmd"),
  minesweeper: ICON("minesweeper"),
  solitaire: ICON("solitaire"),
  doom: ICON("doom"),
  display: ICON("display"),
};

export function windowIcon(win: WindowState): string {
  return win.app === "explorer" ? folderIcon(win.payload) : APP_ICONS[win.app];
}

export const windowKind = (app: AppId): WindowKind =>
  app === "system" || app === "minesweeper" || app === "display" ? "dialog" : "standard";

const SIZES: Record<AppId, { w: number; h: number }> = {
  explorer: { w: 760, h: 470 },
  notepad: { w: 640, h: 520 },
  project: { w: 720, h: 640 },
  system: { w: 500, h: 520 },
  ie: { w: 900, h: 620 },
  outlook: { w: 600, h: 460 },
  msn: { w: 560, h: 420 },
  wmp: { w: 640, h: 440 },
  paint: { w: 760, h: 560 },
  cmd: { w: 680, h: 420 },
  minesweeper: { w: 280, h: 360 },
  solitaire: { w: 640, h: 480 },
  doom: { w: 660, h: 540 },
  display: { w: 420, h: 500 },
};

/** Cascata a partir do canto, sem passar do espaço útil da tela. */
export function initialRect(app: AppId, openCount: number, bounds: Rect): Rect {
  const step = (openCount % 6) * 28;
  const w = Math.min(SIZES[app].w, bounds.w - 32);
  const h = Math.min(SIZES[app].h, bounds.h - 32);
  if (app === "system") {
    return { x: Math.round((bounds.w - w) / 2), y: bounds.y + 50, w, h };
  }
  return { x: Math.min(130 + step, bounds.w - w - 16), y: bounds.y + 24 + step, w, h };
}

type ContentProps = {
  win: WindowState;
  ctx: AppContext;
  dispatch: (action: WindowAction) => void;
};

function ExplorerApp({ win, ctx, dispatch }: ContentProps) {
  const { content, ui } = ctx;
  const current = win.payload ?? "computer";
  const places: Place[] = [
    { id: "computer", label: ui.myComputer, icon: ICON("my-computer") },
    { id: "projects", label: ui.projectsFolder, icon: ICON("my-documents") },
    { id: "path", label: ui.careerFolder, icon: ICON("folder") },
    { id: "recycle", label: ui.recycleBin, icon: ICON("recycle-empty") },
  ].filter((p) => p.id !== current);
  const navigate = (payload: string) => dispatch({ type: "navigate", id: win.id, payload });
  return (
    <Explorer
      ui={ui}
      title={folderTitle(win.payload, ctx)}
      icon={folderIcon(win.payload)}
      entries={folderEntries(win.payload, ctx)}
      emptyText={current === "a" ? ui.floppyEmpty : ui.recycleEmpty}
      places={places}
      onNavigate={navigate}
      onUp={current === "computer" ? undefined : () => navigate("computer")}
    />
  );
}

export function AppContent({ win, ctx, dispatch }: ContentProps) {
  const { content, ui, locale, open } = ctx;
  const close = () => dispatch({ type: "close", id: win.id });
  const openProject = (slug: string) => open("project", slug);

  switch (win.app) {
    case "explorer":
      return <ExplorerApp win={win} ctx={ctx} dispatch={dispatch} />;
    case "system":
      return <SystemProperties content={content} ui={ui} onClose={close} />;
    case "project": {
      const project = content.projects.items.find((p) => p.slug === win.payload);
      return project ? <ProjectDoc project={project} content={content} ui={ui} /> : null;
    }
    case "ie":
      return <Internet content={content} locale={locale} onOpenProject={openProject} />;
    case "outlook":
      return <Outlook locale={locale} />;
    case "msn":
      return <Messenger locale={locale} />;
    case "wmp":
      return <MediaPlayer locale={locale} />;
    case "paint":
      return <Paint locale={locale} />;
    case "minesweeper":
      return <Minesweeper locale={locale} />;
    case "doom":
      return <Doom locale={locale} />;
    case "solitaire":
      return <Solitaire locale={locale} />;
    case "display":
      return <DisplayProperties locale={locale} onClose={close} />;
    case "cmd":
      return (
        <CommandPrompt
          content={content}
          locale={locale}
          onOpenProject={openProject}
          onOpenApp={(app) => open(app, app === "notepad" ? "readme" : app === "explorer" ? "computer" : undefined)}
          onExit={close}
        />
      );
    case "notepad": {
      const text =
        win.payload === "readme"
          ? readmeText(content, ui)
          : jobText(content.experience.items[jobIndex(win.payload)], ui);
      return <Notepad text={text} menu={ui.notepadMenu} />;
    }
  }
}
