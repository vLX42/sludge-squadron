// The jukebox on the homepage. It plays the game's own .mod files with the game's own replayer (src/modplayer.js,
// copied next to this file by `npm run site`), so what you hear here is what you hear in the game.
import { ModPlayer, parseMod } from './modplayer.js';

const TRACKS = [
  { id: 'title', name: 'Sludge Squadron', about: 'Title tune, metal', bpm: 124, secs: 108 },
  { id: 'stage', name: 'River Raid', about: 'Metal with a guitar solo', bpm: 152, secs: 126 },
  { id: 'rave', name: 'Toxic Rave', about: 'Breakbeat and hoover', bpm: 146, secs: 125 },
  { id: 'outfall', name: 'Outfall Riot', about: 'Guitar over breaks', bpm: 138, secs: 111 },
  { id: 'barge', name: 'Bomb the Barge', about: 'Hip house', bpm: 118, secs: 130 },
  { id: 'acid', name: 'Acid Drain', about: 'Two 303s arguing, the long one', bpm: 132, secs: 160 },
  { id: 'boss', name: 'Sludge Mother', about: 'Monster fight, metal', bpm: 178, secs: 102 },
  { id: 'victory', name: 'River Clean', about: 'Jingle: monster down', bpm: 160, secs: 6 },
  { id: 'gameover', name: 'Shot Down', about: 'Jingle: game over', bpm: 96, secs: 10 },
];
const $ = (id) => document.getElementById(id), clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const list = $('jb-list'), bar = $('jb-seek'), canvas = $('jb-scope'), pen = canvas.getContext('2d');
let ctx, gain, meter, wave, src = null, tune = null, at = 0, playing = false, startedAt = 0, parked = 0, again = false, turn = 0, dragging = false;
const made = new Map(); let recent = [];

/** Play a whole tune into memory. Tunes that go round for ever are cut where they jump back, and that spot is remembered. */
function render(id) {
  if (!made.has(id)) made.set(id, (async () => {
    const res = await fetch(`play/music/${id}.mod`); if (!res.ok) throw new Error(`${id}.mod: ${res.status}`);
    const p = new ModPlayer(parseMod(new Uint8Array(await res.arrayBuffer())), ctx.sampleRate, { loop: false });
    const L = [], R = [], seen = new Map([[0, 0]]); let n = 0, loopAt = null, ticks = 0;
    const take = (k) => { const l = new Float32Array(k), r = new Float32Array(k); p.render(l, r); L.push(l); R.push(r); n += k; };
    while (n < ctx.sampleRate * 400) {
      const order = p.order, row = p.row; take(1); if (p.ended) break;                 // this one sample runs the next tick
      const rest = Math.max(0, Math.ceil(p.left));
      if (p.order !== order || p.row < row) {                                           // a new pattern starts at the next tick
        if (seen.has(p.order)) { loopAt = seen.get(p.order); if (rest) take(rest); break; }
        seen.set(p.order, n + rest);
      }
      if (rest) take(rest);
      if (++ticks % 300 === 0) await new Promise((go) => setTimeout(go));               // let the page breathe
    }
    const buffer = ctx.createBuffer(2, n, ctx.sampleRate); let o = 0;
    L.forEach((l, i) => { buffer.getChannelData(0).set(l, o); buffer.getChannelData(1).set(R[i], o); o += l.length; });
    return { buffer, loopAt: loopAt === null ? null : loopAt / ctx.sampleRate };
  })().catch((e) => { made.delete(id); throw e; }));
  return made.get(id);
}

const where = () => {
  if (!playing || !tune) return parked;
  const t = ctx.currentTime - startedAt, end = tune.buffer.duration;
  return src.loop && t > end ? tune.loopAt + (t - tune.loopAt) % (end - tune.loopAt) : Math.min(t, end);
};
function halt() { if (src) { src.onended = null; try { src.stop(); } catch { /* never started */ } src.disconnect(); src = null; } playing = false; }
const looping = (node) => { const on = again && tune.loopAt !== null; node.loop = on; if (on) { node.loopStart = tune.loopAt; node.loopEnd = tune.buffer.duration; } };

async function play(i, from = 0) {
  const mine = ++turn; halt(); at = i; parked = from; tune = null; show('Loading');
  if (!ctx) {
    ctx = new AudioContext(); gain = ctx.createGain(); gain.gain.value = $('jb-vol').value / 100; meter = ctx.createAnalyser(); meter.fftSize = 2048; wave = new Float32Array(meter.fftSize);
    gain.connect(meter); gain.connect(ctx.destination);
  }
  await ctx.resume();
  let got; try { got = await render(TRACKS[i].id); } catch (e) { if (mine === turn) show('Could not load this tune'); console.error(e); return; }
  if (mine !== turn) return;
  recent = [TRACKS[i].id, ...recent.filter((id) => id !== TRACKS[i].id)].slice(0, 2); for (const id of made.keys()) if (!recent.includes(id)) made.delete(id);
  tune = got; src = ctx.createBufferSource(); src.buffer = tune.buffer; looping(src); src.connect(gain);
  src.onended = () => { if (mine !== turn) return; playing = false; parked = 0; if (again) play(at); else if (at + 1 < TRACKS.length) play(at + 1); else show(); };
  from = Math.min(from, tune.buffer.duration - 0.05); src.start(0, from); startedAt = ctx.currentTime - from; playing = true; show(); requestAnimationFrame(frame);
}
function pause() { parked = where(); turn++; halt(); show(); }
const toggle = () => (playing ? pause() : play(at, parked));
const step = (d) => play((at + d + TRACKS.length) % TRACKS.length);

