// The models. Ships, guns and pick-ups come from Blender (models/build.py); the bases and the dam are built here to fit the land.
// Gunmetal and hazard yellow for the enemy, white for you.
import * as THREE from 'three/webgpu';
import { Fn, attribute, positionLocal, vec3, float, fract, smoothstep, mix, abs, sin, time } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import modelsUrl from './assets/models.glb?url';
import { PAD, DAM, PAD_Y, HALF } from './river.js';
import { weather } from './wear.js';

const paint = (g, hex) => {
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv');
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  return g.setAttribute('color', new THREE.BufferAttribute(a, 3));
};
const at = (g, x, y, z) => g.translate(x, y, z);
const box = (w, h, d, hex) => paint(new THREE.BoxGeometry(w, h, d), hex);
const cyl = (r1, r2, h, n, hex) => paint(new THREE.CylinderGeometry(r1, r2, h, n), hex);
/** Bevelled plate: wider at the bottom, like a tile. */
const plate = (w, d, h, b, hex) => paint(new THREE.CylinderGeometry(1 - b, 1, 1, 4, 1).rotateY(Math.PI / 4).scale(w / Math.SQRT2, h, d / Math.SQRT2), hex);
const metal = new THREE.MeshStandardNodeMaterial({ roughness: 0.38, metalness: 0.35, side: THREE.DoubleSide, vertexColors: true });
// Enemy ground plate: same paint, with a grid of bevelled panels
const panel = new THREE.MeshStandardNodeMaterial({ roughness: 0.5, metalness: 0.3 });
panel.colorNode = Fn(() => {
  const g = (s) => { const f = abs(fract(positionLocal.xz.div(s)).sub(0.5)).mul(2); return smoothstep(0.98, 0.86, f.x.max(f.y)); };
  const lit = fract(positionLocal.xz.div(1.3)).x.sub(fract(positionLocal.xz.div(1.3)).y).mul(0.14);
  return vec3(attribute('color')).mul(mix(0.55, 1, g(1.3))).mul(mix(0.85, 1, g(0.65))).mul(lit.add(1));
})();
{
  // The joints between the plates are cut in, not just drawn
  const g = (s) => { const f = abs(fract(positionLocal.xz.div(s)).sub(0.5)).mul(2); return smoothstep(0.86, 0.98, f.x.max(f.y)); };
  weather(panel, { paint: panel.colorNode, rough: float(0.55), metal: float(0.3), rust: 1, groove: g(1.3).mul(-1.6).add(g(0.65).mul(-0.5)) });
}
const glowMat = new THREE.MeshBasicNodeMaterial(); glowMat.colorNode = attribute('color').mul(sin(time.mul(5)).mul(0.8).add(3.4));

const mesh = (parts, glows, mat = metal) => {
  const g = new THREE.Group(), m = new THREE.Mesh(mergeGeometries(parts), mat);
  m.castShadow = m.receiveShadow = true; g.add(m);
  if (glows?.length) g.add(new THREE.Mesh(mergeGeometries(glows), glowMat));
  return g;
};
// Industrial: gunmetal, worn steel and dark iron, with hazard yellow and orange so nothing gets lost against the land
const V = 0x515a66, V2 = 0x8a929c, V3 = 0x23272e, STEEL = 0x9aa3ad, YELLOW = 0xf2b01e, AMBER = 0xff9a1e;
// Black and yellow warning stripes, for the rims of the bases
const hazard = new THREE.MeshStandardNodeMaterial({ roughness: 0.55, metalness: 0.2 });
hazard.colorNode = mix(vec3(0.02, 0.02, 0.024), vec3(0.87, 0.44, 0.012), smoothstep(0.46, 0.54, abs(fract(positionLocal.x.add(positionLocal.z).div(1.1)).sub(0.5)).mul(2)));
const striped = (g, parts) => { const m = new THREE.Mesh(mergeGeometries(parts), hazard); m.castShadow = m.receiveShadow = true; g.add(m); return g; };

// ---- everything that flies, floats or shoots is modelled in Blender: see models/build.py
// One mesh per model. Each corner carries its colour (paint times baked shadow) and, in _pbr, roughness, metalness and glow.
// Enemy hardware has been out in the rain. Your own ship and the pick-ups are looked after: smooth, clean paint.
const hull = (worn) => {
  const m = new THREE.MeshStandardNodeMaterial(), paintOf = attribute('color', 'vec3'), pbr = attribute('_pbr', 'vec3');
  if (worn) weather(m, { paint: paintOf, rough: pbr.x, metal: pbr.y, glow: pbr.z }); else { m.colorNode = paintOf; m.roughnessNode = pbr.x; m.metalnessNode = pbr.y; }
  m.emissiveNode = paintOf.mul(pbr.z).mul(sin(time.mul(5)).mul(0.24).add(1)); return m;
};
const hullMat = hull(true), cleanMat = hull(false), CLEAN = /^(player|capsule|bomb)/;
let lib = null;
/** Load the Blender models. Must finish before any model is asked for. */
export async function loadModels() {
  const file = await new GLTFLoader().loadAsync(modelsUrl); lib = {};
  file.scene.traverse((o) => {
    if (!o.isMesh) return; const g = o.geometry, c = g.attributes.color, rgb = new Float32Array(c.count * 3);
    for (let i = 0; i < c.count; i++) { rgb[i * 3] = c.getX(i); rgb[i * 3 + 1] = c.getY(i); rgb[i * 3 + 2] = c.getZ(i); }   // drop alpha, and whatever packing the file used
    g.setAttribute('color', new THREE.BufferAttribute(rgb, 3)); lib[o.name] = g;
  });
}
const one = (name) => { const g = new THREE.Group(), m = new THREE.Mesh(lib[name], CLEAN.test(name) ? cleanMat : hullMat); m.castShadow = m.receiveShadow = true; g.add(m); return g; };
/** Rotating gun head on top of a model; its barrels point along +z. */
const withHead = (g, y, z = 0, size = 1) => { const h = one('head'); h.position.set(0, y, z); h.scale.setScalar(size); g.add(h); g.userData.head = h; return g; };

/** Your ship. Tiers 1..4 switch on as power grows. */
export const player = () => { const group = new THREE.Group(), tiers = [1, 2, 3, 4].map((i) => { const t = one(`player_${i}`); group.add(t); return t; }); return { group, tiers }; };
export const beetle = () => one('beetle');
export const rib = () => one('rib');
export const turret = () => withHead(one('turret'), 0.83);
export const pump = () => one('pump');
export const wreck = () => one('wreck');
export const raft = () => withHead(one('raft'), 0.66);
export const mine = () => one('mine');
export const barge = () => withHead(one('barge'), 0.7, -1.6, 0.7);
/** Pick-ups: green crystal for cannons, red ball for a bomb. */
export const capsule = () => one('capsule');
export const bomb = () => one('bomb');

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
/** Factory debris stuck in the boss. userData.stacks are smoke outlets: x, y, z, lean (the same numbers as in models/build.py). */
export const bossJunk = () => { const g = one('junk'); g.userData.stacks = [[-2.9, 2.2, -1.5, -0.25], [-1.2, 2.8, -2.1, -0.08], [1.5, 2.75, -2, 0.1], [3.1, 2.1, -1.4, 0.28]]; return g; };
