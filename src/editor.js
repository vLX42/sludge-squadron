// The level editor: draw the river, put things on it, pick and tune the end monster, then fly it.
// The map is drawn with the game's own terrain code, so what is on screen here is what gets flown.
import { makeTerrain, STEP, PAD, DAM } from './terrain.js';
import { WAVES, SITES, ATTACKS, RIGS, BOSSES, WATERS, TUNES, MIN_LENGTH, MAX_LENGTH, store, tidy, defaultLevel, blankLevel, clone, armAngles } from './level.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((k) => k != null)); return e; };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), r1 = (x) => Math.round(x * 10) / 10;
const XR = 40, PX = 2, SCROLL = 8.5, LOW = -14, HIGH = 36, LIMIT = 21;      // map half-width, image pixels per unit, flying speed, how far the map shows past each end, how far the ship can go sideways
const time = (s) => { const t = Math.round(s / SCROLL); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

let L = store.load('@edit') || defaultLevel(), T = makeTerrain(L);
let tool = 'select', sel = null, brush = 14, zoom = 8.5, drag = null, hover = null, tab = 'level';
const view = { s: LOW }, undo = [JSON.stringify(L)], redo = [];
const map = $('map'), ctx = map.getContext('2d'), mini = $('mini'), mctx = mini.getContext('2d');

// ---------------------------------------------------------------- the ground, painted from the game's own height function
const land = document.createElement('canvas'), lctx = land.getContext('2d');
const STOPS = [[-6, 10, 44, 82], [-2.5, 20, 84, 138], [-0.6, 50, 140, 182], [-0.02, 120, 190, 198], [0.05, 204, 190, 140], [0.45, 150, 160, 84], [0.93, 96, 128, 58], [1, 44, 80, 38], [3.5, 28, 56, 30]];
function paint(z0 = 0, z1 = L.length) {
  const W = XR * 2 * PX, y0 = Math.max(0, Math.floor(z0 * PX)), y1 = Math.min(land.height, Math.ceil(z1 * PX)); if (y1 <= y0) return;
  const d = lctx.createImageData(W, y1 - y0);
  for (let y = y0; y < y1; y++) for (let i = 0; i < W; i++) {
    const h = clamp(T.shape((i + 0.5) / PX - XR, (y + 0.5) / PX), -6, 3.5); let k = 1; while (STOPS[k][0] < h) k++;
    const a = STOPS[k - 1], b = STOPS[k], t = (h - a[0]) / (b[0] - a[0]), o = ((y - y0) * W + i) * 4;
    for (let c = 0; c < 3; c++) d.data[o + c] = a[c + 1] + (b[c + 1] - a[c + 1]) * t; d.data[o + 3] = 255;
  }
  lctx.putImageData(d, 0, y0);
}
/** The ground changed around distance s: work it out again, there only. */
const dirty = (s, reach) => { T = makeTerrain(L); paint(L.length - s - reach, L.length - s + reach); redraw(); };
function rebuild() { T = makeTerrain(L); land.width = XR * 2 * PX; land.height = L.length * PX; paint(); redraw(); }

// ---------------------------------------------------------------- small pictures of everything that can be placed
const AIR = '#ffb02e', SEA = '#7fe3ff', GUN = '#ff5a3a', STEEL = '#c9d2dc', INK = '#0b0f14';
function glyph(c, kind, x, y, r) {
  c.save(); c.translate(x, y); c.lineWidth = Math.max(1, r * 0.13); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = INK;
  const dot = (dx, dy, q, fill) => { c.beginPath(); c.arc(dx * r, dy * r, q * r, 0, 7); c.fillStyle = fill; c.fill(); c.stroke(); };
  const poly = (pts, fill) => { c.beginPath(); pts.forEach(([px, py], i) => c[i ? 'lineTo' : 'moveTo'](px * r, py * r)); c.closePath(); c.fillStyle = fill; c.fill(); c.stroke(); };
  const line = (pts, col, w) => { c.beginPath(); pts.forEach(([px, py], i) => c[i ? 'lineTo' : 'moveTo'](px * r, py * r)); c.strokeStyle = col; c.lineWidth = w * r; c.stroke(); c.strokeStyle = INK; c.lineWidth = Math.max(1, r * 0.13); };
  if (kind === 'ribs') for (let i = 0; i < 5; i++) dot(Math.sin(i * 1.5) * 0.5, -0.8 + i * 0.4, 0.2, AIR);
  else if (kind === 'beetles') for (let i = 0; i < 4; i++) dot(-0.62 + i * 0.41, 0.62 - i * 0.41, 0.26, AIR);
  else if (kind === 'vee') for (const [dx, dy] of [[-0.82, -0.6], [0.82, -0.6], [-0.42, 0], [0.42, 0], [0, 0.6]]) dot(dx, dy, 0.23, AIR);
  else if (kind === 'mines') for (const [dx, dy] of [[-0.5, -0.45], [0.55, -0.2], [-0.1, 0.55]]) { line([[dx - 0.38, dy], [dx + 0.38, dy]], INK, 0.12); line([[dx, dy - 0.38], [dx, dy + 0.38]], INK, 0.12); dot(dx, dy, 0.24, '#ff4d6a'); }
  else if (kind === 'raft') { poly([[-0.75, -0.75], [0.75, -0.75], [0.75, 0.75], [-0.75, 0.75]], SEA); dot(0, 0, 0.3, GUN); }
  else if (kind === 'barge') { poly([[0, 1], [0.55, 0.5], [0.55, -0.9], [-0.55, -0.9], [-0.55, 0.5]], SEA); dot(0, -0.15, 0.26, GUN); }
  else if (kind === 'turret') { dot(0, 0, 0.72, STEEL); line([[0, 0], [0, 0.95]], INK, 0.34); line([[0, 0], [0, 0.9]], GUN, 0.18); dot(0, 0, 0.3, GUN); }
  else if (kind === 'pump') { poly([[-0.75, -0.6], [0.75, -0.6], [0.75, 0.6], [-0.75, 0.6]], STEEL); dot(-0.3, 0, 0.26, '#8fd34a'); dot(0.3, 0, 0.26, '#8fd34a'); }
  else if (kind === 'bridge') { poly([[-1, -0.3], [1, -0.3], [1, 0.3], [-1, 0.3]], '#6b747e'); for (const dx of [-0.6, 0, 0.6]) line([[dx - 0.15, 0.3], [dx + 0.15, -0.3]], '#f2b01e', 0.16); }
  else if (kind === 'coast') { line([[-0.5, -1], [-0.1, -0.4], [-0.6, 0.2], [-0.2, 1]], '#f2b01e', 0.2); line([[0.6, -1], [0.3, -0.3], [0.7, 0.3], [0.4, 1]], '#f2b01e', 0.2); }
  else if (kind === 'isle') { c.beginPath(); c.ellipse(0, 0, 0.8 * r, 0.62 * r, 0.4, 0, 7); c.fillStyle = '#5f8a3a'; c.fill(); c.stroke(); dot(0.1, -0.05, 0.22, '#2c5026'); }
  else if (kind === 'select') poly([[-0.45, -0.85], [0.6, 0.15], [0.1, 0.2], [0.35, 0.8], [0.1, 0.9], [-0.15, 0.3], [-0.45, 0.6]], '#fff');
  else if (kind === 'erase') { line([[-0.6, -0.6], [0.6, 0.6]], '#ff5a3a', 0.28); line([[0.6, -0.6], [-0.6, 0.6]], '#ff5a3a', 0.28); }
  c.restore();
}
/** A boss seen from above, drawn from its numbers. k = pixels per unit; the player is towards the bottom. */
function drawBoss(c, b, x, y, k) {
  const rig = RIGS[b.type] || RIGS.mother, B = rig.body.map((v) => v * b.size), col = b.colors;
  c.save(); c.translate(x, y); c.lineCap = c.lineJoin = 'round';
  if (rig.crab) {
    // A machine: eight legs, two claws, a hatch on the back
    const u = k * b.size, path = (pts, w, colr) => { c.beginPath(); pts.forEach(([px, py], i) => c[i ? 'lineTo' : 'moveTo'](px * u, py * u)); c.strokeStyle = colr; c.lineWidth = w * u; c.stroke(); };
    for (const s of [-1, 1]) {
      [[-2.3, -0.6], [-0.85, -0.22], [0.6, 0.16], [1.95, 0.52]].forEach(([z, a]) => { const hx = s * (5.9 - Math.abs(z - 0.2) * 0.42), kx = hx + s * Math.cos(a) * 2.3, kz = z + Math.sin(a) * 2.3; path([[hx, z], [kx, kz]], 0.75, INK); path([[hx, z], [kx, kz]], 0.5, col.armour); path([[kx, kz], [kx + s * Math.cos(a) * 1.9, kz + Math.sin(a) * 1.9]], 0.4, col.skin); });
      if (b.arms > (s < 0 ? 0 : 1)) { const el = [s * 6.8, 5], hand = [s * 4.4, 7.2]; path([[s * 4.9, 2.5], el], 1.1, INK); path([[s * 4.9, 2.5], el], 0.8, col.armour); path([el, hand], 2.2, INK); path([el, hand], 1.8, col.skin); path([hand, [s * 3.9, 9.4]], 0.7, col.skin); path([hand, [s * 2.6, 8.6]], 0.6, col.skin); c.beginPath(); c.arc(s * 3.6 * u, 8 * u, 0.5 * u, 0, 7); c.fillStyle = col.rim; c.fill(); }
    }
    c.beginPath(); c.ellipse(0, 0, 6.7 * u, 4.4 * u, 0, 0, 7); c.fillStyle = col.skin; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke();
    c.beginPath(); c.ellipse(0, 0, 5.2 * u, 3.2 * u, 0, 0, 7); c.strokeStyle = col.slime; c.lineWidth = 0.35 * u; c.stroke();
    c.fillStyle = col.slime; c.fillRect(-1.5 * u, -2.6 * u, 3 * u, 2.1 * u); c.fillStyle = col.glow; c.fillRect(-1.1 * u, -2.3 * u, 2.2 * u, 1.5 * u); c.fillStyle = col.slime; c.fillRect(-0.12 * u, -2.6 * u, 0.24 * u, 2.1 * u);
    for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 2.7 * u, -2.9 * u, 0.5 * u, 0, 7); c.fillStyle = col.armour; c.fill(); c.strokeStyle = INK; c.lineWidth = 1; c.stroke(); }
    const ez = 1.63 * u, er = 1.35 * u;
    c.beginPath(); c.arc(0, ez, er, 0, 7); c.fillStyle = col.rim; c.fill(); c.strokeStyle = col.slime; c.lineWidth = 0.4 * u; c.stroke(); c.beginPath(); c.arc(0, ez, er * 0.62, 0, 7); c.fillStyle = col.eye; c.fill(); c.beginPath(); c.ellipse(0, ez, er * 0.14, er * 0.55, 0, 0, 7); c.fillStyle = INK; c.fill();
    c.restore(); return;
  }
  const x0 = 3.6 * (B[0] / 6.2), z0 = 3.6 * (B[2] / 4.6), len = 7.2 * rig.reach * b.size;
  for (const a of armAngles(b.type, b.arms)) {
    const sx = Math.sin(a), sz = Math.cos(a), pts = Array.from({ length: 9 }, (_, i) => { const f = i / 8; return [sx * (x0 + f * len) * 1.05 * k, (sz * (z0 + f * len) * 0.6 + f * f * 5.2 * b.size * rig.reach) * k]; });
    for (const [w, colr] of [[2.3, INK], [1.7, col.slime]]) { c.beginPath(); pts.forEach(([px, py], i) => c[i ? 'lineTo' : 'moveTo'](px, py)); c.strokeStyle = colr; c.lineWidth = w * rig.thick * b.size * k * 0.7; c.stroke(); }
    c.beginPath(); c.arc(pts[8][0], pts[8][1], 0.55 * k, 0, 7); c.fillStyle = col.rim; c.fill();
  }
  for (let i = 0; i < b.spikes; i++) { const th = 0.95 + (b.spikes > 1 ? i / (b.spikes - 1) : 0.5) * (Math.PI * 2 - 1.9), px = Math.sin(th) * B[0] * k, py = Math.cos(th) * B[2] * k, q = i % 2 ? 1.12 : 1.3; c.beginPath(); c.moveTo(px * q, py * q); c.lineTo(px * 0.8 - py * 0.07, py * 0.8 + px * 0.07); c.lineTo(px * 0.8 + py * 0.07, py * 0.8 - px * 0.07); c.closePath(); c.fillStyle = col.armour; c.fill(); }
  c.beginPath(); c.ellipse(0, 0, B[0] * k, B[2] * k, 0, 0, 7); c.fillStyle = col.skin; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke();
  for (const [dx, dy, q] of [[-0.5, -0.3, 0.3], [0.45, -0.45, 0.24], [0.55, 0.3, 0.2], [-0.35, 0.5, 0.17], [0, -0.7, 0.14]]) { c.beginPath(); c.ellipse(dx * B[0] * k, dy * B[2] * k, q * B[0] * k, q * B[2] * k * 0.8, dx, 0, 7); c.fillStyle = col.slime; c.fill(); c.beginPath(); c.arc(dx * B[0] * k, dy * B[2] * k, q * B[0] * k * 0.3, 0, 7); c.fillStyle = col.glow; c.fill(); }
  if (b.junk) for (const dx of [-0.47, -0.2, 0.24, 0.5]) { c.beginPath(); c.arc(dx * B[0] * k, -0.4 * B[2] * k, 0.55 * k, 0, 7); c.fillStyle = '#7d8791'; c.fill(); c.strokeStyle = INK; c.stroke(); }
  const ez = 0.37 * B[2] * k, er = 1.5 * rig.eye * b.size * k;
  c.beginPath(); c.arc(0, ez, er, 0, 7); c.fillStyle = col.rim; c.fill(); c.strokeStyle = col.armour; c.lineWidth = 0.3 * k; c.stroke();
  c.beginPath(); c.arc(0, ez, er * 0.62, 0, 7); c.fillStyle = col.eye; c.fill(); c.beginPath(); c.ellipse(0, ez, er * 0.14, er * 0.55, 0, 0, 7); c.fillStyle = INK; c.fill();
  c.restore();
}

