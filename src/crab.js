// A machine for an end monster: a dredging crab on eight legs, with two claws that can be shot off,
// a hatch on its back that throws out small crabs, and the same eye as every other boss.
// Built from plain shapes so that its paint follows the colours of the level.
import * as THREE from 'three/webgpu';
import { vec3, float, positionLocal, fract, abs, smoothstep, mix, sin, time } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { weather } from './wear.js';

/** A claw finger seen from above: a horn that curves in towards the other one. side 1 curves to -x. */
function finger(side, len) {
  const pts = [[0.2, 0], [0.95, 0], [1.08, 1.3], [0.78, 2.5], [0.28, 3.3], [0.04, 3.5], [0.2, 2.5], [0.34, 1.3]].map(([x, z]) => new THREE.Vector2(x * side, z * len));
  return new THREE.ExtrudeGeometry(new THREE.Shape(side > 0 ? pts : pts.reverse()), { depth: 0.7, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.1, bevelSegments: 1 }).rotateX(Math.PI / 2).translate(0, 0.35, 0);
}
// Every block has its corners rounded off, so nothing reads as a plain box
const box = (w, h, d, x = 0, y = 0, z = 0) => new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.22).translate(x, y, z);
const merge = (list) => mergeGeometries(list.map((g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; }));

