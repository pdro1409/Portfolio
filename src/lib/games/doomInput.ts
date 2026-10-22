/**
 * Lógica pura da entrada do DOOM: o que fazer com cada tecla e evento de
 * mouse antes de chegar ao motor. O componente só aplica o plano no iframe.
 */
import { SPEED_KEY, remapKey, type SyntheticKey } from "./doom";

export type KeyPhase = "keydown" | "keyup";

/** O pedaço do KeyboardEvent que importa para o plano. */
export type KeyInput = { code: string; repeat?: boolean; shiftKey?: boolean };

/**
 * walking: Shift segurado, então a página solta a tecla de correr.
 * cheat: o começo de cheat que o jogador está digitando ("idd" de iddqd).
 */
export type InputState = { readonly walking: boolean; readonly cheat: string };

export const INITIAL_INPUT: InputState = Object.freeze({ walking: false, cheat: "" });

export type KeyEmit = { readonly type: KeyPhase; readonly key: SyntheticKey; readonly repeat: boolean };

/**
 * swallow: o evento original não chega ao motor.
 * now: eventos mandados na hora (no lugar do original, se ele foi engolido).
 * later: eventos mandados depois que o original já foi processado.
 */
export type KeyPlan = {
  readonly state: InputState;
  readonly swallow: boolean;
  readonly now: readonly KeyEmit[];
  readonly later: readonly KeyEmit[];
};

const SHIFT_CODES = new Set(["ShiftLeft", "ShiftRight"]);
const CONTROL_CODES = new Set(["ControlLeft", "ControlRight"]);
const MOVEMENT_CODES = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
]);

const speed = (type: KeyPhase): KeyEmit => ({ type, key: SPEED_KEY, repeat: false });

/** Cheats do Doom; # é um dígito (idclev13, idmus21). */
const CHEATS: readonly string[] = [
  "iddqd",
  "idkfa",
  "idfa",
  "idspispopd",
  "idclip",
  "idchoppers",
  "idmypos",
  "idclev##",
  "idmus##",
  ...["v", "s", "i", "r", "a", "l"].map((power) => `idbehold${power}`),
];

const fitsCheat = (pattern: string, typed: string): boolean =>
  typed.length <= pattern.length &&
  [...typed].every((char, i) => (pattern[i] === "#" ? /\d/.test(char) : pattern[i] === char));

const isCheatPrefix = (typed: string): boolean => CHEATS.some((cheat) => fitsCheat(cheat, typed));

function typedChar(code: string): string | null {
  const match = /^(?:Key([A-Z])|Digit(\d))$/.exec(code);
  return match ? (match[1] ?? match[2] ?? "").toLowerCase() : null;
}

/**
 * Acompanha o cheat como o motor faz: qualquer tecla fora da sequência
 * recomeça. Enquanto ele está no meio, a página não injeta nada, porque
 * até o "correr" sintético zeraria o cheat.
 */
function nextCheat(cheat: string, phase: KeyPhase, code: string): string {
  if (phase !== "keydown") return cheat;
  const char = typedChar(code);
  if (char === null) return "";
  if (isCheatPrefix(cheat + char)) return cheat + char;
  return isCheatPrefix(char) ? char : "";
}

/** Shift é lido do próprio evento: um Shift solto fora do jogo não fica preso. */
function isWalking(state: InputState, phase: KeyPhase, input: KeyInput): boolean {
  if (SHIFT_CODES.has(input.code)) return phase === "keydown";
  return input.shiftKey ?? state.walking;
}

/**
 * O motor esquece a tecla de correr ao trocar de fase ou perder o foco;
 * cada tecla de movimento nova volta a segurá-la.
 */
function needsRunAgain(phase: KeyPhase, input: KeyInput, next: InputState): boolean {
  const moving = phase === "keydown" && !input.repeat && MOVEMENT_CODES.has(input.code);
  return moving && !next.walking && next.cheat === "";
}

function nextState(state: InputState, phase: KeyPhase, input: KeyInput): InputState {
  const walking = isWalking(state, phase, input);
  const cheat = nextCheat(state.cheat, phase, input.code);
  return walking === state.walking && cheat === state.cheat ? state : { walking, cheat };
}

/** Decide o que fazer com uma tecla que veio do jogador (não da própria página). */
export function planKey(state: InputState, phase: KeyPhase, input: KeyInput): KeyPlan {
  // Ctrl físico não faz nada no jogo: é a tecla de correr que a página segura.
  if (CONTROL_CODES.has(input.code)) return { state, swallow: true, now: [], later: [] };
  const next = nextState(state, phase, input);
  const changed = next.walking !== state.walking;
  const toggle = changed ? [speed(next.walking ? "keyup" : "keydown")] : [];
  const runAgain = !changed && needsRunAgain(phase, input, next) ? [speed("keydown")] : [];
  const mapped = remapKey(input.code);
  if (!mapped) return { state: next, swallow: false, now: toggle, later: runAgain };
  const replacement: KeyEmit = { type: phase, key: mapped, repeat: input.repeat ?? false };
  return { state: next, swallow: true, now: [...toggle, replacement, ...runAgain], later: [] };
}

export type MouseVerdict = "pass" | "block" | "capture";

/** Eventos de mouse/toque vigiados dentro do iframe. */
export const MOUSE_EVENTS = [
  "mousedown",
  "mouseup",
  "mousemove",
  "mouseenter",
  "mouseleave",
  "wheel",
  "dblclick",
  "touchstart",
  "touchmove",
  "touchend",
  "touchcancel",
] as const;

const BLOCKED_WHEN_FREE = new Set<string>(MOUSE_EVENTS.filter((type) => type !== "mouseup"));

/**
 * Com o ponteiro livre, passar o cursor por cima não gira o jogador e o
 * clique só captura o ponteiro. Soltar o botão sempre passa: senão um tiro
 * segurado na hora do Esc ficaria preso.
 */
export function mouseVerdict(type: string, locked: boolean): MouseVerdict {
  if (locked) return "pass";
  if (type === "mousedown") return "capture";
  return BLOCKED_WHEN_FREE.has(type) ? "block" : "pass";
}

/** Janela em que um Esc visto pela página explica o ponteiro solto. */
export const ESCAPE_ECHO_MS = 400;

/**
 * Com o ponteiro capturado, o Chrome usa o Esc para soltá-lo e não entrega
 * a tecla à página; o Firefox entrega. Se nenhum Esc chegou, a página manda
 * um para o menu abrir do mesmo jeito nos dois.
 */
export function escapeSeenRecently(lastEscapeAt: number | null, now: number): boolean {
  return lastEscapeAt !== null && now - lastEscapeAt <= ESCAPE_ECHO_MS;
}
