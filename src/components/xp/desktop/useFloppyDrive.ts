import { useCallback, useEffect, useRef, useState } from "react";
import type { Content } from "../../../data/content";
import { afterStep, canInsert, DRIVE_STEP_MS, resume, type DrivePhase } from "../../../lib/desktop/drive";
import { floppyIcon } from "../apps/floppy";
import { playFloppy } from "./sounds";

export type DriveDisk = { slug: string; title: string; icon: string; phase: DrivePhase };

export type FloppyDrive = {
  disk: DriveDisk | null;
  insert: (slug: string) => void;
  eject: () => void;
  /** O desktop registra aqui como abrir o projeto quando a leitura termina. */
  readerRef: { current: ((slug: string) => void) | null };
};

/**
 * O drive A: vive na raiz do XP para ser o mesmo de fora (gabinete) e de
 * dentro (drive externo na mesa). isRunning: o XP está na área de trabalho.
 */
export function useFloppyDrive(content: Content, isRunning: boolean): FloppyDrive {
  const [disk, setDisk] = useState<DriveDisk | null>(null);
  const readerRef = useRef<((slug: string) => void) | null>(null);

  // Cada etapa com tempo passa para a seguinte; a leitura toca o som e abre o projeto.
  useEffect(() => {
    if (!disk) return undefined;
    const ms = DRIVE_STEP_MS[disk.phase];
    if (ms === undefined) return undefined;
    const id = window.setTimeout(() => {
      const next = afterStep(disk.phase, isRunning);
      if (next === "reading") playFloppy();
      if (disk.phase === "reading") readerRef.current?.(disk.slug);
      setDisk(next ? { ...disk, phase: next } : null);
    }, ms);
    return () => window.clearTimeout(id);
  }, [disk, isRunning]);

  // O disquete colocado com o PC desligado é lido quando o sistema sobe.
  useEffect(() => {
    if (!disk || resume(disk.phase, isRunning) === disk.phase) return;
    playFloppy();
    setDisk({ ...disk, phase: "reading" });
  }, [disk, isRunning]);

  const insert = useCallback(
    (slug: string) => {
      const project = content.projects.items.find((p) => p.slug === slug);
      if (!project) return;
      const title = project.shortTitle ?? project.title;
      setDisk((current) =>
        canInsert(current?.phase ?? null)
          ? { slug, title, icon: floppyIcon(project.accent, title), phase: "inserting" }
          : current,
      );
    },
    [content],
  );

  const eject = useCallback(
    () => setDisk((d) => (d && canInsert(d.phase) ? { ...d, phase: "ejecting" } : d)),
    [],
  );

  return { disk, insert, eject, readerRef };
}