// ---------------------------------------------------------------- the map
let queued = false; const redraw = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; draw(); }); } };
const scale = () => zoom, span = () => map.clientHeight / zoom;
function fit(c) { const d = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } return [w, h, d]; }
const item = (ref) => (ref ? (ref.list === 'bridges' ? { s: L.bridges[ref.i], x: 0 } : L[ref.list][ref.i]) : null);
function draw() {
  const [w, h, d] = fit(map), sc = zoom, len = L.length; if (!w || !h) return;
  view.s = clamp(view.s, LOW, Math.max(LOW, len + HIGH - h / sc));
  const X = (x) => w / 2 + x * sc, Y = (s) => h - (s - view.s) * sc, top = view.s + h / sc;
  ctx.setTransform(d, 0, 0, d, 0, 0); ctx.fillStyle = '#1c3420'; ctx.fillRect(0, 0, w, h); ctx.imageSmoothingQuality = 'high';
  for (const k of [-1, 0, 1]) if (Y((k + 1) * len) < h && Y(k * len) > 0) ctx.drawImage(land, X(-XR), Y((k + 1) * len), 2 * XR * sc, len * sc);
  ctx.fillStyle = '#05080bb8'; if (view.s < 0) ctx.fillRect(0, Y(0), w, h - Y(0)); if (top > len) ctx.fillRect(0, 0, w, Y(len));

  // Rulers: distance, and when the camera gets there
  ctx.font = '500 11px Chakra, sans-serif'; ctx.textBaseline = 'middle';
  for (let s = Math.ceil(Math.max(0, view.s) / 50) * 50; s <= Math.min(len, top); s += 50) { ctx.fillStyle = '#ffffff1f'; ctx.fillRect(0, Y(s), w, 1); ctx.fillStyle = '#fffc'; ctx.fillText(`${s}  ${time(s)}`, 6, Y(s) - 8); }
  // The boss lake is always open water, whatever is drawn there
  ctx.save(); ctx.setLineDash([5, 6]); ctx.strokeStyle = '#fff8'; ctx.lineWidth = 1;
  for (const s of [34, len - 34]) { ctx.beginPath(); ctx.moveTo(0, Y(s)); ctx.lineTo(w, Y(s)); ctx.stroke(); }
  for (const x of [-LIMIT, LIMIT]) { ctx.strokeStyle = '#ffffff55'; ctx.beginPath(); ctx.moveTo(X(x), 0); ctx.lineTo(X(x), h); ctx.stroke(); }
  ctx.restore(); ctx.fillStyle = '#fffc'; ctx.textAlign = 'right'; ctx.fillText('End monster lake: always open water', w - 8, Y(len - 34) - 9); ctx.fillText('Start', w - 8, Y(34) + 10); ctx.textAlign = 'left';

  // The banks as drawn (the shore itself is rougher, see Coast roughness)
  ctx.lineWidth = 1.5; ctx.strokeStyle = '#f2b01ecc';
  for (const side of [-1, 1]) { ctx.beginPath(); for (let s = Math.max(0, Math.floor(view.s)), i = 0; s <= Math.min(len, top + 1); s += 2, i++) { const z = len - s, x = T.riverCenter(z) + side * T.halfWidth(z); ctx[i ? 'lineTo' : 'moveTo'](X(x), Y(s)); } ctx.stroke(); }

  for (const o of L.isles) { ctx.beginPath(); ctx.arc(X(o.x), Y(o.s), o.r * sc, 0, 7); ctx.setLineDash([4, 4]); ctx.strokeStyle = '#ffffffa0'; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]); }
  for (const s of L.bridges) {
    ctx.fillStyle = '#5d6670'; ctx.fillRect(0, Y(s + DAM), w, DAM * 2 * sc); ctx.fillStyle = '#f2b01e'; ctx.fillRect(0, Y(s + DAM), w, 2); ctx.fillRect(0, Y(s - DAM) - 2, w, 2);
    ctx.fillStyle = '#3d444c'; for (let x = -24; x <= 24; x += 6) ctx.fillRect(X(x) - 0.75 * sc, Y(s + DAM + 0.7), 1.5 * sc, (DAM * 2 + 1.4) * sc);
  }
  for (const o of L.sites) {
    if (!L.bridges.some((b) => Math.abs(b - o.s) < DAM)) { ctx.fillStyle = '#69727c'; ctx.strokeStyle = '#f2b01e'; ctx.lineWidth = 1; ctx.fillRect(X(o.x - PAD), Y(o.s + PAD), PAD * 2 * sc, PAD * 2 * sc); ctx.strokeRect(X(o.x - PAD), Y(o.s + PAD), PAD * 2 * sc, PAD * 2 * sc); }
    glyph(ctx, o.kind, X(o.x), Y(o.s), Math.max(9, 1.7 * sc));
  }
  for (const o of L.waves) glyph(ctx, o.kind, X(o.x), Y(o.s), Math.max(11, 1.9 * sc));
  // Ends: the ship at the start, the monster 13 past the end
  ctx.beginPath(); ctx.moveTo(X(0), Y(-3)); ctx.lineTo(X(1.3), Y(-6.4)); ctx.lineTo(X(-1.3), Y(-6.4)); ctx.closePath(); ctx.fillStyle = '#e8f2ff'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
  if (top > len) { drawBoss(ctx, L.boss, X(0), Y(len + 13), sc); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = '400 14px Russo, sans-serif'; ctx.fillText(L.boss.name, X(0), Y(len + 13 + L.boss.size * 8.5)); ctx.textAlign = 'left'; }

  const cur = item(sel);
  if (cur) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); if (sel.list === 'bridges') ctx.strokeRect(1, Y(cur.s + DAM) - 2, w - 2, DAM * 2 * sc + 4); else { ctx.beginPath(); ctx.arc(X(cur.x), Y(cur.s), (sel.list === 'isles' ? cur.r : 3.3) * sc, 0, 7); ctx.stroke(); } ctx.setLineDash([]); }
  if (hover && tool === 'coast') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X(hover.x), Y(hover.s - brush)); ctx.lineTo(X(hover.x), Y(hover.s + brush)); ctx.moveTo(X(hover.x) - 6, Y(hover.s)); ctx.lineTo(X(hover.x) + 6, Y(hover.s)); ctx.stroke(); }
  else if (hover && (WAVES[tool] || SITES[tool])) { ctx.globalAlpha = 0.6; glyph(ctx, tool, X(hover.x), Y(hover.s), 1.8 * sc); ctx.globalAlpha = 1; }
  else if (hover && tool === 'bridge') { ctx.fillStyle = '#f2b01e66'; ctx.fillRect(0, Y(Math.round(hover.s) + DAM), w, DAM * 2 * sc); }
  drawMini();
}
function drawMini() {
  const [w, h, d] = fit(mini), len = L.length, k = h / len; if (!h) return;
  mctx.setTransform(d, 0, 0, d, 0, 0); mctx.drawImage(land, 0, 0, w, h);
  mctx.fillStyle = '#69727c'; for (const s of L.bridges) mctx.fillRect(0, h - s * k - 1, w, 2);
  const dot = (o, col) => { mctx.fillStyle = col; mctx.fillRect(((o.x + XR) / (2 * XR)) * w - 1.5, h - o.s * k - 1.5, 3, 3); };
  L.sites.forEach((o) => dot(o, GUN)); L.waves.forEach((o) => dot(o, AIR));
  const y1 = h - view.s * k, y0 = y1 - span() * k; mctx.strokeStyle = '#fff'; mctx.lineWidth = 2; mctx.strokeRect(1, Math.max(1, y0), w - 2, Math.min(h - 1, y1) - Math.max(1, y0));
}