function show(note) {
  const t = TRACKS[at];
  $('jb-name').textContent = t.name; $('jb-about').textContent = note || `${t.about}, ${t.bpm} bpm, 8 channels`;
  $('jb-play').setAttribute('aria-label', playing ? 'Pause' : 'Play'); $('jb-play').classList.toggle('on', playing);
  $('jb-loop').setAttribute('aria-pressed', again);
  [...list.children].forEach((li, i) => { li.classList.toggle('now', i === at); li.firstChild.setAttribute('aria-current', i === at ? 'true' : 'false'); });
  if (tune) list.children[at].querySelector('time').textContent = clock(Math.round(tune.buffer.duration));
  progress(); if (!playing) scope();
}
function progress() {
  const end = tune ? tune.buffer.duration : 0, t = where();
  if (!dragging) bar.value = end ? Math.round(t / end * 1000) : 0;
  bar.style.setProperty('--at', `${bar.value / 10}%`); $('jb-time').textContent = `${clock(t)} / ${clock(Math.round(end || TRACKS[at].secs))}`;
}
function scope() {
  const w = canvas.clientWidth, h = canvas.clientHeight, k = Math.min(2, devicePixelRatio || 1);
  if (canvas.width !== Math.round(w * k)) { canvas.width = Math.round(w * k); canvas.height = Math.round(h * k); }
  pen.setTransform(k, 0, 0, k, 0, 0); pen.clearRect(0, 0, w, h);
  pen.strokeStyle = '#1f2832'; pen.lineWidth = 1; pen.beginPath(); for (let x = 0.5; x < w; x += 32) { pen.moveTo(x, 0); pen.lineTo(x, h); } for (let y = 0.5; y < h; y += 32) { pen.moveTo(0, y); pen.lineTo(w, y); } pen.stroke();
  pen.strokeStyle = '#f2b01e'; pen.lineWidth = 2; pen.lineJoin = 'round'; pen.beginPath();
  if (playing && meter) {
    meter.getFloatTimeDomainData(wave);
    let from = 0; for (let i = 1; i < wave.length / 2; i++) if (wave[i - 1] < 0 && wave[i] >= 0) { from = i; break; }   // start on a rising edge so the picture stands still
    const n = wave.length / 2; for (let i = 0; i < n; i++) { const x = i / (n - 1) * w, y = h / 2 - wave[from + i] * h * 1.1; if (i) pen.lineTo(x, y); else pen.moveTo(x, y); }
  } else { pen.moveTo(0, h / 2); pen.lineTo(w, h / 2); }
  pen.stroke();
}
function frame() { if (!playing) return; progress(); scope(); requestAnimationFrame(frame); }

TRACKS.forEach((t, i) => {
  const li = document.createElement('li'), b = document.createElement('button'), a = document.createElement('a');
  b.type = 'button'; b.innerHTML = '<span class="n"></span><span class="t"><b></b><small></small></span><time>-:--</time>';
  b.querySelector('.n').textContent = String(i + 1).padStart(2, '0'); b.querySelector('b').textContent = t.name; b.querySelector('small').textContent = t.about; b.querySelector('time').textContent = clock(t.secs);
  b.onclick = () => (i === at && playing ? pause() : play(i, i === at ? parked : 0));
  a.href = `play/music/${t.id}.mod`; a.download = `sludge-squadron-${t.id}.mod`; a.textContent = '.mod'; a.title = `Download ${t.name} as an Amiga module`;
  li.append(b, a); list.append(li);
});
$('jb-play').onclick = toggle; $('jb-prev').onclick = () => step(-1); $('jb-next').onclick = () => step(1);
$('jb-loop').onclick = () => { again = !again; if (playing && src) { startedAt = ctx.currentTime - where(); looping(src); } show(); };
const vol = $('jb-vol'), level = () => { vol.style.setProperty('--at', `${vol.value}%`); if (gain) gain.gain.value = vol.value / 100; }; vol.oninput = level; level();
bar.oninput = () => { dragging = true; bar.style.setProperty('--at', `${bar.value / 10}%`); };
bar.onchange = () => { dragging = false; if (!tune) return; const t = bar.value / 1000 * tune.buffer.duration; if (playing) play(at, t); else { parked = t; progress(); } };
addEventListener('resize', () => { if (!playing) scope(); });
show();
