/**
 * Lógica pura do DOOM (Chocolate Doom em WebAssembly rodando o Freedoom).
 * O componente só orquestra o iframe; aqui fica o que dá para testar:
 * argumentos do motor, arquivos de configuração e o tratamento de teclas.
 */

const BASE = "/xp/doom/";

/** Tudo é servido do próprio site, sem CDN: o jogo funciona offline do cache. */
export const DOOM_ASSETS = {
  script: `${BASE}websockets-doom.js`,
  wasm: `${BASE}websockets-doom.wasm`,
  iwad: `${BASE}freedoom1.wad`,
  licenses: `${BASE}LICENSES.txt`,
} as const;

/**
 * Tamanhos em bytes dos arquivos publicados. A barra de progresso usa estes
 * valores porque o Content-Length some (ou vem menor) quando o host comprime.
 */
export const DOOM_SIZES = { wasm: 2_283_167, iwad: 28_795_076 } as const;

export const IWAD_NAME = "freedoom1.wad";
export const CONFIG_NAME = "default.cfg";
export const EXTRA_CONFIG_NAME = "chocolate-doom.cfg";

/**
 * Linha de comando do Chocolate Doom. -nomusic porque a música OPL deste
 * build fica esperando um callback de áudio que nunca roda numa thread só.
 */
export const ENGINE_ARGS: readonly string[] = [
  "-iwad",
  IWAD_NAME,
  "-window",
  "-nogui",
  "-nomusic",
  "-config",
  CONFIG_NAME,
  "-extraconfig",
  EXTRA_CONFIG_NAME,
];

/** O .cfg do Doom guarda teclas como scancodes do DOS, não como letras. */
export const SCANCODES = {
  up: 72,
  down: 80,
  left: 75,
  right: 77,
  ctrl: 29,
  space: 57,
  alt: 56,
  shift: 54,
  tab: 15,
  w: 17,
  a: 30,
  s: 31,
  d: 32,
  f: 33,
  l: 38,
} as const;

/** Botões do mouse no Chocolate Doom; a roda vira os botões 3 (cima) e 4 (baixo). */
const MOUSE_BUTTON = { left: 0, right: 1, wheelUp: 3, wheelDown: 4, none: -1 } as const;

export type ConfigValue = string | number;

const CONFIG_COLUMN = 30;

/** Mesmo formato que o Chocolate Doom grava: chave alinhada e valor. */
export function formatConfig(entries: Readonly<Record<string, ConfigValue>>): string {
  return Object.entries(entries)
    .map(([key, value]) => {
      const name = key.length >= CONFIG_COLUMN ? `${key} ` : key.padEnd(CONFIG_COLUMN);
      return `${name}${typeof value === "string" ? `"${value}"` : value}\n`;
    })
    .join("");
}

/**
 * Controles modernos: WASD anda e desvia, setas viram, F atira, Espaço usa.
 * Nenhuma ação pede Ctrl: Ctrl+W fecharia a aba e o navegador não deixa
 * bloquear. O Ctrl fica como tecla de correr "escondida", segurada pela
 * página para o jogo correr sempre (Shift solta e o jogador anda).
 */
export const DEFAULT_CONFIG: Readonly<Record<string, ConfigValue>> = {
  mouse_sensitivity: 7,
  sfx_volume: 8,
  music_volume: 8,
  show_messages: 1,
  key_right: SCANCODES.right,
  key_left: SCANCODES.left,
  key_up: SCANCODES.w,
  key_down: SCANCODES.s,
  key_strafeleft: SCANCODES.a,
  key_straferight: SCANCODES.d,
  key_fire: SCANCODES.f,
  key_use: SCANCODES.space,
  key_strafe: SCANCODES.alt,
  key_speed: SCANCODES.ctrl,
  // Mouse ligado, mas a página só deixa ele girar o jogador com o ponteiro capturado.
  use_mouse: 1,
  mouseb_fire: MOUSE_BUTTON.left,
  mouseb_strafe: MOUSE_BUTTON.none,
  mouseb_forward: MOUSE_BUTTON.none,
  use_joystick: 0,
  screenblocks: 10,
  detaillevel: 0,
  snd_channels: 8,
  snd_musicdevice: 3,
  snd_sfxdevice: 3,
  snd_sbport: 0,
  snd_sbirq: 0,
  snd_sbdma: 0,
  snd_mport: 0,
  usegamma: 0,
};

const SOUND_CACHE_BYTES = 8 * 1024 * 1024;

