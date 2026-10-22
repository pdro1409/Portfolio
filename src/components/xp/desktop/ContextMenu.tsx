import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";

export type MenuItem =
  | {
      label: string;
      onSelect?: () => void;
      /** A ação do duplo clique, em negrito como no XP. */
      isDefault?: boolean;
      isChecked?: boolean;
      submenu?: MenuItem[];
    }
  | "separator";

type Entry = Exclude<MenuItem, "separator">;

type PanelProps = {
  x: number;
  y: number;
  items: MenuItem[];
  onClose: () => void;
  /** Volta para o menu de cima (seta para a esquerda num submenu). */
  onBack?: () => void;
};

const EDGE = 6;
const isEnabled = (item: Entry) => Boolean(item.onSelect || item.submenu);

/** Um painel do menu; submenus abrem outro painel ao lado. */
function MenuPanel({ x, y, items, onClose, onBack }: PanelProps) {
  const ref = useRef<HTMLUListElement>(null);
  const [pos, setPos] = useState({ x, y });
  const [open, setOpen] = useState<{ index: number; x: number; y: number } | null>(null);

  // Não deixa o menu sair da tela: abre para cima ou para a esquerda se faltar espaço.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    setPos({
      x: Math.max(EDGE, Math.min(x, window.innerWidth - width - EDGE)),
      y: Math.max(EDGE, Math.min(y, window.innerHeight - height - EDGE)),
    });
    el.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
  }, [x, y]);

  const openSubmenu = (index: number, button: HTMLElement) => {
    const r = button.getBoundingClientRect();
    setOpen({ index, x: r.right - 4, y: r.top - 4 });
  };

  const choose = (item: Entry, index: number, button: HTMLElement) => {
    if (item.submenu) return openSubmenu(index, button);
    onClose();
    item.onSelect?.();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    const buttons = [...(ref.current?.querySelectorAll<HTMLButtonElement>(":scope > li > button:not(:disabled)") ?? [])];
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      buttons[(at + step + buttons.length) % buttons.length]?.focus();
    } else if (e.key === "ArrowLeft" && onBack) {
      e.preventDefault();
      onBack();
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <>
      <ul
        ref={ref}
        className="ctx-menu glass"
        role="menu"
        style={{ left: pos.x, top: pos.y }}
        onKeyDown={onKeyDown}
        onContextMenu={(e) => e.preventDefault()}
      >
        {items.map((item, i) =>
          item === "separator" ? (
            <li key={`sep-${i}`} className="ctx-sep" role="separator" />
          ) : (
            <li key={item.label} role="none">
              <button
                type="button"
                role="menuitem"
                className="ctx-item"
                data-default={item.isDefault ?? false}
                aria-haspopup={item.submenu ? "menu" : undefined}
                aria-checked={item.isChecked}
                disabled={!isEnabled(item)}
                onPointerEnter={(e) => (item.submenu ? openSubmenu(i, e.currentTarget) : setOpen(null))}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight" && item.submenu) openSubmenu(i, e.currentTarget);
                }}
                onClick={(e) => choose(item, i, e.currentTarget)}
              >
                <span className="ctx-check" aria-hidden="true">
                  {item.isChecked ? "✓" : ""}
                </span>
                {item.label}
                {item.submenu && <span className="ctx-arrow" aria-hidden="true">▸</span>}
              </button>
            </li>
          ),
        )}
      </ul>
      {open && items[open.index] !== "separator" && (
        <MenuPanel
          x={open.x}
          y={open.y}
          items={(items[open.index] as Entry).submenu ?? []}
          onClose={onClose}
          onBack={() => setOpen(null)}
        />
      )}
    </>
  );
}

type Props = { x: number; y: number; items: MenuItem[]; onClose: () => void };

/** Menu do botão direito: fecha ao clicar fora, com Esc ou ao redimensionar. */
export function ContextMenu({ x, y, items, onClose }: Props) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) onClose();
    };
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("resize", onClose);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("resize", onClose);
    };
  }, [onClose]);

  return (
    <div ref={root} className="ctx-root">
      <MenuPanel x={x} y={y} items={items} onClose={onClose} />
    </div>
  );
}
