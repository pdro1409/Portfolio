/**
 * Entrada do DOOM dentro do iframe: aplica no DOM os planos da lógica pura
 * (lib/games/doomInput) — teclas remapeadas, correr sempre, mouse só com o
 * ponteiro capturado e Esc que sempre abre o menu.
 */
import { shouldPreventDefault, type SyntheticKey } from "../../../lib/games/doom";
import {
  INITIAL_INPUT,
  MOUSE_EVENTS,
  escapeSeenRecently,
  mouseVerdict,
  planKey,
  type KeyEmit,
} from "../../../lib/games/doomInput";

/** A janela do iframe, com os construtores do realm dela (Event, HTMLCanvasElement…). */
export type FrameWindow = Window & typeof globalThis;

/** Marca dos eventos repassados pela página: valem como teclas do jogador. */
const FORWARDED = "doomForwarded";

type SendOptions = { repeat?: boolean; shiftKey?: boolean; forwarded?: boolean };

/** Evento de tecla montado no realm do iframe, no formato que o SDL lê. */
export function sendKey(
  win: FrameWindow,
  type: "keydown" | "keyup",
  key: SyntheticKey,
  { repeat = false, shiftKey = false, forwarded = false }: SendOptions = {},
): void {
  const event = new win.Event(type, { bubbles: true, cancelable: true });
  const fields = {
    key: key.key,
    code: key.code,
    keyCode: key.keyCode,
    which: key.keyCode,
    charCode: 0,
    location: 0,
    repeat,
    ctrlKey: false,
    shiftKey,
    altKey: false,
    metaKey: false,
    [FORWARDED]: forwarded,
  };
  for (const [name, value] of Object.entries(fields)) Object.defineProperty(event, name, { value });
  (win.document.getElementById("canvas") ?? win.document).dispatchEvent(event);
}

export const keyType = (event: Event): "keydown" | "keyup" => (event.type === "keyup" ? "keyup" : "keydown");

/** Tecla do jogador (de verdade ou repassada pela página), não uma que a página inventou. */
const isPlayerKey = (event: KeyboardEvent): boolean =>
  event.isTrusted || (event as KeyboardEvent & { [FORWARDED]?: boolean })[FORWARDED] === true;

const ESCAPE_KEY: SyntheticKey = { key: "Escape", code: "Escape", keyCode: 27 };

/** Espera antes de concluir que o navegador ficou com o Esc que soltou o ponteiro. */
const ESCAPE_CHECK_MS = 120;

/**
 * Dentro do iframe: bloqueia atalhos do navegador, troca ↑/↓ por W/S,
 * segura a tecla de correr e avisa quando o jogador aperta Esc.
 */
function installKeyFilter(win: FrameWindow, onEscape: () => void): () => void {
  let state = INITIAL_INPUT;
  const timers = new Set<number>();
  const emit = (actions: readonly KeyEmit[]) =>
    actions.forEach((action) => sendKey(win, action.type, action.key, { repeat: action.repeat }));
  const onKey = (event: KeyboardEvent) => {
    if (!isPlayerKey(event)) return;
    if (shouldPreventDefault(event)) event.preventDefault();
    if (event.type === "keydown" && event.code === "Escape") onEscape();
    const plan = planKey(state, keyType(event), event);
    state = plan.state;
    if (plan.swallow) event.stopImmediatePropagation();
    emit(plan.now);
    if (plan.later.length === 0) return;
    // Depois do evento original: no título, a tecla real abre o menu antes do "correr".
    const id = win.setTimeout(() => {
      timers.delete(id);
      emit(plan.later);
    }, 0);
    timers.add(id);
  };
  win.addEventListener("keydown", onKey, true);
  win.addEventListener("keyup", onKey, true);
  return () => {
    win.removeEventListener("keydown", onKey, true);
    win.removeEventListener("keyup", onKey, true);
    timers.forEach((id) => win.clearTimeout(id));
  };
}

