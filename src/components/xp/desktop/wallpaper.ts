import { useSyncExternalStore, type CSSProperties } from "react";
import type { Locale } from "../../../data/content";

/**
 * Papel de parede da mesa, como na aba "Área de trabalho" das Propriedades de
 * vídeo do XP: imagem, posição e a cor que aparece em volta (ou sozinha, em
 * "(Nenhum)"). A escolha fica no navegador e todo mundo que usa o hook vê a
 * mesma, porque o estado mora no módulo e não em cada componente.
 */

export type WallpaperPosition = "center" | "tile" | "stretch";

export type Wallpaper = { slug: string; position: WallpaperPosition; color: string };

export type WallpaperEntry = {
  slug: string;
  name: Record<Locale, string>;
  /** null em "(Nenhum)": só a cor de fundo. */
  image: string | null;
  thumb: string | null;
  /** Tamanho real da imagem, para a prévia encolher "Centralizar" e "Lado a lado" na proporção certa. */
  width: number;
  height: number;
};

export const NONE_SLUG = "none";
export const STORAGE_KEY = "xp-papel-de-parede";
export const POSITIONS: readonly WallpaperPosition[] = ["center", "tile", "stretch"];

/** O XP vinha com Bliss em "Ampliar" sobre o azul padrão. */
export const DEFAULT_WALLPAPER: Wallpaper = { slug: "bliss", position: "stretch", color: "#3a6ea5" };

const HD = { width: 1920, height: 1200 };
const SD = { width: 800, height: 600 };

function entry(slug: string, pt: string, en: string, size: { width: number; height: number }): WallpaperEntry {
  return {
    slug,
    name: { pt, en },
    image: `/xp/wallpapers/${slug}.jpg`,
    thumb: `/xp/wallpapers/thumbs/${slug}.jpg`,
    ...size,
  };
}

/** Os papéis de parede originais do XP; as fontes estão em public/xp/wallpapers/SOURCES.txt. */
export const WALLPAPERS: readonly WallpaperEntry[] = [
  { slug: NONE_SLUG, name: { pt: "(Nenhum)", en: "(None)" }, image: null, thumb: null, width: 0, height: 0 },
  // Bliss já existia em /xp/bliss.jpg; reaproveitado em vez de duplicado.
  { ...entry("bliss", "Plenitude", "Bliss", { width: 1600, height: 900 }), image: "/xp/bliss.jpg" },
  entry("ascent", "Ascensão", "Ascent", HD),
  entry("autumn", "Outono", "Autumn", HD),
  entry("azul", "Azul", "Azul", HD),
  entry("crystal", "Cristal", "Crystal", SD),
  entry("follow", "Siga", "Follow", HD),
  entry("friend", "Amigo", "Friend", HD),
  entry("home", "Lar", "Home", SD),
  entry("moon-flower", "Flor da lua", "Moon flower", SD),
  entry("peace", "Paz", "Peace", SD),
  entry("power", "Energia", "Power", SD),
  entry("purple-flower", "Flor roxa", "Purple flower", SD),
  entry("radiance", "Radiância", "Radiance", HD),
  entry("red-moon-desert", "Deserto da lua vermelha", "Red moon desert", HD),
  entry("ripple", "Ondulação", "Ripple", SD),
  entry("stonehenge", "Stonehenge", "Stonehenge", HD),
  entry("tulips", "Tulipas", "Tulips", HD),
  entry("vortec-space", "Espaço Vortec", "Vortec space", HD),
  entry("wind", "Vento", "Wind", HD),
];

export function findWallpaper(slug: string): WallpaperEntry | undefined {
  return WALLPAPERS.find((w) => w.slug === slug);
}

