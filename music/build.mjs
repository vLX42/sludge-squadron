// Turns songs.mjs into real ProTracker files in public/music. Run: npm run music
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { INSTRUMENTS } from './instruments.mjs';
import { SONGS } from './songs.mjs';

const PERIODS = [856, 808, 762, 720, 678, 640, 604, 570, 538, 508, 480, 453, 428, 404, 381, 360, 339, 320, 302, 285, 269, 254, 240, 226, 214, 202, 190, 180, 170, 160, 151, 143, 135, 127, 120, 113];
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], pc = (n) => NAMES.indexOf(n === 'Bb' ? 'A#' : n);
const midi = (s) => { const [, n, o] = s.match(/^([A-G]#?)(\d)$/); return pc(n) + (+o + 1) * 12; };
const chordOf = (s) => { const [, n, t] = s.match(/^([A-G][#b]?)(m|o)?$/); return { pc: pc(n), steps: t === 'm' ? [3, 7] : t === 'o' ? [3, 6] : [4, 7], minor: !!t }; };
// Small letters are ghost notes. N is the break snare, P a clap, Q a kick and a clap at once.
const DRUMS = { K: 'kick', k: ['kick', 24, 26], S: 'snare', N: 'snap', n: ['snap', 24, 17], P: 'clap', Q: 'kclap', H: 'hat', O: 'open', C: 'crash', T: ['tom', 27], t: ['tom', 22] };
const ROWS = 64, TRACKS = 8, BASS = 0, DRUM = 1, ARP = 2, LEAD = 3, PAD = 4, ECHO = 5, VOICE = 6, HAT = 7, DELAY = 3, warnings = [];

export function compile(id, song) {
  const used = [], slot = (k) => { if (!used.includes(k)) used.push(k); return used.indexOf(k) + 1; };
  const period = (note, inst, where) => { const i = note - INSTRUMENTS[inst].base + 12; if (i < 0 || i > 35) throw new Error(`${where}: note ${note} is out of range for ${inst}`); return PERIODS[i]; };
  const near = (p, low) => { let n = p; while (n < low) n += 12; return n; };

  const pattern = (name, P) => {
    const cells = Array.from({ length: ROWS }, () => Array.from({ length: TRACKS }, () => ({ period: 0, ins: 0, fx: 0, arg: 0 }))), put = (row, ch, o) => Object.assign(cells[row][ch], o);
    const chords = P.chords.split(' ').map(chordOf), where = `${id}/${name}`;
    chords.forEach((c, bar) => {
      const at = bar * 16, bassInst = P.bassInst || 'bass', per = (v) => (Array.isArray(v) ? v[bar] : v);
      // A line of steps above a root: 12! is an accent (on the hot instrument if there is one), 7~ slides to the note without striking it
      const line = (text, ch, inst, hot, root, vol, what) => {
        const steps = text.split(' '); if (steps.length !== 16) throw new Error(`${where} ${what} bar ${bar} has ${steps.length} steps`);
        steps.forEach((s, i) => {
          if (s === '.') return; const slide = s.endsWith('~'), loud = s.endsWith('!'), k = loud && hot ? hot : inst, p = period(root + parseInt(s), k, where);
          put(at + i, ch, slide ? { period: p, fx: 3, arg: 0x38 } : { period: p, ins: slot(k), ...(vol ? { fx: 12, arg: loud ? Math.min(64, vol + 10) : vol } : i % 4 && !loud ? { fx: 12, arg: INSTRUMENTS[k].vol - 8 } : {}) });
        });
      };
      line(per(P.bass), BASS, bassInst, P.bassHot, near(c.pc, P.bassLow ?? (bassInst === 'dub' ? 36 : 28)), 0, 'bass');
      for (const h of P.chord.filter((l) => l.line)) line(per(h.line), ARP, h.inst, h.hot, near(c.pc, h.low ?? 48), h.vol, 'line');
      const drums = P.drums[bar]; if (drums.length !== 16) throw new Error(`${where} drums bar ${bar} has ${drums.length} steps`);
      [...(per(P.hats) || '')].forEach((d, i) => { if (d !== '.') put(at + i, HAT, { period: PERIODS[24], ins: slot(DRUMS[d]), ...(d === 'H' && i % 4 ? { fx: 12, arg: 13 } : {}) }); });
      [...drums].forEach((d, i) => { if (d === '.') return; const [inst, n, soft] = [DRUMS[d]].flat(); if ('HOC'.includes(d)) { put(at + i, HAT, { period: PERIODS[24], ins: slot(inst), fx: 0, arg: 0 }); return; } put(at + i, DRUM, { period: PERIODS[n ?? 24], ins: slot(inst), ...(soft ? { fx: 12, arg: soft } : d === 'S' && i % 8 !== 4 ? { fx: 12, arg: 26 + (drums.slice(8) === 'SSSSSSSS' ? (i - 8) * 4 : 10) } : {}) }); });
      if (P.rise && bar === 3) put(at, VOICE, { period: PERIODS[24], ins: slot('rise') });
      for (const h of P.chord.filter((l) => l.riff)) per(h.riff).split(' ').forEach((s, i, all) => {         // 0 = palm mute on the root, 3! = ringing chord three semitones up
        if (all.length !== 16) throw new Error(`${where} riff bar ${bar} has ${all.length} steps`);
        if (s === '.') return; const [mute, ring] = h.insts || ['chug', 'guitar'], k = s.endsWith('!') ? ring : mute;
        put(at + i, PAD, { period: period(near(c.pc, h.low ?? 40) + parseInt(s), k, where), ins: slot(k), fx: h.vol ? 12 : 0, arg: h.vol || 0 });
      });
      for (const h of P.chord.filter((l) => l.rhythm)) for (let i = 0, on = (k) => h.rhythm[k] !== '.'; i < 16; i++) {
        if (h.arp) { const n = near(c.pc, 48), [a, b] = c.steps; put(at + i, ARP, { fx: 0, arg: a << 4 | b }); if (on(i)) put(at + i, ARP, { period: period(n + (h.rhythm[i] === 'X' ? 12 : 0), h.arp, where), ins: slot(h.arp) }); }
        if (h.pad && on(i)) { const k = h.pad + (c.minor ? 'Min' : 'Maj'); put(at + i, PAD, { period: period(near(c.pc, 48), k, where), ins: slot(k), ...(h.sharp ? (h.vol ? { fx: 12, arg: h.vol } : {}) : i ? { fx: 9, arg: 12 } : h.vol ? { fx: 12, arg: h.vol } : {}) }); }   // repeats skip the slow attack; a sharp sample has none
        if (h.hit && on(i)) put(at + i, VOICE, { period: period(near(c.pc, 48), h.hit, where), ins: slot(h.hit), ...(h.vol ? { fx: 12, arg: h.vol } : {}) });
      }
      const lead = P.lead[bar]?.split(' '); if (!lead) return; if (lead.length !== 16) throw new Error(`${where} lead bar ${bar} has ${lead.length} steps`);
      let held = 0, last = 0;
      lead.forEach((s, i) => {
        if (s === '=') { put(at + i, LEAD, { fx: 10, arg: 4 }); held = -99; return; }
        if (s === '.') { if (++held >= 3 && P.inst !== 'bell' && last) put(at + i, LEAD, { fx: 4, arg: last < 170 ? 0x61 : 0x62 }); return; }
        const slide = s.endsWith('~'), n = midi(s.replace('~', '')); held = 0; last = period(n, P.inst, where);
        if (at + i + DELAY < ROWS) put(at + i + DELAY, ECHO, { period: last, ins: slot(P.inst), fx: 12, arg: Math.round((P.vol || INSTRUMENTS[P.inst].vol) * 0.34) });
        if (P.harmony && !(P.rise && bar === 3)) { let low = n - 3; while (![0, ...c.steps].includes((low - c.pc + 120) % 12)) low--; put(at + i, VOICE, { period: period(low, P.harmony, where), ins: slot(P.harmony), fx: 12, arg: 24 }); }
        put(at + i, LEAD, slide ? { period: last, fx: 3, arg: 0x10 } : { period: last, ins: slot(P.inst), ...(P.vol ? { fx: 12, arg: P.vol } : {}) });
        if (i === 0 && !slide && ![0, ...c.steps].includes((n - c.pc + 120) % 12)) warnings.push(`${where} bar ${bar + 1}: opens on ${s}, outside ${P.chords.split(' ')[bar]}`);
      });
    });
    return cells;
  };

  const names = song.order.split(' '), made = [], index = {}, order = names.map((n, i) => {
    const last = i === names.length - 1; if (!last && i && index[n] !== undefined) return index[n];
    const cells = pattern(n, song.patterns[n]); if (i === 0) Object.assign(cells[0][DRUM], { fx: 15, arg: song.bpm });
    if (last && song.loopTo !== undefined) Object.assign(cells[63][0], { fx: 11, arg: song.loopTo });
    made.push(cells); if (i && !last) index[n] = made.length - 1; return made.length - 1;
  });

  const bytes = [], str = (s, n) => { for (let i = 0; i < n; i++) bytes.push(s.charCodeAt(i) || 0); }, word = (v) => bytes.push(v >> 8 & 255, v & 255);
  str(song.title, 20); const blobs = [];
  for (let i = 0; i < 31; i++) {
    const q = INSTRUMENTS[used[i]]; if (!q) { str(['', 'sludge squadron', 'original tune', 'chip waves: congusbongus', '(cc0)'][i - used.length] || '', 22); word(0); bytes.push(0, 0); word(0); word(1); continue; }
    if (q.data.length % 2 || q.data.length > 131070) throw new Error(`${used[i]} has a bad length`);
    str(q.name, 22); word(q.data.length / 2); bytes.push(0, q.vol); word(q.loop ? q.loop[0] / 2 : 0); word(q.loop ? q.loop[1] / 2 : 1); blobs.push(q.data);
  }
  bytes.push(order.length, 127); for (let i = 0; i < 128; i++) bytes.push(order[i] || 0); str('8CHN', 4);
  for (const p of made) for (const row of p) for (const c of row) bytes.push(c.ins & 0xf0 | c.period >> 8, c.period & 255, (c.ins & 15) << 4 | c.fx, c.arg);
  const out = Buffer.concat([Buffer.from(bytes), ...blobs.map((b) => Buffer.from(b.buffer, b.byteOffset, b.length))]);
  const secs = order.length * ROWS * 6 * 2.5 / song.bpm; console.log(`${id}.mod  ${(out.length / 1024).toFixed(0)} kB  ${made.length} patterns  ${used.length} instruments  ${secs.toFixed(0)} s`); return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {                    // run as a script; other scripts can import compile() to try things out
  const dir = new URL('../public/music/', import.meta.url); mkdirSync(dir, { recursive: true });
  for (const [id, song] of Object.entries(SONGS)) writeFileSync(new URL(`${id}.mod`, dir), compile(id, song));
  warnings.forEach((w) => console.log('check', w));
}
