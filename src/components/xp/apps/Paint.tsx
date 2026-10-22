import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import {
  HISTORY_LIMIT,
  PAINT_LABELS,
  PALETTE,
  TOOL_ORDER,
  TOOL_SIZES,
  defaultSizes,
  drawingFileName,
  floodFill,
  hexToRgba,
  isSizedTool,
  normalizeRect,
  pushBounded,
  rgbaToHex,
  type Locale,
  type PaintLabels,
  type Point,
  type SizedTool,
  type Tool,
} from "../../../lib/desktop/paint";

type Props = { locale: Locale };

type Colors = { primary: string; secondary: string };

const SHAPES: readonly Tool[] = ["line", "rect", "ellipse"];
const WHITE = "#ffffff";
/** Folga do balde: o canvas suaviza as bordas e sem isso sobra um halo. */
const FILL_TOLERANCE = 48;
const REVOKE_DELAY_MS = 1000;

/* ---------- Canvas: utilidades ---------- */

const context2d = (canvas: HTMLCanvasElement | null) =>
  canvas?.getContext("2d", { willReadFrequently: true }) ?? null;

/** Linhas de espessura ímpar ficam nítidas no meio do pixel, as pares na borda. */
const snap = (p: Point, size: number): Point =>
  size % 2 === 1
    ? { x: Math.floor(p.x) + 0.5, y: Math.floor(p.y) + 0.5 }
    : { x: Math.round(p.x), y: Math.round(p.y) };

function strokeSegment(
  ctx: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  color: string,
  size: number,
) {
  const a = snap(from, size);
  const b = snap(to, size);
  ctx.strokeStyle = color;
  ctx.lineWidth = size;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

/** Um clique sem arrastar ainda deixa marca. */
function dot(ctx: CanvasRenderingContext2D, p: Point, color: string, size: number) {
  ctx.fillStyle = color;
  if (size <= 1) {
    ctx.fillRect(Math.floor(p.x), Math.floor(p.y), 1, 1);
    return;
  }
  ctx.beginPath();
  ctx.arc(p.x, p.y, size / 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawShape(
  ctx: CanvasRenderingContext2D,
  tool: Tool,
  from: Point,
  to: Point,
  color: string,
  size: number,
) {
  if (tool === "line") {
    strokeSegment(ctx, from, to, color, size);
    return;
  }
  const a = snap(from, size);
  const b = snap(to, size);
  const box = normalizeRect(a, b);
  ctx.strokeStyle = color;
  ctx.lineWidth = size;
  ctx.lineJoin = "miter";
  ctx.beginPath();
  if (tool === "rect") ctx.rect(box.x, box.y, box.w, box.h);
  else ctx.ellipse(box.x + box.w / 2, box.y + box.h / 2, box.w / 2, box.h / 2, 0, 0, Math.PI * 2);
  ctx.stroke();
}

/** Pinta tudo de branco ignorando a escala do devicePixelRatio. */
function paintWhite(canvas: HTMLCanvasElement) {
  const ctx = context2d(canvas);
  if (!ctx) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = WHITE;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
}

function clearOverlay(overlay: HTMLCanvasElement | null) {
  const ctx = context2d(overlay);
  if (!overlay || !ctx) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, overlay.width, overlay.height);
  ctx.restore();
}

/* ---------- Tamanho do canvas ---------- */

/**
 * Guarda o desenho num canvas fora da tela que só cresce. Encolher a janela
 * esconde parte do desenho; crescer de novo traz de volta em vez de perder.
 */
function stash(canvas: HTMLCanvasElement, backing: HTMLCanvasElement | null) {
  if (backing && backing.width >= canvas.width && backing.height >= canvas.height) {
    backing.getContext("2d")?.drawImage(canvas, 0, 0);
    return backing;
  }
  const next = document.createElement("canvas");
  next.width = Math.max(canvas.width, backing?.width ?? 0);
  next.height = Math.max(canvas.height, backing?.height ?? 0);
  const ctx = next.getContext("2d");
  if (backing) ctx?.drawImage(backing, 0, 0);
  ctx?.drawImage(canvas, 0, 0);
  return next;
}

type Fit = { width: number; height: number; scale: number };

/** Redimensionar o canvas apaga tudo e zera o contexto: refaz fundo e escala. */
function applySize(canvas: HTMLCanvasElement, fit: Fit, backing: HTMLCanvasElement | null) {
  canvas.width = Math.max(1, Math.round(fit.width * fit.scale));
  canvas.height = Math.max(1, Math.round(fit.height * fit.scale));
  canvas.style.width = `${fit.width}px`;
  canvas.style.height = `${fit.height}px`;
  const ctx = context2d(canvas);
  if (!ctx) return;
  if (backing) {
    paintWhite(canvas);
    ctx.drawImage(backing, 0, 0);
  }
  ctx.setTransform(fit.scale, 0, 0, fit.scale, 0, 0);
}

function useCanvasSurface(
  sheetRef: RefObject<HTMLDivElement | null>,
  canvasRef: RefObject<HTMLCanvasElement | null>,
  overlayRef: RefObject<HTMLCanvasElement | null>,
) {
  const scaleRef = useRef(1);
  const backingRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const sheet = sheetRef.current;
    const canvas = canvasRef.current;
    const overlay = overlayRef.current;
    if (!sheet || !canvas || !overlay) return;
    paintWhite(canvas);

    const fit = () => {
      const scale = window.devicePixelRatio || 1;
      const width = Math.floor(sheet.clientWidth);
      const height = Math.floor(sheet.clientHeight);
      const same =
        canvas.width === Math.max(1, Math.round(width * scale)) &&
        canvas.height === Math.max(1, Math.round(height * scale));
      if (same) return;
      backingRef.current = stash(canvas, backingRef.current);
      scaleRef.current = scale;
      applySize(canvas, { width, height, scale }, backingRef.current);
      applySize(overlay, { width, height, scale }, null);
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(sheet);
    return () => observer.disconnect();
  }, [sheetRef, canvasRef, overlayRef]);

  const forgetHidden = useCallback(() => {
    backingRef.current = null;
  }, []);

  return { scaleRef, forgetHidden };
}

/* ---------- Histórico (Ctrl+Z) ---------- */

function useHistory(canvasRef: RefObject<HTMLCanvasElement | null>) {
  const stackRef = useRef<ImageData[]>([]);
  const [canUndo, setCanUndo] = useState(false);

  const save = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = context2d(canvas);
    if (!canvas || !ctx) return;
    const snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);
    stackRef.current = pushBounded(stackRef.current, snapshot, HISTORY_LIMIT);
    setCanUndo(true);
  }, [canvasRef]);

  const undo = useCallback(() => {
    const last = stackRef.current.at(-1);
    const ctx = context2d(canvasRef.current);
    if (!last || !ctx) return;
    stackRef.current = stackRef.current.slice(0, -1);
    ctx.putImageData(last, 0, 0);
    setCanUndo(stackRef.current.length > 0);
  }, [canvasRef]);

  const reset = useCallback(() => {
    stackRef.current = [];
    setCanUndo(false);
  }, []);

  return { canUndo, save, undo, reset };
}

