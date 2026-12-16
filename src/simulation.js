// Two GPU simulations:
//  1. wind waves  - real dispersive waves summed into two tiling slope textures
//  2. interaction - a wave equation plus a foam layer, in a window that follows the camera
import * as THREE from 'three/webgpu';
import {
  Fn, Loop, instanceIndex, int, ivec2, vec2, vec4, float, uniform, uniformArray, texture, textureLoad,
  textureStore, sin, cos, exp, dot, clamp, max, abs, mix, step, smoothstep, time,
} from 'three/tsl';
import { LENGTH, HALF } from './river.js';

const storage = (n) => {
  const t = new THREE.StorageTexture(n, n);
  t.type = THREE.HalfFloatType; t.format = THREE.RGBAFormat;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = false;
  return t;
};

/** One tiling patch of wind waves. Stores height, dh/dx, dh/dz. */
function makeCascade({ size, n, waves, kMin, kMax, slope, seed }) {
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const k = [], p = []; let variance = 0;
  while (k.length < waves) {
    const m = kMin * Math.pow(kMax / kMin, rnd());
    const ang = -Math.PI * 0.32 + (rnd() + rnd() + rnd() - 1.5) * 1.5;         // wind with wide spread
    const ix = Math.round(Math.cos(ang) * m), iz = Math.round(Math.sin(ang) * m);
    if (!ix && !iz) continue;
    const kx = (ix * 2 * Math.PI) / size, kz = (iz * 2 * Math.PI) / size, kl = Math.hypot(kx, kz);
    const amp = Math.pow(kl, -1.35) * (0.6 + 0.8 * rnd());
    variance += 0.5 * (amp * kl) ** 2;
    k.push(new THREE.Vector4(kx, kz, amp, Math.sqrt(9.81 * kl)));
    p.push(new THREE.Vector4(rnd() * Math.PI * 2, 0, 0, 0));
  }
  const g = slope / Math.sqrt(variance);
  k.forEach((w) => { w.z *= g; });
  const K = uniformArray(k), P = uniformArray(p), tex = storage(n);
  const node = Fn(() => {
    const ij = ivec2(int(instanceIndex.mod(n)), int(instanceIndex.div(n)));
    const pos = vec2(ij).add(0.5).div(n).mul(size);
    const out = vec4(0, 0, 0, 1).toVar();
    Loop(waves, ({ i }) => {
      const w = K.element(i);
      const ph = dot(w.xy, pos).sub(w.w.mul(time)).add(P.element(i).x);
      const c = cos(ph).mul(w.z);
      out.addAssign(vec4(sin(ph).mul(w.z), c.mul(w.x), c.mul(w.y), 0));
    });
    textureStore(tex, ij, out).toWriteOnly();
  })().compute(n * n);
  return { tex, node, size };
}

export const SIM_N = 512, SIM_SIZE = 72, CELL = SIM_SIZE / SIM_N, SLOTS = 36;

