import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { Locale } from "../../../data/content";
import {
  NONE_SLUG,
  POSITIONS,
  serializeWallpaper,
  sortedWallpapers,
  useWallpaper,
  wallpaperStyle,
  type Wallpaper,
  type WallpaperEntry,
  type WallpaperPosition,
} from "../desktop/wallpaper";
import "../styles/display.css";

type Props = { locale: Locale; onClose: () => void };

const TEXT = {
  pt: {
    tabs: ["Temas", "Área de trabalho", "Proteção de tela", "Aparência", "Configurações"],
    tabsLabel: "Propriedades de vídeo",
    preview: "Visualização",
    background: "Plano de fundo:",
    position: "Posição:",
    color: "Cor:",
    positions: { center: "Centralizar", tile: "Lado a lado", stretch: "Ampliar" },
    ok: "OK",
    cancel: "Cancelar",
    apply: "Aplicar",
  },
  en: {
    tabs: ["Themes", "Desktop", "Screen Saver", "Appearance", "Settings"],
    tabsLabel: "Display Properties",
    preview: "Preview",
    background: "Background:",
    position: "Position:",
    color: "Color:",
    positions: { center: "Center", tile: "Tile", stretch: "Stretch" },
    ok: "OK",
    cancel: "Cancel",
    apply: "Apply",
  },
} satisfies Record<Locale, unknown>;

type Text = (typeof TEXT)[Locale];

/** Só a aba "Área de trabalho" existe de verdade; as outras aparecem como no XP, mas apagadas. */
const ACTIVE_TAB = 1;
/** Largura da tela do monitor desenhado, em px (igual a .disp-screen no CSS). */
const PREVIEW_WIDTH = 152;

function Tabs({ text, tabId, panelId }: { text: Text; tabId: string; panelId: string }) {
  return (
    <div className="disp-tabs" role="tablist" aria-label={text.tabsLabel}>
      {text.tabs.map((name, i) => {
        const isActive = i === ACTIVE_TAB;
        return (
          <button
            key={name}
            type="button"
            role="tab"
            id={isActive ? tabId : undefined}
            aria-selected={isActive}
            aria-controls={isActive ? panelId : undefined}
            disabled={!isActive}
            tabIndex={isActive ? 0 : -1}
          >
            {name}
          </button>
        );
      })}
    </div>
  );
}

/**
 * A prévia encolhe a imagem na mesma proporção entre a tela desenhada e a
 * janela do visitante, para "Centralizar" mostrar a borda de cor que a mesa
 * de verdade vai ter.
 */
function Monitor({ wallpaper, label }: { wallpaper: Wallpaper; label: string }) {
  const screenWidth = typeof window === "undefined" ? 1024 : window.innerWidth;
  const scale = PREVIEW_WIDTH / Math.max(screenWidth, PREVIEW_WIDTH);
  return (
    <div className="disp-monitor" role="img" aria-label={label}>
      <div className="disp-bezel">
        <div className="disp-screen" style={wallpaperStyle(wallpaper, scale)} />
      </div>
      <div className="disp-neck" />
      <div className="disp-base" />
    </div>
  );
}

