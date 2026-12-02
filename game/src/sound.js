// Verdant Vale — synthesized WebAudio sounds, no audio files. Every effect is
// a few oscillators/noise bursts; the game stays fully offline.

let ctx = null;
let muted = false;

export function setMuted(v) {
  muted = v;
}

export function isMuted() {
  return muted;
}

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
  if (muted) return;
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol = 0.12, freq = 1200, delay = 0) {
  if (muted) return;
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const len = Math.max(1, Math.floor(a.sampleRate * dur));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource();
  src.buffer = buf;
  const filter = a.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const gain = a.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter).connect(gain).connect(a.destination);
  src.start(t0);
}

export const sfx = {
  till() { noise(0.12, 0.14, 500); tone(140, 0.1, 'triangle', 0.1, 90); },
  plant() { tone(420, 0.09, 'sine', 0.14, 640); },
  water() { noise(0.4, 0.1, 1800); noise(0.3, 0.07, 2400, 0.08); },
  refill() { tone(300, 0.18, 'sine', 0.12, 520); noise(0.25, 0.08, 1500, 0.05); },
  harvest() { tone(660, 0.1, 'triangle', 0.15); tone(880, 0.14, 'triangle', 0.13, null, 0.07); },
  coin() { tone(990, 0.07, 'square', 0.07); tone(1320, 0.12, 'square', 0.06, null, 0.05); },
  buy() { tone(740, 0.08, 'triangle', 0.12); tone(520, 0.1, 'triangle', 0.1, null, 0.06); },
  denied() { tone(180, 0.16, 'sawtooth', 0.07, 140); },
  pop() { tone(520, 0.06, 'sine', 0.1, 700); },
  fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.13, null, i * 0.09));
  },
};
