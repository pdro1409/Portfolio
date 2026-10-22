/**
 * O drive A: do PC. Ele é um só, visto de fora (o drive do gabinete) e de
 * dentro (o drive externo na área de trabalho).
 *
 * inserting: o disquete está entrando.
 * waiting: entrou com o PC desligado; é lido quando o sistema subir.
 * reading: o drive lê (LED e som); no fim, o projeto abre.
 * inserted: o disquete está dentro, parado.
 * ejecting: está saindo.
 */
export type DrivePhase = "inserting" | "waiting" | "reading" | "inserted" | "ejecting";

/** Duração das etapas com tempo; as outras esperam uma ação. */
export const DRIVE_STEP_MS: Partial<Record<DrivePhase, number>> = {
  inserting: 650,
  reading: 1100,
  ejecting: 500,
};

/** Etapa seguinte quando o tempo da atual acaba; null tira o disquete do drive. */
export function afterStep(phase: DrivePhase, isRunning: boolean): DrivePhase | null {
  switch (phase) {
    case "inserting":
      return isRunning ? "reading" : "waiting";
    case "reading":
      return "inserted";
    case "ejecting":
      return null;
    default:
      return phase;
  }
}

/** O disquete que esperava o PC ligar começa a ser lido. */
export function resume(phase: DrivePhase, isRunning: boolean): DrivePhase {
  return phase === "waiting" && isRunning ? "reading" : phase;
}

/** No meio de uma etapa o drive está ocupado; parado, aceita trocar o disquete. */
export function canInsert(phase: DrivePhase | null): boolean {
  return phase === null || phase === "inserted" || phase === "waiting";
}
