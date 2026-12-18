// River bed, banks, rocks and trees. Anything under water gets caustics here.
import * as THREE from 'three/webgpu';
import {
  Fn, vec2, vec3, uniform, texture, positionLocal, positionWorld, normalize, mix, smoothstep,
  time, transformNormalToView, instanceIndex, sin, attribute, normalLocal, hash,
} from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LENGTH, HALF, heightAt, built, SITES, DAMS } from './river.js';
import { padModel, damModel } from './models.js';
import { mod } from './noise.js';
import { createCaustics } from './caustics.js';
import pebbles from './assets/pebbles.webp';

const CHUNK = 40;

export function createLand({ heightTex, noiseTex, sim, sunDir }) {
  const group = new THREE.Group(), offset = uniform(new THREE.Vector2()), blight = uniform(0);
  const hUV = (p) => vec2(p.x.add(HALF).div(2 * HALF), p.y.div(LENGTH));

  const focus = createCaustics({ sim, sunDir }), caustics = (p, depth) => focus(p, depth).mul(1.15);
  const stones = new THREE.TextureLoader().load(pebbles);
  stones.wrapS = stones.wrapT = THREE.RepeatWrapping; stones.colorSpace = THREE.SRGBColorSpace; stones.anisotropy = 4;

  // Ground
  const geo = new THREE.PlaneGeometry(100, 84, 250, 210).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardNodeMaterial({ roughness: 1, metalness: 0 });
  mat.positionNode = Fn(() => {
    const p = positionLocal.xz.add(offset);
    return vec3(p.x, texture(heightTex, hUV(p)).level(0).x, p.y);
  })();
  mat.normalNode = Fn(() => {
    const p = positionWorld.xz, g = texture(heightTex, hUV(p)).yz;
    const e = 0.004, t = p.div(7), n0 = texture(noiseTex, t).w;
    const d = vec2(texture(noiseTex, t.add(vec2(e, 0))).w.sub(n0), texture(noiseTex, t.add(vec2(0, e))).w.sub(n0)).mul(2.6);
    return transformNormalToView(normalize(vec3(g.x.add(d.x).negate(), 1, g.y.add(d.y).negate())));
  })();
  mat.colorNode = Fn(() => {
    const p = positionWorld.xz, y = positionWorld.y;
    const n1 = texture(noiseTex, p.div(31)).x, n2 = texture(noiseTex, p.div(6.5)).w, n3 = texture(noiseTex, p.div(13)).x;
    const algae = mix(vec3(0.21, 0.18, 0.07), vec3(0.10, 0.135, 0.045), smoothstep(0.35, 0.65, n1));
    const mud = mix(vec3(0.36, 0.26, 0.12), vec3(0.22, 0.16, 0.08), n2);
    // River stones at two sizes, turned against each other so the picture does not visibly repeat
    const turned = vec2(p.x.mul(0.8).sub(p.y.mul(0.6)), p.x.mul(0.6).add(p.y.mul(0.8)));
    const gravel = mix(texture(stones, p.div(6.3)).rgb, texture(stones, turned.div(9.1)).rgb, smoothstep(0.42, 0.58, n1)).toVar();
    const silt = mix(mud, algae, smoothstep(0.3, 0.62, n3.add(y.mul(-0.06))));
    const bottom = mix(gravel.mul(1.5), silt.mul(gravel.mul(3).add(0.45)), smoothstep(0.38, 0.62, n3.mul(0.6).add(n2.mul(0.4))).mul(0.75));
    const beach = mix(vec3(0.46, 0.38, 0.25), vec3(0.34, 0.28, 0.17), n2);
    const grass = mix(vec3(0.055, 0.09, 0.025), vec3(0.15, 0.16, 0.055), smoothstep(0.35, 0.65, n2.mul(0.5).add(n1.mul(0.5)))).mul(mix(vec3(1), vec3(1.15, 0.72, 0.6), blight));
    const col = mix(bottom, beach, smoothstep(-0.5, 0.05, y)).toVar();
    col.assign(mix(col, col.mul(0.5), smoothstep(0.22, 0.08, y).mul(smoothstep(-0.1, 0.05, y))));   // wet edge
    col.assign(mix(col, grass, smoothstep(0.3, 0.85, y.add(n3.sub(0.5).mul(1.2)))));
    return col.mul(caustics(p, y.negate()));
  })();
  const ground = new THREE.Mesh(geo, mat);
  ground.frustumCulled = false; ground.receiveShadow = true; group.add(ground);

  // Leaf-card tree: many small leaf quads on blobs, shaded with blob normals so they read as foliage
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const tree = (blobs, leaves, size) => {
    const pos = [], nor = [], shade = [], q = new THREE.Quaternion(), v = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Vector3();
    for (const [bx, by, bz, br] of blobs) for (let i = 0; i < leaves; i++) {
      n.set(rnd() * 2 - 1, rnd() * 1.5 - 0.5, rnd() * 2 - 1).normalize();
      const rad = br * (0.72 + 0.34 * rnd());
      const c = new THREE.Vector3(bx, by, bz).addScaledVector(n, rad);
      q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), t.copy(n).add(v.set(rnd() - 0.5, rnd() * 0.8, rnd() - 0.5).multiplyScalar(1.3)).normalize());
      const a = rnd() * 6.28, l = size * (0.7 + 0.7 * rnd()), w = l * 0.42, sh = 0.45 + 0.55 * (rad / br - 0.72) / 0.34 + 0.12 * n.y;
      const pts = [[-l, 0], [0, -w], [l, 0], [-l, 0], [l, 0], [0, w]];
      for (const [x, z] of pts) {
        v.set(x * Math.cos(a) - z * Math.sin(a), 0, x * Math.sin(a) + z * Math.cos(a)).applyQuaternion(q).add(c);
        pos.push(v.x, v.y, v.z); nor.push(n.x, n.y * 0.8 + 0.35, n.z); shade.push(sh);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('shade', new THREE.Float32BufferAttribute(shade, 1));
    return g;
  };
  const broadleaf = tree([[0, 2.9, 0, 1.5], [1.1, 2.4, 0.5, 1.05], [-1, 2.5, 0.7, 1.1], [0.2, 2.3, -1.2, 1.1], [0.1, 3.8, 0.1, 0.95]], 170, 0.2);
  const conifer = tree([[0, 1.1, 0, 1.35], [0, 2.2, 0, 1.05], [0, 3.3, 0, 0.75], [0, 4.3, 0, 0.42]], 150, 0.17);
  const bush = tree([[0, 0.4, 0, 0.75], [0.6, 0.3, 0.3, 0.5]], 120, 0.14);

  const leafMat = (tint) => {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, side: THREE.DoubleSide });
    const id = hash(instanceIndex);
    m.positionNode = positionLocal.add(vec3(sin(time.mul(1.3).add(id.mul(40)).add(positionLocal.y)).mul(0.035).mul(positionLocal.y), 0, 0));
    m.normalNode = transformNormalToView(normalize(normalLocal));          // same side lighting on both faces
    m.colorNode = mix(vec3(...tint[0]), vec3(...tint[1]), id).mul(attribute('shade').mul(1.15));
    m.colorNode = mix(m.colorNode, vec3(0.17, 0.12, 0.07).mul(attribute('shade')), blight.mul(id.mul(0.5).add(0.6)).clamp(0, 1));   // plants wither as the river dies
    return m;
  };
  const rockGeo = (() => {
    const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const f = 1 + 0.16 * Math.sin(v.x * 3.1 + 1) * Math.sin(v.z * 2.7) + 0.1 * Math.sin(v.y * 5 + v.x * 4);
      v.multiplyScalar(f); v.x = Math.max(-0.82, Math.min(0.86, v.x)); v.y = Math.min(0.8 + 0.12 * v.x, v.y); v.z = Math.max(-0.8, Math.min(0.8, v.z));
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals(); return g;
  })();
  const rockMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.95 });
  rockMat.colorNode = Fn(() => {
    const p = positionWorld, n = texture(noiseTex, p.xz.add(p.y).div(5)).w, m = texture(noiseTex, p.xz.div(9)).x;
    const c = mix(vec3(0.2, 0.19, 0.17), vec3(0.42, 0.4, 0.35), n);
    const mossy = mix(c, vec3(0.12, 0.17, 0.05), smoothstep(0.5, 0.66, m));
    const wet = mix(mossy.mul(0.42), mossy, smoothstep(0.05, 0.4, p.y));
    return wet.mul(caustics(p.xz, p.y.negate()));
  })();

  // Scatter per chunk
  const lists = { broad: [], conifer: [], bush: [], rock: [] }, chunks = [], trees = Array.from({ length: LENGTH / 4 }, () => []);
  const put = (arr, x, y, z, sc, sy = sc) => arr.push(new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6.28), new THREE.Vector3(sc, sy, sc)));
  const mats = {
    broad: leafMat([[0.1, 0.17, 0.04], [0.2, 0.25, 0.06]]), conifer: leafMat([[0.045, 0.1, 0.045], [0.08, 0.15, 0.06]]),
    bush: leafMat([[0.13, 0.2, 0.04], [0.24, 0.28, 0.08]]), rock: rockMat,
  };
  const geos = { broad: broadleaf, conifer, bush, rock: rockGeo };
  for (let c = 0; c < LENGTH / CHUNK; c++) {
    const g = new THREE.Group(), z0 = c * CHUNK, L = { broad: [], conifer: [], bush: [], rock: [] };
    for (let i = 0; i < 620; i++) {
      const x = (rnd() * 2 - 1) * 44, z = rnd() * CHUNK, h = heightAt(x, z0 + z), r = rnd();
      if (built(x, z0 + z)) continue;
      const plant = (list, s, w) => { put(list, x, h - 0.2, z, s); trees[Math.floor((z0 + z) / 4)].push({ x, z: z0 + z, r: w * s }); };
      if (h > 0.95) { if (r < 0.24) plant(L.broad, 1.05 + 0.45 * rnd(), 1.7); else if (r < 0.38) plant(L.conifer, 1.05 + 0.5 * rnd(), 1.0); else if (r < 0.75) put(L.bush, x, h - 0.1, z, 0.7 + 0.8 * rnd()); }
      else if (h > 0.4 && r < 0.4) put(L.bush, x, h - 0.1, z, 0.5 + 0.6 * rnd());
      else if (h > -1.1 && h <= 0.4 && r < 0.42) { const k = 0.25 + rnd() * rnd() * 1.6; put(L.rock, x, h + k * 0.1, z, k, k * (0.6 + 0.5 * rnd())); }
      else if (h <= -1.1 && r < 0.09) { const k = 0.3 + rnd() * 0.9; put(L.rock, x, h, z, k, k * 0.6); }
    }
    for (const key in L) {
      if (!L[key].length) continue;
      const m = new THREE.InstancedMesh(geos[key], mats[key], L[key].length);
      L[key].forEach((mx, i) => m.setMatrixAt(i, mx));
      m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m);
    }
    for (const s of SITES) if (!s.dam && Math.floor(s.z / CHUNK) === c) { const m = padModel(s); m.position.set(s.x, 0, s.z - z0); g.add(m); }
    for (const d of DAMS) if (Math.floor(d / CHUNK) === c) { const m = damModel(); m.position.set(0, 0, d - z0); g.add(m); }
    chunks.push(g); group.add(g);
  }

  return {
    group, offset, blight,
    /** The tree a circle at (x, z) touches, if any. Canopies reach flying height. */
    treeAt(x, z, r) {
      const lz = mod(z, LENGTH), b = Math.floor(lz / 4), n = trees.length;
      for (let k = -1; k <= 1; k++) for (const t of trees[(b + k + n) % n]) {
        const dz = Math.abs(t.z - lz), d = Math.min(dz, LENGTH - dz);
        if ((t.x - x) ** 2 + d * d < (t.r + r) ** 2) return t;
      }
      return null;
    },
    update(camZ) {
      chunks.forEach((g, c) => {
        const z = c * CHUNK, k = Math.round((camZ - z - CHUNK / 2) / LENGTH);
        g.position.z = z + k * LENGTH;
        g.visible = Math.abs(g.position.z + CHUNK / 2 - camZ) < 58;
      });
    },
  };
}
