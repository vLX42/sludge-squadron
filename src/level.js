// A level as plain data: this is what the editor saves and what the game plays.
//   s       distance from the start of the level, 0 to length. The boss waits at the far end.
//   x       across the river, 0 in the middle of the screen. The ship can reach -21 to 21.
//   left, right   the two banks, one x for every STEP of s
import { makeTerrain, STEP } from './terrain.js';

export const VERSION = 1, MIN_LENGTH = 400, MAX_LENGTH = 1600, WATERS = ['Super blue', 'Coral sea', 'Cold steel', 'Green basin'];
/** The tunes in public/music that can play over a river or a fight. They are written in music/songs.mjs. */
export const TUNES = { stage: 'River Raid (metal)', boss: 'Sludge Mother (metal)', rave: 'Toxic Rave (breakbeat, hoover)', outfall: 'Outfall Riot (guitar and breaks)', barge: 'Bomb the Barge (hip house)', acid: 'Acid Drain (303 acid)', title: 'Sludge Squadron (title)' };
const MUSIC = ['stage', 'rave', 'outfall'];
/** What can be put on the map. Air waves fly a set path, the rest float where the water is deep enough. */
export const WAVES = {
  ribs: { name: 'Rib swarm', note: 'Six small flyers in a weaving line. They do not shoot.' },
  beetles: { name: 'Beetle snake', note: 'Five gunships that swing wide across the river.' },
  vee: { name: 'Vee dive', note: 'Five gunships in a fast dive, point first.' },
  mines: { name: 'Mine field', note: 'Floating mines that burst into six shots.' },
  raft: { name: 'Gun raft', note: 'Floats in place and fires rings.' },
  barge: { name: 'Gun barge', note: 'Sails towards you firing fans. Leaves a cannon or a bomb.' },
};
export const SITES = { turret: { name: 'Cannon', note: 'Fires rows of three at the ship. On a bridge it stands on the deck.' }, pump: { name: 'Sludge pump', note: 'Does not shoot. Tough, and worth a bomb or a cannon.' } };

/**
 * Boss attacks. Each has one way through that can be learned. every = seconds between shots or volleys, n = see label, speed = shot speed.
 * Ranges are [lowest, highest, usual].
 */
