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

// ---- the rave rack: a 303, a hoover, a sampled chord stab, a sub and an alarm
const sw = (x) => (x - Math.floor(x)) * 2 - 1;
/** Acid bass: a saw through a ringing low pass that snaps shut. Made at four times the rate so the filter can open wide. The last cycle loops. */
const acid = (open, decay, damp, gain) => {
  const L = 64, O = 4, n = L * 64, fs = 8287 * O, out = []; let low = 0, band = 0;
  for (let i = 0; i < (n + L) * O; i++) {
    const t = Math.min(i, (n - 6 * L) * O) / fs, cut = 170 + (open - 170) * Math.exp(-t / decay), f = 2 * Math.sin(Math.PI * cut / fs);
    low += f * band; band += f * (sw(i / (L * O)) - low - damp * band);
    if (i % O === O - 1) out.push(Math.tanh(gain * low) * (0.72 + 0.28 * Math.exp(-t / 0.06)));
  }
  return { data: crunch(out), loop: [n, L] };
};
/** Hoover: saws in three octaves pulled apart, sliding up into the note. */
const hoover = () => {
  const N = 8192, A = 2400, at = []; let x = 0;
  for (let j = A - 1; j >= 0; j--) { x -= 0.5 + 0.5 * (1 - (1 - j / A) ** 3); at[j] = x; }
  const src = (p) => { const c = p / N; return sw(c * 256) + 0.9 * sw(c * 257 + 0.3) + 0.9 * sw(c * 255 + 0.6) + 0.8 * sw(c * 128 + 0.2) + 0.7 * sw(c * 129 + 0.5) + 0.5 * Math.sign(sw(c * 512 + 0.1)) + 0.4 * sw(c * 64 + 0.7); };
  return { data: crunch(drive(A + N, 1.5, () => 0.55, (i) => src(i < A ? at[i] : i - A), (i) => Math.min(1, 0.3 + i / 500))), loop: [A, N] };
};
/** A whole chord sampled once and played up and down the keys, which is where the rave stab gets its sound. */
const stab = (steps) => { const n = 5600; return { data: crunch(drive(n, 2.6, (i) => 0.22 + 0.6 * Math.exp(-i / 800), (i) => { let v = 0; for (const st of steps) for (const c of [-0.14, 0.11]) v += sw(freq(48 + st + c) * i + st * 0.17 + c); return v / 3; }, (i) => Math.exp(-i / 1900) * Math.min(1, (n - i) / 300))) }; };
const sub = () => { const L = 128, n = L * 6; return { data: crunch(make(n + L, (i) => { const p = TAU * i / L, e = Math.exp(-Math.min(i, n) / 260); return Math.tanh(1.7 * (Math.sin(p) + 0.3 * e * Math.sin(2 * p) + 0.5 * Math.exp(-i / 50) * Math.sin(p * 5))); })), loop: [n, L] }; };
const siren = () => { const n = 9000; let p = 0; return { data: crunch(make(n, (i) => { const t = i / 8287, u = (t * 1.9) % 1; p += (430 + 620 * u * u) / 8287; return Math.tanh(2.2 * Math.sin(TAU * p)) * Math.min(1, i / 200, (n - i) / 900); })) }; };

/**
 * Hero lead: a pulse wave whose width breathes, a second one a hair sharp for width, and a quiet octave below for body.
 * It is added up from harmonics that fit under half the sample rate, so it stays clean played high, where a drawn
 * sawtooth of 32 steps turns gritty. The first tenth of a second is brighter, which gives each note a pick.
 */
const hero = () => {
  const N = 8192, A = 1024, width = (i) => 0.29 + 0.16 * Math.sin(TAU * i / N);
  const pulse = (cycles, i, w, bright) => { let v = 0; for (let h = 1; h <= 14; h++) v += Math.sin(Math.PI * h * w) / h * Math.cos(TAU * h * cycles * i / N) / (1 + (h / bright) ** 2); return v; };
  return { data: crunch(make(A + N, (k) => { const i = k - A, bite = 13 + 30 * Math.exp(-k / 200); return Math.min(1, k / 24) * (pulse(256, i, width(i), bite) + 0.55 * pulse(257, i, 0.5, bite * 0.7) + 0.25 * Math.sin(TAU * 128 * i / N)); })), loop: [A, N] };
};
/** Lead guitar: stacked saws driven hard, made at four times the rate so the fuzz does not fold back, then cut like a speaker does. */
const axe = () => {
  const N = 8192, A = 1024, O = 4, out = []; let lp = 0, lp2 = 0, acc = 0;
  for (let k = 0; k < (A + N) * O; k++) {
    const i = k / O - A, x = sw(256 * i / N) + 0.5 * sw(512 * i / N + 0.25) + 0.45 * sw(257 * i / N + 0.6), pick = Math.exp(-k / O / 160);
    lp += (Math.tanh((5 + 6 * pick) * x) - lp) * (0.32 + 0.3 * pick); lp2 += (lp - lp2) * 0.5; acc += lp2;
    if (k % O === O - 1) { out.push(acc / O * Math.min(1, k / O / 16)); acc = 0; }
  }
  return { data: crunch(out), loop: [A, N] };
};
/** Synth brass: two saws a hair apart whose tone opens up as the note starts. */
const brass = () => {
  const N = 8192, A = 1024, saws = (cycles, i, bright) => { let v = 0; for (let h = 1; h <= 14; h++) v += Math.sin(TAU * h * cycles * i / N) / h / (1 + (h / bright) ** 2); return v; };
  return { data: crunch(make(A + N, (k) => { const i = k - A, open = 11 - 8.5 * Math.exp(-k / 220); return Math.min(1, k / 40) * (saws(256, i, open) + 0.8 * saws(257, i + 9, open) + 0.3 * saws(128, i, 4)); })), loop: [A, N] };
};

