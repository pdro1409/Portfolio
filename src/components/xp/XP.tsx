import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Content, Locale } from "../../data/content";
import { floppyIcon } from "./apps/floppy";
import { Desktop } from "./desktop/Desktop";
import { useFloppyDrive } from "./desktop/useFloppyDrive";
import { RetroPc, type Table } from "./intro/RetroPc";
import { useCamera, type View } from "./intro/useCamera";
import { Boot } from "./screens/Boot";
import { Welcome } from "./screens/Welcome";
import { getUI } from "./ui";
import "./styles/screens.css";
import "./styles/pc.css";
import "./styles/glass.css";
import "./styles/desk.css";
import "./styles/crt.css";
import "./styles/outside.css";
import "./styles/apps.css";
import "./styles/social.css";
import "./styles/paint.css";

type Props = { locale: Locale; content: Content };

/**
 * intro: PC desligado na mesa. closing: a câmera volta e o PC desliga.
 * boot → welcome → desktop é o caminho de quem liga a máquina.
 */
type Phase = "intro" | "closing" | "boot" | "welcome" | "desktop";

const SESSION_KEY = "xp-sessao";
const STARTUP_SRC = "/xp/sounds/startup.mp4";
const STARTUP_VOLUME = 0.45;

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function remember(isLoggedIn: boolean): void {
  try {
    if (isLoggedIn) window.sessionStorage.setItem(SESSION_KEY, "1");
    else window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Sem sessionStorage a intro só roda de novo ao recarregar.
  }
}

function wasLoggedIn(): boolean {
  try {
    return window.sessionStorage.getItem(SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

/** O som de inicialização do XP toca no logon, que é um clique do visitante. */
function playStartup(): void {
  const audio = new Audio(STARTUP_SRC);
  audio.volume = STARTUP_VOLUME;
  // Se o navegador bloquear o som, a sessão abre em silêncio.
  audio.play().catch(() => {});
}

export default function XP({ locale, content }: Props) {
  const ui = getUI(locale);
  const [phase, setPhase] = useState<Phase>("intro");
  const [isPoweringOn, setIsPoweringOn] = useState(false);
  const [view, setView] = useState<View>("inside");
  const stageRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const liveRef = useRef<HTMLDivElement>(null);
  const isDesktop = phase === "desktop";
  const drive = useFloppyDrive(content, isDesktop);
  const camera = useCamera(view, isDesktop, { stage: stageRef, screen: screenRef, live: liveRef });

  // Os disquetes da mesa são os mesmos da área de trabalho: um por projeto.
  const floppies = useMemo(
    () =>
      content.projects.items.map((p) => {
        const title = p.shortTitle ?? p.title;
        return { slug: p.slug, title, icon: floppyIcon(p.accent, title) };
      }),
    [content],
  );
  const table: Table = {
    floppies,
    disk: drive.disk,
    onInsert: drive.insert,
    onEject: drive.eject,
    floppyLabel: ui.floppyOnTable,
    ejectLabel: ui.eject,
  };

  useEffect(() => {
    if (wasLoggedIn()) setPhase("desktop");
    else if (prefersReducedMotion()) setPhase("welcome");
  }, []);

  const bootDone = useCallback(() => setPhase("welcome"), []);

  const logIn = () => {
    remember(true);
    playStartup();
    setView("inside");
    setPhase("desktop");
  };

  const logOff = () => {
    remember(false);
    setPhase("welcome");
  };

  const turnOff = () => {
    remember(false);
    // Visto de fora a câmera já está longe: o PC só apaga.
    const isOutside = isDesktop && camera !== "inside";
    setView("inside");
    setPhase(isOutside || prefersReducedMotion() ? "intro" : "closing");
  };

  const isMachine = phase === "intro" || phase === "closing";

  const showsLivePc = isDesktop && camera !== "inside";
  const isOutside = camera === "outside";

  return (
    <>
      {isMachine && (
        <RetroPc
          key="machine"
          mode={phase === "closing" ? "closing" : "off"}
          hint={ui.openHint}
          powerLabel={ui.powerButton}
          table={table}
          onPowerOn={() => setIsPoweringOn(true)}
          onOpened={() => {
            setIsPoweringOn(false);
            setPhase("boot");
          }}
          onClosed={() => setPhase("intro")}
        />
      )}
      {showsLivePc && (
        <RetroPc
          key="live"
          mode="live"
          hint={ui.liveHint}
          powerLabel={ui.turnOff}
          table={table}
          stageRef={stageRef}
          screenRef={screenRef}
          screenLabel={ui.zoomScreen}
          onScreenClick={() => setView("inside")}
          onPowerOff={turnOff}
        />
      )}
      {!isMachine && (
        // A camada do XP. De fora ela encolhe para dentro do monitor e só se olha:
        // o clique vai para a tela do PC, que aproxima a câmera.
        <div className="xp-live" ref={liveRef} data-camera={camera} inert={camera !== "inside"}>
          {phase === "boot" && <Boot onDone={bootDone} />}
          {phase === "welcome" && (
            <Welcome ui={ui} photoAlt={content.hero.photoAlt} onLogin={logIn} onTurnOff={turnOff} />
          )}
          {isDesktop && (
            <Desktop
              locale={locale}
              content={content}
              ui={ui}
              drive={drive}
              onViewOutside={() => setView("outside")}
              onLogOff={logOff}
              onTurnOff={turnOff}
            />
          )}
          {/* Dentro do monitor, a imagem tem o vidro e as linhas de um CRT da época. */}
          <div className="crt" aria-hidden="true" />
        </div>
      )}
      {/* De dentro, a troca fica na bandeja do XP; de fora, neste botão no canto. */}
      {showsLivePc && (
        <button
          type="button"
          className="view-toggle"
          data-visible={isOutside}
          onClick={() => setView(view === "inside" ? "outside" : "inside")}
        >
          {view === "inside" ? ui.viewOutside : ui.viewInside}
        </button>
      )}
      {phase === "intro" && !isPoweringOn && (
        <p className="simple-link">
          {ui.simpleLead} <a href={ui.simpleHref}>{ui.simpleLink}</a>
        </p>
      )}
    </>
  );
}