// ---------------------------------------------------------------- changing the level
/** One finished change: remembered for undo, and saved as the level a test flight plays. */
function commit() {
  const j = JSON.stringify(L); if (j === undo[undo.length - 1]) return;
  undo.push(j); if (undo.length > 200) undo.shift(); redo.length = 0; store.save('@edit', L); buttons();
}
function restore() { L = JSON.parse(undo[undo.length - 1]); sel = null; store.save('@edit', L); $('name').value = L.name; rebuild(); panels(); post(); }
const undoIt = () => { if (undo.length > 1) { redo.push(undo.pop()); restore(); } }, redoIt = () => { if (redo.length) { undo.push(redo.pop()); restore(); } };
const buttons = () => { $('undo').disabled = undo.length < 2; $('redo').disabled = !redo.length; $('saved').textContent = store.names().includes(L.name) && JSON.stringify(store.load(L.name)) === JSON.stringify(tidy(clone(L))) ? 'saved' : 'not saved'; };
function open(level) { L = tidy(clone(level)); sel = null; view.s = LOW; commit(); rebuild(); panels(); }

/** What is under a point of the map: waves and guns first, then islands, then bridges. */
function pick(p) {
  let best = null, near = 3.2;
  for (const list of ['waves', 'sites']) L[list].forEach((o, i) => { const q = Math.hypot(p.x - o.x, p.s - o.s); if (q < near) { near = q; best = { list, i }; } });
  if (!best) L.isles.forEach((o, i) => { const q = Math.hypot(p.x - o.x, p.s - o.s); if (q < o.r && q < near + 20) { near = q - 20; best = { list: 'isles', i }; } });
  if (!best) L.bridges.forEach((s, i) => { if (Math.abs(p.s - s) < DAM + 0.8) best = { list: 'bridges', i }; });
  return best;
}
const onBridge = (s) => { const b = L.bridges.find((q) => Math.abs(q - s) < 3.6); return b ?? s; };
const reach = (ref) => (ref.list === 'isles' ? L.isles[ref.i].r + 2 : 8);
function remove(ref) { const o = item(ref), far = reach(ref); L[ref.list].splice(ref.i, 1); sel = null; if (ref.list !== 'waves') dirty(o.s, far); else redraw(); }
/** Push one bank towards the pointer between two points of a stroke. Rows near the stroke follow a little, so the line stays smooth. */
function push(side, a, b, soften) {
  const arr = L[side], lo = Math.min(a.s, b.s) - STEP / 2, hi = Math.max(a.s, b.s) + STEP / 2, i0 = Math.max(0, Math.ceil((lo - brush) / STEP)), i1 = Math.min(arr.length - 1, Math.floor((hi + brush) / STEP)), was = arr.slice();
  for (let i = i0; i <= i1; i++) {
    const s = i * STEP, out = s < lo ? lo - s : s > hi ? s - hi : 0, wgt = out ? (1 - out / brush) ** 2 * 0.3 : 1;
    if (soften) arr[i] += ((was[Math.max(0, i - 1)] + was[Math.min(arr.length - 1, i + 1)]) / 2 - was[i]) * 0.5 * (out ? wgt : 1);
    else { const t = Math.abs(b.s - a.s) > 0.01 ? clamp((s - a.s) / (b.s - a.s), 0, 1) : 1; arr[i] += (a.x + (b.x - a.x) * t - arr[i]) * wgt; }
    arr[i] = r1(side === 'left' ? clamp(arr[i], -40, L.right[i] - 8) : clamp(arr[i], L.left[i] + 8, 40));
  }
  dirty((lo + hi) / 2, (hi - lo) / 2 + brush + 2 * STEP + 2);
}