export function createCrab({ tint, hurt, armHurt }) {
  // Paint with panel lines, dark trim, running lights, warning stripes
  const flash = (u) => vec3(1.2, 0.5, 0.2).mul(u);
  // An old dredger: the paint is chipped and rusting, the plates have seams you can see the light catch in
  const seam = (() => { const g = abs(fract(positionLocal.xz.div(1.7)).sub(0.5)).mul(2); return smoothstep(0.9, 0.985, g.x.max(g.y)); })();
  const worn = (paint, rough, metal, glow, extra = {}) => { const m = weather(new THREE.MeshStandardNodeMaterial(), { paint, rough: float(rough), metal: float(metal), size: 1.5, ...extra }); m.emissiveNode = flash(glow); return m; };
  const shell = worn(tint.skin.mul(mix(1, 0.45, seam)), 0.42, 0.5, hurt, { groove: seam.mul(-1.4), rust: 1.1 });
  const claw = worn(tint.skin, 0.42, 0.5, armHurt), trim = worn(tint.slime, 0.6, 0.4, hurt), iron = worn(tint.armour, 0.4, 0.55, hurt, { rust: 1.15 });
  const lamp = new THREE.MeshBasicNodeMaterial(); lamp.colorNode = tint.glow.mul(sin(time.mul(5)).mul(0.8).add(3.2));
  const muzzle = new THREE.MeshBasicNodeMaterial(); muzzle.colorNode = mix(tint.rim.mul(4), tint.eye.mul(3.6), sin(time.mul(6)).mul(0.5).add(0.5));
  const lens = new THREE.MeshBasicNodeMaterial(); lens.colorNode = tint.eye.mul(4);
  const stripes = worn(mix(vec3(0.02, 0.02, 0.024), vec3(0.87, 0.44, 0.012), smoothstep(0.46, 0.54, abs(fract(positionLocal.x.add(positionLocal.z).add(positionLocal.y).div(0.7)).sub(0.5)).mul(2))), 0.55, 0.2, hurt);
  const add = (parent, geo, mat, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = shadow; parent.add(m); return m; };

  // The shell: a low dome with a hard rim, wider than it is long
  const dome = new THREE.LatheGeometry([[0.01, 2.3], [1.6, 2.25], [3.2, 2.0], [4.6, 1.5], [5.8, 0.85], [6.5, 0.2], [6.7, -0.25], [6.2, -0.75], [4.5, -1.2], [0.01, -1.4]].reverse().map(([r, y]) => new THREE.Vector2(r, y)), 18).scale(1, 1, 0.65);
  const group = new THREE.Group(); add(group, dome, shell);
  // Armour plates, the frame of the hatch, exhausts and a face
  const plates = [];
  for (const s of [-1, 1]) {
    plates.push(box(2.3, 0.3, 1.7, 0, 0, 0).rotateZ(-s * 0.3).translate(s * 3.6, 1.86, -1.2), box(1.7, 0.28, 1.2, 0, 0, 0).rotateZ(-s * 0.52).translate(s * 5.15, 1.2, -0.6), box(1.5, 0.26, 1.1, 0, 0, 0).rotateZ(-s * 0.38).rotateY(-s * 0.5).translate(s * 3.9, 1.6, 1.5));
    plates.push(new THREE.CylinderGeometry(0.5, 0.56, 0.5, 10).rotateX(-0.5).translate(s * 2.7, 2.05, -2.25), box(0.7, 0.8, 0.5, s * 0.8, -0.75, 2.75));
  }
  plates.push(box(3.4, 0.95, 0.5, 0, -0.15, 2.72), new THREE.TorusGeometry(1.72, 0.3, 6, 18).rotateX(Math.PI / 2 - 0.36).translate(0, 1.72, 1.63));
  add(group, merge(plates), trim);
  add(group, merge([-1, 1].map((s) => new THREE.CylinderGeometry(0.36, 0.4, 1.9, 10).rotateX(-0.5).translate(s * 2.7, 2.6, -2.55))), iron);
  add(group, merge([box(2.9, 0.2, 0.3, 0, 2.2, -0.55), box(2.9, 0.2, 0.3, 0, 1.95, -2.5), box(0.3, 0.2, 2.1, -1.45, 2.1, -1.5), box(0.3, 0.2, 2.1, 1.45, 2.1, -1.5)]), stripes);
  const lights = [box(2.2, 0.08, 1.5, 0, 1.92, -1.5), box(0.5, 0.26, 0.12, -1, -0.1, 3), box(0.5, 0.26, 0.12, 1, -0.1, 3)];
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) * (Math.PI / 6); if (Math.abs(Math.sin(a)) > 0.3) lights.push(box(0.36, 0.2, 0.36, Math.sin(a) * 6.55, -0.1, Math.cos(a) * 4.26)); }
  add(group, merge(lights), lamp, false);
  // Hatch doors hinge at their outer edges
  const doors = [-1, 1].map((s) => { const hinge = new THREE.Group(); hinge.position.set(s * 1.3, 2.22, -1.5); add(hinge, box(1.3, 0.16, 1.9, -s * 0.65, 0, 0), trim); group.add(hinge); hinge.userData.s = s; return hinge; });

  // Eight legs: a steel thigh up and out from the hip, a painted shin down into the water
  const thigh = merge([box(3, 0.5, 0.56, 1.5, 0, 0), new THREE.CylinderGeometry(0.46, 0.46, 0.8, 8).rotateX(Math.PI / 2)]);
  const shin = merge([new THREE.CylinderGeometry(0.1, 0.42, 4.3, 6).rotateZ(-Math.PI / 2).translate(2.15, 0, 0)]), knee = new THREE.CylinderGeometry(0.4, 0.4, 0.74, 8).rotateX(Math.PI / 2);
  const legs = [];
  for (const s of [-1, 1]) [[-2.3, 0.6], [-0.85, 0.22], [0.6, -0.16], [1.95, -0.52]].forEach(([z, yaw], i) => {
    const hip = new THREE.Group(), lift = new THREE.Group(), bend = new THREE.Group(); hip.position.set(s * (5.9 - Math.abs(z - 0.2) * 0.42), 0.05, z); group.add(hip); hip.add(lift); add(lift, thigh, iron); bend.position.x = 3; lift.add(bend); add(bend, shin, shell); add(bend, knee, trim);
    legs.push({ hip, lift, bend, yaw: s > 0 ? yaw : Math.PI - yaw, phase: i * 1.7 + (s > 0 ? 0 : Math.PI) });
  });

  // Two claws. Each is shoulder, upper arm, elbow, then a hand with one fixed finger, one that snaps, and a gun between them.
  const upper = merge([box(0.9, 0.8, 3.2, 0, 0, 1.6), new THREE.SphereGeometry(0.75, 8, 6)]), band = box(2.1, 1.25, 0.55, 0, 0, 0.2), gun = new THREE.SphereGeometry(0.34, 12, 8).translate(0, 0, 2.45);
  const claws = [-1, 1].map((s) => {
    const shoulder = new THREE.Group(), elbow = new THREE.Group(), thumb = new THREE.Group(), tip = new THREE.Object3D(); shoulder.position.set(s * 4.9, 0.25, 2.5); group.add(shoulder);
    add(shoulder, upper, iron); elbow.position.z = 3.2; shoulder.add(elbow); add(elbow, new THREE.SphereGeometry(0.7, 8, 6), trim);
    add(elbow, merge([box(1.9, 1.1, 2.2, 0, 0, 1.2), finger(s, 1).translate(s * 0.05, 0, 2.1)]), claw); add(elbow, band, stripes); add(elbow, gun, muzzle, false);
    thumb.position.set(-s * 0.75, 0, 2.1); elbow.add(thumb); add(thumb, finger(-s, 0.86).translate(s * 0.55, 0, 0), claw); tip.position.z = 2.9; elbow.add(tip);
    return { s, shoulder, elbow, thumb, tip };
  });

  // The small crabs it launches: the same shell, shrunk, with stub legs and a lens that looks at you
  const tiny = { shell: dome.clone().scale(0.17, 0.2, 0.17), legs: [], claws: [], lamps: [new THREE.SphereGeometry(0.2, 8, 6).translate(0, 0.32, 0.5), box(0.5, 0.14, 0.14, 0, 0, -0.78)] };
  for (const s of [-1, 1]) {
    for (const [z, yaw] of [[-0.35, 0.5], [0, 0], [0.35, -0.5]]) tiny.legs.push(box(1, 0.12, 0.14, 0.5, 0, 0).rotateZ(-0.5).rotateY(s > 0 ? yaw : Math.PI - yaw).translate(s * 0.9, 0, z));
    tiny.claws.push(box(0.34, 0.26, 0.7, 0, 0, 0.35).rotateY(s * 0.35).translate(s * 0.75, 0, 0.6), finger(s, 0.2).scale(0.42, 0.5, 1).rotateY(-s * 0.2).translate(s * 0.98, 0, 1.1), finger(-s, 0.17).scale(0.42, 0.5, 1).rotateY(-s * 0.2).translate(s * 0.86, 0, 1.12));
  }
  tiny.legs = merge(tiny.legs); tiny.claws = merge(tiny.claws); tiny.lamps = merge(tiny.lamps);

  const V = new THREE.Vector3(); let open = 0, launched = 9;
  return {
    group,
    /** Smoke outlets: x, y, z, lean. */
    stacks: [[-2.7, 3.3, -3, 0], [2.7, 3.3, -3, 0], [-2.7, 3.3, -3, 0], [2.7, 3.3, -3, 0]],
    /** Where the small crabs come out, on its back. */
    hatch: new THREE.Vector3(0, 2.4, -1.5),
    launch() { launched = 0; },
    /** One small crab, in the colours of the big one. */
    drone() { const g = new THREE.Group(); add(g, tiny.shell, shell); add(g, tiny.legs, iron); add(g, tiny.claws, claw); add(g, tiny.lamps, lens, false); return g; },
    /** Walk, snap the claws, work the hatch. arms are the two claws as the game knows them; root is what the tips are measured from. */
    pose(t, dt, arms, root) {
      launched += dt; open += ((launched < 0.9 ? 1 : 0) - open) * Math.min(1, dt * 7); doors.forEach((d) => { d.rotation.z = -d.userData.s * open * 1.9; });
      for (const l of legs) { const p = t * 3.1 + l.phase; l.hip.rotation.y = l.yaw + Math.cos(p) * 0.17; l.lift.rotation.z = 0.74 + Math.max(0, Math.sin(p)) * 0.3; l.bend.rotation.z = -1.95 - Math.max(0, Math.sin(p)) * 0.2; }
      claws.forEach((c, i) => {
        const arm = arms[c.s < 0 ? 0 : 1], here = arm ? arm.size : 0; if (arm) arm.size += ((arm.hp > 0 ? 1 : 0) - arm.size) * Math.min(1, dt * 3);
        c.shoulder.scale.setScalar(Math.max(0.001, here)); c.shoulder.rotation.set(-0.22 + Math.sin(t * 1.1 + i) * 0.07, c.s * (0.62 + Math.sin(t * 0.8 + i * 2) * 0.22), 0);
        c.elbow.rotation.set(0.3, -c.s * (0.95 + Math.sin(t * 0.8 + i * 2 + 1) * 0.25), 0); c.thumb.rotation.y = -c.s * (0.12 + 0.5 * Math.max(0, Math.sin(t * 2.6 + i * 1.9)));
        if (arm) { c.tip.getWorldPosition(V); arm.tip.copy(root.worldToLocal(V)); }
      });
    },
  };
}
