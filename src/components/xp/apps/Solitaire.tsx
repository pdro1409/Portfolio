import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from "react";
import type { Locale } from "../../../data/content";
import {
  FOUNDATION_IDS,
  TABLEAU_IDS,
  autoMove,
  canMove,
  canPickUp,
  canUndo,
  deal,
  draw,
  isPileId,
  isRed,
  isTableau,
  isWon,
  move,
  pileCards,
  undo,
  type Card,
  type DrawMode,
  type FoundationId,
  type Game,
  type PileId,
  type TableauId,
} from "../../../lib/games/solitaire";
import {
  SUIT_GLYPH,
  activate,
  computeMetrics,
  cornerRank,
  isPicked,
  overlap,
  pileOffsets,
  tableauRoom,
  type Metrics,
  type Pick,
} from "../../../lib/games/solitaireView";
import { GameMenu } from "./SolitaireMenu";
import { WinCascade, WinDialog, prefersReducedMotion } from "./SolitaireWin";
import "../styles/solitaire.css";

const labels = {
  pt: {
    game: "Jogo",
    deal: "Distribuir",
    undo: "Desfazer",
    drawOne: "Comprar 1",
    drawThree: "Comprar 3",
    score: "Pontuação",
    time: "Tempo",
    table: "Mesa da Paciência. Enter seleciona uma carta e Enter no destino a move.",
    stockName: "Monte",
    stock: (n: number) => `Monte, ${n} ${n === 1 ? "carta" : "cartas"}`,
    recycle: "Monte vazio, virar o descarte",
    stockEmpty: "Monte vazio",
    waste: "Descarte",
    foundation: (i: number) => `Fundação ${i}`,
    column: (i: number) => `Coluna ${i}`,
    empty: "vazia",
    faceDown: (n: number) => `${n} ${n === 1 ? "carta virada" : "cartas viradas"} para baixo`,
    won: "Parabéns, você venceu!",
    finalScore: (n: number) => `Pontuação final: ${n}.`,
    again: "Distribuir de novo",
    close: "Fechar",
    skip: "Clique para pular a animação",
    of: "de",
    ranks: ["Ás", "2", "3", "4", "5", "6", "7", "8", "9", "10", "Valete", "Dama", "Rei"],
    suits: { spades: "espadas", hearts: "copas", diamonds: "ouros", clubs: "paus" },
  },
  en: {
    game: "Game",
    deal: "Deal",
    undo: "Undo",
    drawOne: "Draw One",
    drawThree: "Draw Three",
    score: "Score",
    time: "Time",
    table: "Solitaire table. Enter selects a card and Enter on a destination moves it.",
    stockName: "Stock",
    stock: (n: number) => `Stock, ${n} ${n === 1 ? "card" : "cards"}`,
    recycle: "Stock empty, turn the waste over",
    stockEmpty: "Stock empty",
    waste: "Waste",
    foundation: (i: number) => `Foundation ${i}`,
    column: (i: number) => `Column ${i}`,
    empty: "empty",
    faceDown: (n: number) => `${n} face-down ${n === 1 ? "card" : "cards"}`,
    won: "Congratulations, you won!",
    finalScore: (n: number) => `Final score: ${n}.`,
    again: "Deal again",
    close: "Close",
    skip: "Click to skip the animation",
    of: "of",
    ranks: ["Ace", "2", "3", "4", "5", "6", "7", "8", "9", "10", "Jack", "Queen", "King"],
    suits: { spades: "spades", hearts: "hearts", diamonds: "diamonds", clubs: "clubs" },
  },
} as const;

type Labels = (typeof labels)[Locale];

const cardName = (card: Card, t: Labels): string =>
  `${t.ranks[card.rank - 1]} ${t.of} ${t.suits[card.suit]}`;

const pileName = (pile: PileId, t: Labels): string => {
  if (pile === "stock") return t.stockName;
  if (pile === "waste") return t.waste;
  const n = Number(pile.slice(1)) + 1;
  return isTableau(pile) ? t.column(n) : t.foundation(n);
};

/* ---------- Medidas: as cartas acompanham a largura da janela ---------- */

const WASTE_FAN = 0.2;
const DRAG_THRESHOLD = 4;
const SNAP_BACK_MS = 160;
const TICK_MS = 1000;
/** Teto para o relógio não crescer sem limite numa aba esquecida. */
const MAX_SECONDS = 32767;

function useMetrics(ref: RefObject<HTMLElement | null>): Metrics {
  const [metrics, setMetrics] = useState<Metrics>(() => computeMetrics(560, 400));

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setMetrics(computeMetrics(el.clientWidth, el.clientHeight));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);

  return metrics;
}

