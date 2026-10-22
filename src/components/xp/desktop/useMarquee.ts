import { useRef, useState, type PointerEvent, type RefObject } from "react";
import { intersects, rectFromPoints, type Box, type Point } from "../../../lib/desktop/iconLayout";

/** Abaixo disso foi só um clique na mesa, não um arraste. */
const MIN_DRAG = 3;

type Gesture = { origin: Point; base: string[]; hasMoved: boolean };

const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n));

/** Ponto do mouse dentro da camada dos ícones, sem deixar o retângulo sair da mesa. */
function localPoint(el: HTMLElement, e: PointerEvent<HTMLElement>): Point {
  const r = el.getBoundingClientRect();
  return { x: clamp(e.clientX - r.left, r.width), y: clamp(e.clientY - r.top, r.height) };
}

/** Ícones que o retângulo encosta, medidos na tela (rótulos de duas linhas contam inteiros). */
function iconsIn(el: HTMLElement, box: Box): string[] {
  const origin = el.getBoundingClientRect();
  return Array.from(el.querySelectorAll<HTMLElement>("[data-icon-id]"))
    .filter((icon) => {
      const r = icon.getBoundingClientRect();
      return intersects(box, { x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height });
    })
    .map((icon) => icon.dataset.iconId ?? "");
}

/**
 * O retângulo azul do XP: segurar o botão na mesa vazia e arrastar seleciona
 * tudo o que ele tocar. Com Ctrl, soma à seleção que já existia.
 */
export function useMarquee(
  containerRef: RefObject<HTMLElement | null>,
  selected: string[],
  onChange: (ids: string[]) => void,
) {
  const gesture = useRef<Gesture | null>(null);
  const wasDrag = useRef(false);
  const [box, setBox] = useState<Box | null>(null);

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    const el = containerRef.current;
    if (!el || e.button !== 0 || e.target !== e.currentTarget) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const isAdditive = e.ctrlKey || e.metaKey;
    gesture.current = { origin: localPoint(el, e), base: isAdditive ? selected : [], hasMoved: false };
  };

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const el = containerRef.current;
    const g = gesture.current;
    if (!el || !g) return;
    const next = rectFromPoints(g.origin, localPoint(el, e));
    if (!g.hasMoved && Math.max(next.w, next.h) < MIN_DRAG) return;
    gesture.current = { ...g, hasMoved: true };
    setBox(next);
    onChange([...new Set([...g.base, ...iconsIn(el, next)])]);
  };

  const onPointerUp = () => {
    wasDrag.current = gesture.current?.hasMoved ?? false;
    gesture.current = null;
    setBox(null);
  };

  /** O click que vem depois de soltar o retângulo não deve limpar a seleção. */
  const consumeDrag = () => {
    const was = wasDrag.current;
    wasDrag.current = false;
    return was;
  };

  return {
    box,
    consumeDrag,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp },
  };
}
