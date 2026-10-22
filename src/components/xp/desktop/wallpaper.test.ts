import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import {
  DEFAULT_WALLPAPER,
  NONE_SLUG,
  WALLPAPERS,
  findWallpaper,
  loadWallpaper,
  normalizeWallpaper,
  parseWallpaper,
  saveWallpaper,
  serializeWallpaper,
  sortedWallpapers,
  wallpaperStyle,
  type Wallpaper,
} from "./wallpaper";

const AZUL: Wallpaper = { slug: "azul", position: "center", color: "#112233" };

function memoryStorage(initial: string | null = null) {
  const data = new Map<string, string>();
  if (initial !== null) data.set("xp-papel-de-parede", initial);
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

const brokenStorage = {
  getItem: (): string | null => {
    throw new Error("SecurityError");
  },
  setItem: (): void => {
    throw new Error("QuotaExceededError");
  },
};

describe("catalog", () => {
  test("starts with (None) and uses the existing Bliss as the default", () => {
    expect(WALLPAPERS[0].slug).toBe(NONE_SLUG);
    expect(WALLPAPERS[0].image).toBeNull();
    expect(DEFAULT_WALLPAPER).toEqual({ slug: "bliss", position: "stretch", color: "#3a6ea5" });
    expect(findWallpaper("bliss")?.image).toBe("/xp/bliss.jpg");
  });

  test("every image has a thumbnail, a size and names in both languages", () => {
    const withImage = WALLPAPERS.filter((w) => w.image !== null);

    expect(withImage.length).toBeGreaterThan(10);
    for (const w of withImage) {
      expect(w.thumb).toBe(`/xp/wallpapers/thumbs/${w.slug}.jpg`);
      expect(w.width).toBeGreaterThan(0);
      expect(w.height).toBeGreaterThan(0);
      expect(w.name.pt).not.toBe("");
      expect(w.name.en).not.toBe("");
    }
  });

  test("every image and thumbnail exists in public/", () => {
    const paths = WALLPAPERS.flatMap((w) => [w.image, w.thumb]).filter((p): p is string => p !== null);

    for (const path of paths) {
      expect(existsSync(fileURLToPath(new URL(`../../../../public${path}`, import.meta.url))), path).toBe(true);
    }
  });

  test("slugs are unique", () => {
    const slugs = WALLPAPERS.map((w) => w.slug);

    expect(new Set(slugs).size).toBe(slugs.length);
  });

  test("returns undefined for an unknown slug", () => {
    expect(findWallpaper("windows-vista")).toBeUndefined();
  });
});

describe("sortedWallpapers", () => {
  test("keeps (None) first and sorts the rest by the localized name", () => {
    const pt = sortedWallpapers("pt").map((w) => w.name.pt);

    expect(pt[0]).toBe("(Nenhum)");
    expect(pt.slice(1)).toEqual([...pt.slice(1)].sort((a, b) => a.localeCompare(b, "pt")));
    expect(sortedWallpapers("en")[0].name.en).toBe("(None)");
  });
});

describe("normalizeWallpaper", () => {
  test("keeps a valid value and lowercases the color", () => {
    expect(normalizeWallpaper({ ...AZUL, color: "#AABBCC" })).toEqual({ ...AZUL, color: "#aabbcc" });
  });

  test("falls back field by field", () => {
    expect(normalizeWallpaper({ slug: "nope", position: "tile", color: "#000000" })).toEqual({
      slug: DEFAULT_WALLPAPER.slug,
      position: "tile",
      color: "#000000",
    });
    expect(normalizeWallpaper({ slug: "azul", position: "fill", color: "red" })).toEqual({
      slug: "azul",
      position: DEFAULT_WALLPAPER.position,
      color: DEFAULT_WALLPAPER.color,
    });
  });

  test("rejects colors that are not #rrggbb", () => {
    for (const color of ["#abc", "#12345g", "rgb(0,0,0)", "#1234567", 0x112233, "url(x)"]) {
      expect(normalizeWallpaper({ ...AZUL, color }).color).toBe(DEFAULT_WALLPAPER.color);
    }
  });

  test("returns the default for anything that is not an object", () => {
    for (const value of [null, undefined, 42, "azul", ["azul"]]) {
      expect(normalizeWallpaper(value)).toEqual(DEFAULT_WALLPAPER);
    }
  });
});

describe("parseWallpaper / serializeWallpaper", () => {
  test("round-trips a choice", () => {
    expect(parseWallpaper(serializeWallpaper(AZUL))).toEqual(AZUL);
  });

  test("serializes only slug, position and color", () => {
    const extra = { ...AZUL, evil: "<script>" } as Wallpaper;

    expect(JSON.parse(serializeWallpaper(extra))).toEqual(AZUL);
  });

  test("returns the default for missing or broken JSON", () => {
    expect(parseWallpaper(null)).toEqual(DEFAULT_WALLPAPER);
    expect(parseWallpaper("")).toEqual(DEFAULT_WALLPAPER);
    expect(parseWallpaper("{not json")).toEqual(DEFAULT_WALLPAPER);
  });
});

describe("loadWallpaper / saveWallpaper", () => {
  test("saves under xp-papel-de-parede and reads it back", () => {
    const storage = memoryStorage();

    saveWallpaper(storage, AZUL);

    expect(storage.data.get("xp-papel-de-parede")).toBe(serializeWallpaper(AZUL));
    expect(loadWallpaper(storage)).toEqual(AZUL);
  });

  test("validates what was stored", () => {
    expect(loadWallpaper(memoryStorage('{"slug":"x","position":"y","color":"z"}'))).toEqual(
      DEFAULT_WALLPAPER,
    );
  });

  test("survives a storage that throws or does not exist", () => {
    expect(loadWallpaper(brokenStorage)).toEqual(DEFAULT_WALLPAPER);
    expect(loadWallpaper(null)).toEqual(DEFAULT_WALLPAPER);
    expect(() => saveWallpaper(brokenStorage, AZUL)).not.toThrow();
    expect(() => saveWallpaper(null, AZUL)).not.toThrow();
  });
});

describe("wallpaperStyle", () => {
  test("center draws the image once, centered over the color", () => {
    expect(wallpaperStyle(AZUL)).toEqual({
      backgroundColor: "#112233",
      backgroundImage: 'url("/xp/wallpapers/azul.jpg")',
      backgroundRepeat: "no-repeat",
      backgroundPosition: "center",
      backgroundSize: "auto",
    });
  });

  test("tile repeats the image from the top-left corner", () => {
    const style = wallpaperStyle({ ...AZUL, position: "tile" });

    expect(style.backgroundRepeat).toBe("repeat");
    expect(style.backgroundPosition).toBe("0 0");
    expect(style.backgroundSize).toBe("auto");
  });

  test("stretch covers the whole screen", () => {
    const style = wallpaperStyle({ ...AZUL, position: "stretch" });

    expect(style.backgroundRepeat).toBe("no-repeat");
    expect(style.backgroundPosition).toBe("center");
    expect(style.backgroundSize).toBe("cover");
  });

  test("(None) shows only the color", () => {
    expect(wallpaperStyle({ ...AZUL, slug: NONE_SLUG })).toEqual({
      backgroundColor: "#112233",
      backgroundImage: "none",
      backgroundRepeat: "no-repeat",
      backgroundPosition: "center",
      backgroundSize: "auto",
    });
  });

  test("scales center and tile for a small preview, but not stretch", () => {
    const azul = findWallpaper("azul");
    const scale = 0.1;
    const size = `${Math.round((azul?.width ?? 0) * scale)}px ${Math.round((azul?.height ?? 0) * scale)}px`;

    expect(wallpaperStyle(AZUL, scale).backgroundSize).toBe(size);
    expect(wallpaperStyle({ ...AZUL, position: "tile" }, scale).backgroundSize).toBe(size);
    expect(wallpaperStyle({ ...AZUL, position: "stretch" }, scale).backgroundSize).toBe("cover");
  });

  test("an unknown slug falls back to the default image", () => {
    const style = wallpaperStyle({ ...AZUL, slug: "ghost" });

    expect(style.backgroundImage).toBe('url("/xp/bliss.jpg")');
  });
});
