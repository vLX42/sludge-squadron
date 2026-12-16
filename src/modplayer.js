// A small ProTracker replayer. Does what Paula, the Amiga sound chip, did: 8-bit channels, each stepped at
// clock / period with no interpolation, panned left right right left. Plays 4 channels, or 8 like OctaMED did.
const CLOCK = 3546895;                                                   // PAL Amiga
const SINE = Array.from({ length: 64 }, (_, i) => Math.sin(i / 32 * Math.PI) * 255);
const clampPeriod = (p) => Math.min(856, Math.max(113, p));

export function parseMod(bytes) {
  const text = (at, n) => String.fromCharCode(...bytes.subarray(at, at + n)).replace(/\0.*$/s, ''), word = (at) => bytes[at] << 8 | bytes[at + 1];
  const channels = { 'M.K.': 4, '8CHN': 8 }[text(1080, 4)], line = channels * 4; if (!channels) throw new Error('Not a 4 or 8 channel ProTracker module');
  const length = bytes[950], orders = [...bytes.subarray(952, 1080)], patterns = Math.max(...orders) + 1; let at = 1084 + patterns * 64 * line;
  const samples = Array.from({ length: 31 }, (_, i) => {
    const h = 20 + i * 30, size = word(h + 22) * 2, start = word(h + 26) * 2, loop = word(h + 28) * 2, fine = bytes[h + 24] & 15;
    const data = new Int8Array(bytes.slice(at, at + size).buffer); at += size;
    return { name: text(h, 22), data, vol: bytes[h + 25], tune: 2 ** (-(fine > 7 ? fine - 16 : fine) / 96), start, loop: loop > 2 ? loop : 0 };
  });
  return { title: text(0, 20), channels, length, orders, samples, cell: (p, row, ch) => { const a = 1084 + (p * 64 + row) * line + ch * 4, b = bytes; return [(b[a] & 15) << 8 | b[a + 1], (b[a] & 0xf0) | b[a + 2] >> 4, b[a + 2] & 15, b[a + 3]]; } };
}