const at = (e) => { const r = map.getBoundingClientRect(), sc = scale(); return { x: (e.clientX - r.left - r.width / 2) / sc, s: view.s + (r.bottom - e.clientY) / sc }; };
map.onpointerdown = (e) => {
  if (e.button) return; map.setPointerCapture(e.pointerId); const p = at(e), s = clamp(r1(p.s), 0, L.length - 0.1), x = r1(p.x);
  drag = { p, moved: false };
  if (tool === 'select') { sel = pick(p); if (sel) { const o = item(sel); drag.off = { x: o.x - p.x, s: o.s - p.s }; } panels(); }
  else if (tool === 'erase') { const hit = pick(p); if (hit) remove(hit); }
  else if (tool === 'coast') { const i = clamp(Math.round(p.s / STEP), 0, L.left.length - 1); drag.side = Math.abs(p.x - L.left[i]) < Math.abs(p.x - L.right[i]) ? 'left' : 'right'; push(drag.side, p, p, e.shiftKey); }
  else if (tool === 'isle') { L.isles.push({ s, x, r: 5 }); sel = { list: 'isles', i: L.isles.length - 1 }; dirty(s, 8); }
  else if (tool === 'bridge') { const b = Math.round(s); if (!L.bridges.some((q) => Math.abs(q - b) < 8)) { L.bridges.push(b); sel = { list: 'bridges', i: L.bridges.length - 1 }; dirty(b, 8); } }
  else if (SITES[tool]) { L.sites.push({ kind: tool, s: onBridge(s), x: clamp(x, -30, 30) }); sel = { list: 'sites', i: L.sites.length - 1 }; dirty(s, 10); }
  else if (WAVES[tool]) { L.waves.push({ kind: tool, s, x: clamp(x, -24, 24) }); sel = { list: 'waves', i: L.waves.length - 1 }; }
  redraw();
};
map.onpointermove = (e) => {
  const p = at(e); hover = p; redraw(); if (!drag) return; drag.moved = true;
  if (tool === 'coast') push(drag.side, drag.p, p, e.shiftKey);
  else if (tool === 'erase') { const hit = pick(p); if (hit) remove(hit); }
  else if (tool === 'isle' && sel) { const o = L.isles[sel.i], far = o.r + 3; o.r = r1(clamp(Math.hypot(p.x - o.x, p.s - o.s), 3, 16)); dirty(o.s, Math.max(far, o.r + 3)); }
  else if (tool === 'select' && sel && drag.off) {
    const o = item(sel), s = clamp(r1(p.s + drag.off.s), 0, L.length - 0.1), x = r1(p.x + drag.off.x), was = o.s, far = reach(sel);
    if (sel.list === 'bridges') { const b = Math.round(s); for (const q of L.sites) if (q.s === was) q.s = b; L.bridges[sel.i] = b; }
    else { o.s = sel.list === 'sites' ? onBridge(s) : s; o.x = clamp(x, sel.list === 'waves' ? -24 : -30, sel.list === 'waves' ? 24 : 30); }
    if (sel.list !== 'waves') { const now = item(sel).s; dirty((was + now) / 2, Math.abs(was - now) / 2 + far); }
  }
  drag.p = p;
};
map.onpointerup = map.onpointercancel = () => { if (!drag) return; drag = null; commit(); panels(); };
map.onpointerleave = () => { hover = null; redraw(); };
/** Zoom in or out around the middle of what is shown. */
function zoomBy(k) { const mid = view.s + span() / 2; zoom = clamp(zoom * k, 3.5, 20); view.s = mid - span() / 2; redraw(); }
map.addEventListener('wheel', (e) => { e.preventDefault(); if (e.ctrlKey || e.metaKey) zoomBy(Math.exp(-e.deltaY * 0.01)); else { view.s -= e.deltaY / zoom; redraw(); } }, { passive: false });
$('zoomIn').onclick = () => zoomBy(1.25); $('zoomOut').onclick = () => zoomBy(0.8);
const jump = (e) => { const r = mini.getBoundingClientRect(); view.s = ((r.bottom - e.clientY) / r.height) * L.length - span() / 2; redraw(); };
mini.onpointerdown = (e) => { mini.setPointerCapture(e.pointerId); mini.onpointermove = jump; jump(e); }; mini.onpointerup = () => { mini.onpointermove = null; };

