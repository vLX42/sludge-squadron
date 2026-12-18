// Periodic value noise, with nothing but arithmetic in it, so the level editor can use it too.
const hash = (x, y, s = 0) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const mod = (a, n) => ((a % n) + n) % n;
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/** Value noise in 0..1, periodic in y (and in x when px is given). */
export function vnoise(x, y, py, px = 0, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const u = fade(x - xi), v = fade(y - yi);
  const wx = (i) => (px ? mod(i, px) : i + 9999);
  const a = hash(wx(xi), mod(yi, py), s), b = hash(wx(xi + 1), mod(yi, py), s);
  const c = hash(wx(xi), mod(yi + 1, py), s), d = hash(wx(xi + 1), mod(yi + 1, py), s);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}

export function fbm(x, y, py, px = 0, oct = 4, s = 0) {
  let sum = 0, amp = 0.5, norm = 0;
  for (let o = 0; o < oct; o++) {
    sum += amp * vnoise(x, y, py, px, s + o * 17);
    norm += amp; amp *= 0.5; x *= 2; y *= 2; py *= 2; px *= 2;
  }
  return sum / norm;
}

export { hash, mod, fade };