/* ---------- Arrastar ---------- */

type Drag = Pick & {
  pointerId: number;
  startX: number;
  startY: number;
  /** Canto da carta pega, relativo à mesa. */
  originX: number;
  originY: number;
  dx: number;
  dy: number;
  active: boolean;
  returning: boolean;
};

/** Como no XP: vale a pilha válida que a carta arrastada mais cobre. */
function findDropTarget(table: HTMLElement, drag: Drag, game: Game, m: Metrics): PileId | null {
  const base = table.getBoundingClientRect();
  const left = base.left + drag.originX + drag.dx;
  const top = base.top + drag.originY + drag.dy;
  const card = { left, top, right: left + m.w, bottom: top + m.h };
  let best: PileId | null = null;
  let bestArea = 0;
  table.querySelectorAll<HTMLElement>("[data-drop]").forEach((el) => {
    const id = el.dataset.drop ?? "";
    if (!isPileId(id) || !canMove(game, drag.pile, drag.index, id)) return;
    const area = overlap(card, el.getBoundingClientRect());
    if (area > bestArea) [best, bestArea] = [id, area];
  });
  return best;
}

/** Começa um arrasto em potencial; só vira arrasto depois de alguns pixels. */
function createDrag(event: PointerEvent<HTMLElement>, pick: Pick, table: HTMLElement): Drag {
  const card = event.currentTarget.getBoundingClientRect();
  const base = table.getBoundingClientRect();
  return {
    ...pick,
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    originX: card.left - base.left,
    originY: card.top - base.top,
    dx: 0,
    dy: 0,
    active: false,
    returning: false,
  };
}

function followPointer(d: Drag | null, event: PointerEvent<HTMLElement>): Drag | null {
  if (!d || d.returning || d.pointerId !== event.pointerId) return d;
  const dx = event.clientX - d.startX;
  const dy = event.clientY - d.startY;
  return { ...d, dx, dy, active: d.active || Math.hypot(dx, dy) > DRAG_THRESHOLD };
}

type DragOptions = {
  tableRef: RefObject<HTMLDivElement | null>;
  game: Game;
  metrics: Metrics;
  onDrop: (pick: Pick, to: PileId) => void;
};

function useDrag({ tableRef, game, metrics, onDrop }: DragOptions) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const suppressClick = useRef(false);
  const snapTimer = useRef(0);

  useEffect(() => () => window.clearTimeout(snapTimer.current), []);

  const start = (event: PointerEvent<HTMLElement>, pick: Pick) => {
    suppressClick.current = false;
    const table = tableRef.current;
    if (event.button !== 0 || !table || !canPickUp(game, pick.pile, pick.index)) return;
    // A captura mantém os eventos na carta mesmo com o ponteiro fora dela.
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag(createDrag(event, pick, table));
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => setDrag((d) => followPointer(d, event));

  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    if (!drag || drag.returning || drag.pointerId !== event.pointerId) return;
    if (!drag.active) return setDrag(null);
    suppressClick.current = true;
    const table = tableRef.current;
    const target = table ? findDropTarget(table, drag, game, metrics) : null;
    if (target) {
      setDrag(null);
      return onDrop(drag, target);
    }
    // Jogada inválida: a carta volta deslizando para onde estava.
    setDrag({ ...drag, dx: 0, dy: 0, returning: true });
    snapTimer.current = window.setTimeout(() => setDrag(null), SNAP_BACK_MS);
  };

  const onPointerCancel = () => {
    if (drag && !drag.returning) setDrag(null);
  };

  /**
   * O click que segue um arrasto não deve virar seleção. Click de teclado
   * (detail 0) nunca é descartado, mesmo se o do arrasto não chegou a vir.
   */
  const consumeClick = (event: MouseEvent<HTMLElement>): boolean => {
    const skip = suppressClick.current && event.detail !== 0;
    suppressClick.current = false;
    return skip;
  };

  return { drag, start, consumeClick, handlers: { onPointerMove, onPointerUp, onPointerCancel } };
}

/* ---------- Cartas ---------- */

function CardFace({ card }: { card: Card }) {
  const rank = cornerRank(card.rank);
  const suit = SUIT_GLYPH[card.suit];
  const corner = (
    <>
      <span className="sol-rank">{rank}</span>
      <span className="sol-suit">{suit}</span>
    </>
  );
  return (
    <>
      <span className="sol-corner">{corner}</span>
      {card.rank > 10 ? (
        <span className="sol-court">
          <span className="sol-court-rank">{rank}</span>
          <span className="sol-court-suit">{suit}</span>
        </span>
      ) : (
        <span className="sol-pip">{suit}</span>
      )}
      <span className="sol-corner is-flipped">{corner}</span>
    </>
  );
}

