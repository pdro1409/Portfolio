import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import type { Locale } from "../../../data/content";
import {
  BEGINNER,
  createBoard,
  flagsLeft,
  isOver,
  reveal,
  toggleFlag,
  type Board,
  type Cell,
  type GameStatus,
} from "../../../lib/games/minesweeper";
import "../styles/minesweeper.css";

const labels = {
  pt: {
    title: "Campo minado",
    newGame: "Novo jogo",
    minesLeft: "Minas restantes",
    time: "Tempo em segundos",
    won: "Você venceu!",
    lost: "Você perdeu! Clique na carinha para jogar de novo.",
    hint: "Enter abre, F marca bandeira, setas movem.",
    cell: (row: number, col: number) => `Linha ${row}, coluna ${col}`,
    hidden: "fechada",
    flagged: "bandeira",
    wrongFlag: "bandeira errada",
    mine: "mina",
    empty: "vazia",
    near: (n: number) => (n === 1 ? "1 mina por perto" : `${n} minas por perto`),
  },
  en: {
    title: "Minesweeper",
    newGame: "New game",
    minesLeft: "Mines left",
    time: "Time in seconds",
    won: "You win!",
    lost: "Game over! Click the face to play again.",
    hint: "Enter reveals, F flags, arrows move.",
    cell: (row: number, col: number) => `Row ${row}, column ${col}`,
    hidden: "hidden",
    flagged: "flagged",
    wrongFlag: "wrong flag",
    mine: "mine",
    empty: "empty",
    near: (n: number) => (n === 1 ? "1 adjacent mine" : `${n} adjacent mines`),
  },
} as const;

type Labels = (typeof labels)[Locale];

/** O mostrador de LED do XP vai de -99 a 999. */
const MAX_LED = 999;
const MIN_LED = -99;
const TICK_MS = 1000;

const led = (value: number): string => {
  const n = Math.max(MIN_LED, Math.min(MAX_LED, value));
  return n < 0 ? `-${String(-n).padStart(2, "0")}` : String(n).padStart(3, "0");
};

/** Cronômetro do XP: começa no primeiro clique, para no fim e trava em 999. */
function useSeconds(status: GameStatus): number {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (status === "ready") setSeconds(0);
    if (status !== "playing") return;
    setSeconds(1);
    const id = window.setInterval(
      () => setSeconds((s) => Math.min(MAX_LED, s + 1)),
      TICK_MS,
    );
    return () => window.clearInterval(id);
  }, [status]);

  return seconds;
}

/** Carinha de "uh-oh" enquanto o botão está apertado sobre o campo. */
function usePressed(): [boolean, () => void] {
  const [pressed, setPressed] = useState(false);

  useEffect(() => {
    if (!pressed) return;
    // O mouseup pode acontecer fora do tabuleiro, então escuta na janela.
    const release = () => setPressed(false);
    window.addEventListener("mouseup", release);
    return () => window.removeEventListener("mouseup", release);
  }, [pressed]);

  return [pressed, () => setPressed(true)];
}

const face = (status: GameStatus, pressed: boolean): string => {
  if (status === "lost") return "😵";
  if (status === "won") return "😎";
  return pressed ? "😮" : "🙂";
};

type CellView = { content: string; className: string; label: string };

function describeCell(cell: Cell, board: Board, index: number, t: Labels): CellView {
  const wrongFlag = board.status === "lost" && cell.state === "flagged" && !cell.mine;
  if (wrongFlag) return { content: "❌", className: "is-open", label: t.wrongFlag };
  if (cell.state === "flagged") return { content: "🚩", className: "", label: t.flagged };
  if (cell.state === "hidden") return { content: "", className: "", label: t.hidden };
  if (cell.mine) {
    const exploded = board.exploded === index ? " is-exploded" : "";
    return { content: "💣", className: `is-open${exploded}`, label: t.mine };
  }
  if (cell.adjacent === 0) return { content: "", className: "is-open", label: t.empty };
  return {
    content: String(cell.adjacent),
    className: `is-open ms-n${cell.adjacent}`,
    label: t.near(cell.adjacent),
  };
}