export const ATTACKS = {
  aimed: { name: 'Arm shots', tip: 'Aimed at you from an arm tip. Keep moving sideways, or shoot the arms off first.', every: [0.4, 4, 1.5], n: [1, 5, 2], label: 'Shots in a row', speed: [5, 16, 10.5] },
  ring: { name: 'Eye ring', tip: 'A ring from the eye, only while it is open. Every other ring is turned half a step: sit in a gap, then shift.', every: [0.5, 4, 1.6], n: [6, 24, 11], label: 'Shots in the ring', speed: [4, 13, 7.5] },
  spiral: { name: 'Sprinkler', tip: 'Streams that turn steadily. Circle with them, never against them.', every: [0.06, 0.5, 0.13], n: [1, 5, 2], label: 'Streams', speed: [4, 13, 7] },
  sweep: { name: 'Wiper', tip: 'A stream that swings from side to side. Wait at one edge and cross right behind it.', every: [0.05, 0.4, 0.1], n: [1, 3, 1], label: 'Streams', speed: [5, 15, 9] },
  wall: { name: 'Wall with a gap', tip: 'A row right across the river. The gap walks left to right and back: go where it will be next.', every: [0.8, 5, 1.9], n: [1, 2, 1], label: 'Gaps', speed: [3, 10, 5.5] },
  spokes: { name: 'Spokes', tip: 'Straight lines that hold still for two seconds, then jump half a step. Stand between two, and move in the pause.', every: [0.08, 0.4, 0.14], n: [4, 16, 9], label: 'Spokes', speed: [5, 15, 9] },
  crabs: { name: 'Crab drones', tip: 'Small crabs jump out of her back and come after you. They turn slowly: shoot them on the way in, or sidestep late and they fly past.', every: [1.5, 8, 3.5], n: [1, 4, 2], label: 'Crabs per launch', speed: [4, 12, 7.5] },
  shotgun: { name: 'Shotgun', tip: 'A wide cone at mixed speeds, aimed where you are. One long sidestep clears it, small moves do not.', every: [0.8, 5, 2.2], n: [3, 15, 9], label: 'Shots in the cone', speed: [5, 14, 8.5] },
};
/** Body half-size, how far the arms reach and how thick they are, where they sit (angle 0 points at the player), and the size of the eye. */
export const RIGS = {
  mother: { name: 'Blob', body: [6.2, 3.1, 4.6], reach: 1, thick: 1, fan: [1.1, 2.5], eye: 1 },
  kraken: { name: 'Dome', body: [4.7, 4.1, 4.9], reach: 1.3, thick: 0.72, fan: [0.75, 2.75], eye: 0.9 },
  furnace: { name: 'Slab', body: [7.4, 2.5, 4.3], reach: 0.75, thick: 1.4, fan: [1.25, 1.9], eye: 1.15 },
  urchin: { name: 'Ball', body: [4.5, 3.7, 4.5], reach: 0.85, thick: 0.85, fan: [0.9, 2.4], eye: 1.05 },
  crab: { name: 'Robot crab', body: [6.7, 2.3, 4.4], reach: 1, thick: 1, fan: [0.9, 0.9], eye: 0.9, crab: true },
};
/** Arms sit in pairs along the sides; an odd one out goes at the back. */
export const armAngles = (type, n) => { const fan = (RIGS[type] || RIGS.mother).fan, half = Math.floor(n / 2); return Array.from({ length: n }, (_, i) => { if (i >= half * 2) return Math.PI; const a = fan[0] + (fan[1] - fan[0]) * (half > 1 ? (i % half) / (half - 1) : 0.5); return i < half ? -a : a; }); };
const at = (kind, every, n, speed) => ({ kind, every, n, speed });
/** The end monsters to pick from. Everything in them can be changed in the editor. */
export const BOSSES = {
  mother: {
    type: 'mother', music: 'boss', name: 'Sludge Mother', hp: 200, armHp: 16, arms: 6, size: 1, spikes: 0, junk: true, eye: 0.24, sway: 1, fire: 1, smoke: 1, veil: 1,
    colors: { skin: '#211c28', slime: '#616b2b', glow: '#a1cc40', eye: '#deff4a', rim: '#ff8521', armour: '#4a5058' },
    phases: [{ below: 1, turns: false, hold: 5, attacks: [at('aimed', 1.5, 2, 10.5), at('ring', 1.6, 11, 7.5)] }, { below: 0.4, turns: false, hold: 5, attacks: [at('aimed', 1.1, 2, 10.5), at('ring', 0.95, 15, 7.5)] }],
  },
  kraken: {
    type: 'kraken', music: 'acid', name: 'Bilge Kraken', hp: 260, armHp: 10, arms: 8, size: 1.05, spikes: 0, junk: false, eye: 0.3, sway: 1.3, fire: 0.6, smoke: 0.5, veil: 0.6,
    colors: { skin: '#0d2226', slime: '#1f6f6a', glow: '#35e0c8', eye: '#fff06a', rim: '#ff4a2e', armour: '#2b3138' },
    phases: [{ below: 1, turns: true, hold: 6, attacks: [at('spiral', 0.13, 2, 7), at('aimed', 0.9, 3, 10)] }, { below: 0.5, turns: false, hold: 5, attacks: [at('spiral', 0.14, 3, 7), at('sweep', 0.12, 1, 9)] }],
  },
  furnace: {
    type: 'furnace', music: 'outfall', name: 'Slag Furnace', hp: 320, armHp: 24, arms: 2, size: 1, spikes: 0, junk: true, eye: 0.34, sway: 0.4, fire: 2, smoke: 1.6, veil: 1.5,
    colors: { skin: '#2a1a12', slime: '#8a3d16', glow: '#ff8a1e', eye: '#ffd23a', rim: '#ff3b12', armour: '#5b5148' },
    phases: [{ below: 1, turns: false, hold: 5, attacks: [at('wall', 1.9, 1, 5.5), at('shotgun', 2.6, 9, 8.5)] }, { below: 0.4, turns: true, hold: 5, attacks: [at('wall', 1.3, 1, 6.5), at('spokes', 0.14, 9, 9)] }],
  },
  urchin: {
    type: 'urchin', music: 'barge', name: 'Tar Urchin', hp: 180, armHp: 12, arms: 4, size: 0.85, spikes: 12, junk: false, eye: 0.36, sway: 1.8, fire: 0.8, smoke: 0.8, veil: 0.8,
    colors: { skin: '#15171a', slime: '#3b4046', glow: '#f2b01e', eye: '#ff6a1e', rim: '#ffe27a', armour: '#c9c2ae' },
    phases: [{ below: 1, turns: true, hold: 5, attacks: [at('spokes', 0.14, 8, 9), at('ring', 1.2, 13, 7)] }, { below: 0.45, turns: false, hold: 5, attacks: [at('spokes', 0.16, 6, 9), at('sweep', 0.11, 2, 8.5)] }],
  },
  crab: {
    type: 'crab', music: 'rave', name: 'Dredger Crab', hp: 280, armHp: 30, arms: 2, size: 1, spikes: 0, junk: false, eye: 0.3, sway: 1.6, fire: 1, smoke: 1.2, veil: 0.8,
    colors: { skin: '#d98a1a', slime: '#262b31', glow: '#ff5a1e', eye: '#ff3020', rim: '#ffc21e', armour: '#6b747e' },
    phases: [{ below: 1, turns: false, hold: 5, attacks: [at('crabs', 3.5, 2, 7.5), at('aimed', 1.4, 3, 10)] }, { below: 0.5, turns: true, hold: 5, attacks: [at('crabs', 2.2, 3, 8.5), at('shotgun', 1.8, 9, 8.5), at('wall', 1.6, 1, 6)] }],
  },
};
export const clone = (o) => JSON.parse(JSON.stringify(o));
const clamp = (x, a, b) => Math.min(b, Math.max(a, Number.isFinite(+x) ? +x : a)), r1 = (x) => Math.round(x * 10) / 10;

