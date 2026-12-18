// Original sci-fi hardware built from primitives. Gunmetal and hazard yellow for the enemy, white for you.
import * as THREE from 'three/webgpu';
import { Fn, attribute, positionLocal, normalLocal, vec2, vec3, fract, smoothstep, min, mix, abs, sin, time, uniform } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PAD, DAM, PAD_Y, HALF } from './river.js';

const paint = (g, hex) => {
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv');
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  return g.setAttribute('color', new THREE.BufferAttribute(a, 3));
};
const at = (g, x, y, z) => g.translate(x, y, z);
const box = (w, h, d, hex) => paint(new THREE.BoxGeometry(w, h, d), hex);
const cyl = (r1, r2, h, n, hex) => paint(new THREE.CylinderGeometry(r1, r2, h, n), hex);
const ball = (r, hex, sy = 1) => paint(new THREE.SphereGeometry(r, 18, 12).scale(1, sy, 1), hex);
/** Round body along z; profile is [z, radius][] from nose (-z) to tail. */
const body = (profile, hex, sy = 1, n = 12) => paint(new THREE.LatheGeometry(profile.map(([z, r]) => new THREE.Vector2(r, z)), n).rotateX(Math.PI / 2).scale(1, sy, 1), hex);
/** Bevelled plate: wider at the bottom, like a tile. */
const plate = (w, d, h, b, hex) => paint(new THREE.CylinderGeometry(1 - b, 1, 1, 4, 1).rotateY(Math.PI / 4).scale(w / Math.SQRT2, h, d / Math.SQRT2), hex);
/** Swept blade from the centre outwards along +x. */
const blade = (len, root, tip, sweep, hex, side) => {
  const s = new THREE.Shape(); s.moveTo(0, -root / 2); s.lineTo(len, sweep - tip / 2); s.lineTo(len, sweep + tip / 2); s.lineTo(0, root / 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 1 }).rotateX(Math.PI / 2);
  if (side < 0) { g.scale(-1, 1, 1); const p = g.attributes.position.array; for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) [p[i + k], p[i + 3 + k]] = [p[i + 3 + k], p[i + k]]; g.computeVertexNormals(); }
  return paint(g, hex);
};

const metal = new THREE.MeshStandardNodeMaterial({ roughness: 0.38, metalness: 0.35, side: THREE.DoubleSide, vertexColors: true });
// Enemy ground plate: same paint, with a grid of bevelled panels
const panel = new THREE.MeshStandardNodeMaterial({ roughness: 0.5, metalness: 0.3 });
panel.colorNode = Fn(() => {
  const g = (s) => { const f = abs(fract(positionLocal.xz.div(s)).sub(0.5)).mul(2); return smoothstep(0.98, 0.86, f.x.max(f.y)); };
  const lit = fract(positionLocal.xz.div(1.3)).x.sub(fract(positionLocal.xz.div(1.3)).y).mul(0.14);
  return attribute('color').mul(mix(0.4, 1, g(1.3))).mul(mix(0.8, 1, g(0.65))).mul(lit.add(1));
})();
const glowMat = new THREE.MeshBasicNodeMaterial(); glowMat.colorNode = attribute('color').mul(sin(time.mul(5)).mul(0.8).add(3.4));

const mesh = (parts, glows, mat = metal) => {
  const g = new THREE.Group(), m = new THREE.Mesh(mergeGeometries(parts), mat);
  m.castShadow = m.receiveShadow = true; g.add(m);
  if (glows?.length) g.add(new THREE.Mesh(mergeGeometries(glows), glowMat));
  return g;
};
// Industrial: gunmetal, worn steel and dark iron, with hazard yellow and orange so nothing gets lost against the land
const V = 0x515a66, V2 = 0x8a929c, V3 = 0x23272e, STEEL = 0x9aa3ad, YELLOW = 0xf2b01e, ORANGE = 0xff6a14, AMBER = 0xff9a1e, LIME = 0x7dff2a, CYAN = 0x35c8ff;
// Black and yellow warning stripes, for the rims of the bases
const hazard = new THREE.MeshStandardNodeMaterial({ roughness: 0.55, metalness: 0.2 });
hazard.colorNode = mix(vec3(0.02, 0.02, 0.024), vec3(0.87, 0.44, 0.012), smoothstep(0.46, 0.54, abs(fract(positionLocal.x.add(positionLocal.z).div(1.1)).sub(0.5)).mul(2)));
const striped = (g, parts) => { const m = new THREE.Mesh(mergeGeometries(parts), hazard); m.castShadow = m.receiveShadow = true; g.add(m); return g; };