type CardProps = {
  card: Card;
  style?: CSSProperties;
  label?: string;
  isSelected?: boolean;
  isHidden?: boolean;
  onPointerDown?: (event: PointerEvent<HTMLButtonElement>) => void;
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  onDoubleClick?: () => void;
};

/** O que torna uma carta jogável: rótulo, estado e eventos. */
type CardActions = Omit<CardProps, "card" | "style">;

/** Com rótulo vira botão; sem rótulo é só desenho (cartas viradas, leque). */
function CardView({ card, style, label, isSelected = false, isHidden = false, ...handlers }: CardProps) {
  const className = [
    "sol-card",
    card.faceUp ? (isRed(card) ? "is-red" : "is-black") : "sol-back",
    isSelected ? "is-selected" : "",
    isHidden ? "is-lifted" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const face = card.faceUp ? <CardFace card={card} /> : null;
  if (!label) {
    return (
      <div className={className} style={style} aria-hidden="true">
        {face}
      </div>
    );
  }
  return (
    <button
      type="button"
      className={className}
      style={style}
      aria-label={label}
      aria-pressed={isSelected}
      {...handlers}
    >
      {face}
    </button>
  );
}

/* ---------- Pilhas ---------- */

type BoardApi = {
  game: Game;
  t: Labels;
  metrics: Metrics;
  selection: Pick | null;
  drag: Drag | null;
  onStock: () => void;
  onActivate: (pile: PileId, index: number | null) => void;
  cardProps: (pile: PileId, index: number) => CardActions;
};

function Slot({ label, onClick, mark }: { label: string; onClick: () => void; mark?: string }) {
  return (
    <button type="button" className="sol-slot" aria-label={label} onClick={onClick}>
      {mark && <span aria-hidden="true">{mark}</span>}
    </button>
  );
}

function StockPile({ api }: { api: BoardApi }) {
  const { game, t, onStock } = api;
  const count = game.stock.length;
  if (count === 0) {
    const canRecycle = game.waste.length > 0;
    return (
      <div className="sol-pile" data-pile="stock">
        <Slot
          label={canRecycle ? t.recycle : t.stockEmpty}
          onClick={onStock}
          mark={canRecycle ? "↻" : ""}
        />
      </div>
    );
  }
  // Uma sombra a mais a cada 8 cartas dá a ideia da altura do monte.
  const depth = Math.min(3, Math.ceil(count / 8));
  return (
    <div className="sol-pile" data-pile="stock">
      <button
        type="button"
        className="sol-card sol-back sol-stock"
        style={{ "--sol-depth": depth } as CSSProperties}
        aria-label={t.stock(count)}
        onClick={onStock}
      />
    </div>
  );
}

function WastePile({ api }: { api: BoardApi }) {
  const { game, t, metrics, cardProps } = api;
  const shown = game.drawMode === 3 ? 3 : 2;
  const start = Math.max(0, game.waste.length - shown);
  const fan = game.drawMode === 3 ? metrics.w * WASTE_FAN : 0;
  const top = game.waste.length - 1;
  return (
    <div className="sol-pile" data-pile="waste" role="group" aria-label={t.waste}>
      {game.waste.length === 0 && <div className="sol-slot" aria-hidden="true" />}
      {game.waste.slice(start).map((card, i) => {
        const index = start + i;
        const style = { left: Math.round(i * fan) };
        return index === top ? (
          <CardView key={card.id} card={card} style={style} {...cardProps("waste", index)} />
        ) : (
          <CardView key={card.id} card={card} style={style} />
        );
      })}
    </div>
  );
}

function FoundationPile({ api, id }: { api: BoardApi; id: FoundationId }) {
  const { game, t, onActivate, cardProps } = api;
  const cards = pileCards(game, id);
  const top = cards.length - 1;
  const name = pileName(id, t);
  return (
    <div className="sol-pile" data-pile={id} data-drop={id}>
      {cards.length === 0 && <Slot label={`${name}, ${t.empty}`} onClick={() => onActivate(id, null)} />}
      {top > 0 && <CardView card={cards[top - 1]} />}
      {top >= 0 && <CardView key={cards[top].id} card={cards[top]} {...cardProps(id, top)} />}
    </div>
  );
}

function TableauPile({ api, id }: { api: BoardApi; id: TableauId }) {
  const { game, t, metrics, onActivate, cardProps } = api;
  const cards = pileCards(game, id);
  const offsets = pileOffsets(cards, metrics.h, tableauRoom(metrics));
  const hidden = cards.filter((c) => !c.faceUp).length;
  const name = pileName(id, t);
  const label = hidden > 0 ? `${name}, ${t.faceDown(hidden)}` : name;
  return (
    <div className="sol-pile sol-column" data-pile={id} data-drop={id} role="group" aria-label={label}>
      {cards.length === 0 && <Slot label={`${name}, ${t.empty}`} onClick={() => onActivate(id, null)} />}
      {cards.map((card, i) =>
        card.faceUp ? (
          <CardView key={card.id} card={card} style={{ top: offsets[i] }} {...cardProps(id, i)} />
        ) : (
          <CardView key={card.id} card={card} style={{ top: offsets[i] }} />
        ),
      )}
    </div>
  );
}

/** As cartas que seguem o ponteiro, desenhadas por cima da mesa. */
function DragLayer({ api }: { api: BoardApi }) {
  const { drag, game, metrics } = api;
  if (!drag || !drag.active) return null;
  const cards = pileCards(game, drag.pile).slice(drag.index);
  const offsets = isTableau(drag.pile)
    ? pileOffsets(pileCards(game, drag.pile), metrics.h, tableauRoom(metrics)).slice(drag.index)
    : [0];
  const first = offsets[0] ?? 0;
  const style = {
    transform: `translate(${drag.originX + drag.dx}px, ${drag.originY + drag.dy}px)`,
  };
  return (
    <div className={`sol-drag${drag.returning ? " is-returning" : ""}`} style={style} aria-hidden="true">
      {cards.map((card, i) => (
        <CardView key={card.id} card={card} style={{ top: (offsets[i] ?? 0) - first }} />
      ))}
    </div>
  );
}

function Board({ api }: { api: BoardApi }) {
  return (
    <>
      <div className="sol-row">
        <StockPile api={api} />
        <WastePile api={api} />
        <div className="sol-pile" aria-hidden="true" />
        {FOUNDATION_IDS.map((id) => (
          <FoundationPile key={id} api={api} id={id} />
        ))}
      </div>
      <div className="sol-row sol-tableau">
        {TABLEAU_IDS.map((id) => (
          <TableauPile key={id} api={api} id={id} />
        ))}
      </div>
      <DragLayer api={api} />
    </>
  );
}

/* ---------- Relógio ---------- */

/** Relógio do XP: começa na primeira jogada e para ao vencer. */
function useSeconds(running: boolean, dealId: number): number {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => setSeconds(0), [dealId]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setSeconds((s) => Math.min(MAX_SECONDS, s + 1)), TICK_MS);
    return () => window.clearInterval(id);
  }, [running]);

  return seconds;
}