/* ---------- Ponteiro: desenhar ---------- */

type Stroke = { tool: Tool; color: string; size: number; start: Point; last: Point };

type PointerDeps = {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  overlayRef: RefObject<HTMLCanvasElement | null>;
  scaleRef: RefObject<number>;
  tool: Tool;
  sizes: Record<SizedTool, number>;
  colors: Colors;
  saveHistory: () => void;
  onPick: (hex: string, isSecondary: boolean) => void;
  onCursor: (p: Point | null) => void;
  onFocus: () => void;
};

type ClientPoint = { clientX: number; clientY: number };

const pointIn = (rect: DOMRect, e: ClientPoint): Point => ({
  x: e.clientX - rect.left,
  y: e.clientY - rect.top,
});

/** Pixel do dispositivo debaixo do ponto (o canvas tem escala de devicePixelRatio). */
const devicePixel = (p: Point, scale: number): Point => ({
  x: Math.floor(p.x * scale),
  y: Math.floor(p.y * scale),
});

function pickColor(canvas: HTMLCanvasElement, p: Point, scale: number): string | null {
  const ctx = context2d(canvas);
  const at = devicePixel(p, scale);
  if (!ctx || at.x < 0 || at.y < 0 || at.x >= canvas.width || at.y >= canvas.height) {
    return null;
  }
  const [r, g, b] = ctx.getImageData(at.x, at.y, 1, 1).data;
  return rgbaToHex(r, g, b);
}

