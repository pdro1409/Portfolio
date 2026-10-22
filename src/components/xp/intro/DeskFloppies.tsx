import { useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { isInside } from "../../../lib/desktop/iconLayout";

export type DeskFloppy = { slug: string; title: string; icon: string };

type Props = {
  floppies: DeskFloppy[];
  /** O disquete que está dentro do drive não fica na mesa. */
  hiddenSlug: string | null;
  /** Escala do desenho do PC: o arraste anda em pixels lógicos. */
  scale: number;
  /** Onde fica a boca do drive na tela. */
  slotRect: () => DOMRect | null;
  label: (title: string) => string;
  onTargetChange: (isOver: boolean) => void;
  onInsert: (slug: string) => void;
};

type Drag = { slug: string; startX: number; startY: number; dx: number; dy: number };

/** Leque de disquetes deitados na mesa, cada um girado de um jeito, um por cima do outro. */
const FAN = [
  { x: 0, rotate: -14 },
  { x: 62, rotate: 6 },
  { x: 124, rotate: -3 },
  { x: 186, rotate: 12 },
];

/**
 * Disquetes de projeto deitados na mesa ao lado do PC. Ao pegar, o disquete
 * levanta e fica de frente; levado até o drive do gabinete, entra e é lido.
 * Solto fora do drive, volta a deitar no lugar. Enter também insere.
 */
export function DeskFloppies({ floppies, hiddenSlug, scale, slotRect, label, onTargetChange, onInsert }: Props) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);

  const isOverSlot = (x: number, y: number) => {
    const r = slotRect();
    // A boca do drive é estreita; a área de soltar vai um pouco além dela.
    return !!r && isInside({ x, y }, { x: r.left - 40, y: r.top - 60, w: r.width + 80, h: r.height + 100 });
  };

  const down = (slug: string) => (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { slug, startX: e.clientX, startY: e.clientY, dx: 0, dy: 0 };
    setDrag(dragRef.current);
  };

  const move = (e: PointerEvent<HTMLButtonElement>) => {
    const current = dragRef.current;
    if (!current) return;
    dragRef.current = { ...current, dx: e.clientX - current.startX, dy: e.clientY - current.startY };
    setDrag(dragRef.current);
    onTargetChange(isOverSlot(e.clientX, e.clientY));
  };

  const up = (e: PointerEvent<HTMLButtonElement>) => {
    const current = dragRef.current;
    dragRef.current = null;
    setDrag(null);
    onTargetChange(false);
    if (current && isOverSlot(e.clientX, e.clientY)) onInsert(current.slug);
  };

  return (
    <div className="desk-floppies">
      {floppies.map((floppy, i) => {
        if (floppy.slug === hiddenSlug) return null;
        const fan = FAN[i % FAN.length];
        const isDragging = drag?.slug === floppy.slug;
        const offset = isDragging ? `translate(${drag.dx / scale}px, ${drag.dy / scale}px)` : undefined;
        return (
          <button
            key={floppy.slug}
            type="button"
            className="desk-floppy"
            data-dragging={isDragging}
            aria-label={label(floppy.title)}
            style={{ left: fan.x, zIndex: i, transform: offset, "--turn": `${fan.rotate}deg` } as CSSProperties}
            onPointerDown={down(floppy.slug)}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onKeyDown={(e) => {
              if (e.key === "Enter") onInsert(floppy.slug);
            }}
          >
            <img src={floppy.icon} alt="" draggable={false} />
          </button>
        );
      })}
    </div>
  );
}