export class ModPlayer {
  constructor(mod, rate, { loop = true, separation = 0.45, cutoff = 6500 } = {}) {
    Object.assign(this, { mod, rate, loop, side: separation, pole: 1 - Math.exp(-2 * Math.PI * cutoff / rate), order: 0, row: 0, tick: 0, speed: 6, bpm: 125, left: 0, ended: false, lp: [0, 0] });
    this.ch = Array.from({ length: mod.channels }, () => ({ s: null, pos: 0, period: 0, base: 0, out: 0, vol: 0, target: 0, glide: 0, vibPos: 0, vib: 0, offset: 0, fx: 0, arg: 0, note: null }));
  }
  trigger(c, at = 0) { c.pos = at; c.vibPos = 0; c.on = !!c.s; }
  readRow() {
    const p = this.mod.orders[this.order]; this.next = null;
    this.ch.forEach((c, i) => {
      const [period, ins, fx, arg] = this.mod.cell(p, this.row, i); c.fx = fx; c.arg = arg; c.late = null;
      if (ins) { c.ins = this.mod.samples[ins - 1]; c.vol = c.ins.vol; }
      if (period) {
        const tuned = period * (c.ins?.tune ?? 1);
        if (fx === 3 || fx === 5) c.target = tuned;
        else if (fx === 14 && arg >> 4 === 13 && arg & 15) c.late = tuned;
        else { c.s = c.ins; c.base = tuned; if (fx === 9 && arg) c.offset = arg * 256; this.trigger(c, fx === 9 ? c.offset : 0); }
      }
      c.period = c.base;
      if (fx === 3 && arg) c.glide = arg;
      if (fx === 4) c.vib = (arg >> 4 || c.vib >> 4) << 4 | (arg & 15 || c.vib & 15);
      if (fx === 12) c.vol = Math.min(64, arg);
      if (fx === 15 && arg) { if (arg < 32) this.speed = arg; else this.bpm = arg; }
      if (fx === 11) this.next = [arg, 0];
      if (fx === 13) this.next = [this.next ? this.next[0] : this.order + 1, (arg >> 4) * 10 + (arg & 15)];
      if (fx === 14) { const a = arg >> 4, v = arg & 15; if (a === 1) c.base = c.period = clampPeriod(c.base - v); if (a === 2) c.base = c.period = clampPeriod(c.base + v); if (a === 10) c.vol = Math.min(64, c.vol + v); if (a === 11) c.vol = Math.max(0, c.vol - v); }
    });
  }
  runTick() {
    if (this.tick === 0) this.readRow();
    else for (const c of this.ch) {
      const { fx, arg } = c, x = arg >> 4, y = arg & 15; c.period = c.base;
      if (fx === 0 && arg) c.period = c.base * 2 ** (-[0, x, y][this.tick % 3] / 12);
      if (fx === 1) c.period = c.base = clampPeriod(c.base - arg);
      if (fx === 2) c.period = c.base = clampPeriod(c.base + arg);
      if ((fx === 3 || fx === 5) && c.target) { c.base = c.base < c.target ? Math.min(c.target, c.base + c.glide) : Math.max(c.target, c.base - c.glide); c.period = c.base; }
      if (fx === 4 || fx === 6) { c.period = c.base + SINE[c.vibPos & 63] * (c.vib & 15) / 128; c.vibPos += c.vib >> 4; }
      if (fx === 5 || fx === 6 || fx === 10) c.vol = Math.min(64, Math.max(0, c.vol + (x || -y)));
      if (fx === 14) { if (x === 9 && y && this.tick % y === 0) this.trigger(c); if (x === 12 && this.tick === y) c.vol = 0; if (x === 13 && this.tick === y && c.late) { c.s = c.ins; c.base = c.period = c.late; this.trigger(c); } }
    }
    if (++this.tick >= this.speed) { this.tick = 0; this.advance(); }
  }
  advance() {
    if (this.next) [this.order, this.row] = this.next; else if (++this.row > 63) { this.row = 0; this.order++; }
    if (this.order >= this.mod.length) { this.order = 0; if (!this.loop) this.ended = true; }
  }
  /** Average of the stepped waveform over one output sample, so steps do not turn into harsh aliasing. */
  voice(c) {
    if (!c.on || !c.period) return 0;
    const { data, start, loop } = c.s, end = loop ? start + loop : data.length; let need = CLOCK / c.period / this.rate, sum = 0; const step = need;
    while (need > 1e-9) {
      if (c.pos >= end) { if (!loop) { c.on = false; break; } c.pos = start + (c.pos - end) % loop; }
      const i = Math.floor(c.pos), take = Math.min(need, i + 1 - c.pos); sum += data[i] * take; need -= take; c.pos += take; if (i + 1 - c.pos < 1e-9) c.pos = i + 1;
    }
    return sum / step / 128 * c.vol / 64;
  }
  render(L, R, n = L.length) {
    const near = 0.5 + this.side / 2, far = 1 - near, level = this.ch.length > 4 ? 0.36 : 0.5;
    for (let i = 0; i < n; i++) {
      if (this.ended) { L[i] = R[i] = 0; continue; }
      if (this.left <= 0) { this.runTick(); this.left += this.rate * 2.5 / this.bpm; }
      this.left--;
      let l = 0, r = 0; this.ch.forEach((c, k) => { if (k % 4 === 0 || k % 4 === 3) l += this.voice(c); else r += this.voice(c); }); l *= level; r *= level;
      this.lp[0] += (l * near + r * far - this.lp[0]) * this.pole; this.lp[1] += (r * near + l * far - this.lp[1]) * this.pole;   // the soft Amiga output filter
      L[i] = this.lp[0]; R[i] = this.lp[1];
    }
  }
}
