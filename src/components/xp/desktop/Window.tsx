import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import {
  clampToBounds,
  type Rect,
  type WindowAction,
  type WindowState,
} from "../../../lib/desktop/windows";

export type WindowKind = "standard" | "dialog";

export type WindowLabels = { close: string; minimize: string; maximize: string };

type Props = {
  win: WindowState;
  title: string;
  icon: string;
  kind: WindowKind;
  isActive: boolean;
  bounds: Rect;
  labels: WindowLabels;
  /** Ponto da tela para onde a janela encolhe ao minimizar (a barra de tarefas). */
  taskbarPoint: { x: number; y: number };
  dispatch: (action: WindowAction) => void;
  /** Botão direito na barra de título: o menu da janela. */
  onTitleMenu: (x: number, y: number) => void;
  children: ReactNode;
};

type Gesture = { kind: "move" | "resize"; startX: number; startY: number; rect: Rect };

const MINIMIZE_MS = 320;

export function Window({
  win,
  title,
  icon,
  kind,
  isActive,
  bounds,
  labels,
  taskbarPoint,
  dispatch,
  onTitleMenu,
  children,
}: Props) {
  const gesture = useRef<Gesture | null>(null);
  const [isLeaving, setIsLeaving] = useState(false);
  const isDialog = kind === "dialog";

  const begin = (type: Gesture["kind"]) => (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    if (type === "move" && (e.target as HTMLElement).closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    gesture.current = {
      kind: type,
      startX: e.clientX,
      startY: e.clientY,
      rect: { x: win.x, y: win.y, w: win.w, h: win.h },
    };
  };

  const track = (e: PointerEvent<HTMLElement>) => {
    const g = gesture.current;
    if (!g) return;
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    if (g.kind === "move") {
      const next = clampToBounds({ ...g.rect, x: g.rect.x + dx, y: g.rect.y + dy }, bounds);
      dispatch({ type: "move", id: win.id, x: Math.round(next.x), y: Math.round(next.y) });
      return;
    }
    dispatch({
      type: "resize",
      id: win.id,
      w: Math.round(Math.min(g.rect.w + dx, bounds.x + bounds.w - g.rect.x)),
      h: Math.round(Math.min(g.rect.h + dy, bounds.y + bounds.h - g.rect.y)),
    });
  };

  const end = () => {
    gesture.current = null;
  };

  const minimize = () => {
    setIsLeaving(true);
    window.setTimeout(() => {
      dispatch({ type: "minimize", id: win.id });
      setIsLeaving(false);
    }, MINIMIZE_MS);
  };

  const maximize = () => dispatch({ type: "toggleZoom", id: win.id, bounds });

  return (
    <section
      className="win glass"
      role="dialog"
      aria-label={title}
      data-active={isActive}
      data-leaving={isLeaving}
      hidden={win.minimized}
      style={{
        left: win.x,
        top: win.y,
        width: win.w,
        height: win.h,
        zIndex: win.z,
        transformOrigin: `${taskbarPoint.x - win.x}px ${taskbarPoint.y - win.y}px`,
      }}
      onPointerDownCapture={() => !isActive && dispatch({ type: "focus", id: win.id })}
    >
      <div
        className="win-titlebar"
        onPointerDown={begin("move")}
        onPointerMove={track}
        onPointerUp={end}
        onPointerCancel={end}
        onDoubleClick={() => !isDialog && maximize()}
        onContextMenu={(e) => {
          e.preventDefault();
          onTitleMenu(e.clientX, e.clientY);
        }}
      >
        <img src={icon} alt="" />
        <span className="win-title">{title}</span>
        <div className="caption">
          {!isDialog && (
            <>
              <button type="button" aria-label={labels.minimize} onClick={minimize}>
                _
              </button>
              <button type="button" aria-label={labels.maximize} onClick={maximize}>
                □
              </button>
            </>
          )}
          <button
            type="button"
            data-kind="close"
            aria-label={labels.close}
            onClick={() => dispatch({ type: "close", id: win.id })}
          >
            ✕
          </button>
        </div>
      </div>
      <div className="win-body">{children}</div>
      {!isDialog && (
        <span
          className="win-grow"
          aria-hidden="true"
          onPointerDown={begin("resize")}
          onPointerMove={track}
          onPointerUp={end}
          onPointerCancel={end}
        />
      )}
    </section>
  );
}
