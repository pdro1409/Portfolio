import { useState } from "react";
import { PROFILE, type Locale } from "../../../data/content";
import { getSocialText } from "./socialText";

type ContactId = "linkedin" | "github" | "email";

const LINKS: Record<ContactId, string> = {
  linkedin: PROFILE.linkedin,
  github: PROFILE.github,
  email: `mailto:${PROFILE.email}`,
};

const NUDGE_MS = 600;

/** MSN Messenger: seus links como contatos online, cada um com uma conversa. */
export function Messenger({ locale }: { locale: Locale }) {
  const t = getSocialText(locale).msn;
  const [active, setActive] = useState<ContactId>("linkedin");
  const [isShaking, setIsShaking] = useState(false);
  const contact = t.contacts[active];

  const nudge = () => {
    setIsShaking(true);
    window.setTimeout(() => setIsShaking(false), NUDGE_MS);
  };

  return (
    <div className="msn" data-shaking={isShaking}>
      <header className="msn-me">
        <img src="/assets/me.jpg" alt="" />
        <div>
          <strong>
            {PROFILE.name} <span>{t.status}</span>
          </strong>
          <small>{t.personal}</small>
        </div>
      </header>

      <div className="msn-body">
        <nav className="msn-list" aria-label={t.online}>
          <h3>
            {t.online} ({Object.keys(t.contacts).length})
          </h3>
          {(Object.keys(t.contacts) as ContactId[]).map((id) => (
            <button
              key={id}
              type="button"
              className="msn-contact"
              aria-current={id === active}
              onClick={() => setActive(id)}
            >
              <span className="msn-dot" aria-hidden="true" />
              <span>
                <strong>{t.contacts[id].name}</strong>
                <small>{t.contacts[id].note}</small>
              </span>
            </button>
          ))}
        </nav>

        <section className="msn-chat" aria-label={`${t.chatWith} ${contact.name}`}>
          <p className="msn-chat-head">
            {t.chatWith} <strong>{contact.name}</strong>
          </p>
          <ol className="msn-log" aria-live="polite">
            <li>
              <b>
                {contact.name} {t.says}
              </b>{" "}
              {contact.hello}
            </li>
            <li>
              <b>
                {contact.name} {t.says}
              </b>{" "}
              {t.reply}
            </li>
          </ol>
          <div className="msn-actions">
            <a className="xp-btn" data-primary="true" href={LINKS[active]} target="_blank" rel="noopener noreferrer">
              {t.open}
            </a>
            <button type="button" className="xp-btn" onClick={nudge}>
              {t.nudge}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