function fillAt(canvas: HTMLCanvasElement, p: Point, scale: number, color: string) {
  const ctx = context2d(canvas);
  if (!ctx) return;
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const at = devicePixel(p, scale);
  if (floodFill(image, at.x, at.y, hexToRgba(color), FILL_TOLERANCE)) {
    ctx.putImageData(image, 0, 0);
  }
}

const strokeColor = (tool: Tool, colors: Colors, isSecondary: boolean) => {
  if (tool === "eraser") return WHITE;
  return isSecondary ? colors.secondary : colors.primary;
};

const sizeFor = (tool: Tool, sizes: Record<SizedTool, number>) =>
  isSizedTool(tool) ? sizes[tool] : 1;

/** Amostras intermediárias que o navegador juntou num só evento: traço sem degraus. */
function samples(e: PointerEvent<HTMLDivElement>): ClientPoint[] {
  const native = e.nativeEvent;
  if (typeof native.getCoalescedEvents !== "function") return [native];
  const list = native.getCoalescedEvents();
  return list.length > 0 ? list : [native];
}

/** Conta-gotas e balde agem no clique; devolve true se o clique já foi tratado. */
function runInstantTool(deps: PointerDeps, p: Point, isSecondary: boolean): boolean {
  const canvas = deps.canvasRef.current;
  if (!canvas) return true;
  const scale = deps.scaleRef.current;
  if (deps.tool === "picker") {
    const hex = pickColor(canvas, p, scale);
    if (hex) deps.onPick(hex, isSecondary);
    return true;
  }
  if (deps.tool !== "fill") return false;
  const color = isSecondary ? deps.colors.secondary : deps.colors.primary;
  // Mesma cor: nada muda, então nem vale um passo no histórico.
  if (pickColor(canvas, p, scale) === color) return true;
  deps.saveHistory();
  fillAt(canvas, p, scale, color);
  return true;
}

function beginStroke(deps: PointerDeps, e: PointerEvent<HTMLDivElement>): Stroke | null {
  if (e.button !== 0 && e.button !== 2) return null;
  e.preventDefault();
  deps.onFocus();
  const p = pointIn(e.currentTarget.getBoundingClientRect(), e);
  const isSecondary = e.button === 2;
  if (runInstantTool(deps, p, isSecondary)) return null;

  deps.saveHistory();
  e.currentTarget.setPointerCapture(e.pointerId);
  const color = strokeColor(deps.tool, deps.colors, isSecondary);
  const size = sizeFor(deps.tool, deps.sizes);
  const ctx = context2d(deps.canvasRef.current);
  if (ctx && !SHAPES.includes(deps.tool)) dot(ctx, p, color, size);
  return { tool: deps.tool, color, size, start: p, last: p };
}

/** Forma: redesenha a prévia na camada de cima. Traço livre: emenda as amostras. */
function extendStroke(deps: PointerDeps, stroke: Stroke, e: PointerEvent<HTMLDivElement>): Stroke {
  const rect = e.currentTarget.getBoundingClientRect();
  if (SHAPES.includes(stroke.tool)) {
    const p = pointIn(rect, e);
    clearOverlay(deps.overlayRef.current);
    const overlay = context2d(deps.overlayRef.current);
    if (overlay) drawShape(overlay, stroke.tool, stroke.start, p, stroke.color, stroke.size);
    return { ...stroke, last: p };
  }
  const ctx = context2d(deps.canvasRef.current);
  const last = samples(e).reduce<Point>((from, sample) => {
    const to = pointIn(rect, sample);
    if (ctx) strokeSegment(ctx, from, to, stroke.color, stroke.size);
    return to;
  }, stroke.last);
  return { ...stroke, last };
}

function endStroke(deps: PointerDeps, stroke: Stroke | null, e: PointerEvent<HTMLDivElement>) {
  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
    e.currentTarget.releasePointerCapture(e.pointerId);
  }
  if (!stroke || !SHAPES.includes(stroke.tool)) return;
  clearOverlay(deps.overlayRef.current);
  const ctx = context2d(deps.canvasRef.current);
  const end = pointIn(e.currentTarget.getBoundingClientRect(), e);
  if (ctx) drawShape(ctx, stroke.tool, stroke.start, end, stroke.color, stroke.size);
}

function cursorOver(e: PointerEvent<HTMLDivElement>): Point | null {
  const rect = e.currentTarget.getBoundingClientRect();
  const p = pointIn(rect, e);
  const isOver = p.x >= 0 && p.y >= 0 && p.x < rect.width && p.y < rect.height;
  return isOver ? { x: Math.floor(p.x), y: Math.floor(p.y) } : null;
}

