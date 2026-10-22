import { describe, expect, test } from "vitest";
import {
  DOOM_ASSETS,
  DOOM_SIZES,
  ENGINE_ARGS,
  DEFAULT_CONFIG,
  EXTRA_CONFIG,
  IWAD_NAME,
  CONFIG_NAME,
  EXTRA_CONFIG_NAME,
  SCANCODES,
  SPEED_KEY,
  classifyExit,
  formatConfig,
  loadProgress,
  looksLikeIwad,
  looksLikeWasm,
  remapKey,
  shouldPreventDefault,
  toSyntheticKey,
} from "./doom";

/** Lê "chave valor" de volta para conferir o que o motor vai receber. */
const parse = (cfg: string) =>
  Object.fromEntries(
    cfg
      .trim()
      .split("\n")
      .map((line) => {
        const [key, ...rest] = line.trim().split(/\s+/);
        return [key, rest.join(" ")];
      }),
  );

describe("assets", () => {
  test("everything is served from /xp/doom/", () => {
    for (const url of Object.values(DOOM_ASSETS)) expect(url.startsWith("/xp/doom/")).toBe(true);
  });

  test("the IWAD is Freedoom Phase 1, never a commercial or shareware WAD", () => {
    expect(IWAD_NAME).toBe("freedoom1.wad");
    expect(DOOM_ASSETS.iwad.endsWith("/freedoom1.wad")).toBe(true);
    for (const forbidden of ["doom.wad", "doom1.wad", "doom2.wad", "doomu.wad"]) {
      expect(ENGINE_ARGS.map((arg) => arg.toLowerCase())).not.toContain(forbidden);
    }
  });

  test("known sizes are positive so progress never divides by zero", () => {
    expect(DOOM_SIZES.wasm).toBeGreaterThan(0);
    expect(DOOM_SIZES.iwad).toBeGreaterThan(0);
  });
});

describe("ENGINE_ARGS", () => {
  const value = (flag: string) => ENGINE_ARGS[ENGINE_ARGS.indexOf(flag) + 1];

  test("loads Freedoom and both config files written into the virtual FS", () => {
    expect(value("-iwad")).toBe(IWAD_NAME);
    expect(value("-config")).toBe(CONFIG_NAME);
    expect(value("-extraconfig")).toBe(EXTRA_CONFIG_NAME);
  });

  test("disables OPL music, which deadlocks this single-threaded wasm build", () => {
    expect(ENGINE_ARGS).toContain("-nomusic");
  });

  test("runs windowed, without the setup GUI and never as a network game", () => {
    expect(ENGINE_ARGS).toContain("-window");
    expect(ENGINE_ARGS).toContain("-nogui");
    for (const flag of ["-connect", "-server", "-wss", "-deathmatch"]) {
      expect(ENGINE_ARGS).not.toContain(flag);
    }
  });
});

describe("formatConfig", () => {
  test("writes one 'key value' pair per line, quoting strings", () => {
    expect(formatConfig({ key_fire: 29, chatmacro0: "Ola" })).toBe(
      'key_fire                      29\nchatmacro0                    "Ola"\n',
    );
  });

  test("keeps long keys separated by at least one space", () => {
    const line = formatConfig({ a_really_long_config_key_name_here: 1 });
    expect(line).toMatch(/^a_really_long_config_key_name_here\s+1\n$/);
  });
});