/** Como a lista do XP: "(Nenhum)" no topo e o resto em ordem alfabética do idioma. */
export function sortedWallpapers(locale: Locale): WallpaperEntry[] {
  const [none, ...rest] = WALLPAPERS;
  return [none, ...[...rest].sort((a, b) => a.name[locale].localeCompare(b.name[locale], locale))];
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

const isPosition = (value: unknown): value is WallpaperPosition =>
  POSITIONS.includes(value as WallpaperPosition);

/**
 * Valida campo a campo: um slug que sumiu não leva junto a cor que o
 * visitante escolheu. Só #rrggbb passa, que é o que o seletor de cor devolve
 * e o que pode ir para o CSS sem risco.
 */
export function normalizeWallpaper(value: unknown): Wallpaper {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return DEFAULT_WALLPAPER;
  const { slug, position, color } = value as Record<string, unknown>;
  return {
    slug: typeof slug === "string" && findWallpaper(slug) ? slug : DEFAULT_WALLPAPER.slug,
    position: isPosition(position) ? position : DEFAULT_WALLPAPER.position,
    color: typeof color === "string" && HEX_COLOR.test(color) ? color.toLowerCase() : DEFAULT_WALLPAPER.color,
  };
}

export function parseWallpaper(raw: string | null): Wallpaper {
  if (!raw) return DEFAULT_WALLPAPER;
  try {
    return normalizeWallpaper(JSON.parse(raw));
  } catch {
    return DEFAULT_WALLPAPER;
  }
}

export function serializeWallpaper({ slug, position, color }: Wallpaper): string {
  return JSON.stringify({ slug, position, color });
}

type ReadableStorage = Pick<Storage, "getItem">;
type WritableStorage = Pick<Storage, "setItem">;

/** Navegação privada ou cookies bloqueados fazem o localStorage lançar erro; aí vale o padrão. */
export function loadWallpaper(storage: ReadableStorage | null): Wallpaper {
  try {
    return parseWallpaper(storage?.getItem(STORAGE_KEY) ?? null);
  } catch {
    return DEFAULT_WALLPAPER;
  }
}

export function saveWallpaper(storage: WritableStorage | null, wallpaper: Wallpaper): void {
  try {
    storage?.setItem(STORAGE_KEY, serializeWallpaper(wallpaper));
  } catch {
    // Sem armazenamento a escolha vale só até recarregar a página.
  }
}

function backgroundSize(entry: WallpaperEntry, position: WallpaperPosition, scale: number): string {
  if (position === "stretch") return "cover";
  if (scale === 1) return "auto";
  return `${Math.round(entry.width * scale)}px ${Math.round(entry.height * scale)}px`;
}

/**
 * Fundo da mesa para cada posição. `scale` encolhe a imagem na prévia do
 * monitor, para "Centralizar" e "Lado a lado" mostrarem o que a tela inteira
 * vai mostrar. Sempre as mesmas propriedades longas, para o React não
 * misturar atalho e propriedade entre uma renderização e outra.
 */
export function wallpaperStyle(wallpaper: Wallpaper, scale = 1): CSSProperties {
  const { slug, position, color } = normalizeWallpaper(wallpaper);
  const entry = findWallpaper(slug);
  if (!entry?.image) {
    return {
      backgroundColor: color,
      backgroundImage: "none",
      backgroundRepeat: "no-repeat",
      backgroundPosition: "center",
      backgroundSize: "auto",
    };
  }
  return {
    backgroundColor: color,
    backgroundImage: `url("${entry.image}")`,
    backgroundRepeat: position === "tile" ? "repeat" : "no-repeat",
    backgroundPosition: position === "tile" ? "0 0" : "center",
    backgroundSize: backgroundSize(entry, position, scale),
  };
}

/* ---------- Estado compartilhado ---------- */

const listeners = new Set<() => void>();
let current: Wallpaper | null = null;

const browserStorage = (): Storage | null => {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
};

function getSnapshot(): Wallpaper {
  current ??= loadWallpaper(browserStorage());
  return current;
}

const getServerSnapshot = (): Wallpaper => DEFAULT_WALLPAPER;

/** Outra aba trocou o papel de parede: segue junto, como o mesmo "computador". */
function onStorage(event: StorageEvent) {
  if (event.key !== STORAGE_KEY) return;
  current = parseWallpaper(event.newValue);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

export function setWallpaper(next: Wallpaper): void {
  const wallpaper = normalizeWallpaper(next);
  current = wallpaper;
  saveWallpaper(browserStorage(), wallpaper);
  listeners.forEach((listener) => listener());
}

/** Papel de parede atual; quem chama setWallpaper atualiza a mesa e a janela juntas. */
export function useWallpaper(): { wallpaper: Wallpaper; setWallpaper: (next: Wallpaper) => void } {
  const wallpaper = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return { wallpaper, setWallpaper };
}