function usePaintPointer(deps: PointerDeps) {
  const strokeRef = useRef<Stroke | null>(null);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    strokeRef.current = beginStroke(deps, e);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    deps.onCursor(cursorOver(e));
    const stroke = strokeRef.current;
    if (stroke) strokeRef.current = extendStroke(deps, stroke, e);
  };
  const finish = (e: PointerEvent<HTMLDivElement>) => {
    endStroke(deps, strokeRef.current, e);
    strokeRef.current = null;
  };
  const onPointerLeave = () => {
    if (!strokeRef.current) deps.onCursor(null);
  };

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: finish,
    onPointerCancel: finish,
    onPointerLeave,
  };
}

/* ---------- Arquivo ---------- */

function downloadCanvas(canvas: HTMLCanvasElement, fileName: string, onError: () => void) {
  canvas.toBlob((blob) => {
    if (!blob) {
      onError();
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    // Revoga depois: alguns navegadores só começam o download após o clique retornar.
    window.setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
  }, "image/png");
}

/* ---------- Ícones ---------- */

const svg = (children: ReactNode) => (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
    {children}
  </svg>
);

const TOOL_ICONS: Record<Tool, ReactNode> = {
  pencil: svg(
    <>
      <path d="M3 13l1-3 7-7 2 2-7 7z" fill="#f2c94c" stroke="#5a4500" strokeWidth="1" />
      <path d="M3 13l1-3 2 2z" fill="#333" />
    </>,
  ),
  brush: svg(
    <>
      <path d="M13.5 2.5l-6 6 1 1 6-6z" fill="#8a5a2b" stroke="#4a2d10" strokeWidth="0.8" />
      <path d="M7.5 8.5c-2 0-3 1.5-3 3 0 1-1 2-2 2 3 1 6 0 6-3.5z" fill="#2d5bd1" />
    </>,
  ),
  eraser: svg(
    <path d="M2 10l6-6 6 6-3 3H5z" fill="#f4a6b8" stroke="#7a3347" strokeWidth="1" />,
  ),
  fill: svg(
    <>
      <path d="M3 7l5-5 5 5-5 5z" fill="#e6e6e6" stroke="#333" strokeWidth="1" />
      <path d="M13 7c0 2 1.5 3 1.5 4.5a1.5 1.5 0 01-3 0C11.5 10 13 9 13 7z" fill="#2d5bd1" />
    </>,
  ),
  picker: svg(
    <>
      <path d="M3 13l6-6 1 1-6 6H3z" fill="#fff" stroke="#333" strokeWidth="1" />
      <path d="M9 4l3-2 2 2-2 3z" fill="#333" />
    </>,
  ),
  line: svg(<path d="M3 13L13 3" stroke="#222" strokeWidth="1.5" />),
  rect: svg(<rect x="2.5" y="4.5" width="11" height="7" fill="none" stroke="#222" />),
  ellipse: svg(<ellipse cx="8" cy="8" rx="5.5" ry="3.5" fill="none" stroke="#222" />),
};

/* ---------- Peças da janela ---------- */

type MenuItem = { label: string; shortcut?: string; disabled?: boolean; onSelect: () => void };
type Menu = { id: string; label: string; items: MenuItem[] };

function MenuDropdown({ items, onClose }: { items: MenuItem[]; onClose: () => void }) {
  return (
    <ul className="paint-menu-list" role="menu">
      {items.map((item) => (
        <li key={item.label} role="none">
          <button
            type="button"
            role="menuitem"
            className="paint-menu-item"
            disabled={item.disabled}
            onClick={() => {
              onClose();
              item.onSelect();
            }}
          >
            <span>{item.label}</span>
            {item.shortcut ? <kbd>{item.shortcut}</kbd> : null}
          </button>
        </li>
      ))}
    </ul>
  );
}

function MenuBar({ menus }: { menus: Menu[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const close = () => setOpenId(null);

  // Fecha ao sair do foco do menu inteiro, não ao passar de um item para outro.
  const onBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget)) close();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") close();
  };

  return (
    <div className="paint-menubar" role="menubar" onBlur={onBlur} onKeyDown={onKeyDown}>
      {menus.map((menu) => (
        <div key={menu.id} className="paint-menu" role="none">
          <button
            type="button"
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={openId === menu.id}
            className="paint-menu-button"
            onClick={() => setOpenId(openId === menu.id ? null : menu.id)}
            onPointerEnter={() => openId && setOpenId(menu.id)}
          >
            {menu.label}
          </button>
          {openId === menu.id ? <MenuDropdown items={menu.items} onClose={close} /> : null}
        </div>
      ))}
    </div>
  );
}

