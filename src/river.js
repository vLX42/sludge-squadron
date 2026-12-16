// The river: one height field, shared by rendering, the water simulation and gameplay.
import * as THREE from 'three/webgpu';
import { fbm, vnoise, mod } from './noise.js';

export const LENGTH = 400;      // world loops every LENGTH units along z
export const HALF = 50;         // land reaches x = +-HALF
const RES = 0.25, NX = (2 * HALF) / RES, NZ = LENGTH / RES;
const TAU = Math.PI * 2;

export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 1 inside the boss lake, which sits where the loop closes (z = 0, +-LENGTH, ...). */
const lake = (z) => smooth(62, 34, Math.abs(z - Math.round(z / LENGTH) * LENGTH));
export const riverCenter = (z) => {
  const a = (z / LENGTH) * TAU;
  return (5.5 * Math.sin(a * 2 + 0.4) + 3 * Math.sin(a * 5 + 2)) * (1 - lake(z));
};
const halfWidth = (z) => {
  const a = (z / LENGTH) * TAU;
  return 19 + (3.5 * Math.sin(a * 3 + 1) + 2 * Math.sin(a * 7)) * (1 - lake(z)) + 4 * lake(z);
};

/** Enemy building ground: square pads reclaimed from the river, and dams right across it. */
export const PAD = 2.6, DAM = 2.6, PAD_Y = 1.15;
export const DAMS = [132, 268];
export const SITES = [];
for (let z = 66, i = 0; z < 344; z += 19 + (i * 7) % 6, i++) {
  if (DAMS.some((d) => Math.abs(d - z) < 10)) continue;
  const side = i % 2 ? 1 : -1, x = riverCenter(z) + side * (halfWidth(z) - 2 - (i * 5) % 7);
  SITES.push({ x: Math.max(-18, Math.min(18, x)), z, side, kind: i % 3 === 1 ? 'pump' : 'turret' });
}
for (const z of DAMS) for (const s of [-1, 1]) SITES.push({ x: riverCenter(z) + s * 7.5, z, side: s, kind: 'turret', dam: true });
/** True on or near anything the enemy built, in loop coordinates. */
export const built = (x, z, m = 1.6) => DAMS.some((d) => Math.abs(d - z) < DAM + m) || SITES.some((s) => Math.max(Math.abs(s.x - x), Math.abs(s.z - z)) < PAD + m);

function shape(x, z) {
  const broad = fbm(x / 12.5, z / 12.5, LENGTH / 12.5, 0, 4, 2) - 0.5;
  const fine = fbm(x / 4, z / 4, LENGTH / 4, 0, 3, 31) - 0.5;
  const d = Math.abs(x - riverCenter(z)) - halfWidth(z) + broad * 13;       // <0 in the river
  let h = d < 0 ? -5.2 * smooth(0, 15, -d) - 0.25 : 2.6 * smooth(0, 9, d) + 0.04 * d;
  h += broad * (d < 0 ? 2.2 : 2.4) + fine * 0.9;
  // Sandbars and islands
  const isl = vnoise(x / 20, z / 20, LENGTH / 20, 0, 77);
  h += smooth(0.7, 0.95, isl) * 6.2 * smooth(-1, -9, d) * (1 - lake(z));
  for (const s of SITES) if (!s.dam) { const q = Math.max(Math.abs(s.x - x), Math.abs(s.z - z)); if (q < 6) h += (PAD_Y - 0.1 - h) * smooth(5.4, 3.1, q); }
  for (const q of DAMS) { const e = Math.abs(q - z); if (e < 6) h += (Math.min(h, 1) - h) * smooth(6, 3, e); }
  return h;
}

const heights = new Float32Array(NX * NZ);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++)
  heights[j * NX + i] = shape((i + 0.5) * RES - HALF, (j + 0.5) * RES);

const at = (i, j) => heights[mod(j, NZ) * NX + Math.min(NX - 1, Math.max(0, i))];

export function heightAt(x, z) {
  const fx = (x + HALF) / RES - 0.5, fz = z / RES - 0.5;
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
}

/** rgba16f: height, dh/dx, dh/dz */
export function makeHeightTexture() {
  const half = THREE.DataUtils.toHalfFloat, data = new Uint16Array(NX * NZ * 4);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const k = (j * NX + i) * 4;
    data[k] = half(at(i, j));
    data[k + 1] = half((at(i + 1, j) - at(i - 1, j)) / (2 * RES));
    data[k + 2] = half((at(i, j + 1) - at(i, j - 1)) / (2 * RES));
    data[k + 3] = half(1);
  }
  const t = new THREE.DataTexture(data, NX, NZ, THREE.RGBAFormat, THREE.HalfFloatType);
  t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
