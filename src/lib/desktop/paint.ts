/**
 * Lógica pura do Paint: paleta, cores, balde de tinta e histórico.
 *
 * Nada aqui toca no DOM: o balde trabalha num buffer simples
 * `{ width, height, data }`, que é o formato do ImageData, para dar para
 * testar no Node sem canvas. Os pixels são a única coisa mutada de propósito,
 * porque copiar milhões de bytes a cada clique não faz sentido.
 */

export type Locale = "pt" | "en";

export type Tool =
  | "pencil"
  | "brush"
  | "eraser"
  | "fill"
  | "picker"
  | "line"
  | "rect"
  | "ellipse";

export type Rgba = readonly [number, number, number, number];

export type PixelBuffer = {
  width: number;
  height: number;
  data: Uint8ClampedArray;
};

export type Point = { x: number; y: number };

export type Box = { x: number; y: number; w: number; h: number };

/** As 28 cores da caixa de cores do Paint do XP: duas linhas de 14. */
export const PALETTE: readonly string[] = [
  "#000000", "#808080", "#800000", "#808000", "#008000", "#008080", "#000080",
  "#800080", "#808040", "#004040", "#0080ff", "#004080", "#8000ff", "#804000",
  "#ffffff", "#c0c0c0", "#ff0000", "#ffff00", "#00ff00", "#00ffff", "#0000ff",
  "#ff00ff", "#ffff80", "#00ff80", "#80ffff", "#8080ff", "#ff0080", "#ff8040",
];

export const HISTORY_LIMIT = 20;

/** Espessuras que cada ferramenta oferece no seletor abaixo da caixa. */
export const TOOL_SIZES: Readonly<Record<Tool, readonly number[]>> = {
  pencil: [1],
  brush: [2, 5, 9],
  eraser: [4, 6, 8, 10],
  fill: [],
  picker: [],
  line: [1, 2, 3, 4, 5],
  rect: [1, 2, 3, 4, 5],
  ellipse: [1, 2, 3, 4, 5],
};

export type SizedTool = "pencil" | "brush" | "eraser" | "line" | "rect" | "ellipse";

export const defaultSizes = (): Record<SizedTool, number> => ({
  pencil: 1,
  brush: 5,
  eraser: 8,
  line: 1,
  rect: 1,
  ellipse: 1,
});

export const isSizedTool = (tool: Tool): tool is SizedTool =>
  TOOL_SIZES[tool].length > 0;

const HEX = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i;

export function hexToRgba(hex: string): Rgba {
  const match = HEX.exec(hex);
  if (!match) throw new Error(`Invalid hex color: ${hex}`);
  const [, r, g, b] = match;
  return [parseInt(r, 16), parseInt(g, 16), parseInt(b, 16), 255];
}

const byte = (n: number): string => n.toString(16).padStart(2, "0");

export const rgbaToHex = (r: number, g: number, b: number): string =>
  `#${byte(r)}${byte(g)}${byte(b)}`;

const inside = (buffer: PixelBuffer, x: number, y: number): boolean =>
  Number.isInteger(x) &&
  Number.isInteger(y) &&
  x >= 0 &&
  y >= 0 &&
  x < buffer.width &&
  y < buffer.height;

/** Cor do pixel em hex (sem alfa: o canvas do Paint é sempre opaco). */
export function pixelAt(buffer: PixelBuffer, x: number, y: number): string | null {
  if (!inside(buffer, x, y)) return null;
  const i = (y * buffer.width + x) * 4;
  return rgbaToHex(buffer.data[i], buffer.data[i + 1], buffer.data[i + 2]);
}

const sameColor = (data: Uint8ClampedArray, i: number, color: Rgba): boolean =>
  data[i] === color[0] &&
  data[i + 1] === color[1] &&
  data[i + 2] === color[2] &&
  data[i + 3] === color[3];

/** Distância por canal: o maior desvio decide, igual ao "parecido o bastante". */
const closeTo = (data: Uint8ClampedArray, i: number, color: Rgba, tolerance: number) =>
  Math.abs(data[i] - color[0]) <= tolerance &&
  Math.abs(data[i + 1] - color[1]) <= tolerance &&
  Math.abs(data[i + 2] - color[2]) <= tolerance &&
  Math.abs(data[i + 3] - color[3]) <= tolerance;

type FillJob = {
  buffer: PixelBuffer;
  target: Rgba;
  fill: Rgba;
  tolerance: number;
  /** Marca o que já foi pintado: sem isso, cor de preenchimento dentro da
   * tolerância do alvo faria o algoritmo voltar ao mesmo pixel para sempre. */
  visited: Uint8Array;
};

const fillable = (job: FillJob, x: number, y: number): boolean => {
  const p = y * job.buffer.width + x;
  return job.visited[p] === 0 && closeTo(job.buffer.data, p * 4, job.target, job.tolerance);
};