// ---------------------------------------------------------------- tools
const TOOLS = [
  ['Edit'], ['select', 'Select, move', 'V', '<b>Select</b>: click a thing to pick it, drag to move it, Delete removes it. Arrow keys nudge.'], ['erase', 'Erase', 'E', '<b>Erase</b>: click or drag over things to remove them.'],
  ['River'], ['coast', 'Draw coast', 'C', '<b>Draw coast</b>: drag near a bank and it follows the pointer. Hold Shift to smooth it instead. The yellow line is what you drew, the shore adds its own roughness.'], ['isle', 'Island', 'I', '<b>Island</b>: press where it should be and drag out its size. Trees grow on it, and trees cost a cannon.'],
  ['Enemy works'], ['bridge', 'Bridge', 'B', '<b>Bridge</b>: click to lay one right across. Cannons placed on it stand on the deck.'], ['turret', 'Cannon', 'T'], ['pump', 'Sludge pump', 'P'],
  ['Waves'], ['ribs', '', '1'], ['beetles', '', '2'], ['vee', '', '3'], ['mines', '', '4'], ['raft', '', '5'], ['barge', '', '6'],
].map(([id, name, key, help]) => (name === undefined ? { head: id } : { id, key, name: name || (WAVES[id] || SITES[id]).name, help: help || `<b>${(WAVES[id] || SITES[id]).name}</b>: ${(WAVES[id] || SITES[id]).note} Click on the map to place one${WAVES[id] ? ': it shows up when that spot reaches the top of the screen.' : '.'}` }));
function setTool(id) { tool = id; for (const b of $('tools').querySelectorAll('button')) b.classList.toggle('on', b.dataset.tool === id); $('hint').innerHTML = TOOLS.find((t) => t.id === id).help; map.style.cursor = id === 'select' ? 'default' : 'crosshair'; redraw(); }
for (const t of TOOLS) {
  if (t.head) { $('tools').append(el('h3', { textContent: t.head })); continue; }
  const c = el('canvas', { width: 56, height: 56 }); glyph(c.getContext('2d'), t.id, 28, 28, 20);
  const b = el('button', { onclick: () => setTool(t.id) }, c, el('span', { textContent: t.name }), el('kbd', { textContent: t.key })); b.dataset.tool = t.id; $('tools').append(b);
}

