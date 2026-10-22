import type { Locale } from "../../../data/content";

/** Uma ação do jogo e as entradas que a disparam (cada uma vira um <kbd>). */
type ControlRow = { action: string; inputs: readonly string[] };

type Legend = { title: string; rows: readonly ControlRow[]; footnote: string };

const legends: Record<Locale, Legend> = {
  pt: {
    title: "Controles do DOOM",
    rows: [
      { action: "Andar e desviar", inputs: ["W A S D", "↑ ↓"] },
      { action: "Virar", inputs: ["← →", "Mouse"] },
      { action: "Atirar", inputs: ["F", "Clique"] },
      { action: "Usar, abrir portas", inputs: ["Espaço", "Botão direito"] },
      { action: "Andar devagar (corre sempre)", inputs: ["Shift"] },
      { action: "Trocar de arma", inputs: ["1–7", "Roda do mouse"] },
      { action: "Mapa", inputs: ["Tab"] },
      { action: "Menu e soltar o mouse", inputs: ["Esc"] },
    ],
    footnote: "Clique no jogo para mirar com o mouse. Códigos como IDDQD e IDKFA funcionam.",
  },
  en: {
    title: "DOOM controls",
    rows: [
      { action: "Move and strafe", inputs: ["W A S D", "↑ ↓"] },
      { action: "Turn", inputs: ["← →", "Mouse"] },
      { action: "Fire", inputs: ["F", "Left click"] },
      { action: "Use, open doors", inputs: ["Space", "Right click"] },
      { action: "Walk (always runs)", inputs: ["Shift"] },
      { action: "Switch weapon", inputs: ["1–7", "Mouse wheel"] },
      { action: "Automap", inputs: ["Tab"] },
      { action: "Menu and release mouse", inputs: ["Esc"] },
    ],
    footnote: "Click the game to aim with the mouse. Cheats like IDDQD and IDKFA work.",
  },
};

type Props = { locale: Locale; id: string; hidden: boolean };

/** Faixa com todos os controles, entre o jogo e a barra de status: não cobre a tela. */
export function DoomControls({ locale, id, hidden }: Props) {
  const legend = legends[locale];
  return (
    <section id={id} className="doom-controls" aria-label={legend.title} hidden={hidden}>
      <dl className="doom-controls-list">
        {legend.rows.map((row) => (
          <div key={row.action} className="doom-controls-row">
            <dt>{row.action}</dt>
            <dd>
              {row.inputs.map((input) => (
                <kbd key={input}>{input}</kbd>
              ))}
            </dd>
          </div>
        ))}
      </dl>
      <p className="doom-controls-note">{legend.footnote}</p>
    </section>
  );
}
