// Generates the focus timer's sounds as small mono WAV files in assets/sounds/:
// two end-of-session cues (a soft chime and a bell), three seamless ambience loops (rain,
// waves, brown noise) and one music loop (calm keys). Everything is synthesised here, so there
// are no licences to track.
// Run: npm run sounds
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'sounds');
mkdirSync(out, { recursive: true });
const RATE = 22050;

function wav(samples) {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), i * 2));
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

let seed = 42;
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

/** A struck tone: partials with exponential decay and a soft attack. */
function strike(seconds, partials) {
  const n = Math.floor(seconds * RATE);
  return Array.from({ length: n }, (_, i) => {
    const t = i / RATE;
    const attack = Math.min(1, t / 0.008);
    return attack * partials.reduce((sum, [freq, amp, decay]) => sum + amp * Math.sin(2 * Math.PI * freq * t) * Math.exp(-t / decay), 0);
  });
}

/** Crossfades a loop's end into its start so it repeats without a click. */
function seamless(samples, fadeSeconds = 0.5) {
  const fade = Math.floor(fadeSeconds * RATE);
  const body = samples.slice(0, samples.length - fade);
  for (let i = 0; i < fade; i++) {
    const w = i / fade;
    body[i] = body[i] * w + samples[samples.length - fade + i] * (1 - w);
  }
  return body;
}

function normalise(samples, peak = 0.5) {
  const max = samples.reduce((m, s) => Math.max(m, Math.abs(s)), 0) || 1;
  return samples.map((s) => (s / max) * peak);
}

// Cues
const chime = [...strike(1.6, [[880, 0.5, 0.5], [1320, 0.25, 0.35], [1760, 0.12, 0.25]]), ...strike(1.8, [[1174.7, 0.45, 0.55], [1760, 0.2, 0.35]])];
writeFileSync(join(out, 'chime.wav'), wav(normalise(chime, 0.6)));
const bell = strike(3, [[523.25, 0.6, 1.2], [1046.5, 0.3, 0.8], [1567.98, 0.18, 0.5], [2637, 0.08, 0.25]]);
writeFileSync(join(out, 'bell.wav'), wav(normalise(bell, 0.6)));

// Ambience (8-second loops)
const N = 8 * RATE;
// Brown noise: integrated white noise, gently leaky so it stays centred.
let last = 0;
const brown = Array.from({ length: N }, () => (last = (last + 0.02 * random()) * 0.998));
writeFileSync(join(out, 'brown.wav'), wav(normalise(seamless(brown), 0.35)));
// Rain: high-passed noise with tiny random drops on top.
let prev = 0;
const rain = Array.from({ length: N }, () => {
  const white = random();
  const high = white - prev;
  prev = white;
  const drop = (random() + 1) / 2 < 0.0009 ? random() * 1.5 : 0;
  return high * 0.35 + drop;
});
writeFileSync(join(out, 'rain.wav'), wav(normalise(seamless(rain), 0.3)));
// Waves: brown noise swelling and fading on a slow 8-second cycle (two swells per loop).
let low = 0;
const waves = Array.from({ length: N }, (_, i) => {
  low = (low + 0.03 * random()) * 0.996;
  const swell = 0.35 + 0.65 * Math.pow(Math.sin((Math.PI * 2 * i) / (N / 2)) * 0.5 + 0.5, 2);
  return low * swell;
});
writeFileSync(join(out, 'waves.wav'), wav(normalise(seamless(waves), 0.4)));

// Music: calm keys. Four slow chords (Cmaj7, Am7, Fmaj7, G6), three seconds each, played as a
// soft electric piano, with a quiet arpeggio on top. 12 seconds, seamless.
const midi = (note) => 440 * Math.pow(2, (note - 69) / 12);
const CHORD = 3;
const LOOP = 4 * CHORD;
const keys = new Array(LOOP * RATE).fill(0);
const addNote = (startSeconds, note, amp, decay, length = 2.8) => {
  const f = midi(note);
  const start = Math.floor(startSeconds * RATE);
  const n = Math.floor(length * RATE);
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const env = Math.min(1, t / 0.02) * Math.exp(-t / decay) * Math.min(1, (length - t) / 0.3);
    const tone = Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(4 * Math.PI * f * t) + 0.08 * Math.sin(6 * Math.PI * f * t);
    keys[(start + i) % keys.length] += amp * env * tone;  // wraps, so the last chord rings into the first
  }
};
const chords = [[48, 55, 59, 64], [45, 52, 55, 60], [41, 48, 52, 57], [43, 50, 52, 59]];
chords.forEach((chord, c) => {
  chord.forEach((note) => addNote(c * CHORD, note, 0.22, 1.6));
  // Arpeggio: the chord's upper notes an octave up, one every half second, softly.
  [chord[1], chord[2], chord[3], chord[2], chord[3], chord[1]].forEach((note, k) => addNote(c * CHORD + 0.5 * k, note + 12, 0.07, 0.6, 1.2));
});
writeFileSync(join(out, 'keys.wav'), wav(normalise(keys, 0.45)));
console.log('sounds written to', out);