/** The level the game ships with: the river and the script it has always had, written out as data. */
export function defaultLevel() {
  const L = 800, OLD = 400, TAU = Math.PI * 2, LANE = 5.2;
  const lake = (z) => { const t = Math.min(1, Math.max(0, (Math.abs(z - Math.round(z / OLD) * OLD) - 62) / (34 - 62))); return t * t * (3 - 2 * t); };
  const cen = (z) => { const a = (z / OLD) * TAU; return (5.5 * Math.sin(a * 2 + 0.4) + 3 * Math.sin(a * 5 + 2)) * (1 - lake(z)); };
  const wid = (z) => { const a = (z / OLD) * TAU; return 19 + (3.5 * Math.sin(a * 3 + 1) + 2 * Math.sin(a * 7)) * (1 - lake(z)) + 4 * lake(z); };
  const level = { version: VERSION, name: 'Sludge River', length: L, waters: ['Super blue', 'Coral sea', 'Cold steel'], music: [...MUSIC], rough: 1, sandbars: 1, left: [], right: [], isles: [], sites: [], bridges: [], waves: [], boss: clone(BOSSES.mother) };
  for (let s = 0; s < L; s += STEP) { level.left.push(r1(cen(L - s) - wid(L - s))); level.right.push(r1(cen(L - s) + wid(L - s))); }
  const dams = [132, 268];
  for (const lap of [0, OLD]) {
    for (let z = 66, i = 0; z < 344; z += 19 + (i * 7) % 6, i++) {
      if (dams.some((d) => Math.abs(d - z) < 10)) continue;
      const side = i % 2 ? 1 : -1, x = cen(z) + side * (wid(z) - 2 - (i * 5) % 7);
      level.sites.push({ kind: i % 3 === 1 ? 'pump' : 'turret', s: lap + OLD - z, x: r1(Math.max(-18, Math.min(18, x))) });
    }
    for (const z of dams) { level.bridges.push(lap + OLD - z); for (const side of [-1, 1]) level.sites.push({ kind: 'turret', s: lap + OLD - z, x: r1(cen(z) + side * 7.5) }); }
  }
  // Waves swap sides to keep the ship moving, with calm stretches between: [distance flown when it shows up, what, lane from -2 to 2]
  const script = [
    [20, 'ribs', -1], [55, 'ribs', 1], [90, 'vee', 0], [120, 'ribs', -2], [124, 'ribs', 2],
    [160, 'mines', 1], [185, 'beetles', -1], [210, 'raft', -1], [235, 'beetles', 1], [260, 'mines', -1], [285, 'barge', 1], [305, 'vee', -1],
    [350, 'ribs', 0],
    [380, 'barge', -1], [400, 'vee', 1], [420, 'raft', 1], [440, 'beetles', -1], [465, 'barge', 1], [485, 'ribs', -2], [489, 'ribs', 2], [505, 'mines', 0], [525, 'raft', -1], [545, 'vee', 0],
    [585, 'ribs', 0],
    [610, 'beetles', -1], [625, 'barge', -1], [640, 'vee', 1], [655, 'raft', 1], [670, 'beetles', 1], [685, 'mines', 0], [700, 'barge', 1], [715, 'vee', -1], [730, 'ribs', -2], [734, 'ribs', 2], [748, 'beetles', 0],
  ];
  const T = makeTerrain(level);
  for (const [d, kind, lane] of script) level.waves.push({ kind, s: d + 28, x: r1(T.riverCenter(L - d - 30) + lane * LANE) });
  return level;
}

