/**
 * Local broadcast-style wicket sound synthesized via Web Audio API.
 * - Zero external audio assets or network calls
 * - Respects browser autoplay restrictions by unlocking AudioContext on user interaction
 */

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;

  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  return sharedAudioCtx;
}

export function unlockWicketAudio(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {
      // Ignore autoplay resume rejection when called without a gesture
    });
  }
}

export async function playWicketSound(): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;

  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }

  try {
    const now = ctx.currentTime;

    // 1. Short crisp stump-impact transient
    const impactOsc = ctx.createOscillator();
    const impactGain = ctx.createGain();
    impactOsc.type = 'triangle';
    impactOsc.frequency.setValueAtTime(220, now);
    impactOsc.frequency.exponentialRampToValueAtTime(65, now + 0.14);
    impactGain.gain.setValueAtTime(0.32, now);
    impactGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    impactOsc.connect(impactGain);
    impactGain.connect(ctx.destination);
    impactOsc.start(now);
    impactOsc.stop(now + 0.17);

    // 2. Broadcast two-tone chime
    const notes: ReadonlyArray<{ freq: number; start: number; dur: number }> = [
      { freq: 523.25, start: 0.08, dur: 0.16 }, // C5
      { freq: 783.99, start: 0.2, dur: 0.26 } // G5
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, now + note.start);
      gain.gain.setValueAtTime(0.001, now + note.start);
      gain.gain.linearRampToValueAtTime(0.22, now + note.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + note.start + note.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + note.start);
      osc.stop(now + note.start + note.dur + 0.02);
    }

    return true;
  } catch {
    return false;
  }
}
