import { useEffect, useId, useRef, useState, type MouseEvent as ReactMouseEvent, type RefObject } from "react";
import type { Locale } from "../../../data/content";
import {
  CONFIG_NAME,
  DEFAULT_CONFIG,
  DOOM_ASSETS,
  DOOM_SIZES,
  ENGINE_ARGS,
  EXTRA_CONFIG,
  EXTRA_CONFIG_NAME,
  IWAD_NAME,
  classifyExit,
  formatConfig,
  loadProgress,
  looksLikeIwad,
  looksLikeWasm,
  toSyntheticKey,
} from "../../../lib/games/doom";
import { DoomControls } from "./DoomControls";
import { findCanvas, installInput, keyType, sendKey } from "./DoomInput";
import "../styles/doom.css";

const labels = {
  pt: {
    loading: "Carregando Freedoom…",
    size: "cerca de 31 MB, só na primeira vez",
    starting: "Iniciando o motor…",
    intro: "Freedoom: Phase 1 — 4 episódios, 36 fases, no motor Chocolate Doom.",
    play: "Jogar",
    ended: "Você saiu do jogo.",
    playAgain: "Jogar de novo",
    loadError: "Não deu para carregar o Freedoom.",
    crash: "O jogo parou com um erro.",
    errorHint: "Confira a conexão e tente de novo.",
    crashHint: "Tente de novo; se continuar, recarregue a página.",
    retry: "Tentar de novo",
    hintFree: "Clique no jogo para mirar com o mouse · WASD anda · F atira · Espaço usa",
    hintLocked: "Mouse capturado · clique atira · botão direito usa · Esc solta",
    controls: "Controles",
    credits: "Créditos",
    frame: "Freedoom rodando no Chocolate Doom",
    progress: "Download do Freedoom",
  },
  en: {
    loading: "Loading Freedoom…",
    size: "about 31 MB, first time only",
    starting: "Starting the engine…",
    intro: "Freedoom: Phase 1 — 4 episodes, 36 maps, on the Chocolate Doom engine.",
    play: "Play",
    ended: "You quit the game.",
    playAgain: "Play again",
    loadError: "Couldn't load Freedoom.",
    crash: "The game stopped with an error.",
    errorHint: "Check your connection and try again.",
    crashHint: "Try again; if it keeps happening, reload the page.",
    retry: "Try again",
    hintFree: "Click the game to aim with the mouse · WASD move · F fire · Space use",
    hintLocked: "Mouse captured · click fires · right click uses · Esc releases",
    controls: "Controls",
    credits: "Credits",
    frame: "Freedoom running on Chocolate Doom",
    progress: "Freedoom download",
  },
} as const;

type Labels = (typeof labels)[Locale];

type Props = { locale: Locale };

type DoomAssets = { wasm: ArrayBuffer; iwad: ArrayBuffer };

type LoadState =
  | { status: "loading"; percent: number }
  | { status: "loaded"; assets: DoomAssets }
  | { status: "failed"; detail: string };

type RunStatus = "idle" | "starting" | "running" | "ended" | "crashed";

/** id troca a cada nova partida: o iframe é recriado do zero, sem sobras. */
type RunState = { id: number; status: RunStatus; detail: string };

type EngineFS = {
  writeFile: (path: string, data: string) => void;
  createDataFile: (
    parent: string,
    name: string,
    data: Uint8Array,
    canRead: boolean,
    canWrite: boolean,
    canOwn: boolean,
  ) => void;
};

/** O pedaço do objeto Module do Emscripten que a gente usa. */
type EngineModule = {
  canvas: HTMLCanvasElement;
  wasmBinary: ArrayBuffer;
  noInitialRun: boolean;
  preRun: Array<() => void>;
  onRuntimeInitialized: () => void;
  onAbort: (what: unknown) => void;
  onExit: (status: number) => void;
  print: (text: string) => void;
  printErr: (text: string) => void;
  FS?: EngineFS;
  SDL2?: { audioContext?: AudioContext };
  pauseMainLoop?: () => void;
};

