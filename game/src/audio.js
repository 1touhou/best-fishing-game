// Synthesized WebAudio only: no audio files. Water lapping, a cast whoosh,
// the bite plip, reel clicks under tension, and a small catch chime.
let ctx = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startLakeBed();
}
export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; }
export const isMuted = () => muted;

function noiseBuffer(seconds) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}
function startLakeBed() {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(3);
  src.loop = true;
  const filt = ctx.createBiquadFilter();
  filt.type = 'lowpass'; filt.frequency.value = 420;
  const gain = ctx.createGain(); gain.gain.value = 0.035;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.018;
  lfo.connect(lfoGain); lfoGain.connect(gain.gain);
  src.connect(filt); filt.connect(gain); gain.connect(master);
  src.start(); lfo.start();
}
function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain); gain.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}
function splashNoise(dur, vol, freq) {
  if (!ctx) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(dur);
  const filt = ctx.createBiquadFilter();
  filt.type = 'bandpass'; filt.frequency.value = freq; filt.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  src.connect(filt); filt.connect(gain); gain.connect(master);
  src.start();
}
export const sfx = {
  cast() { splashNoise(0.35, 0.12, 1400); tone(660, 0.22, 'sine', 0.05, 220); },
  plip() { tone(880, 0.16, 'sine', 0.18, 320); splashNoise(0.18, 0.1, 900); },
  bite() { tone(1180, 0.12, 'triangle', 0.22); tone(1560, 0.18, 'triangle', 0.2, null, 0.09); splashNoise(0.25, 0.16, 1100); },
  reelClick(tension) { tone(1900 + tension * 900, 0.03, 'square', 0.035); },
  creak(tension) { tone(90 + tension * 70, 0.14, 'sawtooth', 0.05 + tension * 0.06, 70 + tension * 50); },
  snap() { splashNoise(0.2, 0.25, 2600); tone(1400, 0.3, 'sine', 0.14, 180); },
  caught(big) {
    splashNoise(0.5, 0.22, 700);
    const notes = big ? [523, 659, 784, 1046] : [523, 659, 784];
    notes.forEach((n, i) => tone(n, 0.34, 'triangle', 0.16, null, i * 0.1));
  },
  coin() { tone(1568, 0.1, 'square', 0.07); tone(2093, 0.22, 'square', 0.07, null, 0.07); },
  ui() { tone(740, 0.07, 'triangle', 0.09); },
};
