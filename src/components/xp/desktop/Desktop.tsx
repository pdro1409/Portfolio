import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import type { Content, Locale } from "../../../data/content";
import {
  initialDesktop,
  taskbarAction,
  topWindow,
  windowsReducer,
  type AppId,
  type Rect,
} from "../../../lib/desktop/windows";
import {
  AppContent,
  ICON,
  initialRect,
  openResume,
  projectFloppies,
  windowIcon,
  windowId,
  windowKind,
  windowTitle,
  type AppContext,
} from "../apps/registry";
import type { UI } from "../ui";
import type { IconKind } from "../../../lib/desktop/iconLayout";
import { ContextMenu, type MenuItem } from "./ContextMenu";
import { DesktopIcons, type DeskItem } from "./DesktopIcons";
import { deskMenu, driveMenu, iconMenu, taskbarMenu, windowMenu } from "./menus";
import { useIconArrangement } from "./useIconArrangement";
import { useWallpaper, wallpaperStyle } from "./wallpaper";
import { ExternalDrive } from "./ExternalDrive";
import type { FloppyDrive } from "./useFloppyDrive";
import { StartMenu, type StartItem } from "./StartMenu";
import { Taskbar } from "./Taskbar";
import { Window } from "./Window";

type Props = {
  locale: Locale;
  content: Content;
  ui: UI;
  /** O drive A:, o mesmo da vista de fora. */
  drive: FloppyDrive;
  onViewOutside: () => void;
  onLogOff: () => void;
  onTurnOff: () => void;
};

/** Espaço da barra de tarefas flutuante (50px + margens). */
const TASKBAR_SPACE = 70;

