// The thing at the end of the river. It bleeds real oil into the water simulation.
import * as THREE from 'three/webgpu';
import { Fn, vec3, float, uniform, positionLocal, normalLocal, positionWorld, normalWorld, cameraPosition, dot, sin, cos, normalize, pow, saturate, mix, smoothstep, time, transformNormalToView, length, atan, abs } from 'three/tsl';

const WAVES = [[0.9, 0.5, 0.7, 1.1, 0.3], [-1.3, 1.1, 0.8, 1.7, 0.17], [1.9, -0.7, -1.7, 2.3, 0.1], [-2.6, 2.2, 1.9, 3.1, 0.06]];
function slime(amount) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.16, metalness: 0.1 });
  const f = Fn(([p]) => { const s = float(0).toVar(); for (const [x, y, z, w, a] of WAVES) s.addAssign(sin(dot(p, vec3(x, y, z)).add(time.mul(w))).mul(a)); return s; });
  const g = Fn(([p]) => { const s = vec3(0).toVar(); for (const [x, y, z, w, a] of WAVES) s.addAssign(vec3(x, y, z).mul(cos(dot(p, vec3(x, y, z)).add(time.mul(w))).mul(a))); return s; });
  m.positionNode = positionLocal.add(normalLocal.mul(f(positionLocal)).mul(amount));
  m.normalNode = Fn(() => { const n = normalize(normalLocal), q = g(positionLocal).mul(amount); return transformNormalToView(normalize(n.sub(q.sub(n.mul(dot(q, n)))))); })();
  const bump = f(positionLocal), hurt = uniform(0);
  m.colorNode = mix(vec3(0.016, 0.012, 0.022), vec3(0.12, 0.15, 0.025), smoothstep(0.05, 0.5, bump));
  m.emissiveNode = Fn(() => {
    const v = normalize(cameraPosition.sub(positionWorld)), rim = pow(saturate(dot(normalWorld, v)).oneMinus(), 2);
    const film = cos(vec3(0, 2.1, 4.2).add(rim.mul(7)).add(bump.mul(3)).add(time.mul(0.4))).mul(0.5).add(0.5);
    return film.mul(rim).mul(vec3(0.5, 0.32, 0.62)).add(smoothstep(0.42, 0.62, bump).mul(vec3(0.35, 0.6, 0.05))).add(vec3(1.2, 0.5, 0.2).mul(hurt));
  })();
  return { m, hurt };
}

export const ARMS = 6, SEG = 30;
export function createBoss(models) {
  const root = new THREE.Group(); root.visible = false;
  const skin = slime(1.25), armSkin = slime(0.22);
  const blob = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64).scale(6.2, 3.1, 4.6), skin.m); blob.castShadow = true; root.add(blob);

  // Swallowed factory parts
  const junk = models(); root.add(junk);

  // Eye with two steel lids
  const open = uniform(0), eye = new THREE.Group(); eye.position.set(0, 2.9, 1.7); root.add(eye);
  const iris = new THREE.MeshBasicNodeMaterial();
  iris.colorNode = Fn(() => {
    const p = normalize(positionLocal), r = length(p.xz), a = atan(p.x, p.z), streak = sin(a.mul(23).add(sin(r.mul(14)).mul(2))).mul(0.25).add(0.75);
    const ring = mix(vec3(3.2, 4.4, 0.3), vec3(3.8, 0.9, 0.06), smoothstep(0.3, 0.75, r)).mul(streak);
    const slit = smoothstep(0.1, 0.16, abs(p.x).add(abs(p.z).mul(0.22)));
    return ring.mul(slit).mul(open.mul(0.8).add(0.2));
  })();
  eye.add(new THREE.Mesh(new THREE.SphereGeometry(1.45, 40, 28), iris));
  const steel = new THREE.MeshStandardNodeMaterial({ color: 0x4a5058, roughness: 0.35, metalness: 0.5, side: THREE.DoubleSide });
  const lids = [-1, 1].map((s) => { const l = new THREE.Mesh(new THREE.SphereGeometry(1.62, 28, 18, s < 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI), steel); l.castShadow = true; eye.add(l); l.userData.s = s; return l; });

  const seg = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), armSkin.m, ARMS * SEG); seg.castShadow = true; seg.frustumCulled = false; root.add(seg);
  const tips = new THREE.InstancedMesh(new THREE.SphereGeometry(0.42, 16, 12), new THREE.MeshBasicNodeMaterial(), ARMS); tips.material.colorNode = mix(vec3(4, 0.9, 0.1), vec3(1.2, 3.6, 0.2), sin(time.mul(6)).mul(0.5).add(0.5)); tips.frustumCulled = false; root.add(tips);

  const arms = Array.from({ length: ARMS }, (_, i) => ({ hp: 1, size: 1, tip: new THREE.Vector3(), a: [-2.5, -1.95, -1.1, 1.1, 1.95, 2.5][i], seed: i * 1.7 }));
  const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3();
  let lid = 0;
  return {
    root, arms, eye, skin, armSkin,
    pose(t, dt, rise, wantOpen) {
      lid += ((wantOpen ? 1 : 0) - lid) * Math.min(1, dt * 3); open.value = lid;
      lids.forEach((l) => { l.rotation.z = l.userData.s * -lid * 1.15; });
      skin.hurt.value *= Math.exp(-9 * dt); armSkin.hurt.value *= Math.exp(-9 * dt);
      root.position.y = -8.5 * (1 - rise) + Math.sin(t * 0.9) * 0.25; root.rotation.y = Math.sin(t * 0.5) * 0.06;
      arms.forEach((arm, i) => {
        arm.size += ((arm.hp > 0 ? 1 : 0) - arm.size) * Math.min(1, dt * 3);
        // Angle 0 points at the player (+z); arms fan out on both sides and curl forwards
        const sx = Math.sin(arm.a), sz = Math.cos(arm.a);
        for (let k = 0; k < SEG; k++) {
          const f = k / (SEG - 1), reach = 3.6 + f * 7.2, w = Math.sin(t * 1.5 - f * 4 + arm.seed) * 1.7 * f;
          P.set(sx * reach * 1.05 + sz * w, Math.sin(f * Math.PI * 1.05) * 1.7 + f * 1.1 - 0.5, sz * reach * 0.6 - sx * w + f * f * 5.2);
          const r = (1.15 - f * 0.72) * Math.max(0.001, arm.size);
          M.compose(P, Q, S.set(r, r, r)); seg.setMatrixAt(i * SEG + k, M);
        }
        M.compose(P.setY(P.y + 0.25), Q, S.setScalar(Math.max(0.001, arm.size))); tips.setMatrixAt(i, M); arm.tip.copy(P);                 // relative to the body
      });
      seg.instanceMatrix.needsUpdate = tips.instanceMatrix.needsUpdate = true;
    },
  };
}