/** An empty stretch of river to start drawing on. */
export function blankLevel(length = 600, name = 'New river') {
  const n = length / STEP;
  return { version: VERSION, name, length, waters: ['Super blue', 'Coral sea', 'Cold steel'], music: [...MUSIC], rough: 0.35, sandbars: 0, left: Array(n).fill(-17), right: Array(n).fill(17), isles: [], sites: [], bridges: [], waves: [], boss: clone(BOSSES.mother) };
}

/** Make any saved or imported level safe to play: missing parts are filled in, numbers are kept in range. */
export function tidy(raw) {
  const base = blankLevel(), l = { ...base, ...(raw && typeof raw === 'object' ? raw : {}) };
  l.version = VERSION; l.name = String(l.name || 'River').slice(0, 40);
  l.length = clamp(Math.round(l.length / 200) * 200, MIN_LENGTH, MAX_LENGTH);
  l.rough = clamp(l.rough, 0, 1.5); l.sandbars = clamp(l.sandbars, 0, 1.5);
  l.waters = [0, 1, 2].map((i) => (WATERS.includes(l.waters?.[i]) ? l.waters[i] : base.waters[i]));
  l.music = [0, 1, 2].map((i) => (TUNES[l.music?.[i]] ? l.music[i] : MUSIC[i]));
  const n = l.length / STEP;
  for (const [key, fill] of [['left', -17], ['right', 17]]) { const a = Array.isArray(l[key]) ? l[key] : []; l[key] = Array.from({ length: n }, (_, i) => r1(clamp(a[i] ?? a[a.length - 1] ?? fill, -40, 40))); }
  for (let i = 0; i < n; i++) if (l.right[i] - l.left[i] < 8) { const c = (l.left[i] + l.right[i]) / 2; l.left[i] = r1(c - 4); l.right[i] = r1(c + 4); }
  const list = (a) => (Array.isArray(a) ? a : []), inside = (o) => o && o.s >= 0 && o.s < l.length;
  l.isles = list(l.isles).filter(inside).map((o) => ({ s: r1(o.s), x: r1(clamp(o.x, -40, 40)), r: r1(clamp(o.r, 2, 16)) }));
  l.sites = list(l.sites).filter((o) => inside(o) && SITES[o.kind]).map((o) => ({ kind: o.kind, s: r1(o.s), x: r1(clamp(o.x, -30, 30)) }));
  l.bridges = [...new Set(list(l.bridges).filter((s) => s >= 0 && s < l.length).map((s) => Math.round(s)))].sort((a, b) => a - b);
  l.waves = list(l.waves).filter((o) => inside(o) && WAVES[o.kind]).map((o) => ({ kind: o.kind, s: r1(o.s), x: r1(clamp(o.x, -24, 24)) })).sort((a, b) => a.s - b.s);
  l.boss = tidyBoss(l.boss);
  return l;
}
export function tidyBoss(raw) {
  const type = RIGS[raw?.type] ? raw.type : 'mother', base = BOSSES[type], b = { ...clone(base), ...(raw || {}), type };
  b.name = String(b.name || base.name).slice(0, 30); if (!TUNES[b.music]) b.music = base.music;
  b.hp = Math.round(clamp(b.hp, 10, 2000)); b.armHp = Math.round(clamp(b.armHp, 1, 200)); b.arms = Math.round(clamp(b.arms, 0, RIGS[type].crab ? 2 : 8)); b.spikes = Math.round(clamp(b.spikes, 0, 16));
  b.size = clamp(b.size, 0.6, 1.4); b.eye = clamp(b.eye, 0.08, 1); b.sway = clamp(b.sway, 0, 2.4); b.junk = !!b.junk;
  for (const k of ['fire', 'smoke', 'veil']) b[k] = clamp(b[k], 0, 2.5);
  b.colors = Object.fromEntries(Object.entries(base.colors).map(([k, v]) => [k, /^#[0-9a-f]{6}$/i.test(raw?.colors?.[k]) ? raw.colors[k] : v]));
  const phases = (Array.isArray(b.phases) && b.phases.length ? b.phases : base.phases).slice(0, 3).map((p, i) => ({
    below: i ? clamp(p.below, 0.05, 0.95) : 1, turns: !!p.turns, hold: clamp(p.hold, 2, 15),
    attacks: (Array.isArray(p.attacks) ? p.attacks : []).filter((a) => ATTACKS[a?.kind]).slice(0, 5).map((a) => { const d = ATTACKS[a.kind]; return { kind: a.kind, every: clamp(a.every ?? d.every[2], d.every[0], d.every[1]), n: Math.round(clamp(a.n ?? d.n[2], d.n[0], d.n[1])), speed: clamp(a.speed ?? d.speed[2], d.speed[0], d.speed[1]) }; }),
  }));
  b.phases = phases.sort((p, q) => q.below - p.below);
  return b;
}

// Levels live in the browser. '@edit' is the one open in the editor, so a test flight always plays what is on screen.
const KEY = 'sludge-level:', EDIT = 'sludge-editing';
const slot = (name) => (name === '@edit' ? EDIT : KEY + name);
export const store = {
  names: () => Object.keys(localStorage).filter((k) => k.startsWith(KEY)).map((k) => k.slice(KEY.length)).sort((a, b) => a.localeCompare(b)),
  load(name) { try { const raw = localStorage.getItem(slot(name)); return raw ? tidy(JSON.parse(raw)) : null; } catch { return null; } },
  save(name, level) { localStorage.setItem(slot(name), JSON.stringify(level)); },
  remove(name) { localStorage.removeItem(slot(name)); },
};
/** Which level the page was asked for: ?level=name, else the built-in one. */
export const asked = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('level');
/** A stage of a shared campaign: ?campaign=id&stage=2. boot.js has fetched the campaign and left it in the tab's session storage. */
function stage() {
  const q = new URLSearchParams(location.search), id = q.get('campaign'); if (!id) return null;
  try {
    const c = JSON.parse(sessionStorage.getItem('sludge-campaign')); if (c.id !== id) return null;
    const n = clamp(Math.round(+q.get('stage')) || 1, 1, c.levels.length);
    return { id, name: String(c.name).slice(0, 40), author: String(c.author).slice(0, 24), stage: n, stages: c.levels.length, level: tidy(JSON.parse(c.levels[n - 1])) };
  } catch { return null; }
}
export const campaign = typeof location === 'undefined' ? null : stage();
export const level = campaign?.level || (asked && store.load(asked)) || defaultLevel();
