// The thing at the end of the river. It bleeds real oil into the water simulation.
// One rig makes every monster: body shape, arms, spikes, swallowed factory parts and colours all come from the level.
import * as THREE from 'three/webgpu';
import { Fn, vec3, float, uniform, positionLocal, normalLocal, positionWorld, normalWorld, cameraPosition, dot, sin, cos, normalize, pow, saturate, mix, smoothstep, time, transformNormalToView, length, atan, abs } from 'three/tsl';
import { RIGS, armAngles } from './level.js';
import { createCrab } from './crab.js';

const WAVES = [[0.9, 0.5, 0.7, 1.1, 0.3], [-1.3, 1.1, 0.8, 1.7, 0.17], [1.9, -0.7, -1.7, 2.3, 0.1], [-2.6, 2.2, 1.9, 3.1, 0.06]];
function slime(amount, c, hurt) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.16, metalness: 0.1 });
  const f = Fn(([p]) => { const s = float(0).toVar(); for (const [x, y, z, w, a] of WAVES) s.addAssign(sin(dot(p, vec3(x, y, z)).add(time.mul(w))).mul(a)); return s; });
  const g = Fn(([p]) => { const s = vec3(0).toVar(); for (const [x, y, z, w, a] of WAVES) s.addAssign(vec3(x, y, z).mul(cos(dot(p, vec3(x, y, z)).add(time.mul(w))).mul(a))); return s; });
  m.positionNode = positionLocal.add(normalLocal.mul(f(positionLocal)).mul(amount));
  m.normalNode = Fn(() => { const n = normalize(normalLocal), q = g(positionLocal).mul(amount); return transformNormalToView(normalize(n.sub(q.sub(n.mul(dot(q, n)))))); })();
  const bump = f(positionLocal);
  m.colorNode = mix(c.skin, c.slime, smoothstep(0.05, 0.5, bump));
  m.emissiveNode = Fn(() => {
    const v = normalize(cameraPosition.sub(positionWorld)), rim = pow(saturate(dot(normalWorld, v)).oneMinus(), 2);
    const film = cos(vec3(0, 2.1, 4.2).add(rim.mul(7)).add(bump.mul(3)).add(time.mul(0.4))).mul(0.5).add(0.5);
    return film.mul(rim).mul(vec3(0.5, 0.32, 0.62)).add(smoothstep(0.42, 0.62, bump).mul(c.glow)).add(vec3(1.2, 0.5, 0.2).mul(hurt));
  })();
  return { m, hurt };
}

