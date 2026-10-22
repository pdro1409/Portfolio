import { useState } from "react";
import { IconButton } from "../desktop/IconButton";
import type { UI } from "../ui";

export type Entry = {
  id: string;
  label: string;
  icon: string;
  isThumbnail?: boolean;
  onOpen: () => void;
};

export type Place = { id: string; label: string; icon: string };

type Props = {
  ui: UI;
  title: string;
  icon: string;
  entries: Entry[];
  /** O que dizer quando a pasta está vazia (Lixeira, unidade sem disco). */
  emptyText: string;
  places: Place[];
  onNavigate: (folder: string) => void;
  onUp?: () => void;
};

/** Windows Explorer: barra de endereço, painel de tarefas e os ícones. */
export function Explorer({ ui, title, icon, entries, emptyText, places, onNavigate, onUp }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const chosen = entries.find((e) => e.id === selected);

  return (
    <div className="explorer">
      <div className="explorer-bar">
        <button type="button" onClick={onUp} disabled={!onUp} aria-label={ui.up}>
          ↑ {ui.up}
        </button>
        <div className="explorer-address" aria-label={ui.address}>
          <img src={icon} alt="" />
          {title}
        </div>
      </div>

      <div className="explorer-main">
        <aside className="explorer-pane">
          <section className="pane-box">
            <h3>{ui.tasksTitle}</h3>
            <ul>
              <li>
                <button
                  type="button"
                  className="pane-link"
                  disabled={!chosen}
                  onClick={() => chosen?.onOpen()}
                >
                  <img src="/xp/icons/folder.png" alt="" />
                  {ui.tasksOpen}
                </button>
              </li>
            </ul>
          </section>
          <section className="pane-box">
            <h3>{ui.otherPlaces}</h3>
            <ul>
              {places.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    className="pane-link"
                    onClick={() => {
                      setSelected(null);
                      onNavigate(p.id);
                    }}
                  >
                    <img src={p.icon} alt="" />
                    {p.label}
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <section className="pane-box">
            <h3>{ui.details}</h3>
            <ul>
              <li>{chosen ? chosen.label : title}</li>
            </ul>
          </section>
        </aside>

        <div className="explorer-content" onClick={() => setSelected(null)}>
          {entries.length === 0 ? (
            <p className="explorer-empty">{emptyText}</p>
          ) : (
            <div className="explorer-grid">
              {entries.map((entry) => (
                <IconButton
                  key={entry.id}
                  label={entry.label}
                  icon={entry.icon}
                  isThumbnail={entry.isThumbnail}
                  isSelected={selected === entry.id}
                  onSelect={() => setSelected(entry.id)}
                  onOpen={entry.onOpen}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <p className="explorer-status">{ui.items(entries.length)}</p>
    </div>
  );
}