/** Your ship. Tiers 1..4 switch on as power grows. */
export const player = () => {
  const W = 0xe6eaf2, S = 0x8f9bbb, B = 0x2a5cd6, g = new THREE.Group(), tiers = [];
  const prong = (x, z, l, r) => [at(body([[-l, 0.02], [-l * 0.8, r * 0.5], [-l * 0.2, r], [l * 0.45, r * 0.95], [l * 0.6, r * 0.5]], W, 1, 8), x, 0, z), at(body([[-l * 1.02, 0.015], [-l * 0.84, r * 0.45]], B, 1, 8), x, 0, z)];
  const jet = (x, z) => at(body([[0, 0.17], [0.25, 0.2], [0.9, 0.02]], 0x2f8dff), x, 0, z);
  tiers.push(mesh([
    ...prong(0, 0.1, 2.1, 0.36), ...prong(-0.72, 0.45, 1.25, 0.24), ...prong(0.72, 0.45, 1.25, 0.24),
    at(box(1.7, 0.3, 0.9, S), 0, -0.04, 0.75), at(plate(1.2, 1.1, 0.34, 0.3, W), 0, 0.2, 0.7), at(ball(0.24, 0x0f3f9e, 0.8).scale(1, 1, 2), 0, 0.3, -0.3),
    at(box(0.3, 0.26, 0.3, B), -0.45, 0.06, 1.25), at(box(0.3, 0.26, 0.3, B), 0.45, 0.06, 1.25)], [jet(-0.45, 1.35), jet(0.45, 1.35)]));
  tiers.push(mesh([-1, 1].flatMap((s) => [at(blade(1.15, 1.0, 0.6, 0.35, S, s), s * 0.75, 0, 0.6), ...prong(s * 1.5, 0.55, 1.15, 0.2)])));
  tiers.push(mesh([-1, 1].flatMap((s) => [at(blade(1.2, 0.7, 0.35, 0.5, W, s), s * 1.5, 0, 0.8), at(box(0.12, 0.6, 0.8, B), s * 1.5, 0.35, 1.1), ...prong(s * 2.35, 1.0, 1.0, 0.17)]), [jet(-1.5, 1.4), jet(1.5, 1.4)]));
  tiers.push(mesh([-1, 1].flatMap((s) => [at(body([[-1.7, 0.1], [-1.65, 0.16], [-0.2, 0.16], [0.1, 0.24], [0.9, 0.2], [1, 0.05]], 0xc73a2a), s * 1.1, 0.28, 0), at(body([[-1.75, 0.06], [-1.5, 0.1]], 0x20242e), s * 1.1, 0.28, 0)])));
  tiers.forEach((t) => g.add(t));
  return { group: g, tiers };
};

/** Orange shelled alien flyer. */
export const beetle = () => mesh([
  ...[0, 1, 2, 3].map((i) => at(body([[-0.28, 0.1], [-0.2, 0.5 - i * 0.07], [0.12, 0.56 - i * 0.08], [0.22, 0.3]], i % 2 ? 0xd9541a : 0xf07b22, 0.7), 0, 0, -0.6 + i * 0.36)),
  ...[-1, 1].flatMap((s) => [at(blade(1.0, 0.75, 0.16, -0.7, 0xc24413, s), s * 0.35, 0.04, 0), at(blade(0.75, 0.4, 0.1, 0.75, 0x8f2f10, s), s * 0.3, 0, 0.45)]),
], [at(ball(0.13, LIME), -0.2, 0.22, -0.72), at(ball(0.13, LIME), 0.2, 0.22, -0.72)]);
/** One vertebra of a blue sky eel. */
export const rib = () => mesh([at(ball(0.3, 0x2746b8, 0.8), 0, 0, 0), ...[-1, 1].flatMap((s) => [at(blade(0.95, 0.26, 0.08, 0.36, 0x3f6cf0, s), s * 0.15, 0.06, -0.12), at(blade(0.7, 0.2, 0.06, 0.4, 0x6f9bff, s), s * 0.15, 0, 0.2)])], [at(ball(0.11, CYAN), 0, 0.24, 0)]);