// ---------------------------------------------------------------- side panels
const range = (label, min, max, stepBy, obj, key, fmt, live, done = commit) => {
  const out = el('output', { textContent: fmt(obj[key]) }), input = el('input', { type: 'range', min, max, step: stepBy, value: obj[key] });
  input.oninput = () => { obj[key] = +input.value; out.textContent = fmt(obj[key]); live?.(); }; input.onchange = () => done();
  return el('label', { className: 'row' }, el('span', { textContent: label }), input, out);
};
const pickFrom = (options, value, onchange) => { const s = el('select', { onchange: () => onchange(s.value) }); for (const [v, text] of options) s.append(el('option', { value: v, textContent: text, selected: v === value })); return s; };
const h2 = (t) => el('h2', { textContent: t }), note = (t) => el('p', { textContent: t }), pct = (v) => `${Math.round(v * 100)}%`, num = (v) => String(r1(v)), secs = (v) => `${(+v).toFixed(2)} s`;
const panels = () => { levelPanel(); if (tab === 'boss') bossPanel(); if (tab === 'files') filesPanel(); buttons(); };

function levelPanel() {
  const box = $('tab-level'), o = item(sel); box.replaceChildren();
  if (o) {
    const kinds = sel.list === 'waves' ? WAVES : sel.list === 'sites' ? SITES : null, title = kinds ? kinds[o.kind].name : sel.list === 'isles' ? 'Island' : 'Bridge';
    const field = (label, key, min, max) => { const i = el('input', { type: 'number', value: o[key], min, max, step: 0.5, onchange: () => { const v = clamp(+i.value || 0, min, max), was = o.s; if (sel.list === 'bridges') { for (const q of L.sites) if (q.s === was) q.s = Math.round(v); L.bridges[sel.i] = Math.round(v); } else o[key] = v; if (sel.list !== 'waves') dirty((was + v) / 2, Math.abs(was - v) / 2 + 20); commit(); panels(); redraw(); } }); return el('label', { className: 'row2' }, el('span', { textContent: label }), i); };
    box.append(el('div', { className: 'box sel' },
      el('div', { className: 'head' }, kinds ? pickFrom(Object.entries(kinds).map(([k, v]) => [k, v.name]), o.kind, (v) => { o.kind = v; commit(); panels(); redraw(); }) : el('b', { textContent: title }), el('button', { textContent: 'Delete', onclick: () => { remove(sel); commit(); panels(); } })),
      kinds ? el('p', { textContent: kinds[o.kind].note }) : null,
      field('Distance from start', 's', 0, L.length - 1), sel.list === 'bridges' ? null : field('Across (0 = middle)', 'x', -30, 30), sel.list === 'isles' ? field('Size', 'r', 3, 16) : null,
      sel.list === 'waves' ? note(`Shows up ${time(Math.max(0, o.s - 28))} into the flight.`) : null));
  }
  box.append(h2('River'), el('label', { className: 'row2' }, el('span', { textContent: 'Length' }), pickFrom(Array.from({ length: (MAX_LENGTH - MIN_LENGTH) / 200 + 1 }, (_, i) => MIN_LENGTH + i * 200).map((v) => [String(v), `${v}  (${time(v)} to the monster)`]), String(L.length), (v) => { L.length = +v; open(L); })),
    range('Coast roughness', 0, 1.5, 0.05, L, 'rough', pct, rebuild), range('Sandbars', 0, 1.5, 0.05, L, 'sandbars', pct, rebuild), note('Roughness 0% makes the shore exactly the line you drew. Sandbars are small islands the river makes by itself.'),
    el('label', { className: 'row' }, el('span', { textContent: 'Coast brush' }), (() => { const i = el('input', { type: 'range', min: 4, max: 40, step: 1, value: brush }); i.oninput = () => { brush = +i.value; i.nextSibling.textContent = brush; }; return i; })(), el('output', { textContent: brush })),
    h2('Water'), ...['First time through', 'Second time', 'Third time'].map((t, i) => el('label', { className: 'row2' }, el('span', { textContent: t }), pickFrom(WATERS.map((v) => [v, v]), L.waters[i], (v) => { L.waters[i] = v; commit(); }))), note('When the monster is dead the same river comes round again, harder, in the next water.'),
    h2('Music'), ...['First time through', 'Second time', 'Third time'].map((t, i) => el('label', { className: 'row2' }, el('span', { textContent: t }), pickFrom(Object.entries(TUNES), L.music[i], (v) => { L.music[i] = v; commit(); }))), note('The monster brings its own tune: pick it under End monster. In the game, J steps through all the tunes.'),
    h2('On this river'), note(`${L.waves.length} waves, ${L.sites.filter((q) => q.kind === 'turret').length} cannons, ${L.sites.filter((q) => q.kind === 'pump').length} pumps, ${L.bridges.length} bridges, ${L.isles.length} drawn islands. End monster: ${L.boss.name}.`),
    note('The dashed lines down the sides are as far as the ship can fly. Dark green is forest: flying into trees costs a cannon.'));
}