describe("controls in the generated config", () => {
  const cfg = parse(formatConfig(DEFAULT_CONFIG));
  const MODIFIERS: readonly number[] = [SCANCODES.ctrl, SCANCODES.alt, SCANCODES.shift];

  test("WASD move and strafe natively, so cheats with W/S/A/D still type", () => {
    expect(Number(cfg.key_up)).toBe(SCANCODES.w);
    expect(Number(cfg.key_down)).toBe(SCANCODES.s);
    expect(Number(cfg.key_strafeleft)).toBe(SCANCODES.a);
    expect(Number(cfg.key_straferight)).toBe(SCANCODES.d);
  });

  test("left/right arrows turn", () => {
    expect(Number(cfg.key_left)).toBe(SCANCODES.left);
    expect(Number(cfg.key_right)).toBe(SCANCODES.right);
  });

  test("F fires and Space uses: no action needs Ctrl (Ctrl+W would close the tab)", () => {
    expect(Number(cfg.key_fire)).toBe(SCANCODES.f);
    expect(Number(cfg.key_use)).toBe(SCANCODES.space);
    expect(MODIFIERS).not.toContain(Number(cfg.key_fire));
    expect(MODIFIERS).not.toContain(Number(cfg.key_use));
  });

  test("the run key is the hidden Ctrl that the page holds down (always run)", () => {
    expect(Number(cfg.key_speed)).toBe(SCANCODES.ctrl);
    expect(SPEED_KEY).toEqual({ key: "Control", code: "ControlLeft", keyCode: 17 });
  });

  test("uses the DOS scancodes Chocolate Doom expects", () => {
    expect(SCANCODES).toMatchObject({
      up: 72,
      down: 80,
      left: 75,
      right: 77,
      ctrl: 29,
      space: 57,
      w: 17,
      a: 30,
      s: 31,
      d: 32,
      f: 33,
      l: 38,
      tab: 15,
    });
  });

  test("mouse is on: left click fires, nothing else hides on the other buttons", () => {
    expect(cfg.use_mouse).toBe("1");
    expect(cfg.mouseb_fire).toBe("0");
    expect(cfg.mouseb_strafe).toBe("-1");
    expect(cfg.mouseb_forward).toBe("-1");
  });

  test("keeps digital sound effects on", () => {
    expect(Number(cfg.snd_sfxdevice)).toBe(3);
  });
});

describe("extra (Chocolate Doom) config", () => {
  const cfg = parse(formatConfig(EXTRA_CONFIG));

  test("draws 4:3 so the window letterbox matches the game", () => {
    expect(cfg.aspect_ratio_correct).toBe("1");
  });

  test("avoids the savegame overflow crash Freedoom still triggers in vanilla mode", () => {
    expect(cfg.vanilla_savegame_limit).toBe("0");
  });

  test("caps the sound cache well below the fixed 64 MiB wasm heap", () => {
    expect(Number(cfg.snd_cachesize)).toBeGreaterThan(0);
    expect(Number(cfg.snd_cachesize)).toBeLessThanOrEqual(16 * 1024 * 1024);
  });

  test("the engine never grabs the mouse by itself (the page captures it on click)", () => {
    expect(cfg.grabmouse).toBe("0");
    expect(cfg.show_endoom).toBe("0");
  });

  test("vertical mouse motion does not walk", () => {
    expect(cfg.novert).toBe("1");
  });

  test("right click uses, the wheel cycles weapons and double click does nothing", () => {
    expect(cfg.mouseb_use).toBe("1");
    expect(cfg.mouseb_nextweapon).toBe("3");
    expect(cfg.mouseb_prevweapon).toBe("4");
    expect(cfg.dclick_use).toBe("0");
  });

  test("menus and the automap follow W/S, which the up/down arrows are turned into", () => {
    expect(Number(cfg.key_menu_up)).toBe(SCANCODES.w);
    expect(Number(cfg.key_menu_down)).toBe(SCANCODES.s);
    expect(Number(cfg.key_map_north)).toBe(SCANCODES.w);
    expect(Number(cfg.key_map_south)).toBe(SCANCODES.s);
  });

  test("Tab opens the automap and F there still fires instead of toggling follow mode", () => {
    expect(Number(cfg.key_map_toggle)).toBe(SCANCODES.tab);
    expect(Number(cfg.key_map_follow)).toBe(SCANCODES.l);
  });
});

describe("remapKey", () => {
  test("the up/down arrows become W and S, bound to forward and back", () => {
    expect(remapKey("ArrowUp")).toEqual({ key: "w", code: "KeyW", keyCode: 87 });
    expect(remapKey("ArrowDown")).toEqual({ key: "s", code: "KeyS", keyCode: 83 });
  });

  test("never rewrites a letter, so every cheat code reaches the engine intact", () => {
    const cheats = ["iddqd", "idkfa", "idfa", "idspispopd", "idclip", "idchoppers", "idbehold", "idclev", "idmypos"];
    const letters = new Set(cheats.join("").split(""));
    for (const letter of letters) expect(remapKey(`Key${letter.toUpperCase()}`)).toBeNull();
  });

  test("other keys pass through untouched", () => {
    for (const code of ["ArrowLeft", "ArrowRight", "Space", "ControlLeft", "Escape", "Tab", ""]) {
      expect(remapKey(code)).toBeNull();
    }
  });
});

