/**
 * Gerenciador de janelas do desktop Windows XP.
 *
 * Estado puro e imutável: o componente só despacha ações e desenha o que
 * sai daqui. A ordem de empilhamento é o campo `z`; a janela com o maior `z`
 * visível é a da frente, e é ela que tem o foco. Minimizada vai para a barra
 * de tarefas e sai da disputa pelo foco até ser restaurada.
 */

export type AppId =
  | "explorer"
  | "notepad"
  | "project"
  | "system"
  | "ie"
  | "outlook"
  | "msn"
  | "wmp"
  | "paint"
  | "cmd"
  | "minesweeper"
  | "solitaire"
  | "doom"
  | "display";

export type Rect = { x: number; y: number; w: number; h: number };

export type WindowState = Rect & {
  id: string;
  app: AppId;
  /** Dado extra do app: a pasta do Explorer, o documento, o slug do projeto. */
  payload?: string;
  z: number;
  minimized: boolean;
  zoomed: boolean;
  /** Moldura antes do zoom, para o segundo clique voltar a ela. */
  restore?: Rect;
};

export type DesktopState = {
  windows: WindowState[];
  nextZ: number;
};

export type WindowAction =
  | { type: "open"; id: string; app: AppId; rect: Rect; payload?: string }
  | { type: "close"; id: string }
  | { type: "focus"; id: string }
  | { type: "move"; id: string; x: number; y: number }
  | { type: "resize"; id: string; w: number; h: number }
  | { type: "navigate"; id: string; payload: string }
  | { type: "minimize"; id: string }
  | { type: "restore"; id: string }
  | { type: "toggleZoom"; id: string; bounds: Rect };

export const MIN_WIDTH = 200;
export const MIN_HEIGHT = 120;

/** Quanto da janela precisa continuar na tela para ainda dar para pegá-la. */
const GRAB_MARGIN = 48;
const TITLE_BAR_HEIGHT = 20;

export const initialDesktop: DesktopState = { windows: [], nextZ: 1 };

const update = (
  state: DesktopState,
  id: string,
  change: (w: WindowState) => WindowState,
): DesktopState => ({
  ...state,
  windows: state.windows.map((w) => (w.id === id ? change(w) : w)),
});

const raise = (state: DesktopState, id: string): DesktopState => ({
  ...update(state, id, (w) => ({ ...w, z: state.nextZ })),
  nextZ: state.nextZ + 1,
});

export function windowsReducer(
  state: DesktopState,
  action: WindowAction,
): DesktopState {
  const exists = state.windows.some((w) => w.id === action.id);

  if (action.type === "open") {
    if (exists) {
      return raise(
        update(state, action.id, (w) => ({ ...w, minimized: false })),
        action.id,
      );
    }
    const novo: WindowState = {
      ...action.rect,
      id: action.id,
      app: action.app,
      payload: action.payload,
      z: state.nextZ,
      minimized: false,
      zoomed: false,
    };
    return { windows: [...state.windows, novo], nextZ: state.nextZ + 1 };
  }

  if (!exists) return state;

  switch (action.type) {
    case "close":
      return {
        ...state,
        windows: state.windows.filter((w) => w.id !== action.id),
      };
    case "focus":
      return raise(state, action.id);
    case "move":
      return update(state, action.id, (w) => ({ ...w, x: action.x, y: action.y }));
    case "resize":
      return update(state, action.id, (w) => ({
        ...w,
        w: Math.max(MIN_WIDTH, action.w),
        h: Math.max(MIN_HEIGHT, action.h),
      }));
    case "navigate":
      return update(state, action.id, (w) => ({ ...w, payload: action.payload }));
    case "minimize":
      return update(state, action.id, (w) => ({ ...w, minimized: true }));
    case "restore":
      return raise(
        update(state, action.id, (w) => ({ ...w, minimized: false })),
        action.id,
      );
    case "toggleZoom":
      return update(state, action.id, (w) => {
        if (w.zoomed && w.restore) {
          return { ...w, ...w.restore, zoomed: false, restore: undefined };
        }
        const { x, y, w: largura, h } = w;
        return {
          ...w,
          ...action.bounds,
          zoomed: true,
          restore: { x, y, w: largura, h },
        };
      });
  }
}

export function topWindow(state: DesktopState): WindowState | undefined {
  return state.windows
    .filter((w) => !w.minimized)
    .reduce<WindowState | undefined>(
      (top, w) => (!top || w.z > top.z ? w : top),
      undefined,
    );
}

/**
 * Prende a janela à tela: a barra de título nunca passa da barra de menu
 * e sempre sobra um pedaço visível para arrastar de volta.
 */
export function clampToBounds(rect: Rect, bounds: Rect): Rect {
  const minX = bounds.x - rect.w + GRAB_MARGIN;
  const maxX = bounds.x + bounds.w - GRAB_MARGIN;
  const minY = bounds.y;
  const maxY = bounds.y + bounds.h - TITLE_BAR_HEIGHT;

  return {
    ...rect,
    x: Math.min(maxX, Math.max(minX, rect.x)),
    y: Math.min(maxY, Math.max(minY, rect.y)),
  };
}

/**
 * Clique no botão da barra de tarefas, como no XP: a janela da frente
 * minimiza, a minimizada volta e a que está atrás vem para a frente.
 */
export function taskbarAction(state: DesktopState, id: string): WindowAction {
  const win = state.windows.find((w) => w.id === id);
  if (win?.minimized) return { type: "restore", id };
  if (topWindow(state)?.id === id) return { type: "minimize", id };
  return { type: "focus", id };
}
