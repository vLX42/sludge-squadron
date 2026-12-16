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

// ---- the angry ones: detuned saws driven hard, then a speaker-like low pass. Whole cycles per loop, so the loop is seamless.
const saw = (cycles, N, i, at = 0) => ((cycles * i / N + at) % 1) * 2 - 1;
const drive = (n, gain, pole, source, env = () => 1) => { let lp = 0; return make(n, (i) => { lp += (Math.tanh(gain * source(i)) - lp) * pole(i); return lp * env(i); }); };
const AMP = 8192, power = (i) => saw(64, AMP, i) + 0.7 * saw(65, AMP, i, 0.4) + 0.9 * saw(96, AMP, i, 0.2) + 0.6 * saw(97, AMP, i, 0.7) + 0.6 * saw(128, AMP, i, 0.1);
const guitar = () => ({ data: crunch(drive(AMP + 1024, 3.2, () => 0.5, power, (i) => 0.82 + 0.18 * Math.exp(-i / 300))), loop: [1024, AMP] });
const chug = () => ({ data: crunch(drive(3400, 4.5, (i) => 0.1 + 0.5 * Math.exp(-i / 420), power, (i) => Math.exp(-i / 1100) * Math.min(1, (3400 - i) / 200))) });
const growl = () => ({ data: crunch(drive(AMP + 1024, 2.6, (i) => 0.3 + 0.35 * Math.exp(-i / 500), (i) => saw(64, AMP, i) + 0.8 * saw(65, AMP, i, 0.3) + 0.9 * Math.sign(saw(64, AMP, i, 0.5)), (i) => 0.8 + 0.2 * Math.exp(-i / 400))), loop: [1024, AMP] });
const blade = () => ({ data: crunch(drive(AMP + 512, 1.7, () => 0.62, (i) => saw(256, AMP, i) + 0.8 * saw(257, AMP, i, 0.35) + 0.5 * saw(512, AMP, i, 0.2) + 0.5 * Math.sign(saw(255, AMP, i, 0.6)))), loop: [512, AMP] });

// ---- drums, played on C-3 (16.6 kHz)
const D = 16574, tail = (i, n) => Math.min(1, (n - i) / 200);
const sweep = (n, hi, lo, fall, decay, click, gain = 1) => { let p = 0; return { data: crunch(make(n, (i) => { const t = i / D; p += (lo + (hi - lo) * Math.exp(-t / fall)) / D; return Math.tanh(gain * (Math.sin(TAU * p) * Math.exp(-t / decay) + click * rnd() * Math.exp(-t / 0.004))) * tail(i, n); }), 127) }; };
const noise = (n, decay, smooth, body = 0) => { let a = 0, b = 0; return { data: crunch(make(n, (i) => { const t = i / D, x = rnd(); a += (x - a) * smooth; const hp = x - b; b = x; return Math.tanh((body ? 1.7 : 1) * ((smooth < 1 ? a * 1.6 : hp) * Math.exp(-t / decay) + body * Math.sin(TAU * (185 * t + 3 * (1 - Math.exp(-t / 0.02)))) * Math.exp(-t / 0.07))) * tail(i, n); })) }; };

let riseLow = 0;
const MIN = [0, 3, 7, 12], MAJ = [0, 4, 7, 12], AH = [[700, 160, 0.9], [1150, 180, 0.6], [2700, 350, 0.22]];
/** base: the MIDI note you hear when C-2 is played. vol: default volume, 0 to 64. */
export const INSTRUMENTS = {
  guitar: { name: 'power chord', base: 36, vol: 40, ...guitar() },
  chug: { name: 'palm mute', base: 36, vol: 56, ...chug() },
  growl: { name: 'growl bass', base: 36, vol: 36, ...growl() },
  blade: { name: 'blade lead', base: 60, vol: 34, ...blade() },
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
  kick: { name: 'kick', vol: 50, ...sweep(4200, 260, 48, 0.024, 0.12, 0.9, 2.4) },
  snare: { name: 'snare', vol: 46, ...noise(4600, 0.11, 0.8, 1.3) },
  hat: { name: 'closed hat', vol: 24, ...noise(900, 0.016, 1) },
  open: { name: 'open hat', vol: 24, ...noise(3600, 0.09, 1) },
  crash: { name: 'crash', vol: 38, ...noise(16000, 0.34, 1) },
  rise: { name: 'noise riser', vol: 34, data: crunch(make(28000, (i) => { const t = i / 28000; riseLow += (rnd() - riseLow) * (0.08 + 0.9 * t * t); return riseLow * t ** 1.6 * Math.min(1, (28000 - i) / 300); })) },
  tom: { name: 'tom', vol: 48, ...sweep(4200, 230, 95, 0.05, 0.13, 0.25) },
};