type ToolboxProps = {
  labels: PaintLabels;
  tool: Tool;
  sizes: Record<SizedTool, number>;
  onTool: (tool: Tool) => void;
  onSize: (tool: SizedTool, size: number) => void;
};

function SizePreview({ tool, size }: { tool: SizedTool; size: number }) {
  const isBar = SHAPES.includes(tool) || tool === "pencil";
  const style = isBar
    ? { width: 22, height: size }
    : { width: size, height: size, borderRadius: tool === "brush" ? "50%" : 0 };
  return <span className="paint-size-preview" style={style} aria-hidden="true" />;
}

function SizePicker({ labels, tool, sizes, onSize }: Omit<ToolboxProps, "onTool">) {
  if (!isSizedTool(tool)) return <div className="paint-sizes" aria-hidden="true" />;
  return (
    <div className="paint-sizes" role="group" aria-label={labels.size}>
      {TOOL_SIZES[tool].map((size) => (
        <button
          key={size}
          type="button"
          className="paint-size"
          aria-label={`${labels.size} ${size}px`}
          title={`${labels.size} ${size}px`}
          aria-pressed={sizes[tool] === size}
          onClick={() => onSize(tool, size)}
        >
          <SizePreview tool={tool} size={size} />
        </button>
      ))}
    </div>
  );
}

function Toolbox(props: ToolboxProps) {
  const { labels, tool, onTool } = props;
  return (
    <div className="paint-toolbox">
      <div className="paint-tools" role="toolbar" aria-label={labels.tools} aria-orientation="vertical">
        {TOOL_ORDER.map((id) => (
          <button
            key={id}
            type="button"
            className="paint-tool"
            aria-label={labels.toolNames[id]}
            title={labels.toolNames[id]}
            aria-pressed={tool === id}
            onClick={() => onTool(id)}
          >
            {TOOL_ICONS[id]}
          </button>
        ))}
      </div>
      <SizePicker {...props} />
    </div>
  );
}

type ColorBoxProps = {
  labels: PaintLabels;
  colors: Colors;
  onColor: (hex: string, isSecondary: boolean) => void;
};

function ColorBox({ labels, colors, onColor }: ColorBoxProps) {
  const onSecondary = (e: MouseEvent<HTMLButtonElement>, hex: string) => {
    e.preventDefault();
    onColor(hex, true);
  };
  return (
    <div className="paint-colorbox" role="group" aria-label={labels.colors}>
      <div className="paint-well">
        <span
          className="paint-well-secondary"
          style={{ background: colors.secondary }}
          role="img"
          aria-label={`${labels.secondary}: ${colors.secondary}`}
          title={`${labels.secondary}: ${colors.secondary}`}
        />
        <span
          className="paint-well-primary"
          style={{ background: colors.primary }}
          role="img"
          aria-label={`${labels.primary}: ${colors.primary}`}
          title={`${labels.primary}: ${colors.primary}`}
        />
      </div>
      <div className="paint-palette">
        {PALETTE.map((hex) => (
          <button
            key={hex}
            type="button"
            className="paint-swatch"
            style={{ background: hex }}
            aria-label={hex}
            title={`${hex} (${labels.colorHint})`}
            onClick={() => onColor(hex, false)}
            onContextMenu={(e) => onSecondary(e, hex)}
          />
        ))}
      </div>
    </div>
  );
}

function StatusBar({ text, cursor }: { text: string; cursor: Point | null }) {
  return (
    <div className="paint-status">
      <span className="paint-status-text" role="status">
        {text}
      </span>
      <span className="paint-status-coords">{cursor ? `${cursor.x}, ${cursor.y}` : ""}</span>
    </div>
  );
}

/* ---------- Estado e ações ---------- */

