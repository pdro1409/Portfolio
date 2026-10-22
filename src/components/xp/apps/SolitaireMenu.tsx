import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import type { DrawMode } from "../../../lib/games/solitaire";

/*
 * Menu "Jogo" da Paciência, como a barra de menus do XP: Distribuir,
 * Desfazer e o modo de compra. Navegável por setas, fecha com Esc ou com
 * clique fora.
 */

/** Só os textos que o menu usa; os rótulos completos ficam no jogo. */
type MenuText = { game: string; deal: string; undo: string; drawOne: string; drawThree: string };

type MenuProps = {
  text: MenuText;
  drawMode: DrawMode;
  canUndo: boolean;
  onDeal: () => void;
  onUndo: () => void;
  onDrawMode: (mode: DrawMode) => void;
};

const menuItems = (root: HTMLElement | null) =>
  Array.from(root?.querySelectorAll<HTMLButtonElement>(".sol-menu button:not(:disabled)") ?? []);

/** Fecha o menu com clique fora e põe o foco no primeiro item ao abrir. */
function useMenuOpen(rootRef: RefObject<HTMLDivElement | null>) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    menuItems(rootRef.current)[0]?.focus();
    const close = (event: globalThis.PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open, rootRef]);

  return [open, setOpen] as const;
}

/** Setas andam pelos itens; Esc fecha e devolve o foco ao "Jogo". */
function menuKeyHandler(
  open: boolean,
  setOpen: (open: boolean) => void,
  rootRef: RefObject<HTMLDivElement | null>,
  triggerRef: RefObject<HTMLButtonElement | null>,
) {
  return (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" && open) {
      event.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    if (!open) return setOpen(true);
    const items = menuItems(rootRef.current);
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    const step = event.key === "ArrowDown" ? 1 : -1;
    items[(current + step + items.length) % items.length]?.focus();
  };
}

type MenuListProps = Omit<MenuProps, "onDeal" | "onUndo" | "onDrawMode"> & {
  choose: (action: "deal" | "undo" | DrawMode) => void;
};

function MenuList({ text: t, drawMode, canUndo, choose }: MenuListProps) {
  const radio = (mode: DrawMode, label: string) => (
    <button type="button" role="menuitemradio" aria-checked={drawMode === mode} onClick={() => choose(mode)}>
      <span className="sol-check" aria-hidden="true">
        {drawMode === mode ? "•" : ""}
      </span>
      {label}
    </button>
  );
  return (
    <div className="sol-menu" role="menu" aria-label={t.game}>
      <button type="button" role="menuitem" onClick={() => choose("deal")}>
        <span className="sol-check" aria-hidden="true" />
        {t.deal}
        <kbd>F2</kbd>
      </button>
      <button type="button" role="menuitem" disabled={!canUndo} onClick={() => choose("undo")}>
        <span className="sol-check" aria-hidden="true" />
        {t.undo}
        <kbd>Ctrl+Z</kbd>
      </button>
      <hr />
      {radio(1, t.drawOne)}
      {radio(3, t.drawThree)}
    </div>
  );
}

export function GameMenu({ text, drawMode, canUndo, onDeal, onUndo, onDrawMode }: MenuProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useMenuOpen(rootRef);

  const choose = (action: "deal" | "undo" | DrawMode) => {
    setOpen(false);
    if (action === "deal") onDeal();
    else if (action === "undo") onUndo();
    else onDrawMode(action);
  };

  return (
    <div
      className="sol-menubar"
      role="menubar"
      ref={rootRef}
      onKeyDown={menuKeyHandler(open, setOpen, rootRef, triggerRef)}
    >
      <button
        ref={triggerRef}
        type="button"
        role="menuitem"
        aria-haspopup="menu"
        aria-expanded={open}
        className="sol-menu-trigger"
        onClick={() => setOpen(!open)}
      >
        {text.game}
      </button>
      {open && <MenuList text={text} drawMode={drawMode} canUndo={canUndo} choose={choose} />}
    </div>
  );
}
