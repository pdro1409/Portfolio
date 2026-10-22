/**
 * Posição dos ícones da mesa numa grade, como no Windows com "Alinhar à
 * grade" ligado. Guardamos célula (coluna/linha) e não pixel, para a
 * arrumação sobreviver a uma janela de tamanho diferente.
 */

export type Cell = { col: number; row: number };
export type Layout = Record<string, Cell>;
export type Point = { x: number; y: number };
export type Grid = {
  cellW: number;
  cellH: number;
  originX: number;
  originY: number;
  cols: number;
  rows: number;
};

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

const sameCell = (a: Cell, b: Cell) => a.col === b.col && a.row === b.row;

const isValidCell = (cell: unknown, grid: Grid): cell is Cell => {
  if (typeof cell !== "object" || cell === null) return false;
  const { col, row } = cell as Record<string, unknown>;
  return (
    Number.isInteger(col) &&
    Number.isInteger(row) &&
    (col as number) >= 0 &&
    (row as number) >= 0 &&
    (col as number) < grid.cols &&
    (row as number) < grid.rows
  );
};

export function cellToPoint(cell: Cell, grid: Grid): Point {
  return { x: grid.originX + cell.col * grid.cellW, y: grid.originY + cell.row * grid.cellH };
}

/** Célula mais próxima do canto do ícone solto, sem sair da grade. */
export function cellAt(point: Point, grid: Grid): Cell {
  return {
    col: clamp(Math.round((point.x - grid.originX) / grid.cellW), 0, grid.cols - 1),
    row: clamp(Math.round((point.y - grid.originY) / grid.cellH), 0, grid.rows - 1),
  };
}

/** Primeira coluna de cima para baixo, depois a próxima. */
export function defaultLayout(ids: string[], grid: Grid): Layout {
  return Object.fromEntries(
    ids.map((id, i) => [id, { col: Math.floor(i / grid.rows), row: i % grid.rows }]),
  );
}

function nearestFree(target: Cell, taken: Cell[], grid: Grid): Cell {
  const isTaken = (c: Cell) => taken.some((t) => sameCell(t, c));
  if (!isTaken(target)) return target;
  const all: Cell[] = [];
  for (let col = 0; col < grid.cols; col++) {
    for (let row = 0; row < grid.rows; row++) all.push({ col, row });
  }
  const distance = (c: Cell) => Math.abs(c.col - target.col) + Math.abs(c.row - target.row);
  const free = all.filter((c) => !isTaken(c)).sort((a, b) => distance(a) - distance(b));
  return free[0] ?? target;
}

/** Solta o ícone no ponto; se a célula estiver ocupada, vai para a livre mais perto. */
export function place(layout: Layout, id: string, point: Point, grid: Grid): Layout {
  const others = Object.entries(layout)
    .filter(([key]) => key !== id)
    .map(([, cell]) => cell);
  return { ...layout, [id]: nearestFree(cellAt(point, grid), others, grid) };
}

/**
 * Lê o que veio salvo do navegador sem confiar nele: ignora JSON quebrado,
 * ids que não existem mais e células fora da grade; quem sobrar ganha lugar.
 */
export function parseLayout(raw: string | null, ids: string[], grid: Grid): Layout {
  let saved: Record<string, unknown> = {};
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    if (typeof parsed === "object" && parsed !== null) saved = parsed as Record<string, unknown>;
  } catch {
    saved = {};
  }

  const kept: Layout = Object.fromEntries(
    ids.filter((id) => isValidCell(saved[id], grid)).map((id) => [id, saved[id] as Cell]),
  );
  if (Object.keys(kept).length === 0) return defaultLayout(ids, grid);

  return ids.reduce<Layout>((layout, id) => {
    if (layout[id]) return layout;
    const cell = nearestFree({ col: 0, row: 0 }, Object.values(layout), grid);
    return { ...layout, [id]: cell };
  }, kept);
}

export type Box = { x: number; y: number; w: number; h: number };

export function isInside(point: Point, rect: Box): boolean {
  return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}

/** Retângulo de seleção entre onde o mouse desceu e onde ele está, em qualquer direção. */
export function rectFromPoints(a: Point, b: Point): Box {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
}

/** Como no XP, basta o retângulo encostar no ícone para selecioná-lo. */
export function intersects(a: Box, b: Box): boolean {
  return a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h;
}

export type IconKind = "system" | "folder" | "document" | "floppy";
export type SortBy = "name" | "type";

/** Ordem do "Organizar ícones por tipo": sistema, pastas, documentos, disquetes. */
const KIND_RANK: Record<IconKind, number> = { system: 0, folder: 1, document: 2, floppy: 3 };

const byName = (a: string, b: string) => a.localeCompare(b, "pt-BR", { sensitivity: "base" });

/** Ordena os ícones como o "Organizar ícones por" do XP; devolve os ids. */
export function sortIcons(
  icons: { id: string; name: string; kind: IconKind }[],
  by: SortBy,
): string[] {
  return [...icons]
    .sort((a, b) =>
      by === "type"
        ? KIND_RANK[a.kind] - KIND_RANK[b.kind] || byName(a.name, b.name)
        : byName(a.name, b.name),
    )
    .map((icon) => icon.id);
}

/**
 * Com "Organizar automaticamente" ligado, soltar um ícone muda a posição
 * dele na fila (coluna por coluna) em vez de deixá-lo solto na grade.
 */
export function moveInOrder(order: string[], id: string, cell: Cell, grid: Grid): string[] {
  const rest = order.filter((key) => key !== id);
  const index = Math.min(cell.col * grid.rows + cell.row, rest.length);
  return [...rest.slice(0, index), id, ...rest.slice(index)];
}