export const MAX_ARMS = 8, SEG = 30, MAX_SPIKES = 16;
export function createBoss(models) {
  const root = new THREE.Group(); root.visible = false;
  const tint = Object.fromEntries(['skin', 'slime', 'glow', 'eye', 'rim', 'armour'].map((k) => [k, uniform(new THREE.Color())]));
  const skin = slime(1.25, tint, uniform(0)), armSkin = slime(0.22, tint, uniform(0));
  const blob = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), skin.m); blob.castShadow = true; root.add(blob);

  // Swallowed factory parts, modelled for the first monster and stretched to fit the others
  const junk = models(), outlets = junk.userData.stacks; root.add(junk);

  // Eye with two steel lids
  const open = uniform(0), eye = new THREE.Group(); root.add(eye);
  const iris = new THREE.MeshBasicNodeMaterial();
  iris.colorNode = Fn(() => {
    const p = normalize(positionLocal), r = length(p.xz), a = atan(p.x, p.z), streak = sin(a.mul(23).add(sin(r.mul(14)).mul(2))).mul(0.25).add(0.75);
    const ring = mix(tint.eye.mul(4.4), tint.rim.mul(3.8), smoothstep(0.3, 0.75, r)).mul(streak);
    const slit = smoothstep(0.1, 0.16, abs(p.x).add(abs(p.z).mul(0.22)));
    return ring.mul(slit).mul(open.mul(0.8).add(0.2));
  })();
  eye.add(new THREE.Mesh(new THREE.SphereGeometry(1.45, 40, 28), iris));
  const steel = new THREE.MeshStandardNodeMaterial({ color: 0x4a5058, roughness: 0.35, metalness: 0.5, side: THREE.DoubleSide });
  const lids = [-1, 1].map((s) => { const l = new THREE.Mesh(new THREE.SphereGeometry(1.62, 28, 18, s < 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI), steel); l.castShadow = true; eye.add(l); l.userData.s = s; return l; });

  const seg = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), armSkin.m, MAX_ARMS * SEG); seg.castShadow = true; seg.frustumCulled = false; root.add(seg);
  const tips = new THREE.InstancedMesh(new THREE.SphereGeometry(0.42, 16, 12), new THREE.MeshBasicNodeMaterial(), MAX_ARMS); tips.material.colorNode = mix(tint.rim.mul(4), tint.eye.mul(3.6), sin(time.mul(6)).mul(0.5).add(0.5)); tips.frustumCulled = false; root.add(tips);
  const spikes = new THREE.InstancedMesh(new THREE.ConeGeometry(0.5, 2.6, 10).translate(0, 0.9, 0), steel, MAX_SPIKES); spikes.castShadow = true; spikes.frustumCulled = false; root.add(spikes);

  // The other kind of body: a machine
  const crab = createCrab({ tint, hurt: skin.hurt, armHurt: armSkin.hurt }); root.add(crab.group);

  const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), N = new THREE.Vector3();
  let lid = 0, rig = RIGS.mother, size = 1, shapeKey = '';
  const api = {
    root, arms: [], eye, skin, armSkin,
    /** Half-size of the body, and where the eye is: what the game needs to know to hit her and be hit. */
    B: new THREE.Vector3(6.2, 3.1, 4.6), eyeY: 2.9, eyeZ: 1.7, eyeR: 1.7, stacks: null,
    /** Where things she throws come out (relative to the body), a small crab to throw, and a nudge to open the hatch. */
    hatch: new THREE.Vector3(), drone: crab.drone, launch: crab.launch,
    /** Rebuild her from the numbers of a level. Safe to call in the middle of a fight. */
    configure(cfg) {
      rig = RIGS[cfg.type] || RIGS.mother; size = cfg.size;
      const B = api.B.set(rig.body[0], rig.body[1], rig.body[2]).multiplyScalar(size), key = B.toArray().join();
      const machine = !!rig.crab; crab.group.visible = machine; crab.group.scale.setScalar(size); blob.visible = seg.visible = tips.visible = spikes.visible = !machine;
      if (key !== shapeKey && !machine) { shapeKey = key; blob.geometry.dispose(); blob.geometry = new THREE.SphereGeometry(1, 96, 64).scale(B.x, B.y, B.z); }
      for (const k in tint) tint[k].value.set(cfg.colors[k]); steel.color.set(cfg.colors.armour);
      const kx = B.x / 6.2, ky = B.y / 3.1, kz = B.z / 4.6;
      junk.visible = !!cfg.junk && !machine; junk.scale.set(kx, ky, kz); api.stacks = machine ? crab.stacks.map(([x, y, z, a]) => [x * size, y * size, z * size, a]) : cfg.junk ? outlets.map(([x, y, z, a]) => [x * kx, y * ky, z * kz, a]) : null;
      if (machine) api.hatch.copy(crab.hatch).multiplyScalar(size); else api.hatch.set(0, B.y, -0.3 * B.z);
      api.eyeZ = 0.37 * B.z; api.eyeY = 0.93 * B.y; api.eyeR = 1.7 * rig.eye * size; eye.position.set(0, api.eyeY, api.eyeZ); eye.scale.setScalar(rig.eye * size);
      const n = Math.min(machine ? 2 : MAX_ARMS, cfg.arms), angles = armAngles(cfg.type, n);
      if (api.arms.length !== n) api.arms = Array.from({ length: n }, (_, i) => ({ hp: 1, size: 1, tip: new THREE.Vector3(), a: 0, seed: i * 1.7 }));
      api.arms.forEach((arm, i) => { arm.a = angles[i]; }); seg.count = n * SEG; tips.count = n;
      // Spikes stand on her back, clear of the eye
      const m = machine ? 0 : Math.min(MAX_SPIKES, cfg.spikes); spikes.count = m;
      for (let i = 0; i < m; i++) {
        const th = 0.95 + (m > 1 ? i / (m - 1) : 0.5) * (Math.PI * 2 - 1.9), el = i % 2 ? 0.95 : 0.5;
        P.set(B.x * Math.sin(th) * Math.cos(el), B.y * Math.sin(el), B.z * Math.cos(th) * Math.cos(el)); N.set(P.x / B.x ** 2, P.y / B.y ** 2, P.z / B.z ** 2).normalize();
        M.compose(P, Q.setFromUnitVectors(UP, N), S.setScalar(size * (i % 2 ? 1 : 1.25))); spikes.setMatrixAt(i, M);
      }
      spikes.instanceMatrix.needsUpdate = true; Q.identity();
    },
    pose(t, dt, rise, wantOpen) {
      lid += ((wantOpen ? 1 : 0) - lid) * Math.min(1, dt * 3); open.value = lid;
      lids.forEach((l) => { l.rotation.z = l.userData.s * -lid * 1.15; });
      skin.hurt.value *= Math.exp(-9 * dt); armSkin.hurt.value *= Math.exp(-9 * dt);
      root.position.y = -(api.B.y * 2 + 2.3) * (1 - rise) + Math.sin(t * 0.9) * 0.25; root.rotation.y = Math.sin(t * 0.5) * 0.06;
      if (rig.crab) return crab.pose(t, dt, api.arms, root);
      const x0 = 3.6 * (api.B.x / 6.2), z0 = 3.6 * (api.B.z / 4.6), len = 7.2 * rig.reach * size;
      api.arms.forEach((arm, i) => {
        arm.size += ((arm.hp > 0 ? 1 : 0) - arm.size) * Math.min(1, dt * 3);
        // Angle 0 points at the player (+z); arms fan out on both sides and curl forwards
        const sx = Math.sin(arm.a), sz = Math.cos(arm.a);
        for (let k = 0; k < SEG; k++) {
          const f = k / (SEG - 1), w = Math.sin(t * 1.5 - f * 4 + arm.seed) * 1.7 * f * size;
          P.set(sx * (x0 + f * len) * 1.05 + sz * w, (Math.sin(f * Math.PI * 1.05) * 1.7 + f * 1.1 - 0.5) * size, sz * (z0 + f * len) * 0.6 - sx * w + f * f * 5.2 * size * rig.reach);
          const r = (1.15 - f * 0.72) * rig.thick * size * Math.max(0.001, arm.size);
          M.compose(P, Q, S.set(r, r, r)); seg.setMatrixAt(i * SEG + k, M);
        }
        M.compose(P.setY(P.y + 0.25), Q, S.setScalar(Math.max(0.001, arm.size) * Math.max(0.8, rig.thick * size))); tips.setMatrixAt(i, M); arm.tip.copy(P);                 // relative to the body
      });
      seg.instanceMatrix.needsUpdate = tips.instanceMatrix.needsUpdate = true;
    },
  };
  return api;
}
