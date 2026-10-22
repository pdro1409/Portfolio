import { useEffect, useRef } from "react";
import { PROFILE } from "../../../data/content";
import type { UI } from "../ui";

export type StartItem = { id: string; label: string; icon: string; onSelect: () => void };

type Props = {
  ui: UI;
  programs: StartItem[];
  places: StartItem[];
  onLogOff: () => void;
  onTurnOff: () => void;
  onClose: () => void;
};

/**
 * Menu Iniciar de duas colunas do XP, em vidro: programas à esquerda,
 * lugares à direita, sua foto no topo e desligar embaixo.
 */
export function StartMenu({ ui, programs, places, onLogOff, onTurnOff, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // O botão Iniciar cuida do próprio clique; fechar aqui reabriria o menu.
    const onDown = (e: PointerEvent) => {
      const target = e.target as Element;
      if (!ref.current?.contains(target) && !target.closest(".start-btn")) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    ref.current?.querySelector<HTMLButtonElement>(".start-item")?.focus();
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const choose = (action: () => void) => () => {
    onClose();
    action();
  };

  const item = (it: StartItem) => (
    <button key={it.id} type="button" role="menuitem" className="start-item" onClick={choose(it.onSelect)}>
      <img src={it.icon} alt="" />
      {it.label}
    </button>
  );

  return (
    <div className="start-menu glass" ref={ref} role="menu" aria-label={ui.startMenu}>
      <div className="start-head">
        <img src="/assets/me.jpg" alt="" />
        {PROFILE.name}
      </div>
      <div className="start-cols">
        <div className="start-col">{programs.map(item)}</div>
        <div className="start-col">{places.map(item)}</div>
      </div>
      <div className="start-foot">
        {item({ id: "logoff", label: ui.logOff, icon: "/xp/icons/logoff.png", onSelect: onLogOff })}
        {item({ id: "off", label: ui.turnOff, icon: "/xp/icons/power.png", onSelect: onTurnOff })}
      </div>
    </div>
  );
}
