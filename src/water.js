// The visible water. Opaque things are drawn first; this samples that picture and depth,
// bends it, absorbs light with depth, then adds sky, sun glitter and foam.
import * as THREE from 'three/webgpu';
import {
  Fn, vec2, vec3, vec4, float, uniform, texture, positionLocal, positionWorld, positionView, cameraPosition,
  cameraNear, cameraFar, screenUV, viewportSharedTexture, viewportDepthTexture, perspectiveDepthToViewZ,
  normalize, dot, max, min, exp, mix, pow, smoothstep, reflect, length, abs, sin, cos, time, saturate, varying,
} from 'three/tsl';
import { LENGTH, HALF } from './river.js';
import { SIM_SIZE, SIM_N } from './simulation.js';

export const PRESETS = {
  'Super blue': { absorb: [0.8, 0.25, 0.035], scatter: [0.0, 0.05, 0.3], air: [0.2, 0.55, 0.98] },
  'Green basin': { absorb: [0.4, 0.2, 0.36], scatter: [0.006, 0.019, 0.012], air: [0.16, 0.36, 0.22] },
  'Coral sea': { absorb: [0.62, 0.085, 0.055], scatter: [0.004, 0.11, 0.17], air: [0.2, 0.58, 0.6] },
  'Cold steel': { absorb: [0.5, 0.26, 0.2], scatter: [0.012, 0.035, 0.05], air: [0.24, 0.33, 0.36] },
};

