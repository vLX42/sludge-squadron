// Small periodic noise toolkit. Everything tiles, so the river can loop forever.
import * as THREE from 'three/webgpu';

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

/** Distance to nearest and second nearest cell point. */
function worley(x, y, p, s) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let f1 = 9, f2 = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j, hx = mod(cx, p), hy = mod(cy, p);
    const d = Math.hypot(cx + hash(hx, hy, s) - x, cy + hash(hx, hy, s + 5) - y);
    if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
  }
  return [f1, f2];
}

/** RGBA noise: r = soft fbm, g = foam lace, b = caustic web, a = fine fbm. */
export function makeNoiseTexture(n = 512) {
  const data = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = i / n, v = j / n, k = (j * n + i) * 4;
    const warp = fbm(u * 8, v * 8, 8, 8, 3, 40) - 0.5, warp2 = fbm(u * 8, v * 8, 8, 8, 3, 70) - 0.5;
    const [a1, a2] = worley(u * 14 + warp * 2.2, v * 14 + warp2 * 2.2, 14, 3);
    const [b1, b2] = worley(u * 31 + warp * 3, v * 31 + warp2 * 3, 31, 9);
    const [c1, c2] = worley(u * 8 + warp * 1.6, v * 8 + warp2 * 1.6, 8, 21);
    const lace = 0.62 * Math.max(0, 1 - (a2 - a1) * 2.1) + 0.38 * Math.max(0, 1 - (b2 - b1) * 2);
    data[k] = 255 * fbm(u * 6, v * 6, 6, 6, 5, 1);
    data[k + 1] = 255 * Math.min(1, lace * 0.8 + 0.3 * fbm(u * 24, v * 24, 24, 24, 3, 8) * 0.9);
    data[k + 2] = 255 * Math.pow(Math.max(0, 1 - (c2 - c1) * 1.5), 2.2);
    data[k + 3] = 255 * fbm(u * 40, v * 40, 40, 40, 3, 12);
  }
  const t = new THREE.DataTexture(data, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

export { hash, mod };