function usePaintTools() {
  const [tool, setTool] = useState<Tool>("pencil");
  const [sizes, setSizes] = useState(defaultSizes);
  const [colors, setColors] = useState<Colors>({ primary: "#000000", secondary: WHITE });
  // O conta-gotas devolve à ferramenta anterior, como no Paint de verdade.
  const beforePickerRef = useRef<Tool>("pencil");

  const selectTool = (next: Tool) => {
    if (next === "picker" && tool !== "picker") beforePickerRef.current = tool;
    setTool(next);
  };
  const setSize = (target: SizedTool, size: number) =>
    setSizes((current) => ({ ...current, [target]: size }));
  const setColor = (hex: string, isSecondary: boolean) =>
    setColors((current) =>
      isSecondary ? { ...current, secondary: hex } : { ...current, primary: hex },
    );
  const pick = (hex: string, isSecondary: boolean) => {
    setColor(hex, isSecondary);
    setTool(beforePickerRef.current);
  };

  return { tool, sizes, colors, selectTool, setSize, setColor, pick };
}

type ActionDeps = {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  history: ReturnType<typeof useHistory>;
  forgetHidden: () => void;
  labels: PaintLabels;
  locale: Locale;
  onNotice: (text: string | null) => void;
};

function buildMenus({ canvasRef, history, forgetHidden, labels, locale, onNotice }: ActionDeps) {
  const wipe = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    forgetHidden();
    paintWhite(canvas);
  };
  const newImage = () => {
    wipe();
    history.reset();
    onNotice(null);
  };
  const clearImage = () => {
    history.save();
    wipe();
  };
  const save = () => {
    const canvas = canvasRef.current;
    if (canvas) downloadCanvas(canvas, drawingFileName(locale), () => onNotice(labels.saveError));
  };

  const menus: Menu[] = [
    {
      id: "file",
      label: labels.file,
      items: [
        { label: labels.newImage, onSelect: newImage },
        { label: labels.savePng, onSelect: save },
      ],
    },
    {
      id: "edit",
      label: labels.edit,
      items: [{ label: labels.undo, shortcut: "Ctrl+Z", disabled: !history.canUndo, onSelect: history.undo }],
    },
    { id: "image", label: labels.image, items: [{ label: labels.clearImage, onSelect: clearImage }] },
  ];
  return menus;
}

/* ---------- Componente ---------- */

function usePaint(locale: Locale) {
  const labels = PAINT_LABELS[locale];
  const rootRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const [cursor, setCursor] = useState<Point | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const tools = usePaintTools();
  const { scaleRef, forgetHidden } = useCanvasSurface(sheetRef, canvasRef, overlayRef);
  const history = useHistory(canvasRef);
  const pointer = usePaintPointer({
    canvasRef,
    overlayRef,
    scaleRef,
    tool: tools.tool,
    sizes: tools.sizes,
    colors: tools.colors,
    saveHistory: history.save,
    onPick: tools.pick,
    onCursor: setCursor,
    onFocus: () => rootRef.current?.focus({ preventScroll: true }),
  });
  const menus = buildMenus({ canvasRef, history, forgetHidden, labels, locale, onNotice: setNotice });

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const isUndo = (e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z";
    if (!isUndo) return;
    e.preventDefault();
    history.undo();
  };

  const refs = { rootRef, sheetRef, canvasRef, overlayRef };
  return { labels, refs, tools, pointer, menus, onKeyDown, status: notice ?? labels.hint, cursor };
}

/** Paint do Windows XP: caixa de ferramentas, caixa de cores e um canvas que acompanha a janela. */
export function Paint({ locale }: Props) {
  const { labels, refs, tools, pointer, menus, onKeyDown, status, cursor } = usePaint(locale);

  return (
    <div className="paint" ref={refs.rootRef} tabIndex={-1} onKeyDown={onKeyDown}>
      <MenuBar menus={menus} />
      <div className="paint-main">
        <Toolbox
          labels={labels}
          tool={tools.tool}
          sizes={tools.sizes}
          onTool={tools.selectTool}
          onSize={tools.setSize}
        />
        <div className="paint-stage">
          <div
            ref={refs.sheetRef}
            className={`paint-sheet paint-sheet--${tools.tool}`}
            onContextMenu={(e) => e.preventDefault()}
            {...pointer}
          >
            <canvas ref={refs.canvasRef} className="paint-canvas" role="img" aria-label={labels.canvas} />
            <canvas ref={refs.overlayRef} className="paint-overlay" aria-hidden="true" />
          </div>
        </div>
      </div>
      <ColorBox labels={labels} colors={tools.colors} onColor={tools.setColor} />
      <StatusBar text={status} cursor={cursor} />
    </div>
  );
}
