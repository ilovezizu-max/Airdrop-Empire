"use client";

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => null);
  }
  return audioCtx;
}

type SoundKind = "tap" | "claim" | "upgrade" | "success" | "error" | "switch";

export function triggerFeedback(kind: SoundKind, soundEnabled: boolean) {
  // 1. Telegram Haptic Feedback if running inside Telegram WebApp
  try {
    const tg = (
      window as unknown as {
        Telegram?: {
          WebApp?: {
            HapticFeedback?: {
              impactOccurred: (style: "light" | "medium" | "heavy") => void;
              notificationOccurred: (type: "error" | "success" | "warning") => void;
              selectionChanged: () => void;
            };
          };
        };
      }
    ).Telegram?.WebApp?.HapticFeedback;

    if (tg) {
      if (kind === "tap") tg.impactOccurred("light");
      else if (kind === "claim" || kind === "upgrade") tg.impactOccurred("heavy");
      else if (kind === "success") tg.notificationOccurred("success");
      else if (kind === "error") tg.notificationOccurred("error");
      else tg.selectionChanged();
    }
  } catch {
    // ignore outside telegram
  }

  // 2. Synthesized subtle obsidian-crystal Web Audio tones when enabled
  if (!soundEnabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const playNote = (
    freq: number,
    startOffset: number,
    duration: number,
    gainPeak: number,
    type: OscillatorType = "sine"
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + startOffset);
    gain.gain.setValueAtTime(0.0001, now + startOffset);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + startOffset + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + duration + 0.02);
  };

  if (kind === "tap") {
    playNote(540, 0, 0.08, 0.06, "triangle");
    playNote(810, 0.02, 0.07, 0.04, "sine");
  } else if (kind === "switch") {
    playNote(420, 0, 0.06, 0.035, "sine");
  } else if (kind === "claim" || kind === "success") {
    playNote(523.25, 0, 0.14, 0.07, "triangle");
    playNote(659.25, 0.07, 0.16, 0.07, "triangle");
    playNote(783.99, 0.14, 0.24, 0.08, "sine");
    playNote(1046.5, 0.21, 0.32, 0.06, "sine");
  } else if (kind === "upgrade") {
    playNote(392, 0, 0.12, 0.06, "triangle");
    playNote(587.33, 0.08, 0.16, 0.07, "triangle");
    playNote(880, 0.16, 0.28, 0.08, "sine");
  } else if (kind === "error") {
    playNote(240, 0, 0.14, 0.06, "sawtooth");
    playNote(185, 0.09, 0.18, 0.05, "sawtooth");
  }
}
