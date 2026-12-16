// The sample disk. Chip waves come from two CC0 tunes (see cc0/CREDITS.md); everything else is synthesised here
// and crunched to 8 bits at Amiga sample rates, the way synths were sampled back then.
import { readFileSync } from 'node:fs';

const TAU = Math.PI * 2;
let seed = 1987; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x3fffffff - 1; };
/** To signed 8 bit, peak at `peak`. */
const crunch = (a, peak = 124) => { const m = a.reduce((x, v) => Math.max(x, Math.abs(v)), 1e-9); return Int8Array.from(a, (v) => Math.round(v / m * peak)); };
const make = (n, f) => Array.from({ length: n }, (_, i) => f(i));
/** Cycles per sample of a MIDI note in a sample whose C-2 sounds as `base`. A 32 byte loop on C-2 is middle C (60). */
const freq = (midi) => 2 ** ((midi - 60) / 12) / 32;
const chip = (name, n) => { const b = readFileSync(new URL(`./cc0/${name}.raw`, import.meta.url)), s = new Int8Array(b.buffer, b.byteOffset, b.length); return make(n, (i) => { let v = 0; for (let k = 0; k < 8; k++) v += s[Math.floor((i + k / 8) / n * s.length)]; return v / 8; }); };
const centre = (w) => { const m = w.reduce((a, b) => a + b) / w.length; return w.map((v) => v - m); };

// ---- chip voices
/** Two copies of one wave a hair apart, so the note shimmers. */
const fat = (wave, cycles = 256) => { const w = centre(wave), L = w.length, N = cycles * L; return { data: crunch(make(N, (i) => w[i % L] + 0.8 * w[Math.floor((i * (cycles + 1) / cycles + L / 3) % L)])), loop: [0, N] }; };
const pluck = (wave, cycles, floor) => { const w = centre(wave), L = w.length, n = cycles * L; return { data: crunch(make(n + L, (i) => w[i % L] * Math.max(floor, Math.exp(-i / n * 3)))), loop: [n, L] }; };

// ---- sampled synth voices
/** A whole chord in one sample: the Amiga trick for getting big pads out of four channels. Every partial fits the loop exactly. */
function pad(steps, { base = 48, N = 8192, attack = 4096, tone = 6, formant } = {}) {
  const parts = [];
  for (const s of steps) for (const cents of [-9, 0, 8]) for (let h = 1; h <= 24; h++) {
    const f = freq(base + s + cents / 100) * h; if (f > 0.42) break;
    const hz = f * 8287 * 1.6; const a = formant ? (0.15 / h + formant.reduce((m, [c, w, g]) => m + g * Math.exp(-(((hz - c) / w) ** 2)), 0)) / Math.sqrt(h) : 1 / h * Math.exp(-h / tone);
    parts.push([Math.round(f * N) / N, a, rnd() * 3]);
  }
  return { data: crunch(make(N + attack, (i) => Math.min(1, 0.12 + i / attack) * parts.reduce((v, [f, a, p]) => v + a * Math.sin(TAU * ((f * i) % 1) + p), 0))), loop: [attack, N] };
}
const fmBass = () => { const L = 128, n = L * 26; return { data: crunch(make(n + L, (i) => { const p = TAU * i / L, e = Math.exp(-Math.min(i, n) / 700), k = Math.exp(-i / 90); return (0.62 + 0.38 * e) * Math.sin(p + (0.9 + 3.4 * e) * Math.sin(p)) + 0.25 * Math.sin(p * 2 + 1.5 * e * Math.sin(p * 3)) + 0.2 * k * Math.sin(p * 7); })), loop: [n, L] }; };
const bell = () => { const L = 16, n = 9600; return { data: crunch(make(n, (i) => { const p = TAU * i / L, e = Math.exp(-i / 2600); return Math.exp(-i / 3000) * Math.min(1, (n - i) / 600) * Math.sin(p + 1.6 * e * Math.sin(p * 3.5)) + 0.3 * Math.exp(-i / 5000) * Math.min(1, (n - i) / 600) * Math.sin(p / 2); })) }; };
const hit = () => ({ data: crunch(make(9000, (i) => { let v = 0; for (const s of [-12, 0, 7, 12, 19, 24]) for (const c of [-0.1, 0.09]) { const ph = (freq(48 + s + c) * i + s * 0.13 + c) % 1; v += (ph + 1) % 1 * 2 - 1; } return (v + rnd() * 5 * Math.exp(-i / 250)) * Math.exp(-i / 2100) * Math.min(1, (9000 - i) / 500); })) });

