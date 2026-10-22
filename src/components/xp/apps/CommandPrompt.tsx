import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type RefObject,
  type SyntheticEvent,
} from "react";
import type { Content, Locale } from "../../../data/content";
import {
  bannerLines,
  DEFAULT_COLORS,
  PROMPT,
  run,
  type TerminalApp,
  type TerminalEffect,
  type TerminalResult,
} from "../../../lib/desktop/terminal";
import "../styles/cmd.css";

type Props = {
  content: Content;
  locale: Locale;
  onOpenProject: (slug: string) => void;
  onOpenApp: (app: TerminalApp) => void;
  onExit: () => void;
};

type Line = { id: number; text: string };
type Colors = { fg: string; bg: string };

/** Teto do histórico na tela: o cmd também descarta as linhas mais antigas. */
const MAX_LINES = 1000;

const LABELS: Record<Locale, { input: string; output: string }> = {
  pt: { input: "Digite um comando", output: "Saída do Prompt de comando" },
  en: { input: "Type a command", output: "Command Prompt output" },
};

/** Linhas da tela com id estável, para o React não redesenhar tudo a cada comando. */
function useScrollback(initial: string[]) {
  const nextId = useRef(0);
  const toLines = (texts: string[]): Line[] => texts.map((text) => ({ id: nextId.current++, text }));
  const [lines, setLines] = useState<Line[]>(() => toLines(initial));

  const append = (texts: string[]) => {
    // Ids gerados fora do updater: no StrictMode ele roda duas vezes.
    const added = toLines(texts);
    setLines((prev) => [...prev, ...added].slice(-MAX_LINES));
  };
  const clear = () => setLines([]);

  return { lines, append, clear };
}

/** Setas para cima/baixo percorrem os comandos já digitados, como o doskey. */
function useHistory() {
  const [entries, setEntries] = useState<string[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);

  const push = (command: string) => {
    setEntries((prev) => (prev[prev.length - 1] === command ? prev : [...prev, command]));
    setCursor(null);
  };

  const step = (direction: -1 | 1): string | undefined => {
    if (entries.length === 0) return undefined;
    const from = cursor ?? entries.length;
    const next = Math.min(entries.length, Math.max(0, from + direction));
    setCursor(next === entries.length ? null : next);
    return entries[next] ?? "";
  };

  return { push, step };
}

type InputLineProps = {
  value: string;
  caret: number;
  label: string;
  inputRef: RefObject<HTMLInputElement | null>;
  onChange: (value: string, caret: number) => void;
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
};

/**
 * O <input> real fica invisível por cima; o que se vê é o espelho do texto
 * com o cursor em bloco na posição do caret, como no console de verdade.
 */
function InputLine({ value, caret, label, inputRef, onChange, onKeyDown }: InputLineProps) {
  const sync = (event: SyntheticEvent<HTMLInputElement>) => {
    const el = event.currentTarget;
    onChange(el.value, el.selectionStart ?? el.value.length);
  };

  return (
    <div className="cmd-input-row">
      <span aria-hidden="true">
        {PROMPT}
        {value.slice(0, caret)}
        <span className="cmd-cursor">{value[caret] ?? " "}</span>
        {value.slice(caret + 1)}
      </span>
      <input
        ref={inputRef}
        className="cmd-input"
        type="text"
        value={value}
        aria-label={label}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        onChange={sync}
        onSelect={sync}
        onKeyDown={onKeyDown}
      />
    </div>
  );
}

type EffectHandlers = Pick<Props, "onOpenProject" | "onOpenApp" | "onExit"> & {
  setColors: (colors: Colors) => void;
};

/** Efeitos que saem da janela do cmd; `clear` é tratado antes, na própria tela. */
function dispatchEffect(effect: TerminalEffect | undefined, handlers: EffectHandlers) {
  switch (effect?.type) {
    case "color":
      return handlers.setColors({ fg: effect.fg, bg: effect.bg });
    case "openProject":
      return handlers.onOpenProject(effect.slug);
    case "openApp":
      return handlers.onOpenApp(effect.app);
    case "exit":
      return handlers.onExit();
  }
}

/** Prompt de comando: interpretador puro em lib/desktop/terminal, aqui só a tela. */
export function CommandPrompt({ content, locale, onOpenProject, onOpenApp, onExit }: Props) {
  const { lines, append, clear } = useScrollback(bannerLines(locale));
  const history = useHistory();
  const [value, setValue] = useState("");
  const [caret, setCaret] = useState(0);
  const [colors, setColors] = useState<Colors>(DEFAULT_COLORS);
  const inputRef = useRef<HTMLInputElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);

  useEffect(() => inputRef.current?.focus({ preventScroll: true }), []);

  useEffect(() => {
    const screen = screenRef.current;
    if (screen) screen.scrollTop = screen.scrollHeight;
  }, [lines, value]);

  const setInput = (next: string) => {
    setValue(next);
    setCaret(next.length);
    // O caret real precisa acompanhar, senão a próxima tecla cai no meio do texto.
    requestAnimationFrame(() => inputRef.current?.setSelectionRange(next.length, next.length));
  };

  const apply = (command: string, { lines: output, effect }: TerminalResult) => {
    if (effect?.type === "clear") return clear();
    append([`${PROMPT}${command}`, ...output, ...(command.trim() ? [""] : [])]);
    dispatchEffect(effect, { setColors, onOpenProject, onOpenApp, onExit });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      if (value.trim()) history.push(value.trim());
      setInput("");
      apply(value, run(value, { content, locale, now: new Date() }));
      return;
    }
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const recalled = history.step(event.key === "ArrowUp" ? -1 : 1);
    if (recalled !== undefined) setInput(recalled);
  };

  // Clique em qualquer lugar foca a linha, mas sem atrapalhar quem seleciona texto para copiar.
  const focusInput = () => {
    if (!window.getSelection()?.toString()) inputRef.current?.focus({ preventScroll: true });
  };

  const style = { "--cmd-fg": colors.fg, "--cmd-bg": colors.bg } as CSSProperties;

  return (
    <div className="cmd" style={style} ref={screenRef} onClick={focusInput}>
      <div role="log" aria-live="polite" aria-label={LABELS[locale].output}>
        {lines.map((line) => (
          <div key={line.id} className="cmd-line">
            {line.text}
          </div>
        ))}
      </div>
      <InputLine
        value={value}
        caret={caret}
        label={LABELS[locale].input}
        inputRef={inputRef}
        onChange={(next, position) => {
          setValue(next);
          setCaret(position);
        }}
        onKeyDown={onKeyDown}
      />
    </div>
  );
}
