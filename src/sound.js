// Effects are synthesised: filtered noise for blasts, short sweeps for lasers. Music is Amiga modules, see music/.
import workletUrl from './music-worklet.js?worker&url';

export function createSound() {
  let ctx, hiss, muted = false, deck, level, meter, track = null, playing = null, musicOn = localStorage.getItem('sludge-music') !== 'off';
  const files = {}, load = (id) => files[id] ||= fetch(`music/${id}.mod`).then((r) => { if (!r.ok) throw new Error(`music/${id}.mod: ${r.status}`); return r.arrayBuffer(); }).then((b) => new Uint8Array(b));
  const ONCE = { gameover: 'title', victory: null };                       // what follows a jingle; null means whatever the game wants by then
  async function start(id) { playing = id; const bytes = id && await load(id); if (playing === id) deck.port.postMessage({ id, bytes, loop: !(id in ONCE) }); }
  const volume = () => level?.gain.setTargetAtTime(musicOn && !muted ? 1 : 0, ctx.currentTime, 0.03);
  async function openDeck() {
    level = ctx.createGain(); level.gain.value = 0; level.connect(ctx.destination); meter = ctx.createAnalyser(); level.connect(meter); volume();
    await ctx.audioWorklet.addModule(workletUrl);
    deck = new AudioWorkletNode(ctx, 'amiga', { numberOfInputs: 0, outputChannelCount: [2] }); deck.connect(level);
    deck.port.onmessage = ({ data }) => { if (data.ended === playing) start(ONCE[playing] ?? (track === playing ? null : track)); };
    for (const id of ['title', 'stage', 'boss', 'victory', 'gameover']) load(id);
    start(track);
  }
  const env = (vol, len) => { const g = ctx.createGain(), t = ctx.currentTime; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); g.connect(ctx.destination); return g; };
  const noise = (freq, len, vol) => { if (!ctx || muted) return; const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = hiss; f.type = 'lowpass'; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(60, t + len); s.connect(f).connect(env(vol, len)); s.start(t, Math.random(), len); };
  const sweep = (type, a, b, len, vol, delay = 0) => { if (!ctx || muted) return; const t = ctx.currentTime + delay, o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + len); o.connect(env(vol, len + delay)); o.start(t); o.stop(t + len); };
  return {
    unlock() { if (ctx) { if (ctx.state === 'suspended' && !document.hidden) ctx.resume(); return; } ctx = new AudioContext(); hiss = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; openDeck().catch((e) => console.error('Music is off:', e)); },
    /** Say which tune fits right now; call it as often as you like. A win jingle plays out first. */
    music(id) { if (id === track) return; track = id; if (deck && playing !== 'victory') start(id); },
    status: () => ({ audio: ctx?.state ?? 'waiting for a click or key', wants: track, playing, musicOn, muted, volume: level?.gain.value, peak: meter ? (() => { const a = new Float32Array(meter.fftSize); meter.getFloatTimeDomainData(a); return Math.max(...a.map(Math.abs)); })() : 0, time: ctx?.currentTime }),
    toggleMusic() { musicOn = !musicOn; localStorage.setItem('sludge-music', musicOn ? 'on' : 'off'); volume(); return musicOn; },
    pause(away) { if (ctx) away ? ctx.suspend() : ctx.resume(); },
    mute() { muted = !muted; volume(); return muted; },
    shot: () => sweep('square', 1500, 320, 0.08, 0.03), spit: () => sweep('sawtooth', 420, 90, 0.18, 0.04),
    boom: (big) => noise(big ? 900 : 1500, big ? 1.1 : 0.45, big ? 0.45 : 0.2),
    power: () => [0, 1, 2, 3].forEach((i) => sweep('triangle', 440 * 1.26 ** i, 440 * 1.26 ** i, 0.16, 0.12, i * 0.06)),
    bomb: () => { sweep('sine', 160, 28, 1.5, 0.5); noise(2600, 1.8, 0.6); },
    roar: () => { sweep('sawtooth', 70, 32, 1.8, 0.25); noise(420, 1.9, 0.4); },
  };
}
