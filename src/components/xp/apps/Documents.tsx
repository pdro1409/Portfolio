import { useState } from "react";
import { PROFILE, type Content, type Job, type Project } from "../../../data/content";
import type { UI } from "../ui";
import { floppyIcon } from "./floppy";

/** Título de seção no Bloco de notas, sublinhado com traços. */
const heading = (title: string) => [title, "-".repeat(title.length)];

/** Sobre mim.txt: o "sobre" do portfólio em seções, do jeito do Bloco de notas. */
export function readmeText(content: Content, ui: UI): string {
  const { hero, about, experience, stack } = content;
  const n = ui.notes;
  const current = experience.items[0];

  return [
    ...heading(n.about),
    hero.statement,
    "",
    hero.intro,
    "",
    ...heading(n.work),
    ...about.body.flatMap((p) => [p, ""]),
    ...heading(n.now),
    `${current.role}, ${current.company} (${current.period})`,
    current.story[0],
    "",
    ...heading(n.education),
    `${about.education.degree}`,
    `${about.education.school} (${about.education.period})`,
    "",
    ...heading(n.languages),
    ...about.languages.items.map((l) => `- ${l.name}: ${l.level}`),
    "",
    ...heading(n.stack),
    stack.primary.map((t) => t.name).join(", "),
    "",
    ...heading(n.contact),
    `E-mail:   ${PROFILE.email}`,
    `LinkedIn: ${PROFILE.linkedin}`,
    `GitHub:   ${PROFILE.github}`,
  ].join("\n");
}

export function jobText(job: Job, ui: UI): string {
  return [
    job.company.toUpperCase(),
    "=".repeat(job.company.length),
    "",
    ...heading(ui.notes.role),
    `${job.role} (${job.period})`,
    "",
    ...heading(ui.notes.did),
    ...job.story.flatMap((p) => [p, ""]),
    ...heading(ui.notes.stack),
    job.stack.join(", "),
  ].join("\n");
}

type NotepadProps = { text: string; menu: readonly string[] };

export function Notepad({ text, menu }: NotepadProps) {
  return (
    <div className="notepad">
      <div className="notepad-menu" aria-hidden="true">
        {menu.map((m) => (
          <span key={m}>{m}</span>
        ))}
      </div>
      <pre className="notepad-text">{text}</pre>
    </div>
  );
}

type ProjectProps = { project: Project; content: Content; ui: UI };

/** Ícone da tecnologia, quando a stack do portfólio tiver um para ela. */
function techIcons(content: Content): Map<string, string> {
  const all = [...content.stack.primary, ...content.stack.secondary];
  return new Map(all.filter((t) => t.icon).map((t) => [t.name, `/assets/icons/${t.icon}.svg`]));
}

/**
 * A imagem do projeto e, quando houver, as outras telas: clicar numa
 * miniatura troca a imagem grande, como no visualizador de imagens do XP.
 */
function ProjectShots({ project, ui }: { project: Project; ui: UI }) {
  const [shown, setShown] = useState(0);
  const shots = [
    { src: project.image, alt: project.imageAlt, caption: ui.project.overview },
    ...(project.gallery?.shots ?? []),
  ];
  const current = shots[shown] ?? shots[0];

  return (
    <figure className="proj-shots">
      <img className="proj-shot" src={current.src} alt={current.alt} width={1280} height={800} loading="lazy" />
      {shots.length > 1 && (
        <>
          <ul className="proj-thumbs" aria-label={ui.project.screens}>
            {shots.map((shot, i) => (
              <li key={shot.src}>
                <button type="button" aria-pressed={i === shown} onClick={() => setShown(i)}>
                  <img src={shot.src} alt="" loading="lazy" />
                  <span>{shot.caption}</span>
                </button>
              </li>
            ))}
          </ul>
          {project.gallery && <figcaption>{project.gallery.note}</figcaption>}
        </>
      )}
    </figure>
  );
}

export function ProjectDoc({ project, content, ui }: ProjectProps) {
  const t = ui.project;
  const icons = techIcons(content);
  const name = project.shortTitle ?? project.title;

  return (
    <article className="proj">
      <header className="proj-head">
        <img className="proj-floppy" src={floppyIcon(project.accent, name)} alt="" />
        <div>
          <h2>{project.title}</h2>
          <p>{project.context}</p>
        </div>
        <ul className="proj-badges">
          {project.live && <li data-kind="live">{t.live}</li>}
          <li data-kind={project.repo ? "open" : "closed"}>
            {project.repo ? t.openSource : t.closedSource}
          </li>
        </ul>
      </header>

      <ProjectShots key={project.slug} project={project} ui={ui} />

      <div className="proj-body">
        <div className="proj-story">
          {project.story.map((p) => (
            <p key={p}>{p}</p>
          ))}
          {project.closedSource && <p className="proj-note">{project.closedSource}</p>}
        </div>

        <aside className="proj-card" aria-label={t.details}>
          <h3>{t.details}</h3>
          <dl>
            <dt>{t.where}</dt>
            <dd>{project.context}</dd>
            <dt>{t.stack}</dt>
            <dd>
              <ul className="proj-stack">
                {project.stack.map((s) => (
                  <li key={s}>
                    {icons.has(s) && <img src={icons.get(s)} alt="" />}
                    {s}
                  </li>
                ))}
              </ul>
            </dd>
            <dt>{t.links}</dt>
            <dd className="proj-links">
              {project.live && (
                <a className="xp-btn" data-primary="true" href={project.live} target="_blank" rel="noopener noreferrer">
                  {content.projects.live}
                </a>
              )}
              {project.repo && (
                <a className="xp-btn" href={project.repo} target="_blank" rel="noopener noreferrer">
                  {content.projects.code}
                </a>
              )}
            </dd>
          </dl>
        </aside>
      </div>
    </article>
  );
}
