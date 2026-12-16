// Everything synthesised: filtered noise for blasts, short sweeps for lasers.
export function createSound() {
  let ctx, hiss, muted = false;
  const env = (vol, len) => { const g = ctx.createGain(), t = ctx.currentTime; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); g.connect(ctx.destination); return g; };
  const noise = (freq, len, vol) => { if (!ctx || muted) return; const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = hiss; f.type = 'lowpass'; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(60, t + len); s.connect(f).connect(env(vol, len)); s.start(t, Math.random(), len); };
  const sweep = (type, a, b, len, vol, delay = 0) => { if (!ctx || muted) return; const t = ctx.currentTime + delay, o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + len); o.connect(env(vol, len + delay)); o.start(t); o.stop(t + len); };
  return {
    unlock() { if (ctx) return; ctx = new AudioContext(); hiss = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; },
    mute() { muted = !muted; return muted; },
    shot: () => sweep('square', 1500, 320, 0.08, 0.018), spit: () => sweep('sawtooth', 420, 90, 0.18, 0.04),
    boom: (big) => noise(big ? 900 : 1500, big ? 1.1 : 0.45, big ? 0.45 : 0.2),
    power: () => [0, 1, 2, 3].forEach((i) => sweep('triangle', 440 * 1.26 ** i, 440 * 1.26 ** i, 0.16, 0.12, i * 0.06)),
    bomb: () => { sweep('sine', 160, 28, 1.5, 0.5); noise(2600, 1.8, 0.6); },
    roar: () => { sweep('sawtooth', 70, 32, 1.8, 0.25); noise(420, 1.9, 0.4); },
  };
}
