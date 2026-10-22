import { PROFILE, type Content } from "../../../data/content";
import type { UI } from "../ui";

type Props = { content: Content; ui: UI; onClose: () => void };

/**
 * Propriedades do sistema, aba Geral: o "registrado para" é você e a ficha
 * do computador é o seu cargo e a sua stack.
 */
export function SystemProperties({ content, ui, onClose }: Props) {
  const current = content.experience.items[0];
  const stack = content.stack.primary
    .slice(0, 4)
    .map((t) => t.name)
    .join(", ");

  return (
    <div className="sysprops">
      <div className="sysprops-tabs">
        <span>{ui.system.tab}</span>
      </div>
      <div className="sysprops-body">
        <div className="sysprops-art">
          <img src="/xp/icons/windows-flag.svg" alt="" />
          <img className="sysprops-photo" src="/assets/me.jpg" alt={content.hero.photoAlt} />
        </div>
        <dl>
          <dt>{ui.system.os}</dt>
          {ui.system.osValue.map((line) => (
            <dd key={line}>{line}</dd>
          ))}
          <dt>{ui.system.registered}</dt>
          <dd>{PROFILE.name}</dd>
          <dd>{ui.system.location}</dd>
          <dt>{ui.system.computer}</dt>
          <dd>
            {current.role}, {current.company}
          </dd>
          <dd>{stack}</dd>
          <dt>{ui.system.career}</dt>
          {content.experience.items.map((job) => (
            <dd key={job.company}>
              {job.company} ({job.period})
            </dd>
          ))}
          <dt>{ui.system.education}</dt>
          <dd>{content.about.education.degree}</dd>
        </dl>
      </div>
      <div className="sysprops-foot">
        <button type="button" className="xp-btn" onClick={onClose}>
          {ui.system.ok}
        </button>
      </div>
    </div>
  );
}
