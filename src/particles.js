// One instanced billboard system for fire, smoke and spray. Premultiplied, so each particle can be additive or solid.
import * as THREE from 'three/webgpu';
import { Fn, instancedDynamicBufferAttribute, uv, vec2, vec4, length, smoothstep, texture, positionLocal, mix } from 'three/tsl';

export function createParticles(noiseTex, max = 900) {
  const col = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), misc = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  mat.blending = THREE.CustomBlending; mat.blendSrc = THREE.OneFactor; mat.blendDst = THREE.OneMinusSrcAlphaFactor;
  const c = instancedDynamicBufferAttribute(col, 'vec4'), m = instancedDynamicBufferAttribute(misc, 'vec4');   // misc: add, seed, age, spray
  mat.colorNode = Fn(() => {
    const p = uv().sub(0.5).mul(2), n = texture(noiseTex, uv().mul(0.16).add(vec2(m.y, m.y.mul(1.7))));
    const a = smoothstep(1, 0.25, length(p).add(n.x.sub(0.5).mul(1.5)).add(m.z.mul(0.35))).mul(c.w).mul(mix(1, smoothstep(0.25, 0.7, n.w.mul(0.7).add(n.y.mul(0.45)).sub(m.z.mul(0.2))), m.w)).toVar();   // spray breaks up into flecks
    return vec4(c.rgb.mul(a), a.mul(m.x.oneMinus()));
  })();
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, max);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.renderOrder = 5;
  const list = [], mx = new THREE.Matrix4(), s = new THREE.Vector3(), sz = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), q = new THREE.Quaternion(), roll = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
  return {
    mesh, list,
    /** kind: color [r,g,b], add 0..1, size, grow, life, gravity, drag */
    add(x, y, z, vx, vy, vz, o) { if (list.length < max) list.push({ x, y, z, vx, vy, vz, t: 0, seed: Math.random(), ...o }); },
    update(dt, quat, onSplash) {
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i]; p.t += dt;
        const k = Math.exp(-(p.drag || 0) * dt); p.vx *= k; p.vy = p.vy * k - (p.gravity || 0) * dt; p.vz *= k;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.t > p.life || (p.gravity && p.y < 0)) { if (p.gravity && p.y < 0) onSplash(p); list[i] = list[list.length - 1]; list.pop(); }
      }
      right.set(1, 0, 0).applyQuaternion(quat); up.set(0, 1, 0).applyQuaternion(quat);
      list.forEach((p, i) => {
        const f = p.t / p.life, size = p.size + (p.grow || 0) * Math.sqrt(f), fade = Math.min(1, (1 - f) * 1.8) * Math.min(1, p.t * 40);
        q.copy(quat); sz.setScalar(size);
        if (p.spray) {                                                    // streaks along the direction of flight on screen
          const a = p.vx * right.x + p.vy * right.y + p.vz * right.z, b = p.vx * up.x + p.vy * up.y + p.vz * up.z;
          q.multiply(roll.setFromAxisAngle(Z, Math.atan2(-a, b))); sz.set(size * 0.6, size * (1 + Math.hypot(a, b) * 0.22), size);
        }
        mx.compose(s.set(p.x, p.y, p.z), q, sz); mesh.setMatrixAt(i, mx);
        const cool = p.cool ? 1 - f * 0.85 : 1;
        col.setXYZW(i, p.color[0] * cool, p.color[1] * cool * cool, p.color[2] * cool * cool, (p.alpha ?? 1) * fade); misc.setXYZW(i, p.add, p.seed, f, p.spray ? 1 : 0);
      });
      mesh.count = Math.max(1, list.length); if (!list.length) col.setXYZW(0, 0, 0, 0, 0);
      mesh.instanceMatrix.needsUpdate = col.needsUpdate = misc.needsUpdate = true;
    },
  };
}