/* ---------- O jogo ---------- */

type Celebration = "none" | "cascade" | "dialog" | "closed";

/** Depois de uma jogada por clique o foco vai para o topo da pilha de destino. */
function useFocusPile(
  tableRef: RefObject<HTMLDivElement | null>,
  game: Game,
  pending: RefObject<PileId | null>,
) {
  useEffect(() => {
    const pile = pending.current;
    pending.current = null;
    if (!pile) return;
    const buttons = tableRef.current?.querySelectorAll<HTMLButtonElement>(`[data-pile="${pile}"] button`);
    buttons?.[buttons.length - 1]?.focus({ preventScroll: true });
  }, [game, tableRef, pending]);
}

/** Ao vencer: a cascata, ou direto a mensagem para quem prefere menos movimento. */
function useCelebration(won: boolean) {
  const [celebration, setCelebration] = useState<Celebration>("none");

  useEffect(() => {
    if (won) setCelebration(prefersReducedMotion() ? "dialog" : "cascade");
  }, [won]);

  return [celebration, setCelebration] as const;
}

/** Estado da partida: jogo, seleção, relógio e a comemoração da vitória. */
function useSolitaireGame() {
  const [game, setGame] = useState<Game>(() => deal(3));
  const [selection, setSelection] = useState<Pick | null>(null);
  const [started, setStarted] = useState(false);
  const [dealId, setDealId] = useState(0);
  const pendingFocus = useRef<PileId | null>(null);
  const won = isWon(game);
  const [celebration, setCelebration] = useCelebration(won);

  const apply = (next: Game, focus: PileId | null = null) => {
    setSelection(null);
    if (next === game) return;
    pendingFocus.current = focus;
    setGame(next);
    setStarted(true);
  };

  const newDeal = (mode: DrawMode = game.drawMode) => {
    setGame(deal(mode));
    setSelection(null);
    setStarted(false);
    setCelebration("none");
    setDealId((n) => n + 1);
  };

  const onActivate = (pile: PileId, index: number | null) => {
    if (won) return;
    const outcome = activate(game, selection, pile, index);
    if (outcome.game !== game) return apply(outcome.game, outcome.focus);
    setSelection(outcome.selection);
  };

  return {
    game,
    selection,
    setSelection,
    started,
    dealId,
    won,
    celebration,
    setCelebration,
    pendingFocus,
    apply,
    newDeal,
    onActivate,
  };
}