export function createSimulation(heightTex) {
  const broad = makeCascade({ size: 23, n: 256, waves: 44, kMin: 2, kMax: 22, slope: 0.06, seed: 11 });
  const fine = makeCascade({ size: 5.3, n: 256, waves: 44, kMin: 3, kMax: 26, slope: 0.085, seed: 97 });

  const A = storage(SIM_N), B = storage(SIM_N);
  const origin = uniform(new THREE.Vector2()), shift = uniform(new THREE.Vector2());
  // Disturbances: a capsule from (x,z) to (x2,z2), then radius, push, foam, oil
  const clean = uniform(0);                                                      // 1 = oil dissolves quickly
  const seg = [], amt = [];
  for (let i = 0; i < SLOTS; i++) { seg.push(uniform(new THREE.Vector4())); amt.push(uniform(new THREE.Vector4(1, 0, 0, 0))); }
  const queue = [];

  const stepNode = (src, dst, first) => Fn(() => {
    const ij = ivec2(int(instanceIndex.mod(SIM_N)), int(instanceIndex.div(SIM_N)));
    const at = first ? ij.add(ivec2(shift)) : ij;
    const load = (dx, dz) => textureLoad(src, clamp(at.add(ivec2(dx, dz)), ivec2(0), ivec2(SIM_N - 1)));
    const c = load(0, 0).toVar(), l = load(-1, 0), r = load(1, 0), u = load(0, -1), d = load(0, 1);
    const world = origin.add(vec2(ij).add(0.5).mul(CELL)).toVar();

    const sum = l.x.add(r.x).add(u.x).add(d.x);
    const h = c.x.mul(2).sub(c.y).add(sum.sub(c.x.mul(4)).mul(0.13)).toVar();   // wave equation
    h.assign(mix(h, sum.mul(0.25), 0.012).mul(0.9965));
    const foamAvg = l.z.add(r.z).add(u.z).add(d.z).mul(0.25);
    const foam = mix(c.z, foamAvg, 0.05).mul(0.9987).toVar();
    foam.addAssign(smoothstep(0.1, 0.3, abs(h.sub(c.x))).mul(0.12));             // violent water foams by itself

    const oil = mix(c.w, l.w.add(r.w).add(u.w).add(d.w).mul(0.25), 0.1).mul(mix(0.99985, 0.99, clean)).toVar();

    if (first) for (let i = 0; i < SLOTS; i++) {
      const s = seg[i], a = amt[i], ab = s.zw.sub(s.xy), ap = world.sub(s.xy);
      const t = clamp(dot(ap, ab).div(max(dot(ab, ab), 1e-5)), 0, 1);
      const q = ap.sub(ab.mul(t)), g = exp(dot(q, q).div(a.x.mul(a.x)).negate());
      h.addAssign(g.mul(a.y)); foam.addAssign(g.mul(a.z)); oil.addAssign(g.mul(a.w));
    }

    const bed = texture(heightTex, vec2(world.x.add(HALF).div(2 * HALF), world.y.div(LENGTH))).level(0).x;
    const wet = step(bed, 0.0);                                                  // land reflects waves
    const e = vec2(ij).div(SIM_N), edge = smoothstep(0, 0.04, e.x).mul(smoothstep(1, 0.96, e.x)).mul(smoothstep(0, 0.04, e.y)).mul(smoothstep(1, 0.96, e.y));
    textureStore(dst, ij, vec4(clamp(h, -1.2, 1.2).mul(wet).mul(edge), c.x.mul(wet).mul(edge), clamp(foam, 0, 1.6).mul(wet).mul(edge), clamp(oil, 0, 1.5).mul(wet).mul(edge))).toWriteOnly();
  })().compute(SIM_N * SIM_N);

  const passes = [stepNode(A, B, true), stepNode(B, A, false)];
  let ox = 0, oz = 0, started = false;

  return {
    broad, fine, tex: A, origin, clean,
    /** Push the water down/up and/or add foam along a capsule. */
    disturb(x, z, x2, z2, radius, push, foam, oil = 0) { if (queue.length < 200) queue.push([x, z, x2, z2, radius, push, foam, oil]); },
    waves(renderer) { renderer.compute([broad.node, fine.node]); },
    /** One fixed 1/60 s step, window centred on (cx, cz). */
    step(renderer, cx, cz) {
      const nx = Math.round((cx - SIM_SIZE / 2) / CELL), nz = Math.round((cz - SIM_SIZE / 2) / CELL);
      if (!started) { ox = nx; oz = nz; started = true; }
      shift.value.set(nx - ox, nz - oz); ox = nx; oz = nz;
      origin.value.set(nx * CELL, nz * CELL);
      for (let i = 0; i < SLOTS; i++) {
        const q = queue.shift();
        if (q) { seg[i].value.set(q[0], q[1], q[2], q[3]); amt[i].value.set(q[4], q[5], q[6], q[7]); }
        else amt[i].value.set(1, 0, 0, 0);
      }
      renderer.compute(passes);
    },
  };
}
