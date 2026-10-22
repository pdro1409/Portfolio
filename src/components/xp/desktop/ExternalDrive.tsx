import type { RefObject } from "react";
import type { DriveDisk } from "./useFloppyDrive";

type Props = {
  driveRef: RefObject<HTMLDivElement | null>;
  disk: DriveDisk | null;
  /** Destaque enquanto um disquete é arrastado por cima. */
  isTarget: boolean;
  labels: { name: string; empty: string; eject: string; open: string };
  onOpen: () => void;
  onEject: () => void;
  onMenu: (x: number, y: number) => void;
};

/**
 * Drive de disquete externo na mesa. O disquete desce pela abertura
 * (a camada de cima corta o que já entrou) e o LED pisca enquanto lê.
 */
export function ExternalDrive({ driveRef, disk, isTarget, labels, onOpen, onEject, onMenu }: Props) {
  const isBusy = disk?.phase === "inserting" || disk?.phase === "reading";

  return (
    <div
      className="xdrive"
      ref={driveRef}
      data-target={isTarget}
      data-phase={disk?.phase ?? "empty"}
      onContextMenu={(e) => {
        e.preventDefault();
        onMenu(e.clientX, e.clientY);
      }}
    >
      <div className="xdrive-mouth" aria-hidden="true">
        {disk && <img className="xdrive-disk" src={disk.icon} alt="" />}
      </div>
      <div className="xdrive-body">
        <span className="xdrive-slot" aria-hidden="true" />
        <div className="xdrive-face">
          <span className="xdrive-led" data-busy={isBusy} aria-hidden="true" />
          <button
            type="button"
            className="xdrive-label"
            onDoubleClick={onOpen}
            onKeyDown={(e) => {
              if (e.key === "Enter") onOpen();
            }}
            title={labels.open}
          >
            <strong>{labels.name}</strong>
            <span>{disk ? disk.title : labels.empty}</span>
          </button>
          <button
            type="button"
            className="xdrive-eject"
            onClick={onEject}
            disabled={!disk || disk.phase !== "inserted"}
            aria-label={labels.eject}
            title={labels.eject}
          >
            ⏏
          </button>
        </div>
      </div>
    </div>
  );
}