// ---- drums, played on C-3 (16.6 kHz)
const D = 16574, tail = (i, n) => Math.min(1, (n - i) / 200);
const sweep = (n, hi, lo, fall, decay, click, gain = 1) => { let p = 0; return { data: crunch(make(n, (i) => { const t = i / D; p += (lo + (hi - lo) * Math.exp(-t / fall)) / D; return Math.tanh(gain * (Math.sin(TAU * p) * Math.exp(-t / decay) + click * rnd() * Math.exp(-t / 0.004))) * tail(i, n); }), 127) }; };
const noise = (n, decay, smooth, body = 0) => { let a = 0, b = 0; return { data: crunch(make(n, (i) => { const t = i / D, x = rnd(); a += (x - a) * smooth; const hp = x - b; b = x; return Math.tanh((body ? 1.7 : 1) * ((smooth < 1 ? a * 1.6 : hp) * Math.exp(-t / decay) + body * Math.sin(TAU * (185 * t + 3 * (1 - Math.exp(-t / 0.02)))) * Math.exp(-t / 0.07))) * tail(i, n); })) }; };

const clap = () => { const n = 3400; let a = 0, b = 0; return { data: crunch(make(n, (i) => { const t = i / D, x = rnd(); a += (x - a) * 0.6; b += (a - b) * 0.1; const e = Math.max(...[0, 0.011, 0.021].map((at) => (t >= at ? Math.exp(-(t - at) / 0.005) : 0)), t > 0.03 ? 0.75 * Math.exp(-(t - 0.03) / 0.07) : 0); return Math.tanh(4 * (a - b) * e) * tail(i, n); })) }; };
const both = (x, y) => ({ data: crunch(make(Math.max(x.data.length, y.data.length), (i) => (x.data[i] || 0) + 0.8 * (y.data[i] || 0))) });
const KICK = sweep(4200, 260, 48, 0.024, 0.12, 0.9, 2.4), CLAP = clap();

let riseLow = 0;
const MIN = [0, 3, 7, 12], MAJ = [0, 4, 7, 12], AH = [[700, 160, 0.9], [1150, 180, 0.6], [2700, 350, 0.22]];
/** base: the MIDI note you hear when C-2 is played. vol: default volume, 0 to 64. */
export const INSTRUMENTS = {
  guitar: { name: 'power chord', base: 36, vol: 40, ...guitar() },
  chug: { name: 'palm mute', base: 36, vol: 56, ...chug() },
  growl: { name: 'growl bass', base: 36, vol: 36, ...growl() },
  blade: { name: 'blade lead', base: 60, vol: 34, ...blade() },
  hero: { name: 'hero lead', base: 60, vol: 40, ...hero() },
  axe: { name: 'lead guitar', base: 60, vol: 36, ...axe() },
  brass: { name: 'synth brass', base: 60, vol: 42, ...brass() },
  bass: { name: 'fm bass', base: 36, vol: 58, ...fmBass() },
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
  acid: { name: 'acid bass', base: 48, vol: 44, ...acid(1500, 0.07, 0.24, 2.4) },
  acidHi: { name: 'acid accent', base: 48, vol: 52, ...acid(3300, 0.15, 0.11, 3.4) },
  hoover: { name: 'hoover', base: 60, vol: 36, ...hoover() },
  raveMin: { name: 'rave stab minor', base: 48, vol: 44, ...stab(MIN) },
  raveMaj: { name: 'rave stab major', base: 48, vol: 44, ...stab(MAJ) },
  sub: { name: 'sub bass', base: 36, vol: 58, ...sub() },
  siren: { name: 'alarm', base: 48, vol: 24, ...siren() },
  kick: { name: 'kick', vol: 50, ...KICK },
  snap: { name: 'break snare', vol: 48, ...noise(3400, 0.075, 1, 0.9) },
  clap: { name: 'clap', vol: 44, ...CLAP },
  kclap: { name: 'kick and clap', vol: 52, ...both(KICK, CLAP) },
  snare: { name: 'snare', vol: 46, ...noise(4600, 0.11, 0.8, 1.3) },
  hat: { name: 'closed hat', vol: 24, ...noise(900, 0.016, 1) },
  open: { name: 'open hat', vol: 24, ...noise(3600, 0.09, 1) },
  crash: { name: 'crash', vol: 38, ...noise(16000, 0.34, 1) },
  rise: { name: 'noise riser', vol: 34, data: crunch(make(28000, (i) => { const t = i / 28000; riseLow += (rnd() - riseLow) * (0.08 + 0.9 * t * t); return riseLow * t ** 1.6 * Math.min(1, (28000 - i) / 300); })) },
  tom: { name: 'tom', vol: 48, ...sweep(4200, 230, 95, 0.05, 0.13, 0.25) },
};
