/**
 * Som do drive lendo o disquete, sintetizado na hora: o motor girando e os
 * estalos do cabeçote. Precisa de um gesto do usuário (soltar o disquete é
 * um); sem áudio disponível, segue em silêncio.
 */

/** Quanto tempo o "drive" fica lendo antes de abrir o projeto. */
export const FLOPPY_READ_MS = 1100;

const MOTOR_HZ = 58;
const SEEK_CLICKS = [0.05, 0.22, 0.3, 0.52, 0.6, 0.78];

function click(ctx: AudioContext, out: AudioNode, at: number): void {
  const length = Math.floor(ctx.sampleRate * 0.012);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(out);
  source.start(at);
}

export function playFloppy(): void {
  const Ctx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;

  try {
    const ctx = new Ctx();
    const out = ctx.createGain();
    out.gain.value = 0.18;
    out.connect(ctx.destination);
    const start = ctx.currentTime + 0.02;
    const seconds = FLOPPY_READ_MS / 1000;

    const motor = ctx.createOscillator();
    const motorGain = ctx.createGain();
    motor.type = "sawtooth";
    motor.frequency.value = MOTOR_HZ;
    motorGain.gain.setValueAtTime(0, start);
    motorGain.gain.linearRampToValueAtTime(0.35, start + 0.08);
    motorGain.gain.setValueAtTime(0.35, start + seconds - 0.15);
    motorGain.gain.linearRampToValueAtTime(0, start + seconds);
    motor.connect(motorGain).connect(out);
    motor.start(start);
    motor.stop(start + seconds + 0.05);

    SEEK_CLICKS.forEach((offset) => click(ctx, out, start + offset));
    window.setTimeout(() => void ctx.close(), FLOPPY_READ_MS + 300);
  } catch {
    // Sem som não é erro: o projeto abre do mesmo jeito.
  }
}