const isThenable = (value: unknown): value is Promise<unknown> =>
  typeof value === "object" && value !== null && typeof (value as { catch?: unknown }).catch === "function";

function requestLock(canvas: HTMLCanvasElement): void {
  try {
    const result: unknown = canvas.requestPointerLock();
    // O Chrome rejeita a promise se o Esc soltou o ponteiro há menos de ~1 s;
    // sem o catch ela viraria "unhandledrejection" e a tela de erro do motor.
    if (isThenable(result)) result.catch(() => undefined);
  } catch {
    // Sem pointer lock (navegador antigo, iframe restrito): o teclado basta.
  }
}

type MouseHooks = { onLockChange: (locked: boolean) => void; lastEscapeAt: () => number | null };

/** Bloqueia o que o SDL não deve ver e trata o próprio evento de mouse. */
function mouseListener(canvas: HTMLCanvasElement, isLocked: () => boolean): (event: Event) => void {
  return (event) => {
    const verdict = mouseVerdict(event.type, isLocked());
    if (verdict === "pass") return;
    event.stopImmediatePropagation();
    // Roda e toque rolariam a página; o mousedown fica livre para o iframe ganhar o foco.
    if (event.type === "wheel" || event.type.startsWith("touch")) event.preventDefault();
    if (verdict === "capture" && event.target === canvas) requestLock(canvas);
  };
}

/**
 * Mouse só gira o jogador com o ponteiro capturado (clique no jogo). Quando
 * o ponteiro solta sem o Esc ter chegado à página (Chrome), manda um Esc
 * para o menu abrir mesmo assim: Esc sempre pausa no menu e solta o mouse.
 */
function installMouseControl(win: FrameWindow, canvas: HTMLCanvasElement, hooks: MouseHooks): () => void {
  const doc = win.document;
  const isLocked = () => doc.pointerLockElement === canvas;
  const timers = new Set<number>();
  const onMouse = mouseListener(canvas, isLocked);
  const onMenu = (event: Event) => event.preventDefault();
  const onLockChange = () => {
    const locked = isLocked();
    hooks.onLockChange(locked);
    if (locked) return;
    const id = win.setTimeout(() => {
      timers.delete(id);
      if (escapeSeenRecently(hooks.lastEscapeAt(), win.performance.now())) return;
      sendKey(win, "keydown", ESCAPE_KEY);
      sendKey(win, "keyup", ESCAPE_KEY);
    }, ESCAPE_CHECK_MS);
    timers.add(id);
  };
  const options = { capture: true, passive: false };
  MOUSE_EVENTS.forEach((type) => win.addEventListener(type, onMouse, options));
  win.addEventListener("contextmenu", onMenu);
  doc.addEventListener("pointerlockchange", onLockChange);
  return () => {
    MOUSE_EVENTS.forEach((type) => win.removeEventListener(type, onMouse, options));
    win.removeEventListener("contextmenu", onMenu);
    doc.removeEventListener("pointerlockchange", onLockChange);
    timers.forEach((id) => win.clearTimeout(id));
    if (!isLocked()) return;
    doc.exitPointerLock();
    hooks.onLockChange(false);
  };
}

/** Teclado e mouse do jogo; devolve a função que desfaz tudo. */
export function installInput(
  win: FrameWindow,
  canvas: HTMLCanvasElement,
  onLockChange: (locked: boolean) => void,
): () => void {
  let lastEscapeAt: number | null = null;
  const removeKeys = installKeyFilter(win, () => {
    lastEscapeAt = win.performance.now();
  });
  const removeMouse = installMouseControl(win, canvas, { onLockChange, lastEscapeAt: () => lastEscapeAt });
  return () => {
    removeMouse();
    removeKeys();
  };
}

export function findCanvas(win: FrameWindow): HTMLCanvasElement {
  const canvas = win.document.getElementById("canvas");
  if (!(canvas instanceof win.HTMLCanvasElement)) throw new Error("canvas not found");
  return canvas;
}
