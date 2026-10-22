import type { SortBy } from "../../../lib/desktop/iconLayout";
import type { Rect, WindowAction, WindowState } from "../../../lib/desktop/windows";
import type { UI } from "../ui";
import type { MenuItem } from "./ContextMenu";
import type { DeskItem } from "./DesktopIcons";

/**
 * Menus do botão direito, montados como no XP. Itens sem ação aparecem
 * desativados (Colar sem nada copiado, Renomear um atalho do sistema...).
 */

type DeskDeps = {
  ui: UI;
  isAuto: boolean;
  arrangeBy: (by: SortBy) => void;
  toggleAuto: () => void;
  openProperties: () => void;
};

export function deskMenu({ ui, isAuto, arrangeBy, toggleAuto, openProperties }: DeskDeps): MenuItem[] {
  const m = ui.menu;
  return [
    {
      label: m.arrange,
      submenu: [
        { label: m.byName, onSelect: () => arrangeBy("name") },
        { label: m.byType, onSelect: () => arrangeBy("type") },
        "separator",
        { label: m.autoArrange, isChecked: isAuto, onSelect: toggleAuto },
        { label: m.alignGrid, isChecked: true },
      ],
    },
    { label: m.refresh, onSelect: () => undefined },
    "separator",
    { label: m.paste },
    { label: m.newItem },
    "separator",
    { label: m.properties, onSelect: openProperties },
  ];
}

type IconDeps = {
  ui: UI;
  item: DeskItem;
  insertFloppy: (slug: string) => void;
  openProperties: () => void;
};

export function iconMenu({ ui, item, insertFloppy, openProperties }: IconDeps): MenuItem[] {
  const m = ui.menu;
  const isFolder = item.kind === "folder" || item.id === "computer";
  const extra: MenuItem[] = [];
  if (isFolder) extra.push({ label: m.explore, onSelect: item.onOpen });
  if (item.floppySlug) {
    const slug = item.floppySlug;
    extra.push({ label: m.sendTo, submenu: [{ label: ui.floppyDrive, onSelect: () => insertFloppy(slug) }] });
  }
  return [
    { label: m.open, isDefault: true, onSelect: item.onOpen },
    ...extra,
    "separator",
    item.id === "recycle" ? { label: m.emptyBin } : { label: m.delete },
    { label: m.rename },
    "separator",
    { label: m.properties, onSelect: item.id === "computer" ? openProperties : undefined },
  ];
}

type WindowDeps = {
  ui: UI;
  win: WindowState;
  isDialog: boolean;
  bounds: Rect;
  dispatch: (action: WindowAction) => void;
};

/** O "menu do sistema" da janela: o mesmo na barra de título e na de tarefas. */
export function windowMenu({ ui, win, isDialog, bounds, dispatch }: WindowDeps): MenuItem[] {
  const canRestore = win.minimized || win.zoomed;
  const restore = () =>
    dispatch(win.minimized ? { type: "restore", id: win.id } : { type: "toggleZoom", id: win.id, bounds });
  return [
    { label: ui.menu.restore, onSelect: canRestore ? restore : undefined },
    { label: ui.minimize, onSelect: win.minimized || isDialog ? undefined : () => dispatch({ type: "minimize", id: win.id }) },
    {
      label: ui.maximize,
      onSelect: win.zoomed || isDialog ? undefined : () => dispatch({ type: "toggleZoom", id: win.id, bounds }),
    },
    "separator",
    { label: ui.close, isDefault: true, onSelect: () => dispatch({ type: "close", id: win.id }) },
  ];
}

export function taskbarMenu(ui: UI, showDesktop: () => void): MenuItem[] {
  return [
    { label: ui.menu.showDesktop, onSelect: showDesktop },
    "separator",
    { label: ui.menu.taskManager },
    { label: ui.menu.properties },
  ];
}

export function driveMenu(ui: UI, hasDisk: boolean, openDrive: () => void, eject: () => void): MenuItem[] {
  return [
    { label: ui.menu.open, isDefault: true, onSelect: openDrive },
    "separator",
    { label: ui.menu.eject, onSelect: hasDisk ? eject : undefined },
    "separator",
    { label: ui.menu.properties },
  ];
}