const petals = (hex, r) => Array.from({ length: 4 }, (_, i) => at(ball(r, hex, 0.5), Math.cos(i * Math.PI / 2 + 0.785) * r * 1.1, 0, Math.sin(i * Math.PI / 2 + 0.785) * r * 1.1));
/** Rotating gun head; barrels point along +z. */
const head = () => mesh([at(cyl(0.75, 0.95, 0.5, 12, STEEL), 0, 0.2, 0), at(ball(0.72, V3, 0.6), 0, 0.42, 0), ...[-0.3, 0.3].map((x) => at(box(0.18, 0.18, 1.25, 0x2b2f3e), x, 0.4, 0.95))], petals(ORANGE, 0.17).map((g) => at(g, 0, 0.86, 0)));
const withHead = (g, y) => { const h = head(); h.position.y = y; g.add(h); g.userData.head = h; return g; };
export const turret = () => withHead(mesh([at(plate(3.1, 3.1, 0.5, 0.18, V2), 0, 0.25, 0), at(cyl(1.15, 1.3, 0.3, 8, V3), 0, 0.6, 0), at(cyl(1.38, 1.42, 0.12, 8, YELLOW), 0, 0.52, 0)]), 0.7);
export const pump = () => mesh([at(plate(3.2, 3.2, 0.4, 0.15, V2), 0, 0.2, 0), at(cyl(1.15, 1.25, 1.1, 16, YELLOW), 0, 0.9, 0), at(cyl(1.2, 1.2, 0.16, 16, V3), 0, 0.75, 0), at(cyl(1.19, 1.19, 0.16, 16, V3), 0, 1.15, 0), at(cyl(0.9, 1.1, 0.25, 16, V3), 0, 1.5, 0), at(cyl(0.28, 0.34, 2.1, 10, STEEL), 1.15, 1.2, 1.1), at(cyl(0.28, 0.34, 1.6, 10, STEEL), -1.15, 1, 1.1)], [at(cyl(0.5, 0.5, 0.06, 16, LIME), 0, 1.65, 0)]);
export const wreck = () => mesh([at(plate(3.2, 3.2, 0.25, 0.1, 0x24262b), 0, 0.15, 0), at(cyl(1.25, 0.9, 0.12, 9, 0x050406), 0, 0.3, 0), ...Array.from({ length: 7 }, (_, i) => at(box(0.5, 0.2, 0.3, 0x3c4048).rotateY(i), Math.cos(i * 0.9) * 1.3, 0.35, Math.sin(i * 0.9) * 1.3))], petals(0x7a2408, 0.1).map((g) => at(g, 0, 0.32, 0)));
export const raft = () => withHead(mesh([at(cyl(1.7, 1.45, 0.6, 8, V), 0, 0.15, 0), at(cyl(1.72, 1.72, 0.14, 8, YELLOW), 0, 0.4, 0), at(cyl(1.2, 1.3, 0.25, 8, V3), 0, 0.5, 0)], Array.from({ length: 4 }, (_, i) => at(ball(0.1, AMBER), Math.cos(i * 1.571 + 0.39) * 1.45, 0.5, Math.sin(i * 1.571 + 0.39) * 1.45))), 0.55);
export const mine = () => mesh([ball(0.62, 0x2a2d34), paint(new THREE.TorusGeometry(0.62, 0.07, 6, 20).rotateX(Math.PI / 2), YELLOW), ...Array.from({ length: 10 }, (_, i) => { const d = new THREE.Vector3(Math.cos(i * 2.4), i / 5 - 0.6, Math.sin(i * 2.4)).normalize(); return at(paint(new THREE.ConeGeometry(0.09, 0.35, 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)), STEEL), d.x * 0.72, d.y * 0.72, d.z * 0.72); })], [at(ball(0.2, 0xff2a1a), 0, 0.55, 0)]);
export const barge = () => {
  const sh = new THREE.Shape(); sh.moveTo(-1.1, 2.6); sh.lineTo(1.1, 2.6); sh.lineTo(1.25, -1.6); sh.lineTo(0.5, -2.9); sh.lineTo(-0.5, -2.9); sh.lineTo(-1.25, -1.6);
  const hull = new THREE.ExtrudeGeometry(sh, { depth: 0.6, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.1, bevelSegments: 1 }).rotateX(Math.PI / 2);
  const g = mesh([at(paint(hull, V), 0, 0.5, 0), at(plate(1.7, 1.2, 0.5, 0.2, V2), 0, 0.85, 1.75), ...[-0.5, 0.5].flatMap((x) => [0, 1].map((k) => at(cyl(0.4, 0.4, 0.75, 12, k ? YELLOW : 0xc8641e), x, 0.95, 0.1 + k * 0.88 - 0.45)))], [at(box(1.1, 0.06, 0.14, ORANGE), 0, 1.13, 1.75)]);
  const h = head(); h.scale.setScalar(0.7); h.position.set(0, 0.6, -1.6); g.add(h); g.userData.head = h; return g;
};
const orb = (shell, core) => mesh([paint(new THREE.TorusGeometry(0.62, 0.11, 8, 24).rotateX(Math.PI / 2), shell), ...[0, 1, 2].map((i) => at(box(0.2, 0.2, 0.2, STEEL), Math.cos(i * 2.094) * 0.62, 0, Math.sin(i * 2.094) * 0.62))], [core]);
/** Pick-ups: green crystal for cannons, red ball for a bomb. */
export const capsule = () => orb(0xf2f5ff, paint(new THREE.OctahedronGeometry(0.36), 0x2affc6));
export const bomb = () => orb(0xffb02e, ball(0.36, 0xff1e0e));

