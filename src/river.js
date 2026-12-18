// The river of the level being played: one height field, shared by rendering, the water simulation and gameplay.
import * as THREE from 'three/webgpu';
import { mod } from './fbm.js';
import { makeTerrain, HALF, PAD, DAM, PAD_Y, smooth } from './terrain.js';
import { level } from './level.js';

export { HALF, PAD, DAM, PAD_Y, smooth };
const T = makeTerrain(level);
/** The world loops every LENGTH units along z. */
export const LENGTH = T.LENGTH, riverCenter = T.riverCenter, SITES = T.SITES, DAMS = T.DAMS, built = T.built;
const RES = 0.25, NX = (2 * HALF) / RES, NZ = LENGTH / RES;

const heights = new Float32Array(NX * NZ);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++)
  heights[j * NX + i] = T.shape((i + 0.5) * RES - HALF, (j + 0.5) * RES);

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
