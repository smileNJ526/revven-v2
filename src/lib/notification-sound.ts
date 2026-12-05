// Notification sound - uses AudioContext unlocked on first user gesture

let audioCtx: AudioContext | null = null;
let unlocked = false;

function getCtx(): AudioContext {
  if (!audioCtx) {
    audioCtx = new AudioContext();
  }
  return audioCtx;
}

// Unlock on first user gesture
if (typeof window !== "undefined") {
  const unlock = () => {
    const ctx = getCtx();
    if (ctx.state === "suspended") {
      ctx.resume().then(() => { unlocked = true; });
    } else {
      unlocked = true;
    }
    // Create and play a silent buffer to fully unlock
    const buf = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start(0);

    ["click", "touchstart", "keydown"].forEach(e =>
      document.removeEventListener(e, unlock)
    );
  };
  ["click", "touchstart", "keydown"].forEach(e =>
    document.addEventListener(e, unlock, { passive: true })
  );
}

export function playNotificationSound() {
  const ctx = getCtx();
  if (ctx.state === "suspended") {
    ctx.resume();
  }

  const now = ctx.currentTime;

  const playNote = (freq: number, start: number, dur: number, vol: number, type: OscillatorType) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + start);
    gain.gain.setValueAtTime(vol, now + start);
    gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
    osc.start(now + start);
    osc.stop(now + start + dur);
  };

  playNote(587.33, 0, 0.15, 0.2, "triangle");     // D5
  playNote(783.99, 0.1, 0.2, 0.18, "triangle");    // G5
  playNote(1174.66, 0.2, 0.2, 0.12, "sine");       // D6
}
