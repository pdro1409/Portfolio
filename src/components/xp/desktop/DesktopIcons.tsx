import { useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { isInside, type IconKind, type Point } from "../../../lib/desktop/iconLayout";
import { IconButton } from "./IconButton";
import { useMarquee } from "./useMarquee";

export type DeskItem = {
  id: string;
  label: string;
  icon: string;
  kind: IconKind;
  onOpen: () => void;
  /** Disquete de projeto: soltar no drive externo abre este projeto. */
  floppySlug?: string;
};

type Props = {
  items: DeskItem[];
  positionOf: (id: string) => Point;
  onDrop: (id: string, point: Point) => void;
  /** Onde fica o drive externo na tela, para saber se o disquete caiu nele. */
  dropRect: () => DOMRect | null;
  /** Ícones fora da mesa no momento (o disquete que está no drive). */
  hiddenIds: string[];
  onDropFloppy: (slug: string) => void;
  onTargetChange: (isOver: boolean) => void;
  onIconMenu: (item: DeskItem, x: number, y: number) => void;
  onDeskMenu: (x: number, y: number) => void;
};

/** Distância mínima para um clique virar arraste. */
const DRAG_THRESHOLD = 5;

type Drag = { id: string; startX: number; startY: number; dx: number; dy: number; isMoving: boolean };

/**
 * Ícones da mesa: clique seleciona (Ctrl soma), duplo clique abre, arrastar
 * reposiciona, e arrastar na mesa vazia desenha o retângulo de seleção.
 */
export function DesktopIcons(props: Props) {
  const { items, positionOf, onDrop, dropRect, hiddenIds, onDropFloppy, onTargetChange } = props;
  const [selected, setSelected] = useState<string[]>([]);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const marquee = useMarquee(layerRef, selected, setSelected);
  /** O click que fecha um arraste não é um clique de seleção: o grupo continua marcado. */
  const wasDragged = useRef(false);

  const select = (id: string, isAdditive: boolean) => {
    if (wasDragged.current) {
      wasDragged.current = false;
      return;
    }
    setSelected((current) => {
      if (!isAdditive) return [id];
      return current.includes(id) ? current.filter((s) => s !== id) : [...current, id];
    });
  };

  const isOverDrive = (item: DeskItem, x: number, y: number) => {
    const rect = dropRect();
    if (!item.floppySlug || !rect) return false;
    return isInside({ x, y }, { x: rect.left, y: rect.top, w: rect.width, h: rect.height });
  };

  const handlers = (item: DeskItem) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      wasDragged.current = false;
      if (!e.ctrlKey && !e.metaKey && !selected.includes(item.id)) setSelected([item.id]);
      dragRef.current = { id: item.id, startX: e.clientX, startY: e.clientY, dx: 0, dy: 0, isMoving: false };
    },
    onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
      const current = dragRef.current;
      if (!current || current.id !== item.id) return;
      const dx = e.clientX - current.startX;
      const dy = e.clientY - current.startY;
      const isMoving = current.isMoving || Math.hypot(dx, dy) > DRAG_THRESHOLD;
      dragRef.current = { ...current, dx, dy, isMoving };
      if (!isMoving) return;
      setDrag(dragRef.current);
      onTargetChange(isOverDrive(item, e.clientX, e.clientY));
    },
    onPointerUp: (e: PointerEvent<HTMLButtonElement>) => {
      const current = dragRef.current;
      dragRef.current = null;
      setDrag(null);
      onTargetChange(false);
      if (!current?.isMoving || current.id !== item.id) return;
      wasDragged.current = true;
      if (item.floppySlug && isOverDrive(item, e.clientX, e.clientY)) {
        onDropFloppy(item.floppySlug);
        return;
      }
      // Arrastar um ícone da seleção leva o grupo inteiro junto.
      const group = selected.includes(item.id) ? selected : [item.id];
      group
        .filter((id) => !hiddenIds.includes(id))
        .forEach((id) => {
          const from = positionOf(id);
          onDrop(id, { x: from.x + current.dx, y: from.y + current.dy });
        });
    },
    onContextMenu: (e: MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      // Como no XP: o botão direito num ícone já selecionado mantém o grupo.
      setSelected((current) => (current.includes(item.id) ? current : [item.id]));
      props.onIconMenu(item, e.clientX, e.clientY);
    },
  });

  return (
    <div
      className="desk-icons"
      ref={layerRef}
      {...marquee.handlers}
      onClick={() => {
        if (!marquee.consumeDrag()) setSelected([]);
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        setSelected([]);
        props.onDeskMenu(e.clientX, e.clientY);
      }}
    >
      {items
        .filter((item) => !hiddenIds.includes(item.id))
        .map((item) => {
          const { x, y } = positionOf(item.id);
          const isDragging =
            !!drag && (drag.id === item.id || (selected.includes(drag.id) && selected.includes(item.id)));
          return (
            <IconButton
              key={item.id}
              label={item.label}
              icon={item.icon}
              isSelected={selected.includes(item.id)}
              onSelect={(isAdditive) => select(item.id, isAdditive)}
              onOpen={item.onOpen}
              buttonProps={{
                ...handlers(item),
                style: {
                  left: x,
                  top: y,
                  transform: drag && isDragging ? `translate(${drag.dx}px, ${drag.dy}px)` : undefined,
                },
                "data-dragging": isDragging,
                "data-icon-id": item.id,
              }}
            />
          );
        })}
      {marquee.box && (
        <div
          className="marquee"
          aria-hidden="true"
          style={{ left: marquee.box.x, top: marquee.box.y, width: marquee.box.w, height: marquee.box.h }}
        />
      )}
    </div>
  );
}
