// Emberfall Tactics — tiny WebAudio synth: no audio files, no network.
// Every cue is an oscillator blip shaped by an envelope; M toggles mute.
let ctx = null;
export let muted = false;

export function toggleMute() {
  muted = !muted;
  return muted;
}

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slide = 0, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  select: () => tone(660, 0.08, 'triangle', 0.08),
  move: () => tone(330, 0.12, 'triangle', 0.06, 120),
  sword: () => { tone(1200, 0.14, 'sawtooth', 0.05, -800); tone(180, 0.16, 'square', 0.07, -60, 0.05); },
  arrow: () => tone(1500, 0.18, 'sine', 0.06, -900),
  fire: () => { tone(220, 0.35, 'sawtooth', 0.09, 320); tone(90, 0.4, 'triangle', 0.12, -30, 0.08); },
  heal: () => { tone(523, 0.22, 'sine', 0.09); tone(784, 0.3, 'sine', 0.09, 0, 0.12); },
  hurt: () => tone(160, 0.18, 'square', 0.09, -70),
  miss: () => tone(900, 0.12, 'sine', 0.05, -500),
  death: () => { tone(392, 0.3, 'triangle', 0.1, -160); tone(196, 0.5, 'triangle', 0.1, -60, 0.18); },
  turn: () => tone(440, 0.1, 'triangle', 0.06, 110),
  victory: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.11, 0, i * 0.14)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1, 0, i * 0.18)),
};
