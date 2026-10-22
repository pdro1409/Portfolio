import { useState } from "react";
import { PROFILE, type Locale } from "../../../data/content";
import { getSocialText } from "./socialText";

const COPIED_MS = 2200;

/** Outlook Express com a mensagem já endereçada a você. */
export function Outlook({ locale }: { locale: Locale }) {
  const t = getSocialText(locale).outlook;
  const [subject, setSubject] = useState<string>(t.subjectDefault);
  const [body, setBody] = useState<string>(t.body);
  const [isCopied, setIsCopied] = useState(false);

  const send = () => {
    const query = `subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.location.href = `mailto:${PROFILE.email}?${query}`;
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(PROFILE.email);
      setIsCopied(true);
      window.setTimeout(() => setIsCopied(false), COPIED_MS);
    } catch {
      // Sem permissão de área de transferência o endereço continua visível.
      setIsCopied(false);
    }
  };

  return (
    <form
      className="ol"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <div className="ol-toolbar">
        <button type="submit" className="xp-btn" data-primary="true">
          {t.send}
        </button>
        <button type="button" className="xp-btn" onClick={copy}>
          {isCopied ? t.copied : t.copy}
        </button>
        <span className="ol-hint">{t.sendHint}</span>
      </div>
      <label className="ol-row">
        <span>{t.to}</span>
        <input value={PROFILE.email} readOnly />
      </label>
      <label className="ol-row">
        <span>{t.subject}</span>
        <input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={140} />
      </label>
      <textarea
        className="ol-body"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        aria-label={t.title}
        maxLength={4000}
      />
    </form>
  );
}