export function createWater({ sim, heightTex, noiseTex, sunDir, sunColor }) {
  const u = {
    offset: uniform(new THREE.Vector2()),
    absorb: uniform(new THREE.Vector3()), scatter: uniform(new THREE.Vector3()), air: uniform(new THREE.Vector3()),
    sun: uniform(sunDir), sunColor: uniform(sunColor), glitter: uniform(1), foam: uniform(1), taint: uniform(0),
  };

  const geo = new THREE.PlaneGeometry(96, 84, 320, 280).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: true });
  const simUV = (p) => p.sub(sim.origin).div(SIM_SIZE);
  const rot = (p, a) => vec2(p.x.mul(Math.cos(a)).sub(p.y.mul(Math.sin(a))), p.x.mul(Math.sin(a)).add(p.y.mul(Math.cos(a))));
  const unrot = (p, a) => rot(p, -a);

  mat.positionNode = Fn(() => {
    const p = positionLocal.xz.add(u.offset);
    const h = texture(sim.broad.tex, p.div(sim.broad.size)).level(0).x.mul(0.6).add(texture(sim.tex, simUV(p)).level(0).x.mul(0.9));
    return vec3(p.x, h, p.y);
  })();

  mat.colorNode = Fn(() => {
    const p = positionWorld.xz.toVar();

    // Slopes: three wave layers at unrelated scales, plus the simulated ripples
    const a = texture(sim.broad.tex, p.div(sim.broad.size)).yz;
    const b = texture(sim.fine.tex, p.div(sim.fine.size)).yz;
    const c = unrot(texture(sim.fine.tex, rot(p, 1.1).div(sim.fine.size * 2.37)).yz, 1.1);
    const s = simUV(p), e = 1 / SIM_N;
    const S = texture(sim.tex, s);
    const rip = vec2(
      texture(sim.tex, s.add(vec2(e, 0))).x.sub(texture(sim.tex, s.sub(vec2(e, 0))).x),
      texture(sim.tex, s.add(vec2(0, e))).x.sub(texture(sim.tex, s.sub(vec2(0, e))).x),
    ).mul(SIM_N / (2 * SIM_SIZE));
    const calm = texture(noiseTex, p.div(61)).x.smoothstep(0.3, 0.7).mul(0.55).add(0.6);   // wind patches
    const slope = a.add(b).add(c.mul(0.8)).mul(calm).add(rip.mul(1.15)).toVar();
    // Oil: ragged edged film that calms the small waves
    const ragged = texture(noiseTex, p.div(13).add(slope.mul(0.02))).x.mul(0.7).add(texture(noiseTex, p.div(5.3)).x.mul(0.3));
    const oil = smoothstep(0.24, 0.8, S.w.mul(1.15).add(ragged.mul(0.45)).sub(0.1)).mul(smoothstep(0.015, 0.12, S.w)).toVar();
    slope.assign(mix(slope, a.mul(0.5).add(rip), oil.mul(0.85)));
    const n = normalize(vec3(slope.x.negate(), 1, slope.y.negate())).toVar();
    const v = normalize(cameraPosition.sub(positionWorld)).toVar();

    // Refraction: shift the lookup, more in deeper water, never onto things above the surface
    const bed = texture(heightTex, vec2(p.x.add(HALF).div(2 * HALF), p.y.div(LENGTH))).x;
    const bend = a.mul(1.1).add(b.mul(0.35)).add(rip.mul(0.8)).clamp(-0.5, 0.5).mul(smoothstep(0, 2.5, bed.negate())).mul(0.017);
    const sceneZ = (uv) => perspectiveDepthToViewZ(viewportDepthTexture(uv).x, cameraNear, cameraFar);
    const uv2 = screenUV.add(bend).toVar();
    const ok = sceneZ(uv2).lessThan(positionView.z);
    const uv3 = ok.select(uv2, screenUV).toVar();
    const behind = viewportSharedTexture(uv3).rgb;
    const path = max(positionView.z.sub(sceneZ(uv3)), 0).mul(length(positionView).div(positionView.z.negate())).toVar();

    // Light is absorbed on the way down and back up (Beer-Lambert), red first
    const foamRaw = S.z.mul(u.foam).toVar();
    const absorb = mix(u.absorb, vec3(0.42, 0.36, 0.95), u.taint), scatter = mix(u.scatter, vec3(0.034, 0.036, 0.007), u.taint);
    const trans = exp(absorb.mul(path).mul(2.1).negate());
    const body = scatter.mul(exp(absorb.mul(path).negate()).oneMinus().mul(1.6).add(0.1));
    const milky = smoothstep(0.02, 1, foamRaw).mul(0.6).mul(smoothstep(0, 0.6, path));        // bubbles below
    const col = mix(behind.mul(trans).add(body), u.air.mul(0.55), milky).toVar();

    // Oil darkens the water it lies on and shows faint thin film colours; the water still reads through it
    const film = S.w.mul(1.6).add(texture(noiseTex, p.div(19)).x.mul(2.6)).add(a.x.mul(1.2)).add(rip.x.mul(1.5)).add(time.mul(0.03));
    const rainbow = cos(vec3(0, 2.1, 4.2).add(film.mul(6.28))).mul(0.5).add(0.5);
    const sheen = smoothstep(0.15, 0.5, oil).mul(smoothstep(1.3, 0.35, S.w));
    col.assign(mix(col, col.mul(0.42).add(vec3(0.008, 0.007, 0.009)).add(rainbow.mul(vec3(0.075, 0.07, 0.085)).mul(sheen)), oil.mul(0.62)));

    // Sky reflection
    const fres = float(0.02).add(pow(saturate(dot(n, v)).oneMinus(), 5).mul(0.98));
    const r = reflect(v.negate(), n).toVar();
    const cloud = texture(noiseTex, r.xz.div(max(r.y, 0.2)).mul(0.11).add(p.mul(0.0012)).add(time.mul(0.002))).x;
    const sky = mix(vec3(0.75, 0.86, 0.92), vec3(0.2, 0.36, 0.55), smoothstep(0.1, 1, r.y)).mul(1.1)
      .add(smoothstep(0.48, 0.68, cloud).mul(0.9));
    col.assign(mix(col, sky, fres.mul(1.1).add(oil.mul(0.05))));

    // Sun glitter: mirror image of the sun disc on tiny facets, so it has hard edges
    const sd = dot(r, u.sun);
    const disc = smoothstep(0.995, 0.998, sd).mul(6.5).add(pow(max(sd, 0), 150).mul(0.1));
    col.addAssign(u.sunColor.mul(disc).mul(u.glitter).mul(smoothstep(0.0, 0.25, path)).mul(foamRaw.mul(0.5).oneMinus().max(0.2)));

    // Foam: coverage eats into a lace pattern, so old foam breaks up instead of fading
    const fp = p.add(slope.mul(0.5));
    const lace = texture(noiseTex, fp.div(9)).y.mul(0.6).add(texture(noiseTex, rot(fp, 0.7).div(4.1)).y.mul(0.4));
    const depth = bed.negate();
    const lap = sin(depth.mul(9).add(time.mul(1.5)).add(texture(noiseTex, p.div(17)).x.mul(9))).mul(0.5).add(0.5);
    const shore = smoothstep(0.55, 0.0, depth).mul(lap.mul(0.4).add(0.18));
    const cover = saturate(foamRaw.mul(0.9).add(shore).min(0.86)).toVar();
    const mask = smoothstep(cover.oneMinus(), cover.oneMinus().add(0.3), lace.mul(0.92).add(0.04)).mul(smoothstep(0.01, 0.12, cover));
    const lit = saturate(dot(n, u.sun)).mul(0.75).add(0.3);
    col.assign(mix(col, mix(vec3(0.86, 0.92, 0.92), vec3(0.62, 0.66, 0.2), max(oil, u.taint.mul(0.55))).mul(lit), mask.mul(0.93)));

    // Soft waterline
    return vec4(mix(behind, col, smoothstep(0, 0.07, path)), 1);
  })();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 1;
  const setPreset = (name) => { const q = PRESETS[name]; u.absorb.value.set(...q.absorb); u.scatter.value.set(...q.scatter); u.air.value.set(...q.air); };
  setPreset('Super blue');
  return { mesh, u, setPreset };
}
