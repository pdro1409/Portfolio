import type { ButtonHTMLAttributes } from "react";

type Props = {
  label: string;
  icon: string;
  /** Imagem de prévia (screenshot) em vez de ícone. */
  isThumbnail?: boolean;
  isSelected: boolean;
  /** isAdditive: Ctrl segurado, que soma ou tira o ícone da seleção. */
  onSelect: (isAdditive: boolean) => void;
  onOpen: () => void;
  /** Eventos e estilo extras, usados pela mesa para arrastar o ícone. */
  buttonProps?: ButtonHTMLAttributes<HTMLButtonElement> & Record<`data-${string}`, string | boolean>;
};

/**
 * Ícone no jeito do Windows: um clique seleciona, dois cliques abrem.
 * No teclado, Enter abre o que estiver focado.
 */
export function IconButton({ label, icon, isThumbnail, isSelected, onSelect, onOpen, buttonProps }: Props) {
  return (
    <button
      {...buttonProps}
      type="button"
      className="icon-button"
      data-thumb={isThumbnail ?? false}
      aria-pressed={isSelected}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(e.ctrlKey || e.metaKey);
      }}
      onDoubleClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter") onOpen();
      }}
    >
      <img src={icon} alt="" draggable={false} />
      <span className="icon-label">{label}</span>
    </button>
  );
}