// ---- end monster
const SLIDERS = [['hp', 'Hits on the eye', 20, 800, 5, num], ['armHp', 'Hits per arm', 1, 80, 1, num], ['arms', 'Arms', 0, 8, 1, num], ['spikes', 'Spikes', 0, 16, 1, num], ['size', 'Size', 0.6, 1.4, 0.05, pct], ['eye', 'Eye open', 0.08, 1, 0.02, pct], ['sway', 'Side to side', 0, 2.4, 0.1, pct], ['fire', 'Fire', 0, 2.5, 0.1, pct], ['smoke', 'Smoke', 0, 2.5, 0.1, pct], ['veil', 'Smoke over the eye', 0, 2.5, 0.1, pct]];
const COLORS = [['skin', 'Skin'], ['slime', 'Slime'], ['glow', 'Glow'], ['eye', 'Eye'], ['rim', 'Eye rim, arm tips'], ['armour', 'Lids, spikes']];
/** The robot crab has the same settings under other names. */
const WORDS = { armHp: 'Hits per claw', arms: 'Claws' }, PAINT = { skin: 'Shell', slime: 'Trim', glow: 'Lights', eye: 'Eye', rim: 'Eye rim, claw guns', armour: 'Legs, joints' };
let face = null;
/** Tell the live fight about the monster as it is now. */
const post = (again) => { face && drawFace(); if (tab === 'boss') $('bossFrame').contentWindow?.postMessage({ type: 'sludge-boss', boss: L.boss, again: !!again }, location.origin); };
const drawFace = () => { const c = face.getContext('2d'); c.clearRect(0, 0, face.width, face.height); drawBoss(c, L.boss, face.width / 2, face.height * 0.4, 9); };
function bossPanel() {
  const box = $('tab-boss'), b = L.boss, machine = !!RIGS[b.type]?.crab; box.replaceChildren();
  const cards = el('div', { className: 'cards' });
  for (const [key, preset] of Object.entries(BOSSES)) { const c = el('canvas', { width: 300, height: 200 }); drawBoss(c.getContext('2d'), preset, 150, 78, 7.5); cards.append(el('button', { className: `card${JSON.stringify(preset) === JSON.stringify(b) ? ' on' : ''}`, title: `Start from the ${preset.name}`, onclick: () => { L.boss = clone(BOSSES[key]); commit(); bossPanel(); post(true); redraw(); } }, c, el('span', { textContent: preset.name }))); }
  face = el('canvas', { width: 520, height: 330, style: 'width:100%;border-radius:5px;background:#0d2a40' });
  const name = el('input', { type: 'text', value: b.name, maxLength: 30, oninput: () => { b.name = name.value; }, onchange: () => { commit(); redraw(); } });
  box.append(h2('Pick a monster'), cards, note('Picking one replaces every setting below. Undo brings yours back.'),
    h2('This monster'), face, el('label', { className: 'row2' }, el('span', { textContent: 'Name' }), name),
    el('label', { className: 'row2' }, el('span', { textContent: 'Body' }), pickFrom(Object.entries(RIGS).map(([k, v]) => [k, v.name]), b.type, (v) => { b.type = v; if (RIGS[v].crab) b.arms = Math.min(2, b.arms); commit(); bossPanel(); post(); redraw(); })),
    el('label', { className: 'row2' }, el('span', { textContent: 'Fight music' }), pickFrom(Object.entries(TUNES), b.music, (v) => { b.music = v; commit(); post(); })),
    ...SLIDERS.filter(([key]) => !(machine && key === 'spikes')).map(([key, label, min, max, st, fmt]) => range(machine && WORDS[key] ? WORDS[key] : label, min, machine && key === 'arms' ? 2 : max, st, b, key, fmt, () => { post(); redraw(); })),
    machine ? null : el('label', { className: 'check' }, el('input', { type: 'checkbox', checked: b.junk, onchange: (e) => { b.junk = e.target.checked; commit(); post(); redraw(); } }), 'Swallowed factory parts, with smoking chimneys'),
    note('She can only be hurt in the eye, and only while it is open. With the arms or claws shot off it stays open most of the time. Smoke over the eye builds as she is hurt, so the last hits have to be found.'),
    h2('Colours'), el('div', { className: 'colors' }, ...COLORS.map(([key, label]) => { if (machine) label = PAINT[key]; const i = el('input', { type: 'color', value: b.colors[key], oninput: () => { b.colors[key] = i.value; post(); redraw(); }, onchange: commit }); return el('label', {}, label, i); })),
    h2('Attacks'), note('Every attack has one way through. A phase starts when her health drops below its mark.'));
  b.phases.forEach((ph, pi) => {
    const again = () => { commit(); bossPanel(); post(); };
    const part = el('div', { className: 'box' }, el('div', { className: 'head' }, el('b', { textContent: pi ? `Phase ${pi + 1}` : 'Phase 1: from full health' }), pi ? el('button', { className: 'x', textContent: 'Remove phase', onclick: () => { b.phases.splice(pi, 1); again(); } }) : null));
    if (pi) part.append(range('Starts below', 0.05, 0.95, 0.05, ph, 'below', pct, null, () => { b.phases.sort((p, q) => q.below - p.below); again(); }));
    part.append(el('label', { className: 'check' }, el('input', { type: 'checkbox', checked: ph.turns, onchange: (e) => { ph.turns = e.target.checked; again(); } }), 'One attack at a time, in turns'));
    if (ph.turns) part.append(range('Each turn lasts', 2, 15, 0.5, ph, 'hold', (v) => `${v} s`, post));
    ph.attacks.forEach((a, ai) => {
      const def = ATTACKS[a.kind];
      part.append(el('div', { className: 'box', style: 'background:#171c22' },
        el('div', { className: 'head' }, pickFrom(Object.entries(ATTACKS).map(([k, v]) => [k, v.name]), a.kind, (v) => { const q = ATTACKS[v]; Object.assign(a, { kind: v, every: q.every[2], n: q.n[2], speed: q.speed[2] }); again(); }), el('button', { className: 'x', textContent: 'Remove', title: 'Remove this attack', onclick: () => { ph.attacks.splice(ai, 1); again(); } })),
        el('p', { className: 'tip', textContent: def.tip }),
        range('Every', def.every[0], def.every[1], def.every[1] > 1 ? 0.05 : 0.01, a, 'every', secs, post), range(def.label, def.n[0], def.n[1], 1, a, 'n', num, post), range('Shot speed', def.speed[0], def.speed[1], 0.5, a, 'speed', num, post)));
    });
    if (ph.attacks.length < 5) part.append(el('button', { textContent: '+ Add an attack', onclick: () => { const used = ph.attacks.map((a) => a.kind), kind = Object.keys(ATTACKS).find((k) => !used.includes(k)) || 'aimed', q = ATTACKS[kind]; ph.attacks.push({ kind, every: q.every[2], n: q.n[2], speed: q.speed[2] }); again(); } }));
    box.append(part);
  });
  if (b.phases.length < 3) box.append(el('button', { textContent: '+ Add a phase', onclick: () => { const last = b.phases[b.phases.length - 1]; b.phases.push({ below: r1(Math.max(0.1, last.below / 2)), turns: false, hold: 5, attacks: clone(last.attacks) }); commit(); bossPanel(); post(); } }));
  drawFace();
}

