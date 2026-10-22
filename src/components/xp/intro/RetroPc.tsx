import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import type { DriveDisk } from "../desktop/useFloppyDrive";
import { BOOT_FRAME, SCREEN_COVER, SPLASH } from "./bootFrame";
import { DeskFloppies, type DeskFloppy } from "./DeskFloppies";

/** A mesa ao lado do PC: os disquetes soltos e o drive do gabinete. */
export type Table = {
  floppies: DeskFloppy[];
  disk: DriveDisk | null;
  onInsert: (slug: string) => void;
  onEject: () => void;
  floppyLabel: (title: string) => string;
  ejectLabel: string;
};

type Props = {
  /**
   * "off": espera o botão power. "closing": sai da tela cheia e desliga.
   * "live": vista de fora com o XP rodando; a câmera é controlada de fora.
   */
  mode: "off" | "closing" | "live";
  hint: string;
  powerLabel: string;
  table?: Table;
  /** Só no modo live: o palco e a tela que a câmera move e mede. */
  stageRef?: RefObject<HTMLDivElement | null>;
  screenRef?: RefObject<HTMLDivElement | null>;
  screenLabel?: string;
  onScreenClick?: () => void;
  onPowerOn?: () => void;
  onPowerOff?: () => void;
  onOpened?: () => void;
  onClosed?: () => void;
};

/**
 * off → pressing → warming (o CRT acende) → booting (boot na tela) →
 * zooming (aproxima até a tela cheia). No desligar: zoomed → leaving → off.
 * live: ligado, visto de fora, com o XP de verdade por cima da tela.
 */
type Stage = "off" | "pressing" | "warming" | "booting" | "zooming" | "zoomed" | "leaving" | "live";

/** Tamanho lógico do desenho; a máquina inteira é escalada para caber. */
const PC = { w: 1000, h: 1060 };
/** Espaço de cada lado do PC para a mesa com os disquetes. */
const TABLE_SIDE = 320;
const SIDE_GUTTER = 32;
const HINT_SPACE = 96;
/** Abaixo dessa proporção (celular em pé) a mesa some e o PC fica maior. */
const TABLE_MIN_ASPECT = 1.1;

const PRESS_MS = 160;
const WARM_MS = 520;
const BOOT_MS = 900;
const ZOOM_MS = 1300;
const LEAVE_MS = 1200;

