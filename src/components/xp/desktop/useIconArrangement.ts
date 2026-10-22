import { useCallback, useEffect, useMemo, useState } from "react";
import {
  cellAt,
  cellToPoint,
  defaultLayout,
  moveInOrder,
  parseLayout,
  place,
  sortIcons,
  type Grid,
  type IconKind,
  type Layout,
  type Point,
  type SortBy,
} from "../../../lib/desktop/iconLayout";
import type { Rect } from "../../../lib/desktop/windows";

export type ArrangedIcon = { id: string; name: string; kind: IconKind };

/** "Organizar automaticamente" ligado ou não, a fila e as posições livres. */
type Saved = { auto: boolean; order: string[]; layout: Layout };

/** Chave nova: a arrumação salva antes desta versão é descartada. */
const STORAGE_KEY = "xp-icones-v2";
const CELL = { w: 82, h: 80 };
const ORIGIN = { x: 12, y: 14 };

function load(icons: ArrangedIcon[], grid: Grid): Saved {
  const ids = icons.map((i) => i.id);
  const fresh: Saved = { auto: true, order: sortIcons(icons, "type"), layout: defaultLayout(ids, grid) };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fresh;
    const parsed = JSON.parse(raw) as Partial<Saved>;
    const known = Array.isArray(parsed.order) ? parsed.order.filter((id) => ids.includes(id)) : [];
    const order = [...known, ...fresh.order.filter((id) => !known.includes(id))];
    return {
      auto: typeof parsed.auto === "boolean" ? parsed.auto : true,
      order,
      layout: parseLayout(JSON.stringify(parsed.layout ?? null), ids, grid),
    };
  } catch {
    return fresh;
  }
}

/** Arrumação dos ícones da mesa, lembrada no navegador do visitante. */
export function useIconArrangement(icons: ArrangedIcon[], bounds: Rect, hiddenIds: string[]) {
  const grid: Grid = useMemo(
    () => ({
      cellW: CELL.w,
      cellH: CELL.h,
      originX: ORIGIN.x,
      originY: ORIGIN.y,
      cols: Math.max(1, Math.floor((bounds.w - ORIGIN.x * 2) / CELL.w)),
      rows: Math.max(1, Math.floor((bounds.h - ORIGIN.y) / CELL.h)),
    }),
    [bounds.w, bounds.h],
  );
  const [saved, setSaved] = useState<Saved>(() => load(icons, grid));

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // Sem localStorage a arrumação vale só até recarregar.
    }
  }, [saved]);

  const visibleOrder = saved.order.filter((id) => !hiddenIds.includes(id));

  /** No automático, a posição vem da fila; no modo livre, da célula salva. */
  const positionOf = (id: string): Point => {
    if (saved.auto) {
      const i = Math.max(0, visibleOrder.indexOf(id));
      return cellToPoint({ col: Math.floor(i / grid.rows), row: i % grid.rows }, grid);
    }
    const cell = saved.layout[id] ?? { col: 0, row: 0 };
    return cellToPoint({ col: Math.min(cell.col, grid.cols - 1), row: Math.min(cell.row, grid.rows - 1) }, grid);
  };

  const arrangeBy = useCallback(
    (by: SortBy) => {
      const order = sortIcons(icons, by);
      setSaved((s) => ({ ...s, order, layout: defaultLayout(order, grid) }));
    },
    [icons, grid],
  );

  const toggleAuto = () =>
    setSaved((s) => ({
      ...s,
      auto: !s.auto,
      // Ao desligar, cada ícone fica onde estava na fila.
      layout: s.auto ? defaultLayout(s.order.filter((id) => !hiddenIds.includes(id)), grid) : s.layout,
    }));

  const drop = (id: string, point: Point) =>
    setSaved((s) => {
      if (!s.auto) return { ...s, layout: place(s.layout, id, point, grid) };
      const visible = s.order.filter((key) => !hiddenIds.includes(key));
      const moved = moveInOrder(visible, id, cellAt(point, grid), grid);
      return { ...s, order: [...moved, ...s.order.filter((key) => hiddenIds.includes(key))] };
    });

  return { grid, isAuto: saved.auto, positionOf, arrangeBy, toggleAuto, drop };
}