/** Opções do Chocolate Doom que não existem no .cfg original do DOS. */
export const EXTRA_CONFIG: Readonly<Record<string, ConfigValue>> = {
  fullscreen: 0,
  aspect_ratio_correct: 1,
  force_software_renderer: 0,
  startup_delay: 0,
  show_endoom: 0,
  // Quem captura o ponteiro é a página, num clique; o motor sozinho prenderia a cada tecla.
  grabmouse: 0,
  novert: 1,
  mouseb_use: MOUSE_BUTTON.right,
  mouseb_nextweapon: MOUSE_BUTTON.wheelUp,
  mouseb_prevweapon: MOUSE_BUTTON.wheelDown,
  dclick_use: 0,
  // As setas ↑/↓ chegam ao motor como W/S, então menu e mapa também escutam W/S.
  key_menu_up: SCANCODES.w,
  key_menu_down: SCANCODES.s,
  key_map_north: SCANCODES.w,
  key_map_south: SCANCODES.s,
  key_map_toggle: SCANCODES.tab,
  // No mapa o F seguiria trocando o "seguir jogador"; ele fica no L e o F atira.
  key_map_follow: SCANCODES.l,
  // O heap do wasm é fixo em 64 MiB; o padrão de 64 MiB de cache de som estoura.
  snd_cachesize: SOUND_CACHE_BYTES,
  // O Freedoom ainda passa do limite de save do Doom original em alguns mapas.
  vanilla_savegame_limit: 0,
};

export type SyntheticKey = { key: string; code: string; keyCode: number };

/** Tecla de correr (key_speed) que a página segura no lugar do jogador. */
export const SPEED_KEY: SyntheticKey = { key: "Control", code: "ControlLeft", keyCode: 17 };

const KEY_W: SyntheticKey = { key: "w", code: "KeyW", keyCode: 87 };
const KEY_S: SyntheticKey = { key: "s", code: "KeyS", keyCode: 83 };

/**
 * O Chocolate Doom só aceita uma tecla para andar, e ela é o W/S nativo.
 * As setas ↑/↓ viram W/S; letras nunca são trocadas, senão os cheats
 * (idspispopd, idchoppers…) deixariam de ser digitados.
 */
export function remapKey(code: string): SyntheticKey | null {
  if (code === "ArrowUp") return KEY_W;
  if (code === "ArrowDown") return KEY_S;
  return null;
}

export type KeyLike = {
  key: string;
  code: string;
  keyCode?: number;
  ctrlKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
};

/** Tecla que chegou fora do iframe: vai crua, o remapeamento é feito lá dentro. */
export function toSyntheticKey(event: KeyLike): SyntheticKey | null {
  if (!event.keyCode) return null;
  return { key: event.key, code: event.code, keyCode: event.keyCode };
}

const PAGE_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "PageUp",
  "PageDown",
  "Home",
  "End",
  "Tab",
  "Backspace",
]);

/** F1–F11 são do Doom (F5 recarregaria a página); F12 fica para o devtools. */
const isGameFunctionKey = (code: string): boolean => /^F([1-9]|1[01])$/.test(code);

/**
 * Teclas cujo efeito padrão do navegador atrapalha o jogo. Letras e Espaço
 * passam, senão o keypress some e não dá para digitar o nome do save.
 */
export function shouldPreventDefault(event: KeyLike): boolean {
  if (event.metaKey) return false;
  if (event.ctrlKey || event.altKey) return true;
  return PAGE_KEYS.has(event.code) || isGameFunctionKey(event.code);
}

/** Fração (0–1) já baixada, limitando cada arquivo ao tamanho esperado. */
export function loadProgress(loaded: readonly number[], totals: readonly number[]): number {
  const total = totals.reduce((sum, size) => sum + Math.max(0, size), 0);
  if (total <= 0) return 0;
  const done = totals.reduce(
    (sum, size, i) => sum + Math.min(Math.max(0, loaded[i] ?? 0), Math.max(0, size)),
    0,
  );
  return done / total;
}

const startsWith = (buffer: ArrayBufferLike, magic: readonly number[]): boolean => {
  if (buffer.byteLength < magic.length) return false;
  const head = new Uint8Array(buffer, 0, magic.length);
  return magic.every((byte, i) => head[i] === byte);
};

const WASM_MAGIC = [0x00, 0x61, 0x73, 0x6d] as const;
const IWAD_MAGIC = [0x49, 0x57, 0x41, 0x44] as const;

/**
 * Um host que devolve o index.html com status 200 para arquivo inexistente
 * faria o motor quebrar de um jeito confuso; melhor recusar antes.
 */
export function looksLikeWasm(buffer: ArrayBufferLike): boolean {
  return startsWith(buffer, WASM_MAGIC);
}

export function looksLikeIwad(buffer: ArrayBufferLike): boolean {
  return startsWith(buffer, IWAD_MAGIC);
}

/** exit(0) vem do "Quit Game" do menu; qualquer outro código é erro do motor. */
export function classifyExit(status: number): "quit" | "crash" {
  return status === 0 ? "quit" : "crash";
}