/** Pinta a faixa horizontal que contém (x, y) e devolve suas pontas. */
function paintSpan(job: FillJob, x: number, y: number): [number, number] {
  let left = x;
  while (left > 0 && fillable(job, left - 1, y)) left--;
  let right = x;
  while (right < job.buffer.width - 1 && fillable(job, right + 1, y)) right++;
  for (let i = left; i <= right; i++) {
    const p = y * job.buffer.width + i;
    job.visited[p] = 1;
    job.buffer.data.set(job.fill, p * 4);
  }
  return [left, right];
}

/** Empilha uma semente por trecho contínuo preenchível da linha vizinha. */
function seedRow(job: FillJob, stack: number[], left: number, right: number, y: number) {
  if (y < 0 || y >= job.buffer.height) return;
  let inRun = false;
  for (let x = left; x <= right; x++) {
    const ok = fillable(job, x, y);
    if (ok && !inRun) stack.push(x, y);
    inRun = ok;
  }
}

/**
 * Balde de tinta por varredura de linhas, conectividade 4 (não vaza pela
 * diagonal, como no Paint). Muta o buffer e diz se mudou algo.
 */
export function floodFill(
  buffer: PixelBuffer,
  x: number,
  y: number,
  fill: Rgba,
  tolerance = 0,
): boolean {
  if (!inside(buffer, x, y)) return false;
  const start = (y * buffer.width + x) * 4;
  if (sameColor(buffer.data, start, fill)) return false;

  const d = buffer.data;
  const target: Rgba = [d[start], d[start + 1], d[start + 2], d[start + 3]];
  const job: FillJob = {
    buffer,
    target,
    fill,
    tolerance,
    visited: new Uint8Array(buffer.width * buffer.height),
  };
  const stack: number[] = [x, y];
  while (stack.length > 0) {
    const sy = stack.pop() as number;
    const sx = stack.pop() as number;
    if (!fillable(job, sx, sy)) continue;
    const [left, right] = paintSpan(job, sx, sy);
    seedRow(job, stack, left, right, sy - 1);
    seedRow(job, stack, left, right, sy + 1);
  }
  return true;
}

/** Acrescenta no fim e descarta os mais antigos além do limite. */
export const pushBounded = <T>(list: readonly T[], item: T, limit: number): T[] =>
  [...list, item].slice(-limit);

/** Retângulo do arrasto, qualquer que seja o canto de partida. */
export const normalizeRect = (a: Point, b: Point): Box => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  w: Math.abs(b.x - a.x),
  h: Math.abs(b.y - a.y),
});

export const drawingFileName = (locale: Locale): string =>
  locale === "pt" ? "meu-desenho.png" : "my-drawing.png";

/** Ordem da caixa de ferramentas, duas colunas como no Paint do XP. */
export const TOOL_ORDER: readonly Tool[] = [
  "fill",
  "picker",
  "pencil",
  "brush",
  "eraser",
  "line",
  "rect",
  "ellipse",
];

export type PaintLabels = {
  file: string;
  edit: string;
  image: string;
  newImage: string;
  savePng: string;
  undo: string;
  clearImage: string;
  tools: string;
  toolNames: Readonly<Record<Tool, string>>;
  size: string;
  colors: string;
  primary: string;
  secondary: string;
  colorHint: string;
  canvas: string;
  hint: string;
  saveError: string;
};

export const PAINT_LABELS: Readonly<Record<Locale, PaintLabels>> = {
  pt: {
    file: "Arquivo",
    edit: "Editar",
    image: "Imagem",
    newImage: "Novo",
    savePng: "Salvar como PNG",
    undo: "Desfazer",
    clearImage: "Limpar imagem",
    tools: "Ferramentas",
    toolNames: {
      pencil: "Lápis",
      brush: "Pincel",
      eraser: "Borracha",
      fill: "Balde de tinta",
      picker: "Selecionar cor",
      line: "Linha",
      rect: "Retângulo",
      ellipse: "Elipse",
    },
    size: "Espessura",
    colors: "Caixa de cores",
    primary: "Cor principal",
    secondary: "Cor secundária",
    colorHint: "clique: principal · botão direito: secundária",
    canvas: "Área de desenho",
    hint: "Botão esquerdo desenha com a cor principal, o direito com a secundária.",
    saveError: "Não foi possível salvar a imagem.",
  },
  en: {
    file: "File",
    edit: "Edit",
    image: "Image",
    newImage: "New",
    savePng: "Save as PNG",
    undo: "Undo",
    clearImage: "Clear image",
    tools: "Tools",
    toolNames: {
      pencil: "Pencil",
      brush: "Brush",
      eraser: "Eraser",
      fill: "Fill with color",
      picker: "Pick color",
      line: "Line",
      rect: "Rectangle",
      ellipse: "Ellipse",
    },
    size: "Size",
    colors: "Color box",
    primary: "Primary color",
    secondary: "Secondary color",
    colorHint: "click: primary · right click: secondary",
    canvas: "Drawing area",
    hint: "Left button draws with the primary color, right button with the secondary.",
    saveError: "Could not save the image.",
  },
};