type EngineWindow = Window &
  typeof globalThis & { Module?: EngineModule; callMain?: (args: string[]) => void };

type EngineHandlers = {
  onRunning: () => void;
  onQuit: () => void;
  onCrash: (detail: string) => void;
  onPointerLock: (locked: boolean) => void;
};

/** Documento mínimo do iframe: o motor só precisa de um canvas #canvas. */
const FRAME_DOC =
  '<!doctype html><html><head><meta charset="utf-8"><style>' +
  "html,body{margin:0;height:100%;overflow:hidden;background:#000}" +
  "canvas{display:block;width:100%;height:100%;outline:none;cursor:crosshair}" +
  '</style></head><body><canvas id="canvas" tabindex="-1"></canvas></body></html>';

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/** ExitStatus do Emscripten não herda de Error; o nome vem do próprio objeto. */
const errorName = (error: unknown): string =>
  typeof error === "object" && error !== null && "name" in error ? String(error.name) : String(error);

/** "unwind" e ExitStatus são o jeito normal do Emscripten sair do main, não erros. */
const isEngineExit = (error: unknown): boolean => {
  const name = errorName(error);
  return name === "ExitStatus" || name === "unwind";
};

async function fetchBytes(
  url: string,
  signal: AbortSignal,
  onProgress: (bytes: number) => void,
): Promise<ArrayBuffer> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status} — ${url}`);
  if (!response.body) return response.arrayBuffer();
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.byteLength;
    onProgress(received);
  }
  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes.buffer;
}

/** Baixa wasm e WAD ao montar, com progresso; nada disso entra no bundle. */
function useDoomAssets(attempt: number): LoadState {
  const [state, setState] = useState<LoadState>({ status: "loading", percent: 0 });

  useEffect(() => {
    const controller = new AbortController();
    const loaded = [0, 0];
    const report = (index: number) => (bytes: number) => {
      loaded[index] = bytes;
      const percent = Math.floor(loadProgress(loaded, [DOOM_SIZES.wasm, DOOM_SIZES.iwad]) * 100);
      setState((prev) =>
        prev.status === "loading" && prev.percent === percent ? prev : { status: "loading", percent },
      );
    };
    setState({ status: "loading", percent: 0 });
    Promise.all([
      fetchBytes(DOOM_ASSETS.wasm, controller.signal, report(0)),
      fetchBytes(DOOM_ASSETS.iwad, controller.signal, report(1)),
    ])
      .then(([wasm, iwad]) => {
        if (!looksLikeWasm(wasm) || !looksLikeIwad(iwad)) throw new Error("unexpected file contents");
        setState({ status: "loaded", assets: { wasm, iwad } });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setState({ status: "failed", detail: errorText(error) });
      });
    return () => controller.abort();
  }, [attempt]);

  return state;
}

const engineWindow = (frame: HTMLIFrameElement | null): EngineWindow | null =>
  (frame?.contentWindow as EngineWindow | null | undefined) ?? null;

function focusEngine(frame: HTMLIFrameElement | null): void {
  frame?.focus();
  frame?.contentDocument?.getElementById("canvas")?.focus({ preventScroll: true });
}

function createModule(
  win: EngineWindow,
  canvas: HTMLCanvasElement,
  assets: DoomAssets,
  handlers: EngineHandlers,
): EngineModule {
  let lastError = "";
  return {
    canvas,
    wasmBinary: assets.wasm,
    noInitialRun: true,
    preRun: [
      () => {
        const fs = win.Module?.FS;
        if (!fs) throw new Error("FS not available");
        // canOwn evita copiar os 28 MB: o FS usa o mesmo buffer baixado.
        fs.createDataFile("/", IWAD_NAME, new win.Uint8Array(assets.iwad), true, false, true);
        fs.writeFile(`/${CONFIG_NAME}`, formatConfig(DEFAULT_CONFIG));
        fs.writeFile(`/${EXTRA_CONFIG_NAME}`, formatConfig(EXTRA_CONFIG));
      },
    ],
    onRuntimeInitialized: () => {
      try {
        win.callMain?.([...ENGINE_ARGS]);
      } catch (error: unknown) {
        // Sem isso o erro vira uma promise rejeitada e a tela fica em "Iniciando…".
        if (!isEngineExit(error)) return handlers.onCrash(errorText(error));
      }
      handlers.onRunning();
    },
    onAbort: (what) => handlers.onCrash(errorText(what)),
    onExit: (status) =>
      classifyExit(status) === "quit" ? handlers.onQuit() : handlers.onCrash(lastError || `exit ${status}`),
    print: () => undefined,
    printErr: (text) => {
      lastError = text;
    },
  };
}

/** Sobe o motor no iframe e devolve a função que desliga tudo. */
function bootEngine(win: EngineWindow, assets: DoomAssets, handlers: EngineHandlers): () => void {
  const canvas = findCanvas(win);
  const removeInput = installInput(win, canvas, handlers.onPointerLock);
  const onError = (event: ErrorEvent) => {
    if (!isEngineExit(event.error)) handlers.onCrash(event.message);
  };
  const onRejection = (event: PromiseRejectionEvent) => {
    if (!isEngineExit(event.reason)) handlers.onCrash(errorText(event.reason));
  };
  win.addEventListener("error", onError);
  win.addEventListener("unhandledrejection", onRejection);
  const detach = () => {
    removeInput();
    win.removeEventListener("error", onError);
    win.removeEventListener("unhandledrejection", onRejection);
  };
  try {
    win.Module = createModule(win, canvas, assets, handlers);
  } catch (error: unknown) {
    detach();
    throw error;
  }
  const script = win.document.createElement("script");
  script.src = DOOM_ASSETS.script;
  script.onerror = () => handlers.onCrash(`failed to load ${DOOM_ASSETS.script}`);
  win.document.body.appendChild(script);

  return () => {
    detach();
    try {
      win.Module?.pauseMainLoop?.();
      // O iframe some logo depois e leva o resto; fechar o áudio corta o som na hora.
      void win.Module?.SDL2?.audioContext?.close().catch(() => undefined);
    } catch {
      // Melhor esforço: se o motor já morreu, remover o iframe basta.
    }
  };
}

function whenFrameReady(frame: HTMLIFrameElement): Promise<EngineWindow> {
  return new Promise((resolve) => {
    const ready = () => {
      const win = engineWindow(frame);
      if (!win?.document.getElementById("canvas")) return false;
      resolve(win);
      return true;
    };
    if (!ready()) frame.addEventListener("load", ready, { once: true });
  });
}

/** Liga o motor quando a partida pede e desliga ao trocar de partida ou desmontar. */
function useEngine(
  frameRef: RefObject<HTMLIFrameElement | null>,
  assets: DoomAssets | null,
  run: RunState,
  setRun: (update: (prev: RunState) => RunState) => void,
  onPointerLock: (locked: boolean) => void,
): void {
  const requested = run.status !== "idle";

  useEffect(() => {
    const frame = frameRef.current;
    if (!requested || !assets || !frame) return;
    let stop: (() => void) | null = null;
    let cancelled = false;
    const finish = (status: RunStatus, detail = "") => {
      stop?.();
      stop = null;
      // Um abort atrasado depois do Quit não pode transformar "ended" em "crashed".
      setRun((prev) =>
        prev.id === run.id && (prev.status === "starting" || prev.status === "running")
          ? { ...prev, status, detail }
          : prev,
      );
    };
    void whenFrameReady(frame).then((win) => {
      if (cancelled) return;
      try {
        stop = bootEngine(win, assets, {
          // Só vira "running" se ninguém terminou a partida no meio do callMain.
          onRunning: () =>
            setRun((prev) =>
              prev.id === run.id && prev.status === "starting" ? { ...prev, status: "running" } : prev,
            ),
          onQuit: () => finish("ended"),
          onCrash: (detail) => finish("crashed", detail),
          onPointerLock,
        });
        focusEngine(frame);
      } catch (error: unknown) {
        finish("crashed", errorText(error));
      }
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [frameRef, assets, run.id, requested, setRun, onPointerLock]);
}

/** Enter/Espaço num botão ou link da janela (fechar, Créditos…) seguem sendo cliques. */
function isChromeActivation(event: KeyboardEvent): boolean {
  if (event.key !== "Enter" && event.key !== " ") return false;
  return event.target instanceof Element && event.target.closest("button, a, input") !== null;
}

/** Uma tecla que caiu fora do iframe pertence ao jogo? */
function ownsKeyboard(scope: Element, pointerInside: boolean): boolean {
  const active = document.activeElement;
  if (active && active !== document.body) return scope.contains(active);
  return pointerInside;
}

/**
 * Se o foco escapar do iframe (clique na barra de título, por exemplo), as
 * teclas vão para o jogo e não para a página: Esc não fecha a janela e as
 * setas não rolam nada.
 */
function useKeyboardGuard(
  active: boolean,
  rootRef: RefObject<HTMLDivElement | null>,
  frameRef: RefObject<HTMLIFrameElement | null>,
): void {
  useEffect(() => {
    if (!active) return;
    let pointerInside = false;
    // A janela do XP inteira (título incluído) conta como "dentro do jogo".
    const scope = () => rootRef.current?.closest(".win") ?? rootRef.current;
    const onPointer = (event: PointerEvent) => {
      const area = scope();
      pointerInside = !!area && event.target instanceof Node && area.contains(event.target);
    };
    const onKey = (event: KeyboardEvent) => {
      const area = scope();
      const win = engineWindow(frameRef.current);
      if (!area || !win || !ownsKeyboard(area, pointerInside)) return;
      if (isChromeActivation(event)) return;
      event.preventDefault();
      event.stopPropagation();
      const key = toSyntheticKey(event);
      // Vai cru e marcado: o filtro do iframe aplica o mesmo mapeamento das teclas diretas.
      if (key) {
        sendKey(win, keyType(event), key, { repeat: event.repeat, shiftKey: event.shiftKey, forwarded: true });
      }
      focusEngine(frameRef.current);
    };
    document.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("keyup", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("keyup", onKey, true);
    };
  }, [active, rootRef, frameRef]);
}

/** Ctrl+W por hábito (o Doom antigo atirava no Ctrl) fecharia a aba; o navegador não deixa bloquear, então pergunta antes. */
function useLeaveGuard(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [active]);
}

function LoadingView({ t, percent }: { t: Labels; percent: number }) {
  return (
    <div className="doom-overlay" role="status">
      <p className="doom-title">{t.loading}</p>
      <div
        className="doom-progress"
        role="progressbar"
        aria-label={t.progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <span style={{ width: `${percent}%` }} />
      </div>
      <small>
        {percent}% · {t.size}
      </small>
    </div>
  );
}

type ErrorViewProps = {
  t: Labels;
  title: string;
  hint: string;
  detail: string;
  onRetry: () => void;
  autoFocus?: boolean;
};

function ErrorView({ t, title, hint, detail, onRetry, autoFocus = false }: ErrorViewProps) {
  return (
    <div className="doom-overlay" role="alert">
      <p className="doom-title">{title}</p>
      <small>{hint}</small>
      {detail && (
        <code className="doom-detail" title={detail}>
          {detail}
        </code>
      )}
      <button type="button" className="doom-button" onClick={onRetry} autoFocus={autoFocus}>
        {t.retry}
      </button>
    </div>
  );
}

type OverlayProps = {
  t: Labels;
  load: LoadState;
  run: RunState;
  onPlay: () => void;
  onRetryLoad: () => void;
  onRestart: () => void;
};

function Overlay({ t, load, run, onPlay, onRetryLoad, onRestart }: OverlayProps) {
  if (load.status === "loading") return <LoadingView t={t} percent={load.percent} />;
  if (load.status === "failed") {
    return (
      <ErrorView t={t} title={t.loadError} hint={t.errorHint} detail={load.detail} onRetry={onRetryLoad} />
    );
  }
  if (run.status === "crashed") {
    // O iframe que tinha o foco acabou de sumir: o foco vai para o botão.
    return (
      <ErrorView t={t} title={t.crash} hint={t.crashHint} detail={run.detail} onRetry={onRestart} autoFocus />
    );
  }
  if (run.status === "running") return null;
  if (run.status === "starting") {
    return (
      <div className="doom-overlay" role="status">
        <p className="doom-title">{t.starting}</p>
      </div>
    );
  }
  const isEnded = run.status === "ended";
  return (
    <div className="doom-overlay">
      <p className="doom-title">{isEnded ? t.ended : t.intro}</p>
      <button type="button" className="doom-button" onClick={isEnded ? onRestart : onPlay} autoFocus={isEnded}>
        {isEnded ? t.playAgain : t.play}
      </button>
    </div>
  );
}

/** O mousedown na tarja tiraria o foco do iframe logo depois; cancela e devolve o foco. */
function keepGameFocus(event: ReactMouseEvent, frame: HTMLIFrameElement | null): void {
  event.preventDefault();
  focusEngine(frame);
}

type StatusBarProps = {
  t: Labels;
  hint: string;
  controlsId: string;
  showControls: boolean;
  onToggleControls: () => void;
};

/** Uma linha com a dica do momento, o botão dos controles e o link para as licenças. */
function StatusBar({ t, hint, controlsId, showControls, onToggleControls }: StatusBarProps) {
  return (
    <footer className="doom-bar">
      <span className="doom-hint" title={hint}>
        {hint}
      </span>
      <button
        type="button"
        className="doom-bar-button"
        aria-expanded={showControls}
        aria-controls={controlsId}
        // Clicar não tira o foco do jogo; pelo teclado o botão continua focável.
        onMouseDown={(event) => event.preventDefault()}
        onClick={onToggleControls}
      >
        {t.controls}
      </button>
      <a href={DOOM_ASSETS.licenses} target="_blank" rel="noopener noreferrer">
        {t.credits}
      </a>
    </footer>
  );
}

/** DOOM com Freedoom, isolado num iframe: fechar a janela derruba o jogo inteiro. */
export function Doom({ locale }: Props) {
  const t = labels[locale];
  const controlsId = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [run, setRun] = useState<RunState>({ id: 0, status: "idle", detail: "" });
  const [mouseLocked, setMouseLocked] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const load = useDoomAssets(attempt);
  const assets = load.status === "loaded" ? load.assets : null;
  const isRunning = run.status === "running";

  useEngine(frameRef, assets, run, setRun, setMouseLocked);
  useKeyboardGuard(isRunning, rootRef, frameRef);
  useLeaveGuard(isRunning);

  const play = () => setRun((prev) => ({ ...prev, status: "starting" }));
  const restart = () => setRun((prev) => ({ id: prev.id + 1, status: "starting", detail: "" }));
  const showFrame = assets !== null && (run.status === "idle" || run.status === "starting" || isRunning);
  const hint = isRunning && mouseLocked ? t.hintLocked : t.hintFree;

  return (
    <div className="doom" ref={rootRef}>
      <div className="doom-stage" onMouseDown={(event) => isRunning && keepGameFocus(event, frameRef.current)}>
        <div className="doom-screen">
          {showFrame && (
            <iframe
              key={run.id}
              ref={frameRef}
              className="doom-frame"
              title={t.frame}
              srcDoc={FRAME_DOC}
              allow="autoplay; fullscreen"
              tabIndex={isRunning ? 0 : -1}
              data-running={isRunning}
            />
          )}
          <Overlay
            t={t}
            load={load}
            run={run}
            onPlay={play}
            onRetryLoad={() => setAttempt((n) => n + 1)}
            onRestart={restart}
          />
        </div>
      </div>
      <DoomControls locale={locale} id={controlsId} hidden={!showControls} />
      <StatusBar
        t={t}
        hint={hint}
        controlsId={controlsId}
        showControls={showControls}
        onToggleControls={() => setShowControls((open) => !open)}
      />
    </div>
  );
}