export const padModel = ({ side, kind }) => {
  const w = PAD * 2, p = [at(plate(w + 0.9, w + 0.9, 3.4, 0.06, V), 0, PAD_Y - 1.7, 0), ...[-1, 1].flatMap((i) => [-1, 1].map((j) => at(plate(0.9, 0.9, 0.5, 0.25, YELLOW), i * 2.35, PAD_Y + 0.15, j * 2.35)))];
  const glow = [-1, 1].map((i) => at(box(0.1, 0.08, 3.2, AMBER), i * 2.5, PAD_Y + 0.02, 0)), e = w / 2 + 0.3;
  const rim = [-1, 1].flatMap((s) => [at(box(w + 0.84, 0.1, 0.42, 0), 0, PAD_Y + 0.03, s * e), at(box(0.42, 0.1, w, 0), s * e, PAD_Y + 0.03, 0)]);
  if (kind === 'pump') for (const z of [-1.1, 1.1]) p.push(at(cyl(0.34, 0.34, 3.4, 12, STEEL).rotateZ(Math.PI / 2), -side * 4, 0.55, z), at(cyl(0.44, 0.44, 0.3, 12, V3).rotateZ(Math.PI / 2), -side * 5.6, 0.55, z));
  return striped(mesh(p, glow, panel), rim);
};
export const damModel = () => {
  const w = HALF * 2, p = [at(box(w, 1.5, DAM * 2, V), 0, PAD_Y - 0.75, 0), ...[-1, 1].map((s) => at(box(w, 0.5, 0.6, V2), 0, PAD_Y + 0.1, s * (DAM - 0.3)))];
  for (let x = -24; x <= 24; x += 6) p.push(at(plate(1.5, DAM * 2 + 1.4, 6, 0.08, V3), x, PAD_Y - 3.2, 0), at(plate(1.1, 1.1, 0.5, 0.2, V2), x, PAD_Y + 0.4, -DAM + 0.4), at(plate(1.1, 1.1, 0.5, 0.2, V2), x, PAD_Y + 0.4, DAM - 0.4));
  return striped(mesh(p, [-1, 1].map((s) => at(box(w, 0.1, 0.2, AMBER), 0, PAD_Y + 0.03, s * 1.3)), panel), [-1, 1].map((s) => at(box(w, 0.12, 0.5, 0), 0, PAD_Y + 0.36, s * (DAM - 0.3))));
};
/** Factory debris stuck in the boss. userData.stacks are smoke outlets. */
export const bossJunk = () => {
  const p = [], stacks = [[-2.9, 2.2, -1.5, -0.25], [-1.2, 2.8, -2.1, -0.08], [1.5, 2.75, -2, 0.1], [3.1, 2.1, -1.4, 0.28]];
  for (const [x, y, z, a] of stacks) p.push(at(cyl(0.42, 0.62, 2.6, 14, V).rotateZ(-a), x, y, z), at(cyl(0.52, 0.5, 0.35, 14, YELLOW).rotateZ(-a), x + a * 1.2, y + 1.2, z));
  for (const [x, y, z, r] of [[-3.9, 1.5, 1.1, 1], [3.8, 1.5, 1.3, -0.8], [-2.4, 2.1, 2.2, 0.5], [2.6, 2.05, 2.1, 2], [4.6, 1, -0.6, 0.3], [-4.7, 1, -0.5, 1.4]]) p.push(at(cyl(0.5, 0.5, 1.3, 14, YELLOW).rotateZ(r).rotateY(r * 2), x, y, z));
  p.push(at(plate(3.6, 1.5, 1.2, 0.2, V2), 0, 2.55, -0.9));
  const g = mesh(p, stacks.map(([x, y, z, a]) => at(cyl(0.34, 0.34, 0.05, 12, ORANGE), x + a * 1.35, y + 1.4, z))); g.userData.stacks = stacks; return g;
};