// ---- levels
function filesPanel() {
  const box = $('tab-files'), names = store.names(), list = el('div', { className: 'list' }); box.replaceChildren();
  for (const n of names) list.append(el('div', {}, el('b', { textContent: n }), el('button', { textContent: 'Open', onclick: () => { open(store.load(n)); $('name').value = L.name; filesPanel(); } }), el('button', { textContent: 'Play', title: 'Play it in the full game, in a new tab', onclick: () => window.open(`./?level=${encodeURIComponent(n)}`, '_blank') }), (() => { const b = el('button', { textContent: 'Delete', onclick: () => { if (b.textContent === 'Delete') { b.textContent = 'Sure?'; setTimeout(() => { b.textContent = 'Delete'; }, 2500); } else { store.remove(n); panels(); } } }); return b; })()));
  const length = pickFrom([['400', '400'], ['600', '600'], ['800', '800'], ['1200', '1200'], ['1600', '1600']], '600', () => {});
  const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => { const f = file.files[0]; if (!f) return; try { open(JSON.parse(await f.text())); $('name').value = L.name; panels(); say(`Opened ${f.name}`); } catch { say('That file is not a level'); } file.value = ''; } });
  box.append(h2('Saved in this browser'), names.length ? list : note('Nothing saved yet. Save keeps the level under its name, in this browser only.'),
    el('div', { className: 'btns' }, el('button', { className: 'go', textContent: `Save "${L.name}"`, onclick: save })),
    h2('Start again'), el('div', { className: 'btns' }, el('button', { textContent: 'Empty river, length', onclick: () => { open(blankLevel(+length.value)); $('name').value = L.name; setTab('level'); } }), length, el('button', { textContent: 'The built-in level', onclick: () => { open({ ...defaultLevel(), name: 'My Sludge River' }); $('name').value = L.name; setTab('level'); } })), note('Both can be undone.'),
    h2('As a file'), el('div', { className: 'btns' }, el('button', { textContent: 'Download', onclick: () => { const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(tidy(clone(L)))], { type: 'application/json' })), download: `${L.name.replace(/[^\w-]+/g, '-').toLowerCase() || 'level'}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); } }), el('button', { textContent: 'Open a file', onclick: () => file.click() }), file), note('A level is one small JSON file: send it to someone and they can open it here.'));
}
const say = (text) => { $('saved').textContent = text; };
function save() { L.name = $('name').value.trim() || 'River'; $('name').value = L.name; commit(); store.save(L.name, tidy(clone(L))); panels(); say('saved'); }

function setTab(next) {
  tab = next; for (const b of document.querySelectorAll('.tabs button')) b.classList.toggle('on', b.dataset.tab === tab);
  for (const t of ['level', 'boss', 'files']) $(`tab-${t}`).hidden = t !== tab;
  // The end monster is tuned against the real thing: the game runs beside the sliders, parked at the boss
  const live = tab === 'boss'; $('bossView').hidden = !live; $('tools').style.visibility = live ? 'hidden' : '';
  if (live) { store.save('@edit', L); $('god').checked = true; $('bossFrame').src = './index.html?level=%40edit&auto=1&boss=1&god=1'; } else $('bossFrame').removeAttribute('src');
  panels(); redraw();
}
for (const b of document.querySelectorAll('.tabs button')) b.onclick = () => setTab(b.dataset.tab);
$('god').onchange = (e) => $('bossFrame').contentWindow?.postMessage({ type: 'sludge-god', on: e.target.checked }, location.origin);
$('again').onclick = () => post(true);

// ---------------------------------------------------------------- flying it
function fly(from) {
  store.save('@edit', L); $('flight').hidden = false; if (tab === 'boss') $('bossFrame').removeAttribute('src');
  const f = $('flightFrame'); f.src = `./index.html?level=%40edit&auto=1${from > 0 ? `&start=${from.toFixed(3)}` : ''}`; f.onload = () => f.contentWindow.focus();
}
function landed() { if ($('flight').hidden) return; $('flight').hidden = true; $('flightFrame').removeAttribute('src'); if (tab === 'boss') setTab('boss'); }
$('play').onclick = () => fly(0); $('playHere').onclick = () => fly(clamp((view.s + 5) / L.length, 0, 0.97)); $('land').onclick = landed;
addEventListener('message', (e) => { if (e.origin === location.origin && e.data?.type === 'sludge-close') landed(); });

$('undo').onclick = () => undoIt(); $('redo').onclick = () => redoIt(); $('save').onclick = save;
$('name').oninput = () => { L.name = $('name').value; }; $('name').onchange = () => { L.name = $('name').value.trim() || 'River'; commit(); panels(); };
addEventListener('keydown', (e) => {
  if (e.code === 'Escape') return landed();
  if (!$('flight').hidden || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range') return;
  if ((e.metaKey || e.ctrlKey) && e.code === 'KeyZ') { e.preventDefault(); return e.shiftKey ? redoIt() : undoIt(); }
  if (e.metaKey || e.ctrlKey || tab === 'boss') return;
  const t = TOOLS.find((q) => q.key && (e.code === `Key${q.key}` || e.code === `Digit${q.key}`)); if (t) return setTool(t.id);
  if ((e.code === 'Delete' || e.code === 'Backspace') && sel) { e.preventDefault(); remove(sel); commit(); panels(); }
  else if (/^Arrow/.test(e.code) && sel) {
    e.preventDefault(); const o = item(sel), k = e.shiftKey ? 5 : 1, was = o.s, ds = (e.code === 'ArrowUp') - (e.code === 'ArrowDown'), dx = (e.code === 'ArrowRight') - (e.code === 'ArrowLeft');
    if (sel.list === 'bridges') { const b = clamp(was + ds * k, 0, L.length - 1); for (const q of L.sites) if (q.s === was) q.s = b; L.bridges[sel.i] = b; } else { o.s = clamp(o.s + ds * k, 0, L.length - 0.1); o.x = clamp(o.x + dx * k, -30, 30); }
    if (sel.list !== 'waves') dirty(was, reach(sel) + k + 2); commit(); panels(); redraw();
  } else if (e.code === 'PageUp' || e.code === 'PageDown') { view.s += (e.code === 'PageUp' ? 0.8 : -0.8) * span(); redraw(); }
});
new ResizeObserver(redraw).observe($('stage'));
$('name').value = L.name; store.save('@edit', L); setTool('select'); rebuild(); panels();
document.fonts?.ready.then(redraw);
