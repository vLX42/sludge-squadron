// The ground of a level, worked out from its data. Nothing is drawn in here, so the game and the level editor share it.
import { fbm, vnoise, mod } from './fbm.js';

export const HALF = 50;         // land reaches x = +-HALF
export const STEP = 4;          // distance between two points of a drawn bank
/** Enemy building ground: square pads reclaimed from the river, and bridges right across it. */
export const PAD = 2.6, DAM = 2.6, PAD_Y = 1.15;

export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * A level counts distance from its start (s). The world loops along z and is flown towards -z, so s = 0 and s = length
 * are the same place (z = 0): the lake where the flight starts and the boss waits. Everything returned here is in loop coordinates.
 */
export function makeTerrain(level) {
  const LENGTH = level.length, n = LENGTH / STEP, Q = 4, rows = LENGTH * Q;
  const wrap = (d) => d - Math.round(d / LENGTH) * LENGTH;
  /** 1 inside the boss lake. */
  const lake = (z) => smooth(62, 34, Math.abs(wrap(z)));

  // The two banks are smooth curves through the drawn points
  const curve = (arr, f) => { const i = Math.floor(f), t = f - i, a = arr[(i - 1 + n) % n], b = arr[i % n], c = arr[(i + 1) % n], d = arr[(i + 2) % n]; return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };
  const cen = new Float32Array(rows + 1), wid = new Float32Array(rows + 1);
  for (let j = 0; j <= rows; j++) {
    const z = j / Q, f = mod(LENGTH - z, LENGTH) / STEP, l = curve(level.left, f), r = curve(level.right, f), k = lake(z);
    cen[j] = ((l + r) / 2) * (1 - k); wid[j] = Math.max(3, (r - l) / 2) * (1 - k) + 23 * k;
  }
  const table = (t) => (z) => { const f = mod(z, LENGTH) * Q, j = Math.floor(f), u = f - j; return t[j] * (1 - u) + t[j + 1] * u; };
  const riverCenter = table(cen), halfWidth = table(wid);

  const DAMS = level.bridges.map((s) => mod(LENGTH - s, LENGTH));
  const SITES = level.sites.map(({ kind, s, x }) => { const z = mod(LENGTH - s, LENGTH); return { x, z, kind, side: x > riverCenter(z) ? 1 : -1, dam: DAMS.some((d) => Math.abs(wrap(d - z)) < DAM) }; });
  const ISLES = level.isles.map(({ s, x, r }) => ({ x, z: mod(LENGTH - s, LENGTH), r }));
  /** True on or near anything the enemy built. */
  const built = (x, z, m = 1.6) => DAMS.some((d) => Math.abs(wrap(d - z)) < DAM + m) || SITES.some((s) => Math.max(Math.abs(s.x - x), Math.abs(wrap(s.z - z))) < PAD + m);

  // Only what is near a row is looked at when its height is worked out
  const BIN = 20, bins = Array.from({ length: LENGTH / BIN }, () => ({ sites: [], dams: [], isles: [] }));
  const bin = (key, item, z, reach) => { for (let b = Math.floor((z - reach) / BIN); b <= Math.floor((z + reach) / BIN); b++) bins[mod(b, bins.length)][key].push(item); };
  for (const s of SITES) if (!s.dam) bin('sites', s, s.z, 6);
  for (const d of DAMS) bin('dams', d, d, 6);
  for (const q of ISLES) bin('isles', q, q.z, q.r);

  const rough = level.rough, sandbars = level.sandbars;
  /** Height of the ground at x, z (z from 0 to LENGTH): below 0 is under water. */
  function shape(x, z) {
    const broad = fbm(x / 12.5, z / 12.5, LENGTH / 12.5, 0, 4, 2) - 0.5, fine = fbm(x / 4, z / 4, LENGTH / 4, 0, 3, 31) - 0.5, calm = 1 - lake(z);
    const d = Math.abs(x - riverCenter(z)) - halfWidth(z) + broad * 13 * rough;       // <0 in the river
    let h = d < 0 ? -5.2 * smooth(0, 15, -d) - 0.25 : 2.6 * smooth(0, 9, d) + 0.04 * d;
    h += broad * (d < 0 ? 2.2 : 2.4) + fine * 0.9;
    // Sandbars and islands that come by themselves, then the ones that were drawn
    if (sandbars) h += smooth(0.7, 0.95, vnoise(x / 20, z / 20, LENGTH / 20, 0, 77)) * 6.2 * smooth(-1, -9, d) * calm * sandbars;
    const near = bins[Math.min(bins.length - 1, Math.floor(mod(z, LENGTH) / BIN))];
    for (const q of near.isles) { const e = Math.hypot(q.x - x, wrap(q.z - z)) / q.r, top = 1.5 + broad * 2 + fine * 0.9; if (e < 1 && top > h) h += (top - h) * smooth(1, 0.45, e) * calm; }
    for (const s of near.sites) { const q = Math.max(Math.abs(s.x - x), Math.abs(wrap(s.z - z))); if (q < 6) h += (PAD_Y - 0.1 - h) * smooth(5.4, 3.1, q); }
    for (const q of near.dams) { const e = Math.abs(wrap(q - z)); if (e < 6) h += (Math.min(h, 1) - h) * smooth(6, 3, e); }
    return h;
  }
  return { LENGTH, lake, riverCenter, halfWidth, DAMS, SITES, ISLES, built, shape };
}
