// Sounds synthesised on the fly, so the game ships no audio files.

let context = null;
let muted = false;

export function unlockAudio() {
  context ??= new (window.AudioContext ?? window.webkitAudioContext)();
  context.resume();
}

export const toggleMute = () => (muted = !muted);

function tone(frequency, length, type = 'square', volume = 0.05, slide = 0, delay = 0) {
  const start = context.currentTime + delay;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (slide) oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, frequency + slide), start + length);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + length);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + length);
}

function noise(length, volume, cutoff) {
  const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * length), context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const gain = context.createGain();
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(context.destination);
  source.start();
}

const SOUNDS = {
  chop: () => noise(0.09, 0.18, 900),
  swing: () => noise(0.08, 0.07, 2400),
  shot: () => { noise(0.2, 0.22, 1800); tone(150, 0.12, 'square', 0.05, -100); },
  bow: () => tone(520, 0.12, 'triangle', 0.07, -300),
  hurt: () => tone(180, 0.18, 'sawtooth', 0.08, -90),
  death: () => tone(220, 0.9, 'sawtooth', 0.1, -180),
  build: () => { tone(220, 0.07, 'square', 0.05); tone(330, 0.09, 'square', 0.05, 0, 0.08); },
  craft: () => { tone(520, 0.08, 'triangle', 0.08); tone(780, 0.12, 'triangle', 0.08, 0, 0.07); },
  eat: () => tone(300, 0.1, 'triangle', 0.07, 120),
  splash: () => noise(0.25, 0.12, 700),
  crash: () => noise(0.4, 0.28, 500),
  horn: () => { tone(110, 1.2, 'sawtooth', 0.1, -15); tone(165, 1.2, 'sawtooth', 0.07, -20, 0.1); },
  tier: () => [440, 554, 659, 880].forEach((f, i) => tone(f, 0.22, 'triangle', 0.08, 0, i * 0.11)),
};

export function playSounds(queue) {
  if (context && !muted) for (const name of new Set(queue)) SOUNDS[name]?.();
  queue.length = 0;
}
