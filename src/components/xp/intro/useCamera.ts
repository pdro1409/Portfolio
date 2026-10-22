import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { cameraAt, easeInOut, toCss, type Box } from "../../../lib/desktop/camera";
import { SCREEN_COVER } from "./bootFrame";

export type View = "inside" | "outside";
/** inside e outside são as vistas paradas; as outras duas são a câmera andando. */
export type CameraMode = "inside" | "toOutside" | "outside" | "toInside";

const MOVE_MS = 1100;

type Refs = {
  /** Palco com o PC desenhado. */
  stage: RefObject<HTMLElement | null>;
  /** Tela do monitor dentro do palco. */
  screen: RefObject<HTMLElement | null>;
  /** Camada com o XP rodando. */
  live: RefObject<HTMLElement | null>;
};

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Mede a tela com o palco parado: é a referência das duas vistas. */
function measure(stage: HTMLElement, screen: HTMLElement): Box {
  stage.style.transform = "none";
  const r = screen.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
}

/**
 * Move a câmera entre a vista de dentro (XP em tela cheia, sem transform
 * nenhum, texto nítido) e a de fora (PC na mesa com o XP vivo na tela).
 * Os transforms vão direto no estilo dos elementos, quadro a quadro.
 */
export function useCamera(target: View, isActive: boolean, refs: Refs): CameraMode {
  const [mode, setMode] = useState<CameraMode>("inside");
  const tRef = useRef(1);

  useEffect(() => {
    if (!isActive) {
      tRef.current = 1;
      setMode("inside");
      return;
    }
    setMode((m) => {
      if (target === "outside" && (m === "inside" || m === "toInside")) return "toOutside";
      if (target === "inside" && (m === "outside" || m === "toOutside")) return "toInside";
      return m;
    });
  }, [target, isActive]);

  useLayoutEffect(() => {
    const stage = refs.stage.current;
    const screen = refs.screen.current;
    const live = refs.live.current;
    if (mode === "inside") {
      if (live) live.style.transform = "";
      return undefined;
    }
    if (!stage || !screen || !live) return undefined;
    stage.style.transformOrigin = "0 0";
    live.style.transformOrigin = "0 0";
    let rect = measure(stage, screen);
    const apply = (t: number) => {
      const cam = cameraAt(t, rect, { w: window.innerWidth, h: window.innerHeight }, SCREEN_COVER);
      stage.style.transform = toCss(cam.stage);
      live.style.transform = toCss(cam.desk);
      tRef.current = t;
    };

    if (mode === "outside") {
      apply(0);
      // O PC muda de escala com a janela; espera o novo desenho e remede.
      const onResize = () =>
        requestAnimationFrame(() => {
          rect = measure(stage, screen);
          apply(0);
        });
      window.addEventListener("resize", onResize);
      return () => window.removeEventListener("resize", onResize);
    }

    const from = tRef.current;
    const to = mode === "toInside" ? 1 : 0;
    const done = () => setMode(to === 1 ? "inside" : "outside");
    apply(from);
    if (reducedMotion()) {
      apply(to);
      done();
      return undefined;
    }
    const duration = Math.max(1, MOVE_MS * Math.abs(to - from));
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      apply(from + (to - from) * easeInOut(p));
      if (p < 1) frame = requestAnimationFrame(tick);
      else done();
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // As refs são estáveis; a câmera só reage à troca de modo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  return mode;
}