describe("toSyntheticKey", () => {
  test("copies key, code and keyCode of a regular key", () => {
    expect(toSyntheticKey({ key: "Escape", code: "Escape", keyCode: 27 })).toEqual({
      key: "Escape",
      code: "Escape",
      keyCode: 27,
    });
  });

  test("forwards the raw key: the remap happens once, inside the game frame", () => {
    expect(toSyntheticKey({ key: "ArrowUp", code: "ArrowUp", keyCode: 38 })).toEqual({
      key: "ArrowUp",
      code: "ArrowUp",
      keyCode: 38,
    });
  });

  test("returns null when the browser gives no usable keyCode", () => {
    expect(toSyntheticKey({ key: "Unidentified", code: "", keyCode: 0 })).toBeNull();
    expect(toSyntheticKey({ key: "x", code: "KeyX" })).toBeNull();
  });
});

describe("shouldPreventDefault", () => {
  const key = (code: string, extra: Partial<{ key: string; ctrlKey: boolean; altKey: boolean; metaKey: boolean }> = {}) => ({
    key: extra.key ?? code,
    code,
    ...extra,
  });

  test("blocks keys that would scroll or navigate the page", () => {
    for (const code of ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "PageUp", "PageDown", "Home", "End", "Tab", "Backspace"]) {
      expect(shouldPreventDefault(key(code))).toBe(true);
    }
  });

  test("blocks Doom's function keys (F5 would reload the page) but leaves F12 for devtools", () => {
    expect(shouldPreventDefault(key("F1"))).toBe(true);
    expect(shouldPreventDefault(key("F5"))).toBe(true);
    expect(shouldPreventDefault(key("F11"))).toBe(true);
    expect(shouldPreventDefault(key("F12"))).toBe(false);
  });

  test("blocks the Ctrl/Alt shortcuts a page may block (Alt+Left is 'back', Ctrl+S saves the page)", () => {
    expect(shouldPreventDefault(key("ArrowLeft", { altKey: true }))).toBe(true);
    expect(shouldPreventDefault(key("KeyS", { key: "s", ctrlKey: true }))).toBe(true);
    expect(shouldPreventDefault(key("KeyD", { key: "d", ctrlKey: true }))).toBe(true);
  });

  test("lets plain letters and Space through so typing savegame names still works", () => {
    expect(shouldPreventDefault(key("KeyA", { key: "a" }))).toBe(false);
    expect(shouldPreventDefault(key("Space", { key: " " }))).toBe(false);
  });

  test("does not touch Cmd shortcuts on macOS", () => {
    expect(shouldPreventDefault(key("KeyC", { key: "c", metaKey: true }))).toBe(false);
  });
});

describe("loadProgress", () => {
  test("is the share of bytes received over all files", () => {
    expect(loadProgress([0, 0], [100, 300])).toBe(0);
    expect(loadProgress([100, 100], [100, 300])).toBe(0.5);
    expect(loadProgress([100, 300], [100, 300])).toBe(1);
  });

  test("clamps files that report more bytes than expected (compressed responses)", () => {
    expect(loadProgress([500, 0], [100, 300])).toBe(0.25);
    expect(loadProgress([500, 900], [100, 300])).toBe(1);
  });

  test("returns 0 for empty or zero totals and ignores negatives", () => {
    expect(loadProgress([], [])).toBe(0);
    expect(loadProgress([10], [0])).toBe(0);
    expect(loadProgress([-5, 50], [100, 100])).toBe(0.25);
  });
});

describe("classifyExit", () => {
  test("status 0 means the player chose Quit Game", () => {
    expect(classifyExit(0)).toBe("quit");
  });

  test("any other status means the engine stopped with an error", () => {
    expect(classifyExit(1)).toBe("crash");
    expect(classifyExit(-1)).toBe("crash");
  });
});

describe("downloaded file checks", () => {
  const bytes = (text: string) => new TextEncoder().encode(text);

  test("accepts a WebAssembly binary by its magic number", () => {
    expect(looksLikeWasm(new Uint8Array([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]).buffer)).toBe(true);
  });

  test("accepts only IWADs (a PWAD cannot boot the game alone)", () => {
    expect(looksLikeIwad(bytes("IWAD\x00\x00\x00\x00").buffer)).toBe(true);
    expect(looksLikeIwad(bytes("PWAD\x00\x00\x00\x00").buffer)).toBe(false);
  });

  test("rejects an HTML fallback page served with status 200", () => {
    const html = bytes("<!doctype html><html>").buffer;
    expect(looksLikeWasm(html)).toBe(false);
    expect(looksLikeIwad(html)).toBe(false);
  });

  test("rejects empty or truncated files", () => {
    expect(looksLikeWasm(new ArrayBuffer(0))).toBe(false);
    expect(looksLikeIwad(bytes("IWA").buffer)).toBe(false);
  });
});