function useViewport(): Rect {
  const measure = () => ({ x: 0, y: 0, w: window.innerWidth, h: window.innerHeight - TASKBAR_SPACE });
  const [bounds, setBounds] = useState(measure);
  useEffect(() => {
    const onResize = () => setBounds(measure());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return bounds;
}

export function Desktop({ locale, content, ui, drive, onViewOutside, onLogOff, onTurnOff }: Props) {
  const [state, dispatch] = useReducer(windowsReducer, initialDesktop);
  const [isStartOpen, setIsStartOpen] = useState(false);
  const [isDriveTarget, setIsDriveTarget] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null);
  const driveRef = useRef<HTMLDivElement>(null);
  const bounds = useViewport();
  const { wallpaper } = useWallpaper();
  const top = topWindow(state);

  const open = useCallback(
    (app: AppId, payload?: string) =>
      dispatch({
        type: "open",
        id: windowId(app, payload),
        app,
        payload,
        rect: initialRect(app, state.windows.length, bounds),
      }),
    [state.windows.length, bounds],
  );

  const ctx: AppContext = { content, ui, locale, open };

  // Esc fecha a janela da frente quando o menu Iniciar não está aberto.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isStartOpen && top) dispatch({ type: "close", id: top.id });
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [top, isStartOpen]);

  // Quando o drive termina de ler, o projeto abre aqui dentro.
  useEffect(() => {
    drive.readerRef.current = (slug) => open("project", slug);
  }, [drive.readerRef, open]);

  const { disk } = drive;
  const insertFloppy = drive.insert;

  const openDrive = () => {
    if (disk?.phase === "inserted") open("project", disk.slug);
    else open("explorer", "a");
  };

  const closeStart = useCallback(() => setIsStartOpen(false), []);
  const go = (href: string) => () => window.location.assign(href);
  const app = (id: AppId, label: string, payload?: string): StartItem => ({
    id,
    label,
    icon: ICON(id === "cmd" ? "cmd" : id),
    onSelect: () => open(id, payload),
  });

  const programs: StartItem[] = [
    app("ie", ui.apps.ie),
    app("outlook", ui.apps.outlook),
    app("msn", ui.apps.msn),
    app("wmp", ui.apps.wmp),
    app("paint", ui.apps.paint),
    app("cmd", ui.apps.cmd),
    app("minesweeper", ui.apps.minesweeper),
    app("solitaire", ui.apps.solitaire),
    app("doom", ui.apps.doom),
    app("notepad", ui.apps.notepad, "readme"),
  ];

  const places: StartItem[] = [
    { id: "projects", label: ui.projectsFolder, icon: ICON("my-documents"), onSelect: () => open("explorer", "projects") },
    { id: "path", label: ui.careerFolder, icon: ICON("folder"), onSelect: () => open("explorer", "path") },
    { id: "computer", label: ui.myComputer, icon: ICON("my-computer"), onSelect: () => open("explorer", "computer") },
    { id: "system", label: ui.systemProperties, icon: ICON("system"), onSelect: () => open("system") },
    { id: "display", label: ui.displayProperties, icon: ICON("display"), onSelect: () => open("display") },
    { id: "resume", label: ui.resume, icon: ICON("pdf"), onSelect: () => openResume(locale) },
    { id: "text", label: ui.textVersion, icon: ICON("help"), onSelect: go(ui.simpleHref) },
    { id: "lang", label: ui.otherLanguage, icon: ICON("ie"), onSelect: go(ui.otherLanguageHref) },
  ];

  const baseItems = [
    { id: "computer", label: ui.myComputer, icon: ICON("my-computer"), onOpen: () => open("explorer", "computer") },
    ...projectFloppies(ctx).map((f) => {
      const slug = f.id.replace("floppy:", "");
      return { ...f, floppySlug: slug, onOpen: () => insertFloppy(slug) };
    }),
    { id: "path", label: ui.careerFolder, icon: ICON("folder"), onOpen: () => open("explorer", "path") },
    { id: "readme", label: ui.readme, icon: ICON("text"), onOpen: () => open("notepad", "readme") },
    { id: "resume", label: ui.resume, icon: ICON("pdf"), onOpen: () => openResume(locale) },
    { id: "ie", label: ui.apps.ie, icon: ICON("ie"), onOpen: () => open("ie") },
    { id: "solitaire", label: ui.apps.solitaire, icon: ICON("solitaire"), onOpen: () => open("solitaire") },
    { id: "doom", label: ui.apps.doom, icon: ICON("doom"), onOpen: () => open("doom") },
    { id: "recycle", label: ui.recycleBin, icon: ICON("recycle-empty"), onOpen: () => open("explorer", "recycle") },
  ];
  const KINDS: Record<string, IconKind> = {
    computer: "system",
    ie: "system",
    solitaire: "system",
    doom: "system",
    recycle: "system",
    path: "folder",
    readme: "document",
    resume: "document",
  };
  const deskItems: DeskItem[] = baseItems.map((item) => ({
    ...item,
    kind: "floppySlug" in item ? "floppy" : (KINDS[item.id] ?? "document"),
  }));
  const hiddenIds = disk ? [`floppy:${disk.slug}`] : [];
  const arrangement = useIconArrangement(
    deskItems.map((i) => ({ id: i.id, name: i.label, kind: i.kind })),
    bounds,
    hiddenIds,
  );
  const showMenu = (items: MenuItem[]) => (x: number, y: number) => setMenu({ x, y, items });
  const closeMenu = useCallback(() => setMenu(null), []);
  const openProperties = () => open("system");
  const showDesktop = () =>
    state.windows.filter((w) => !w.minimized).forEach((w) => dispatch({ type: "minimize", id: w.id }));
  const menuForWindow = (win: (typeof state.windows)[number]) =>
    windowMenu({ ui, win, isDialog: windowKind(win.app) === "dialog", bounds, dispatch });

  const tasks = state.windows.map((w) => ({
    id: w.id,
    title: windowTitle(w, ctx),
    icon: windowIcon(w),
    isActive: w.id === top?.id,
    onClick: () => dispatch(taskbarAction(state, w.id)),
    onMenu: showMenu(menuForWindow(w)),
  }));

  const taskbarPoint = { x: 260, y: window.innerHeight - 35 };

  return (
    <div className="desk" style={wallpaperStyle(wallpaper)}>
      <DesktopIcons
        items={deskItems}
        positionOf={arrangement.positionOf}
        onDrop={arrangement.drop}
        dropRect={() => driveRef.current?.getBoundingClientRect() ?? null}
        hiddenIds={hiddenIds}
        onDropFloppy={insertFloppy}
        onTargetChange={setIsDriveTarget}
        onIconMenu={(item, x, y) =>
          showMenu(iconMenu({ ui, item, insertFloppy, openProperties }))(x, y)
        }
        onDeskMenu={showMenu(
          deskMenu({
            ui,
            isAuto: arrangement.isAuto,
            arrangeBy: arrangement.arrangeBy,
            toggleAuto: arrangement.toggleAuto,
            openProperties: () => open("display"),
          }),
        )}
      />

      <ExternalDrive
        driveRef={driveRef}
        disk={disk}
        isTarget={isDriveTarget}
        labels={{ name: ui.floppyDrive, empty: ui.driveEmpty, eject: ui.eject, open: ui.driveOpen }}
        onOpen={openDrive}
        onEject={drive.eject}
        onMenu={showMenu(
          driveMenu(ui, disk?.phase === "inserted", openDrive, drive.eject),
        )}
      />

      {state.windows.map((win) => (
        <Window
          key={win.id}
          win={win}
          title={windowTitle(win, ctx)}
          icon={windowIcon(win)}
          kind={windowKind(win.app)}
          isActive={win.id === top?.id}
          bounds={bounds}
          labels={{ close: ui.close, minimize: ui.minimize, maximize: ui.maximize }}
          taskbarPoint={taskbarPoint}
          dispatch={dispatch}
          onTitleMenu={showMenu(menuForWindow(win))}
        >
          <AppContent win={win} ctx={ctx} dispatch={dispatch} />
        </Window>
      ))}

      {isStartOpen && (
        <StartMenu
          ui={ui}
          programs={programs}
          places={places}
          onLogOff={onLogOff}
          onTurnOff={onTurnOff}
          onClose={closeStart}
        />
      )}

      <Taskbar
        ui={ui}
        locale={locale}
        isStartOpen={isStartOpen}
        onToggleStart={() => setIsStartOpen((v) => !v)}
        tasks={tasks}
        onBarMenu={showMenu(taskbarMenu(ui, showDesktop))}
        onViewOutside={onViewOutside}
      />

      {menu && <ContextMenu x={menu.x} y={menu.y} items={menu.items} onClose={closeMenu} />}
    </div>
  );
}
