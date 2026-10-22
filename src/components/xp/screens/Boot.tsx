import { useEffect } from "react";
import { BOOT_FRAME, SPLASH, frameScale } from "../intro/bootFrame";

const BOOT_MS = 2600;

const pct = (part: number, whole: number) => `${(part / whole) * 100}%`;

/**
 * Tela de boot do XP, do mesmo tamanho da que estava no monitor do PC,
 * agora com a barrinha azul correndo. Clique ou tecla pulam.
 */
export function Boot({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const id = window.setTimeout(onDone, BOOT_MS);
    window.addEventListener("keydown", onDone);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("keydown", onDone);
    };
  }, [onDone]);

  const scale = frameScale(window.innerWidth, window.innerHeight);
  const { bar } = SPLASH;

  return (
    <div className="boot" onClick={onDone} role="status" aria-label="Windows XP">
      <div
        className="boot-frame"
        style={{ width: BOOT_FRAME.width * scale, height: BOOT_FRAME.height * scale }}
      >
        <img src={BOOT_FRAME.splash} alt="" />
        <div
          className="boot-bar"
          style={{
            left: pct(bar.x, SPLASH.width),
            top: pct(bar.y, SPLASH.height),
            width: pct(bar.w, SPLASH.width),
            height: pct(bar.h, SPLASH.height),
          }}
        >
          <span />
        </div>
      </div>
    </div>
  );
}
