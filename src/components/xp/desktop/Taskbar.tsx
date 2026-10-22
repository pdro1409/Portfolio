import { useEffect, useState } from "react";
import type { UI } from "../ui";

export type TaskButton = {
  id: string;
  title: string;
  icon: string;
  isActive: boolean;
  onClick: () => void;
  onMenu: (x: number, y: number) => void;
};

type Props = {
  ui: UI;
  locale: string;
  isStartOpen: boolean;
  onToggleStart: () => void;
  tasks: TaskButton[];
  /** Botão direito na parte vazia da barra. */
  onBarMenu: (x: number, y: number) => void;
  /** Ícone do monitor na bandeja: afasta a câmera para ver o PC de fora. */
  onViewOutside: () => void;
};

const CLOCK_TICK_MS = 15_000;

const formatClock = (locale: string) =>
  new Date().toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });

function useClock(locale: string): string {
  const [time, setTime] = useState(() => formatClock(locale));
  useEffect(() => {
    setTime(formatClock(locale));
    const id = window.setInterval(() => setTime(formatClock(locale)), CLOCK_TICK_MS);
    return () => window.clearInterval(id);
  }, [locale]);
  return time;
}

/** Barra de tarefas de vidro: Iniciar, uma pílula por janela e a bandeja. */
export function Taskbar({ ui, locale, isStartOpen, onToggleStart, tasks, onBarMenu, onViewOutside }: Props) {
  const time = useClock(locale);

  return (
    <nav
      className="taskbar glass"
      aria-label="Taskbar"
      onContextMenu={(e) => {
        e.preventDefault();
        onBarMenu(e.clientX, e.clientY);
      }}
    >
      <button
        type="button"
        className="start-btn glass"
        aria-haspopup="menu"
        aria-expanded={isStartOpen}
        aria-label={ui.startMenu}
        onClick={(e) => {
          e.stopPropagation();
          onToggleStart();
        }}
      >
        <img src="/xp/icons/windows-flag.svg" alt="" />
        {ui.start}
      </button>

      <div className="tasks">
        {tasks.map((task) => (
          <button
            key={task.id}
            type="button"
            className="task-btn glass"
            data-active={task.isActive}
            aria-pressed={task.isActive}
            onClick={task.onClick}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              task.onMenu(e.clientX, e.clientY);
            }}
          >
            <img src={task.icon} alt="" />
            <span>{task.title}</span>
          </button>
        ))}
      </div>

      <div className="tray glass">
        <button type="button" className="tray-view" onClick={onViewOutside} title={ui.viewOutside} aria-label={ui.viewOutside}>
          <img src="/xp/icons/display.png" alt="" />
        </button>
        <img src="/xp/icons/msn.png" alt="" />
        <img src="/xp/icons/volume.png" alt="" />
        <span>{time}</span>
      </div>
    </nav>
  );
}