type GameState = ReturnType<typeof useSolitaireGame>;

/** F2 distribui, Ctrl+Z desfaz e Esc solta a carta escolhida, como no XP. */
const shortcutHandler = ({ game, won, apply, newDeal, setSelection }: GameState) =>
  (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "F2") {
      event.preventDefault();
      newDeal();
    } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z" && !won) {
      event.preventDefault();
      apply(undo(game));
    } else if (event.key === "Escape") {
      setSelection(null);
    }
  };

type ApiOptions = {
  state: GameState;
  t: Labels;
  metrics: Metrics;
  dragging: ReturnType<typeof useDrag>;
};

/** Junta o que as pilhas precisam para desenhar e reagir. */
function boardApi({ state, t, metrics, dragging }: ApiOptions): BoardApi {
  const { game, selection, apply, onActivate } = state;
  const { drag, start, consumeClick } = dragging;
  return {
    game,
    t,
    metrics,
    selection,
    drag,
    onActivate,
    onStock: () => apply(draw(game)),
    cardProps: (pile, index) => {
      const card = pileCards(game, pile)[index];
      return {
        label: `${cardName(card, t)}, ${pileName(pile, t)}`,
        isSelected: isPicked(selection, pile, index),
        isHidden: drag !== null && drag.active && drag.pile === pile && index >= drag.index,
        onPointerDown: (event) => start(event, { pile, index }),
        onClick: (event) => {
          if (!consumeClick(event)) onActivate(pile, index);
        },
        onDoubleClick: () => apply(autoMove(game, card.id)),
      };
    },
  };
}

const cssVars = (m: Metrics) =>
  ({ "--sol-w": `${m.w}px`, "--sol-h": `${m.h}px`, "--sol-gap": `${m.gap}px` }) as CSSProperties;

function StatusBar({ t, score, seconds }: { t: Labels; score: number; seconds: number }) {
  return (
    <footer className="sol-status">
      <span>
        {t.score}: {score}
      </span>
      <span>
        {t.time}: {seconds}
      </span>
    </footer>
  );
}

type Props = { locale: Locale };

/** Paciência do XP: Klondike com Comprar 3 por padrão e pontuação padrão. */
export function Solitaire({ locale }: Props) {
  const t = labels[locale];
  const tableRef = useRef<HTMLDivElement>(null);
  const metrics = useMetrics(tableRef);
  const state = useSolitaireGame();
  const { game, won, celebration, setCelebration, apply, newDeal } = state;
  const seconds = useSeconds(state.started && !won, state.dealId);
  useFocusPile(tableRef, game, state.pendingFocus);
  const dragging = useDrag({
    tableRef,
    game,
    metrics,
    onDrop: (pick, to) => apply(move(game, pick.pile, pick.index, to)),
  });

  return (
    <div
      className="sol"
      style={cssVars(metrics)}
      onKeyDown={shortcutHandler(state)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <GameMenu
        text={t}
        drawMode={game.drawMode}
        canUndo={canUndo(game) && !won}
        onDeal={() => newDeal()}
        onUndo={() => apply(undo(game))}
        onDrawMode={(mode) => newDeal(mode)}
      />
      <div ref={tableRef} className="sol-table" role="group" aria-label={t.table} {...dragging.handlers}>
        <Board api={boardApi({ state, t, metrics, dragging })} />
        {celebration === "cascade" && (
          <WinCascade game={game} metrics={metrics} label={t.skip} onDone={() => setCelebration("dialog")} />
        )}
        {celebration === "dialog" && (
          <WinDialog
            text={{ won: t.won, final: t.finalScore(game.score), again: t.again, close: t.close }}
            onDeal={() => newDeal()}
            onClose={() => setCelebration("closed")}
          />
        )}
      </div>
      <StatusBar t={t} score={game.score} seconds={seconds} />
    </div>
  );
}
