import { PROFILE } from "../../../data/content";
import type { UI } from "../ui";

type Props = {
  ui: UI;
  photoAlt: string;
  onLogin: () => void;
  onTurnOff: () => void;
};

/**
 * Tela de boas-vindas do XP em vidro: o logo e o convite à esquerda, a sua
 * conta à direita. Sem senha, um clique abre a sessão.
 */
export function Welcome({ ui, photoAlt, onLogin, onTurnOff }: Props) {
  return (
    <div className="welcome">
      <div className="welcome-band" />
      <main className="welcome-main">
        <section className="welcome-brand">
          <img src="/xp/icons/windows-flag.svg" alt="" />
          <p className="welcome-word">
            Windows<sup>xp</sup>
          </p>
          <p className="welcome-title">{ui.welcomeTitle}</p>
        </section>
        <span className="welcome-divider" aria-hidden="true" />
        <section className="welcome-users">
          <button type="button" className="welcome-user glass" onClick={onLogin} autoFocus>
            <img src="/assets/me.jpg" alt={photoAlt} />
            <span>
              <span className="welcome-name">{PROFILE.name}</span>
              <span className="welcome-role">{ui.welcomeRole}</span>
            </span>
          </button>
        </section>
      </main>
      <footer className="welcome-band welcome-foot">
        <button type="button" className="welcome-off" onClick={onTurnOff}>
          <img src="/xp/icons/power.png" alt="" />
          {ui.turnOff}
        </button>
        <p>{ui.welcomeFoot}</p>
      </footer>
    </div>
  );
}
