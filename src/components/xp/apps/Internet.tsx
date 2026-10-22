import { PROFILE, type Content, type Locale } from "../../../data/content";
import { floppyIcon } from "./floppy";
import { getSocialText } from "./socialText";

type Props = {
  content: Content;
  locale: Locale;
  onOpenProject: (slug: string) => void;
};

const PROFILE_URL = "http://www.orkut.com.br/Perfil?uid=pedro-augusto";

/** Internet Explorer 6 abrindo o seu perfil no estilo das redes de 2006. */
export function Internet({ content, locale, onOpenProject }: Props) {
  const t = getSocialText(locale);
  const communities = [...content.stack.primary, ...content.stack.secondary].filter((s) => s.icon);

  return (
    <div className="ie">
      <div className="ie-toolbar" aria-hidden="true">
        {t.ie.nav.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <div className="ie-address">
        <span>{t.ie.address}</span>
        <output>{PROFILE_URL}</output>
        <span className="ie-go">{t.ie.go}</span>
      </div>

      <div className="ie-page">
        <header className="ork-top">
          <span className="ork-logo">orkut</span>
          <span>{t.ie.profileTitle}</span>
        </header>

        <div className="ork-grid">
          <aside className="ork-card ork-me">
            <img src="/assets/me.jpg" alt={content.hero.photoAlt} />
            <strong>{PROFILE.name}</strong>
            <span>{content.experience.items[0].role}</span>
            <span>Goiânia, GO</span>
          </aside>

          <main className="ork-main">
            <section className="ork-card">
              <h2>{t.ie.about}</h2>
              <p>{content.hero.intro}</p>
              <dl className="ork-facts">
                <dt>{t.ie.relationship}</dt>
                <dd>{t.ie.relationshipValue}</dd>
                <dt>{t.ie.fans}</dt>
                <dd>{t.ie.fansValue}</dd>
                <dt>{t.ie.here}</dt>
                <dd>{t.ie.hereValue}</dd>
              </dl>
            </section>

            <section className="ork-card">
              <h2>{t.ie.projects}</h2>
              <ul className="ork-projects">
                {content.projects.items.map((p) => (
                  <li key={p.slug}>
                    <img src={floppyIcon(p.accent, p.shortTitle ?? p.title)} alt="" />
                    <span>
                      <strong>{p.title}</strong>
                      <small>{p.context}</small>
                    </span>
                    <button type="button" onClick={() => onOpenProject(p.slug)}>
                      {t.ie.openProject}
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            <section className="ork-card">
              <h2>
                {t.ie.testimonials} ({t.testimonials.length})
              </h2>
              <ul className="ork-testimonials">
                {t.testimonials.map((item) => (
                  <li key={item.from}>
                    <strong>{item.from}:</strong> {item.text}
                  </li>
                ))}
              </ul>
            </section>
          </main>

          <aside className="ork-card ork-communities">
            <h2>
              {t.ie.communities} ({communities.length})
            </h2>
            <ul>
              {communities.map((c) => (
                <li key={c.name}>
                  <img src={`/assets/icons/${c.icon}.svg`} alt="" />
                  {c.name}
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </div>

      <p className="ie-status">{t.ie.status}</p>
    </div>
  );
}