function nextIndex(key: string, index: number, count: number): number | null {
  if (key === "ArrowDown") return Math.min(count - 1, index + 1);
  if (key === "ArrowUp") return Math.max(0, index - 1);
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

/** Rola só a lista (e não a janela inteira) até o item escolhido. */
function keepVisible(list: HTMLElement | null) {
  const option = list?.querySelector<HTMLElement>('[aria-selected="true"]');
  if (!list || !option) return;
  const bottom = option.offsetTop + option.offsetHeight;
  if (option.offsetTop < list.scrollTop) list.scrollTop = option.offsetTop;
  else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
}

type ListProps = {
  items: WallpaperEntry[];
  selected: string;
  locale: Locale;
  labelId: string;
  onSelect: (slug: string) => void;
};

function BackgroundList({ items, selected, locale, labelId, onSelect }: ListProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const idPrefix = useId();
  const index = Math.max(0, items.findIndex((w) => w.slug === selected));

  useEffect(() => keepVisible(listRef.current), [selected]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = nextIndex(event.key, index, items.length);
    if (next === null) return;
    event.preventDefault();
    onSelect(items[next].slug);
  };

  return (
    <div
      ref={listRef}
      className="disp-list"
      role="listbox"
      tabIndex={0}
      aria-labelledby={labelId}
      aria-activedescendant={`${idPrefix}-${selected}`}
      onKeyDown={onKeyDown}
    >
      {items.map((w) => (
        <div
          key={w.slug}
          id={`${idPrefix}-${w.slug}`}
          className="disp-option"
          role="option"
          aria-selected={w.slug === selected}
          onClick={() => onSelect(w.slug)}
        >
          {w.thumb ? <img src={w.thumb} alt="" width={32} height={24} loading="lazy" /> : <span className="disp-thumb-none" />}
          <span>{w.name[locale]}</span>
        </div>
      ))}
    </div>
  );
}

type ControlsProps = { text: Text; draft: Wallpaper; onChange: (patch: Partial<Wallpaper>) => void };

/** "(Nenhum)" não tem imagem para posicionar, então a posição fica apagada, como no XP. */
function PositionAndColor({ text, draft, onChange }: ControlsProps) {
  const onPosition = (value: string) => {
    const position = POSITIONS.find((p): p is WallpaperPosition => p === value);
    if (position) onChange({ position });
  };
  return (
    <div className="disp-side">
      <label className="disp-field">
        <span>{text.position}</span>
        <select value={draft.position} disabled={draft.slug === NONE_SLUG} onChange={(e) => onPosition(e.target.value)}>
          {POSITIONS.map((p) => (
            <option key={p} value={p}>
              {text.positions[p]}
            </option>
          ))}
        </select>
      </label>
      <label className="disp-field">
        <span>{text.color}</span>
        <input type="color" value={draft.color} onChange={(e) => onChange({ color: e.target.value })} />
      </label>
    </div>
  );
}

type ButtonsProps = {
  text: Text;
  canApply: boolean;
  onOk: () => void;
  onCancel: () => void;
  onApply: () => void;
};

/** Aplicar fica apagado enquanto não há nada novo, como no XP. */
function DialogButtons({ text, canApply, onOk, onCancel, onApply }: ButtonsProps) {
  return (
    <div className="disp-foot">
      <button type="button" className="xp-btn" data-default="true" onClick={onOk}>
        {text.ok}
      </button>
      <button type="button" className="xp-btn" onClick={onCancel}>
        {text.cancel}
      </button>
      <button type="button" className="xp-btn" onClick={onApply} disabled={!canApply}>
        {text.apply}
      </button>
    </div>
  );
}

/**
 * Propriedades de vídeo, aba Área de trabalho. A lista só mexe na prévia; a
 * mesa muda em Aplicar ou OK, e Cancelar descarta o rascunho.
 */
export function DisplayProperties({ locale, onClose }: Props) {
  const text = TEXT[locale];
  const ids = useId();
  const { wallpaper, setWallpaper } = useWallpaper();
  const [draft, setDraft] = useState<Wallpaper>(wallpaper);
  const items = useMemo(() => sortedWallpapers(locale), [locale]);
  const isDirty = serializeWallpaper(draft) !== serializeWallpaper(wallpaper);
  const selectedName = items.find((w) => w.slug === draft.slug)?.name[locale] ?? "";

  const change = (patch: Partial<Wallpaper>) => setDraft((d) => ({ ...d, ...patch }));
  const apply = () => setWallpaper(draft);
  const ok = () => {
    if (isDirty) apply();
    onClose();
  };
  // Esc fecha como Cancelar, menos quando é o select que está fechando a própria lista.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" && !(event.target instanceof HTMLSelectElement)) onClose();
  };

  return (
    <div className="disp" onKeyDown={onKeyDown}>
      <Tabs text={text} tabId={`${ids}-tab`} panelId={`${ids}-panel`} />
      <div className="disp-panel" role="tabpanel" id={`${ids}-panel`} aria-labelledby={`${ids}-tab`}>
        <Monitor wallpaper={draft} label={`${text.preview}: ${selectedName}`} />
        <span className="disp-label" id={`${ids}-list`}>
          {text.background}
        </span>
        <div className="disp-row">
          <BackgroundList items={items} selected={draft.slug} locale={locale} labelId={`${ids}-list`} onSelect={(slug) => change({ slug })} />
          <PositionAndColor text={text} draft={draft} onChange={change} />
        </div>
      </div>
      <DialogButtons text={text} canApply={isDirty} onOk={ok} onCancel={onClose} onApply={apply} />
    </div>
  );
}