const pct = (part: number, whole: number) => `${(part / whole) * 100}%`;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function useFit(wantsTable: boolean): { scale: number; side: number } {
  const measure = () => {
    const side = wantsTable && window.innerWidth / window.innerHeight >= TABLE_MIN_ASPECT ? TABLE_SIDE : 0;
    const scale = Math.min(
      (window.innerWidth - SIDE_GUTTER) / (PC.w + side * 2),
      (window.innerHeight - HINT_SPACE) / PC.h,
    );
    return { scale, side };
  };
  const [fit, setFit] = useState(measure);
  useEffect(() => {
    const onResize = () => setFit(measure());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return fit;
}

/** Drive de 3½" do gabinete: a boca, o LED de leitura e o botão de ejetar. */
function PcDrive({ table, slotRef, isTarget }: { table?: Table; slotRef: RefObject<HTMLSpanElement | null>; isTarget: boolean }) {
  const disk = table?.disk ?? null;
  const isBusy = disk?.phase === "inserting" || disk?.phase === "reading";
  return (
    <span className="pc-floppy" ref={slotRef} data-target={isTarget} data-phase={disk?.phase ?? "empty"}>
      <i />
      {disk && <img className="pc-floppy-disk" src={disk.icon} alt="" />}
      <span className="pc-floppy-led" data-busy={isBusy} aria-hidden="true" />
      {table && (
        <button
          type="button"
          className="pc-floppy-eject"
          aria-label={table.ejectLabel}
          title={table.ejectLabel}
          disabled={!disk || (disk.phase !== "inserted" && disk.phase !== "waiting")}
          onClick={table.onEject}
        />
      )}
    </span>
  );
}

/**
 * PC de mesa no estilo do ste16bit, desenhado em CSS: monitor CRT bege em
 * cima do gabinete deitado, com os disquetes dos projetos ao lado.
 */
export function RetroPc(props: Props) {
  const { mode, hint, powerLabel, table } = props;
  const { scale, side } = useFit(!!table);
  const ownScreen = useRef<HTMLDivElement>(null);
  const screenRef = props.screenRef ?? ownScreen;
  const slotRef = useRef<HTMLSpanElement>(null);
  const [isSlotTarget, setIsSlotTarget] = useState(false);
  const [stage, setStage] = useState<Stage>(mode === "closing" ? "zoomed" : mode === "live" ? "live" : "off");
  const [zoom, setZoom] = useState<CSSProperties>({});
  const cb = useRef(props);
  cb.current = props;

  /** Transformação que faz a tela do monitor cobrir a janela inteira. */
  const zoomStyle = (): CSSProperties => {
    const el = screenRef.current;
    if (!el) return {};
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const z = Math.max(window.innerWidth / r.width, window.innerHeight / r.height) / SCREEN_COVER;
    return {
      transformOrigin: `${cx}px ${cy}px`,
      transform: `translate(${window.innerWidth / 2 - cx}px, ${window.innerHeight / 2 - cy}px) scale(${z})`,
    };
  };

  // Ao desligar, começa já ampliado (sem transição) e no quadro seguinte volta.
  useLayoutEffect(() => {
    if (mode !== "closing") return;
    setZoom(zoomStyle());
    const id = requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        setZoom({});
        setStage("leaving");
      }),
    );
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const after = (ms: number, fn: () => void) => {
      const id = window.setTimeout(fn, ms);
      return () => window.clearTimeout(id);
    };
    switch (stage) {
      case "pressing":
        return after(PRESS_MS, () => setStage("warming"));
      case "warming":
        return after(WARM_MS, () => setStage("booting"));
      case "booting":
        return after(BOOT_MS, () => {
          setZoom(zoomStyle());
          setStage("zooming");
        });
      case "zooming":
        return after(ZOOM_MS, () => cb.current.onOpened?.());
      case "leaving":
        return after(LEAVE_MS, () => {
          setStage("off");
          cb.current.onClosed?.();
        });
      default:
        return undefined;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const pressPower = () => {
    if (stage === "live") {
      props.onPowerOff?.();
      return;
    }
    if (stage !== "off") return;
    props.onPowerOn?.();
    if (reducedMotion()) {
      props.onOpened?.();
      return;
    }
    setStage("pressing");
  };

  const isOn = stage !== "off" && stage !== "leaving";
  const isLive = stage === "live";
  const { bar } = SPLASH;

  return (
    <div className="pc-room">
      <div className="pc-stage" data-stage={stage} style={zoom} ref={props.stageRef}>
        <div className="pc-fit" style={{ width: (PC.w + side * 2) * scale, height: PC.h * scale }}>
          <div className="pc" style={{ left: side * scale, transform: `scale(${scale})` }}>
            <div className="pc-monitor">
              <div className="pc-bezel">
                <div className="pc-screen" ref={screenRef} data-on={isOn}>
                  <div className="pc-image">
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
                  <span className="pc-scanlines" aria-hidden="true" />
                  <span className="pc-glare" aria-hidden="true" />
                  {isLive && (
                    <button
                      type="button"
                      className="pc-screen-hit"
                      aria-label={props.screenLabel}
                      onClick={props.onScreenClick}
                    />
                  )}
                </div>
              </div>
              <div className="pc-chin">
                <span className="pc-badge">pedro augusto</span>
                <span className="pc-knobs" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="pc-led" data-on={isOn} aria-hidden="true" />
              </div>
            </div>
            <div className="pc-neck" />
            <div className="pc-case">
              <div className="pc-drives">
                <PcDrive table={table} slotRef={slotRef} isTarget={isSlotTarget} />
                <span className="pc-cdrom">
                  <i />
                </span>
              </div>
              <div className="pc-power-area">
                <button
                  type="button"
                  className="pc-power"
                  aria-label={powerLabel}
                  data-pressed={stage === "pressing"}
                  onClick={pressPower}
                  disabled={stage !== "off" && !isLive}
                >
                  ⏻
                </button>
                <span className="pc-led pc-led--case" data-on={isOn} aria-hidden="true" />
              </div>
              <div className="pc-vents" aria-hidden="true" />
            </div>
            {table && side > 0 && (
              <DeskFloppies
                floppies={table.floppies}
                hiddenSlug={table.disk?.slug ?? null}
                scale={scale}
                slotRect={() => slotRef.current?.getBoundingClientRect() ?? null}
                label={table.floppyLabel}
                onTargetChange={setIsSlotTarget}
                onInsert={table.onInsert}
              />
            )}
          </div>
        </div>
        <p className="pc-hint" data-visible={stage === "off" || isLive}>
          {hint}
        </p>
      </div>
    </div>
  );
}