// ---- drums, played on C-3 (16.6 kHz)
const D = 16574, tail = (i, n) => Math.min(1, (n - i) / 200);
const sweep = (n, hi, lo, fall, decay, click) => { let p = 0; return { data: crunch(make(n, (i) => { const t = i / D; p += (lo + (hi - lo) * Math.exp(-t / fall)) / D; return Math.sin(TAU * p) * Math.exp(-t / decay) * tail(i, n) + click * rnd() * Math.exp(-t / 0.004); }), 127) }; };
const noise = (n, decay, smooth, body = 0) => { let a = 0, b = 0; return { data: crunch(make(n, (i) => { const t = i / D, x = rnd(); a += (x - a) * smooth; const hp = x - b; b = x; return ((smooth < 1 ? a * 1.6 : hp) * Math.exp(-t / decay) + body * Math.sin(TAU * (185 * t + 3 * (1 - Math.exp(-t / 0.02)))) * Math.exp(-t / 0.07)) * tail(i, n); })) }; };

let riseLow = 0;
const MIN = [0, 3, 7, 12], MAJ = [0, 4, 7, 12], AH = [[700, 160, 0.9], [1150, 180, 0.6], [2700, 350, 0.22]];
/** base: the MIDI note you hear when C-2 is played. vol: default volume, 0 to 64. */
export const INSTRUMENTS = {
  bass: { name: 'fm bass', base: 36, vol: 48, ...fmBass() },
  dub: { name: 'cloud dub', base: 48, vol: 46, ...pluck(chip('cloud-dub', 64), 40, 0.45) },
  buzz: { name: 'cloud buzz lead', base: 60, vol: 40, ...fat(chip('cloud-buzz', 32)) },
  reed: { name: 'street wav1 lead', base: 60, vol: 40, ...fat(chip('street-wav1', 32)) },
  soft: { name: 'cloud melody', base: 60, vol: 44, ...fat(chip('cloud-melody', 32)) },
  square: { name: 'street square', base: 60, vol: 30, ...pluck(chip('street-square', 32), 90, 0.3) },
  tri: { name: 'street triangle', base: 60, vol: 40, ...pluck(chip('street-triangle', 32), 120, 0.25) },
  strMin: { name: 'strings minor', base: 48, vol: 42, ...pad(MIN) },
  strMaj: { name: 'strings major', base: 48, vol: 42, ...pad(MAJ) },
  ahMin: { name: 'choir minor', base: 48, vol: 48, ...pad(MIN, { formant: AH }) },
  ahMaj: { name: 'choir major', base: 48, vol: 48, ...pad(MAJ, { formant: AH }) },
  bell: { name: 'fm bell', base: 72, vol: 44, ...bell() },
  hit: { name: 'orchestra hit', base: 48, vol: 50, ...hit() },
  kick: { name: 'kick', vol: 64, ...sweep(4600, 210, 46, 0.028, 0.13, 0.5) },
  snare: { name: 'snare', vol: 60, ...noise(4800, 0.085, 0.75, 1.1) },
  hat: { name: 'closed hat', vol: 24, ...noise(900, 0.016, 1) },
  open: { name: 'open hat', vol: 24, ...noise(3600, 0.09, 1) },
  crash: { name: 'crash', vol: 38, ...noise(16000, 0.34, 1) },
  rise: { name: 'noise riser', vol: 34, data: crunch(make(28000, (i) => { const t = i / 28000; riseLow += (rnd() - riseLow) * (0.08 + 0.9 * t * t); return riseLow * t ** 1.6 * Math.min(1, (28000 - i) / 300); })) },
  tom: { name: 'tom', vol: 56, ...sweep(4200, 230, 95, 0.05, 0.13, 0.25) },
};