/** Setas andam pelo campo; o foco itinerante evita 81 paradas de Tab. */
function moveFocus(key: string, index: number, board: Board): number {
  const row = Math.floor(index / board.cols);
  const col = index % board.cols;
  if (key === "ArrowUp" && row > 0) return index - board.cols;
  if (key === "ArrowDown" && row < board.rows - 1) return index + board.cols;
  if (key === "ArrowLeft" && col > 0) return index - 1;
  if (key === "ArrowRight" && col < board.cols - 1) return index + 1;
  return index;
}

type LedProps = { value: number; label: string };

function Led({ value, label }: LedProps) {
  return (
    <output className="ms-led" aria-label={`${label}: ${value}`}>
      {led(value)}
    </output>
  );
}

type GridProps = {
  board: Board;
  t: Labels;
  onReveal: (index: number) => void;
  onFlag: (index: number) => void;
  onPress: () => void;
};

function Grid({ board, t, onReveal, onFlag, onPress }: GridProps) {
  const [focused, setFocused] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const over = isOver(board);

  const handleKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key === "f" || event.key === "F") {
      event.preventDefault();
      onFlag(index);
      return;
    }
    const next = moveFocus(event.key, index, board);
    if (next === index) return;
    event.preventDefault();
    setFocused(next);
    refs.current[next]?.focus();
  };

  const handleContextMenu = (event: MouseEvent<HTMLButtonElement>, index: number) => {
    event.preventDefault();
    onFlag(index);
  };

  const handleMouseDown = (event: MouseEvent<HTMLButtonElement>) => {
    if (event.button === 0 && !over) onPress();
  };

  return (
    <div
      className="ms-grid"
      role="group"
      aria-label={`${t.title}. ${t.hint}`}
      style={{ gridTemplateColumns: `repeat(${board.cols}, var(--ms-size))` }}
    >
      {board.cells.map((cell, i) => (
        <button
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          tabIndex={i === focused ? 0 : -1}
          aria-disabled={over || cell.state === "revealed"}
          onClick={() => onReveal(i)}
          onContextMenu={(e) => handleContextMenu(e, i)}
          onMouseDown={handleMouseDown}
          onKeyDown={(e) => handleKey(e, i)}
          onFocus={() => setFocused(i)}
          {...cellProps(board, i, t)}
        />
      ))}
    </div>
  );
}

/** Classe, rótulo acessível e conteúdo de uma casa. */
function cellProps(board: Board, index: number, t: Labels) {
  const view = describeCell(board.cells[index], board, index, t);
  const row = Math.floor(index / board.cols) + 1;
  const col = (index % board.cols) + 1;
  return {
    className: `ms-cell ${view.className}`.trim(),
    "aria-label": `${t.cell(row, col)}: ${view.label}`,
    children: view.content,
  };
}

type Props = { locale: Locale };

/** Campo minado do XP, nível Iniciante: 9×9 com 10 minas. */
export function Minesweeper({ locale }: Props) {
  const t = labels[locale];
  const fresh = () => createBoard(BEGINNER.rows, BEGINNER.cols, BEGINNER.mines);
  const [board, setBoard] = useState<Board>(fresh);
  const [pressed, press] = usePressed();
  const seconds = useSeconds(board.status);

  const message = board.status === "won" ? t.won : board.status === "lost" ? t.lost : "";

  return (
    <div className="ms" onContextMenu={(e) => e.preventDefault()}>
      <div className="ms-panel">
        <Led value={flagsLeft(board)} label={t.minesLeft} />
        <button
          type="button"
          className="ms-face"
          aria-label={t.newGame}
          title={t.newGame}
          onClick={() => setBoard(fresh())}
        >
          <span aria-hidden="true">{face(board.status, pressed)}</span>
        </button>
        <Led value={seconds} label={t.time} />
      </div>
      <Grid
        board={board}
        t={t}
        onReveal={(i) => setBoard((b) => reveal(b, i))}
        onFlag={(i) => setBoard((b) => toggleFlag(b, i))}
        onPress={press}
      />
      <p className="ms-status" role="status" aria-live="polite">
        {message}
      </p>
    </div>
  );
}
