// Rules of the game. Knows nothing about rendering beyond moving models around.
import * as THREE from 'three/webgpu';
import { Fn, color, positionLocal, length, pow, smoothstep, uniform, vec3 } from 'three/tsl';
import { LENGTH, SITES, PAD_Y, heightAt, riverCenter, built, smooth } from './river.js';
import * as models from './models.js';
import { createBoss } from './boss.js';

export const FLY = 5.5, SCROLL = 8.5, LEVEL = LENGTH * 2, STAGES = ['Super blue', 'Coral sea', 'Cold steel'];
const R = (a) => (Math.random() * 2 - 1) * a, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const FOES = {                       // hp, points, hit half-width, hit half-length, seconds between shots
  beetle: { hp: 2, pts: 150, w: 1.1, l: 1.1, rate: 3 }, rib: { hp: 1, pts: 80, w: 0.95, l: 0.8, rate: 7 },
  turret: { hp: 9, pts: 600, w: 1.5, l: 1.5, rate: 1.9 }, pump: { hp: 14, pts: 900, w: 1.6, l: 1.6, rate: 0 },
  raft: { hp: 8, pts: 500, w: 1.5, l: 1.5, rate: 2.1 }, barge: { hp: 12, pts: 800, w: 1.2, l: 2.8, rate: 1.8 }, mine: { hp: 2, pts: 100, w: 0.8, l: 0.8, rate: 0 },
};
const BOMBS = 2, MAX_BOMBS = 5, BLAST = 42;
const SHIP_SCALE = [0.56, 0.62, 0.7, 0.78, 0.86];

export function createGame({ scene, fx, sim, land, water, sound, hud }) {
  const tracer = (hex, k, geo, n) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicNodeMaterial(), n); m.material.colorNode = color(hex).mul(k); m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
  const shotMesh = tracer(0x7fd0ff, 5, new THREE.CapsuleGeometry(0.1, 0.95, 3, 8).rotateX(Math.PI / 2), 300);
  const flakMesh = tracer(0xff5a12, 5, new THREE.SphereGeometry(0.22, 12, 8), 260);
  // Bomb shockwave: a flat glowing ring that runs out over the whole screen
  const fade = uniform(0), ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
  ring.material.colorNode = Fn(() => { const r = length(positionLocal.xz), hot = smoothstep(0.955, 0.985, r).mul(smoothstep(1, 0.985, r)), trail = pow(smoothstep(0.72, 0.98, r), 2.5).mul(smoothstep(1, 0.985, r)); return vec3(5, 4.4, 3.4).mul(hot).add(vec3(1.9, 0.62, 0.1).mul(trail)).add(vec3(0.5, 0.2, 0.06).mul(smoothstep(1, 0.2, r))).mul(fade); })();
  ring.renderOrder = 6; ring.frustumCulled = false; ring.scale.setScalar(0.001);   // always drawn, so the first bomb has no compile hitch
  scene.add(ring);
  const ship = models.player(), hero = ship.group; scene.add(hero);
  const boss = createBoss(models.bossJunk); scene.add(boss.root);
  const G = { z: 0, x: 0, t: 0, speed: SCROLL, level: 1, goal: -LEVEL, phase: 'run', attract: true, score: 0, high: +(localStorage.getItem('sludge-high') || 0), lives: 3, power: 1, bombs: BOMBS, blast: null, taint: 0, heat: 0, safe: 2, shake: 0, vx: 0, shots: [], flak: [], foes: [], drops: [], groups: new Map(), nextAir: 1.5, nextWater: 1, nextOil: 0, boss: null, gid: 0 };
  const P = { x: 0, dz: 5, px: 0, pz: 5, size: SHIP_SCALE[0], bank: 0 };

  const pool = {}, take = (k) => { const m = pool[k]?.pop() || models[k](); scene.add(m); return m; }, give = (k, m) => { scene.remove(m); (pool[k] ||= []).push(m); };
  const spawn = (kind, o) => { const f = { kind, d: FOES[kind], m: take(kind), t: 0, hp: FOES[kind].hp + (G.level - 1) * 2 * (FOES[kind].hp > 2), fire: 0.6 + Math.random() * 1.6, y: 1, ...o }; if (f.group) G.groups.set(f.group, (G.groups.get(f.group) || 0) + 1); G.foes.push(f); return f; };
  const remove = (f) => { give(f.kind, f.m); G.foes.splice(G.foes.indexOf(f), 1); };
  const say = (text, sub = '', secs = 3) => hud.say(text, sub, secs);

  // ---- effects
  function splash(x, z, power) {
    const h = heightAt(x, z);
    if (h > -0.05) { const y = built(x, z, 0) ? PAD_Y + 0.2 : h + 0.2; for (let i = 0; i < 3; i++) fx.add(x, y, z, R(2), 2 + Math.random() * 3, R(2), { color: [0.26, 0.22, 0.2], add: 0, size: 0.25, grow: 0.8, life: 0.45, alpha: 0.6 }); return; }
    sim.disturb(x, z, x, z, 0.3 + power * 0.5, -0.2 - power * 0.5, 0.3 + power * 0.5);
    const n = Math.round(3 + power * 70), c = G.taint; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = (0.5 + Math.random()) * (0.8 + power * 2.6); fx.add(x, 0.15, z, Math.cos(a) * v, 3 + Math.random() * (3 + power * 8), Math.sin(a) * v, { color: [0.85 - c * 0.35, 0.93 - c * 0.35, 0.95 - c * 0.75], add: 0.15, size: 0.08 + Math.random() * (0.08 + power * 0.12), grow: 0.2 + power * 0.3, life: 1.3, gravity: 15, alpha: 0.8, spray: true }); }
  }
  function explode(x, y, z, big, wet = true) {
    for (let i = 0; i < 18 + big * 20; i++) { const v = 3 + big * 4; fx.add(x + R(0.5), y, z + R(0.5), R(v), R(v) + 1, R(v), { color: i % 4 ? [9, 3.2, 0.7] : [3, 5, 9], add: 0.9, cool: true, size: 0.5, grow: 1.2 + big * 1.4, life: 0.3 + Math.random() * 0.45, drag: 3 }); }
    for (let i = 0; i < 7 + big * 8; i++) fx.add(x + R(0.8), y + 0.3, z + R(0.8), R(2), 1 + Math.random() * 2, R(2), { color: [0.07, 0.06, 0.08], add: 0, size: 0.9, grow: 2 + big * 1.8, life: 1 + Math.random(), drag: 1.4, alpha: 0.5 });
    for (let i = 0; i < 8; i++) fx.add(x, y, z, R(9), 3 + Math.random() * 7, R(9), { color: [10, 5, 1.5], add: 1, size: 0.2, life: 1.6, gravity: 13, debris: true });
    if (wet) splash(x, z, big ? 1.5 : 0.5); G.shake = Math.max(G.shake, big ? 0.45 : 0.16); sound.boom(big);
  }
  const leaves = (x, z) => { for (let i = 0; i < 34; i++) fx.add(x + R(1), FLY + R(0.8), z + R(1), R(5), 1 + Math.random() * 4, R(5), { color: i % 3 ? [0.16, 0.26, 0.05] : [0.32, 0.36, 0.1], add: 0, size: 0.3, grow: 0.2, life: 1.1, drag: 1.5, gravity: 4 }); };

  // ---- player
  function setPower(n) { G.power = clamp(n, 1, 5); ship.tiers.forEach((t, i) => { t.visible = G.power > i; }); }
  setPower(1);
  /** Any hit costs one power level first, then a life. */
  function hit(why) {
    if (G.safe > 0 || G.attract) return;
    const z = G.z + P.dz; G.safe = 1.6;
    if (why === 'tree') { leaves(P.x, z); G.vx = P.x > riverCenter(z) ? -16 : 16; }
    if (G.power > 1) { setPower(G.power - 1); explode(P.x, FLY, z, 0, false); hud.flash(why === 'tree' ? 'Tree! Cannon lost' : 'Cannon lost'); return; }
    explode(P.x, FLY, z, 1); G.safe = 2.6; hud.flash(why === 'tree' ? 'Tree! Ship lost' : 'Ship lost');
    if (--G.lives <= 0) { G.attract = true; hud.over(G.score); }
  }
  const points = (n) => { if (G.attract) return; G.score += n; if (G.score > G.high) { G.high = G.score; localStorage.setItem('sludge-high', G.high); } };
  const CANNONS = [[[-0.72, 0], [0.72, 0]], [[0, 0], [-1.5, 0], [1.5, 0]], [[-0.72, 0], [0.72, 0], [-2.35, 0], [2.35, 0]], [[-0.72, 0], [0.72, 0], [-1.5, -7], [1.5, 7], [0, 0]], [[-0.72, 0], [0.72, 0], [0, 0], [-1.5, -6], [1.5, 6], [-2.35, -14], [2.35, 14]]];

  function reset(attract) {
    for (const f of [...G.foes]) remove(f); for (const d of G.drops.splice(0)) give(d.kind, d.m); G.blast = null; ring.scale.setScalar(0.001);
    G.shots.length = G.flak.length = 0; G.groups.clear(); SITES.forEach((s) => { s.last = null; });
    Object.assign(G, { z: Math.ceil(G.z / LENGTH) * LENGTH, level: 1, phase: 'run', attract, score: 0, lives: 3, bombs: BOMBS, taint: 0, safe: 2, nextAir: 1.5, nextWater: 1, boss: null, speed: SCROLL });
    G.goal = G.z - LEVEL; boss.root.visible = false; hud.boss(null); setPower(attract ? 3 : 1); P.x = 0; P.dz = 5; P.px = 0; P.pz = G.z + 5; water.setPreset(STAGES[0]); hud.stage(STAGES[0]); sim.clean.value = 1; setTimeout(() => { if (G.phase === 'run') sim.clean.value = 0; }, 1500);
  }

  const dropItem = (kind, x, z) => G.drops.push({ kind, m: take(kind), x, z, t: 0 });
  /** Big bomb: the blast wave kills what it passes, see blastTick. */
  function dropBomb() {
    if (G.attract || G.bombs < 1 || G.blast) return;
    G.bombs--; G.blast = { x: P.x, dz: P.dz, r: 0, boss: false }; G.safe = Math.max(G.safe, 1.2); G.shake = 0.9; sound.bomb();
  }
  function blastTick(dt) {
    const b = G.blast, z = G.z + b.dz; b.r += 48 * dt;
    ring.position.set(b.x, FLY + 1, z); ring.scale.setScalar(b.r); fade.value = Math.pow(1 - b.r / BLAST, 0.6);
    for (let i = 0; i < 8; i++) { const a = (i + Math.random()) * 0.785, x = b.x + Math.sin(a) * b.r, wz = z + Math.cos(a) * b.r; if (Math.abs(x) < 30 && Math.abs(wz - G.z) < 30 && heightAt(x, wz) < 0) sim.disturb(x, wz, x + Math.cos(a) * 2, wz - Math.sin(a) * 2, 0.9, -0.3, 0.1); }
    for (const f of [...G.foes]) if (f.z > G.z - 27 && Math.hypot(f.x - b.x, f.z - z) < b.r) kill(f);
    G.flak = G.flak.filter((s) => Math.hypot(s.x - b.x, s.z - z) > b.r);
    if (G.boss && !b.boss && Math.hypot(G.boss.x - b.x, G.boss.wz - z) < b.r) { b.boss = true; if (!G.boss.dead && G.boss.rise >= 0.9) { for (const a of boss.arms) if (a.hp > 0) hurtArm(a, 10); hurtBoss(30); } }
    if (b.r >= BLAST) { G.blast = null; ring.scale.setScalar(0.001); }
  }

  function kill(f) {
    const land_ = f.kind === 'turret' || f.kind === 'pump', air = f.kind === 'beetle' || f.kind === 'rib';
    explode(f.x, air ? FLY : f.y + 0.6, f.z, air ? 0 : 1, !land_); points(f.d.pts);
    if (land_) { const m = take('wreck'); m.position.copy(f.m.position); G.drops.push({ kind: 'wreck', m, x: f.x, z: f.z, t: 0 }); }
    if (f.kind === 'mine') for (let i = 0; i < 6; i++) fireAt(f.x, 1, f.z, i * 1.047, 7);
    if (f.kind === 'barge') sim.disturb(f.x, f.z, f.x, f.z, 2.4, 0, 0, 0.9);
    let drop = land_ ? Math.random() < 0.4 : f.kind === 'barge';
    if (f.group) { const n = G.groups.get(f.group) - 1; G.groups.set(f.group, n); f.group.killed = (f.group.killed || 0) + 1; if (!n && f.group.killed === f.group.size) drop = true; }
    if ((f.kind === 'pump' || f.kind === 'barge') && Math.random() < 0.35) dropItem('bomb', f.x, f.z); else if (drop && !(G.blast && f.group)) dropItem('capsule', f.x, f.z);   // no free cannons for bombing formations
    remove(f);
  }
  const fireAt = (x, y, z, a, v = 10) => { if (G.flak.length < 250) G.flak.push({ x, y, z, vx: Math.sin(a) * v, vz: Math.cos(a) * v, t: 0 }); };
  const aim = (x, z) => Math.atan2(P.x - x, G.z + P.dz - z);

  // ---- waves of enemies
  function airWave() {
    const left = Math.random() < 0.5 ? -1 : 1;
    if (Math.random() < 0.6) { const group = { size: 5 }, x0 = riverCenter(G.z - 26) + R(6); for (let i = 0; i < 5; i++) spawn('beetle', { x: x0, z: G.z - 27 - i * 2.4, y: FLY, path: (t) => x0 + Math.sin(Math.max(0, t - i * 0.2) * 1.5) * 8 * left, v: 10, group }); }
    else for (const s of [-1, 1]) { const group = { size: 7 }, x0 = riverCenter(G.z - 26) + s * 6; for (let i = 0; i < 7; i++) spawn('rib', { x: x0, z: G.z - 27 - i * 1.25, y: FLY, path: (t) => x0 + Math.sin(t * 1.9 + i * 0.0) * 3.2 * s, v: 8.5, group }); }
  }
  function waterThing(progress) {
    const z = G.z - 30; let best = null;
    for (let i = 0; i < 24; i++) { const x = riverCenter(z) + R(14), d = Math.min(-heightAt(x, z), -heightAt(x, z + 4), -heightAt(x, z + 9)); if (!built(x, z, 4) && (!best || d > best.d)) best = { x, d }; }
    if (!best || best.d < 1) return; const r = Math.random();
    if (r < 0.36) spawn('barge', { x: best.x, z, off: best.x - riverCenter(z) });
    else if (r < 0.66) spawn('raft', { x: best.x, z });
    else for (let i = 0; i < 3 + G.level; i++) { const x = best.x + R(6), mz = z - R(5); if (heightAt(x, mz) < -0.8 && !built(x, mz)) spawn('mine', { x, z: mz }); }
  }
  function sites() {
    for (const s of SITES) { const wz = s.z + LENGTH * Math.round((G.z - 30 - s.z) / LENGTH); if (Math.abs(wz - (G.z - 30)) < 2 && s.last !== wz && wz > G.goal - 4) { s.last = wz; spawn(s.kind, { x: s.x, z: wz, y: PAD_Y, side: s.side, still: true }); } }
  }

  // ---- boss
  function startBoss() { G.phase = 'boss'; G.boss = { t: 0, rise: 0, hp: 150 + G.level * 50, max: 150 + G.level * 50, x: 0, z: G.goal - 13, ring: 2, arm: 0, dead: 0, angry: false }; boss.arms.forEach((a) => { a.hp = 12 + G.level * 4; a.size = 1; }); boss.root.visible = true; say('Warning', 'Sludge Mother', 3.5); sound.roar(); }
  function bossTick(dt) {
    const b = G.boss; b.t += dt; b.rise = b.dead ? b.rise : Math.min(1, b.rise + dt / 3.2);
    const alive = boss.arms.filter((a) => a.hp > 0).length, openEye = !b.dead && b.rise >= 1 && (alive === 0 ? Math.sin(b.t * 1.1) > -0.55 : Math.sin(b.t * 0.7) > 0.72);
    if (!b.dead) { b.x = Math.sin(b.t * 0.45) * 5 * b.rise; b.wz = b.z + Math.sin(b.t * 0.7) * 1.2; }
    boss.root.position.x = b.x; boss.root.position.z = b.wz; boss.pose(b.t, dt, smooth(0, 1, b.rise), openEye); b.open = openEye;

    // Bleed oil, churn the water
    const k = b.rise * (b.dead ? 0 : 1);
    if (k > 0.2) { const a = b.t * 2.3; sim.disturb(b.x + Math.cos(a) * 6, b.wz + Math.sin(a) * 4.6, b.x + Math.cos(a + 0.15) * 6, b.wz + Math.sin(a + 0.15) * 4.6, 1.5, -0.03, 0.02, 0.05 * k); sim.disturb(b.x, b.wz, b.x, b.wz + 0.1, 5, 0, 0, 0.012 * k); }
    boss.arms.forEach((arm, i) => { if (arm.hp > 0 && i % 3 === Math.floor(b.t * 20) % 3) sim.disturb(b.x + arm.tip.x, b.wz + arm.tip.z, b.x + arm.tip.x, b.wz + arm.tip.z, 0.9, -0.04, 0.015, 0.05); });
    const j = boss.root.children[1].userData.stacks; if (b.rise > 0.5 && Math.random() < dt * 22) { const [x, y, z, a] = j[Math.floor(Math.random() * 4)]; fx.add(b.x + x + a, y + 1.5 + boss.root.position.y, b.wz + z, R(0.5), 3, 1.2 + R(0.5), { color: Math.random() < 0.35 ? [0.2, 0.24, 0.03] : [0.05, 0.04, 0.06], add: 0, size: 0.7, grow: 3, life: 2, drag: 0.4, alpha: 0.55 }); }

    if (b.dead) {
      b.dead += dt; if (b.dead < 2.8 && Math.random() < dt * 11) explode(b.x + R(6), 2 + R(1), b.wz + R(4), Math.random() < 0.4 ? 1 : 0); b.rise = Math.max(0, 1 - Math.max(0, b.dead - 1.6) / 2.4);
      if (b.dead > 2.9 && !b.gone) { b.gone = true; for (let i = 0; i < 3; i++) explode(b.x + R(2), 2, b.wz + R(2), 1); for (let i = 0; i < 10; i++) { const a = i * 0.628; sim.disturb(b.x + Math.cos(a) * 4, b.wz + Math.sin(a) * 4, b.x + Math.cos(a) * 5, b.wz + Math.sin(a) * 5, 1.8, -0.9, 0.5); } G.shake = 1.1; sim.clean.value = 1; say('River clean', `Stage ${G.level} complete`, 4); }
      if (b.dead > 7.5) { boss.root.visible = false; G.boss = null; G.phase = 'run'; G.level++; if (!G.attract) G.bombs = Math.min(MAX_BOMBS, G.bombs + 1); G.goal -= LEVEL; sim.clean.value = 0; const s = STAGES[(G.level - 1) % STAGES.length]; water.setPreset(s); hud.stage(s); say(`Stage ${G.level}`, s, 3); }
      return;
    }
    if (b.rise < 1) return;
    if ((b.arm -= dt) < 0 && alive) { const list = boss.arms.filter((a) => a.hp > 0), a = list[Math.floor(Math.random() * list.length)]; b.arm = 1.5 / (1 + (6 - alive) * 0.18 + G.level * 0.12); const x = b.x + a.tip.x, z = b.wz + a.tip.z, q = aim(x, z); for (const o of G.level > 1 ? [-0.2, 0, 0.2] : [0]) fireAt(x, 2, z, q + o, 10.5); sound.spit(); }
    if (openEye && (b.ring -= dt) < 0) { b.ring = alive ? 1.6 : 0.95; const n = alive ? 11 : 15, o = b.t; for (let i = 0; i < n; i++) fireAt(b.x, 4, b.wz + 1.7, o + (i / n) * 6.283, 7.5); sound.spit(); }
    if (Math.hypot((b.x - P.x) / 6.4, (b.wz - G.z - P.dz) / 4.8) < 1) hit('boss');
  }
  function hurtArm(a, n) {
    const b = G.boss, x = b.x + a.tip.x, z = b.wz + a.tip.z; boss.armSkin.hurt.value = 0.1; a.hp -= n;
    if (a.hp <= 0) { explode(x, 2, z, 1); points(1500); if (Math.random() < 0.5) dropItem('capsule', x, z); }
  }
  function hurtBoss(n) {
    const b = G.boss; boss.skin.hurt.value = 0.22; b.hp -= n;
    if (b.hp <= 0) { b.dead = 0.01; points(20000); G.flak.length = 0; sound.roar(); }
  }
  /** Returns true when the shot is used up. */
  function shootBoss(s) {
    const b = G.boss; if (!b || b.dead || b.rise < 0.9) return false;
    for (const a of boss.arms) if (a.hp > 0 && Math.hypot(b.x + a.tip.x - s.x, b.wz + a.tip.z - s.z) < 1.15) { hurtArm(a, 1); return true; }
    if (b.open && Math.abs(s.x - b.x) < 1.7 && Math.abs(s.z - b.wz - 1.7) < 1.7) { hurtBoss(1); fx.add(s.x, 4.6, s.z, R(2), 3, R(2), { color: [4, 7, 1], add: 1, size: 0.4, grow: 1, life: 0.2 }); return true; }
    if (Math.hypot((b.x - s.x) / 5.4, (b.wz - s.z) / 3.9) < 1) { fx.add(s.x, 3.4, s.z, R(2), 3, 2, { color: [0.1, 0.13, 0.02], add: 0, size: 0.35, grow: 0.5, life: 0.5, gravity: 9 }); return true; }
    return false;
  }

  // ---- demo pilot: stay off the trees, line up with a target
  function pilot() {
    const z = G.z + P.dz; let tx = riverCenter(z - 6) + Math.sin(G.t * 0.7) * 6;
    if (G.boss) { const a = boss.arms.filter((q) => q.hp > 0); tx = G.boss.open || !a.length ? G.boss.x : G.boss.x + a[0].tip.x; } else { const f = G.foes.find((q) => q.z < z - 4 && q.z > z - 22 && Math.abs(q.x) < 17); if (f) tx = f.x; const d = G.drops.find((q) => q.kind !== 'wreck'); if (d) tx = d.x; }
    let best = P.x, cost = 1e9;
    for (let x = -18; x <= 18; x += 1.5) { let c = Math.abs(x - tx) + Math.abs(x - P.x) * 0.15; for (let k = -1; k < 13; k += 1.5) if (land.treeAt(x, z - k, 1.5)) c += 60 - k * 3; if (c < cost) { cost = c; best = x; } }
    return [clamp((best - P.x) * 0.7, -1, 1), clamp((4 + Math.sin(G.t * 0.43) * 2 - P.dz) * 0.5, -1, 1), true];
  }

  function tick(dt, input) {
    G.t += dt; G.safe -= dt; G.heat -= dt; G.shake *= Math.exp(-5 * dt);
    const left = G.z - G.goal, want = G.phase === 'run' ? Math.min(SCROLL, left * 0.75 + 0.15) : 0;
    G.speed += (want - G.speed) * Math.min(1, dt * 2.5); G.z = Math.max(G.goal, G.z - G.speed * dt);
    const progress = clamp(1 - left / LEVEL, 0, 1);
    if (G.phase === 'run' && left < 0.6) startBoss();
    // Pollution creeps in from a third of the way, and only lifts when the boss dies
    const goalTaint = G.boss?.gone ? 0 : Math.pow(smooth(0.12, 1, progress), 1.15); G.taint += (goalTaint - G.taint) * Math.min(1, dt * (G.boss?.gone ? 0.7 : 2)); water.u.taint.value = G.taint; land.blight.value = G.taint * 0.9;
    if (G.phase === 'run' && (G.nextOil -= dt) < 0) { G.nextOil = 0.5; if (Math.random() < progress * 1.5 - 0.25) { const z = G.z - 29 - Math.random() * 5, x = riverCenter(z) + R(17); for (let i = 0; i < 4; i++) { const ox = x + R(2.5), oz = z + R(2); sim.disturb(ox, oz, ox + R(2), oz + R(1), 0.8 + progress * 1.1, 0, 0, 0.25 + progress * 0.45); } } }

    // Ship
    const [mx, my, fire] = G.attract ? pilot() : input(); G.vx += (mx * 17 - G.vx) * Math.min(1, dt * 9);
    P.x = clamp(P.x + G.vx * dt, -21, 21); P.dz = clamp(P.dz + my * 14 * dt, -12, 9); const pz = G.z + P.dz;
    P.size += (SHIP_SCALE[G.power - 1] - P.size) * Math.min(1, dt * 6);
    hero.scale.setScalar(P.size); hero.position.set(P.x, FLY + Math.sin(G.t * 2) * 0.08, pz); hero.rotation.set(0, 0, -G.vx * 0.032); hero.visible = G.safe < 0 || G.attract || Math.sin(G.t * 40) > 0;
    if (heightAt(P.x, pz) < 0) for (const s of [-0.45, 0.45]) sim.disturb(P.px + s * P.size * 2, P.pz, P.x + s * P.size * 2, pz, 0.5, -0.011, 0.006);
    P.px = P.x; P.pz = pz;
    if (land.treeAt(P.x, pz, 0.75 * P.size + 0.1)) hit('tree');
    if (fire && G.heat <= 0) { G.heat = G.power >= 5 ? 0.1 : 0.12; for (const [x, a] of CANNONS[G.power - 1]) G.shots.push({ x: P.x + x * P.size, z: pz - 1.3 * P.size, vx: a, t: 0 }); sound.shot(); }

    // Shots glide down and land after 30 units
    const v = 47 + G.speed;
    for (let i = G.shots.length - 1; i >= 0; i--) {
      const s = G.shots[i]; s.t += dt; s.z -= v * dt; s.x += s.vx * dt; const f = (s.t * v) / 31; s.y = FLY + (0.1 - FLY) * f * f; let gone = shootBoss(s);
      if (!gone) for (const e of G.foes) if (Math.abs(e.x - s.x) < e.d.w && Math.abs(e.z - s.z) < e.d.l) { gone = true; fx.add(s.x, e.y + 1, s.z, 0, 1, 0, { color: [3, 6, 9], add: 1, size: 0.4, grow: 0.7, life: 0.12 }); if (--e.hp <= 0) kill(e); break; }
      if (!gone && f >= 1) { splash(s.x, s.z, 0.04); gone = true; } if (gone) G.shots.splice(i, 1);
    }

    if (G.phase === 'run') {
      sites(); if (left > 46) { if ((G.nextAir -= dt) < 0) { G.nextAir = Math.max(2, 4.2 - G.level * 0.4) + Math.random() * 2; airWave(); } if ((G.nextWater -= dt) < 0) { G.nextWater = 2.6 + Math.random() * 1.8; waterThing(progress); } }
    }
    if (G.boss) bossTick(dt);
    if (G.blast) blastTick(dt);

    for (const f of [...G.foes]) {
      f.t += dt; const ox = f.x, oz = f.z, m = f.m, flying = !!f.path;
      if (flying) { f.z += (f.v - G.speed) * dt; f.x = f.path(f.t); m.position.set(f.x, FLY, f.z); m.rotation.set(0, Math.PI, clamp((f.x - ox) / dt * 0.05, -0.8, 0.8)); m.scale.setScalar(f.kind === 'rib' ? 0.85 : 0.9); if (Math.hypot(f.x - P.x, f.z - pz) < 0.75 + P.size) { hit(); if (!G.attract) { f.hp = 0; kill(f); continue; } } }
      else if (f.still) { m.position.set(f.x, f.y, f.z); if (f.kind === 'pump' && heightAt(f.x - f.side * 7, f.z) < 0) sim.disturb(f.x - f.side * 6.6, f.z - 1.1, f.x - f.side * 7.4, f.z + 1.1, 0.8, 0.012, 0.005, 0.045); }
      else if (f.kind === 'barge') {
        f.z += 2.6 * dt; f.x = riverCenter(f.z) + f.off; const a = Math.atan2(f.x - ox, f.z - oz) + Math.PI, sx = -Math.sin(a), cz = -Math.cos(a); m.rotation.set(Math.sin(f.t * 2) * 0.02, a, Math.sin(f.t * 1.6) * 0.04); m.position.set(f.x, -0.1 + Math.sin(f.t * 2.2) * 0.05, f.z);
        sim.disturb(ox + sx * 2.7, oz + cz * 2.7, f.x + sx * 2.7, f.z + cz * 2.7, 0.6, 0.016, 0.012);
        for (const s of [-1.1, 1.1]) sim.disturb(ox + sx + cz * s, oz + cz - sx * s, f.x + sx + cz * s, f.z + cz - sx * s, 0.24, 0.03, 0.045);
        sim.disturb(ox - sx * 2.7, oz - cz * 2.7, f.x - sx * 2.7, f.z - cz * 2.7, 0.75, -0.045, 0.02, 0.035);
      } else { m.position.set(f.x, Math.sin(f.t * 1.8 + f.x) * 0.1, f.z); m.rotation.set(Math.sin(f.t * 1.3) * 0.06, f.t * 0.3, Math.sin(f.t * 1.7) * 0.06); if (Math.random() < dt * 4) sim.disturb(f.x, f.z, f.x, f.z, f.kind === 'mine' ? 0.6 : 1.5, -0.03, 0.02); }
      const h = m.userData.head; if (h) h.rotation.y = aim(f.x, f.z) - m.rotation.y;
      if (f.d.rate && (f.fire -= dt) < 0 && f.z < G.z + 5 && f.z > G.z - 25) { f.fire = f.d.rate * (0.8 + Math.random() * 0.5) / (1 + (G.level - 1) * 0.25); fireAt(f.x, flying ? FLY : f.y + 1, f.z, aim(f.x, f.z), 9.5 + G.level); }
      if (f.z > G.z + 22) { if (f.group) G.groups.set(f.group, G.groups.get(f.group) - 1); remove(f); }
    }
    for (let i = G.flak.length - 1; i >= 0; i--) { const b = G.flak[i]; b.t += dt; b.x += b.vx * dt; b.z += (b.vz - G.speed) * dt; b.y += (FLY - b.y) * Math.min(1, dt * 4); if (Math.hypot(b.x - P.x, b.z - pz) < 0.22 + P.size * 0.5) { hit(); G.flak.splice(i, 1); } else if (b.t > 6 || Math.abs(b.x) > 32 || b.z > G.z + 20) G.flak.splice(i, 1); }
    for (let i = G.drops.length - 1; i >= 0; i--) {
      const d = G.drops[i]; d.t += dt; let gone = d.z > G.z + 22;
      if (d.kind !== 'wreck') { d.z += (3 - G.speed) * dt; d.m.position.set(d.x, FLY, d.z); d.m.rotation.set(0.3, d.t * 2.5, 0); d.m.scale.setScalar(1 + Math.sin(d.t * 6) * 0.08); if (Math.hypot(d.x - P.x, d.z - pz) < 1.1 + P.size) { gone = true; sound.power(); if (d.kind === 'bomb') { if (G.bombs >= MAX_BOMBS) points(2000); else if (!G.attract) { G.bombs++; hud.flash('Extra bomb'); } } else if (G.power < 5) { setPower(G.power + 1); if (!G.attract) hud.flash(['', '', 'Triple cannon', 'Quad cannon', 'Spread cannon', 'Full battery'][G.power]); } else points(2000); for (let k = 0; k < 24; k++) fx.add(P.x, FLY, pz, Math.cos(k / 3.82) * 7, 1, Math.sin(k / 3.82) * 7, { color: [0.6, 6, 5], add: 1, size: 0.3, grow: 0.3, life: 0.45, drag: 3 }); } }
      else if (Math.random() < dt * 7) fx.add(d.x + R(0.8), PAD_Y + 0.7, d.z + R(0.8), R(0.4), 2.2, R(0.4), { color: [0.06, 0.05, 0.06], add: 0, size: 0.5, grow: 1.8, life: 1.4, alpha: 0.5 });
      if (gone) { give(d.kind, d.m); G.drops.splice(i, 1); }
    }
  }

  const m4 = new THREE.Matrix4(), rot = new THREE.Matrix4();
  const place = (mesh, list, dir) => { mesh.count = Math.min(list.length, mesh.instanceMatrix.count); for (let i = 0; i < mesh.count; i++) { const b = list[i]; m4.makeTranslation(b.x, b.y ?? FLY, b.z); if (dir) m4.multiply(rot.makeRotationY(-b.vx / 50)); mesh.setMatrixAt(i, m4); } mesh.instanceMatrix.needsUpdate = true; };
  reset(true);
  return { G, P, tick, reset, dropBomb, setPower, boss, place: () => { place(shotMesh, G.shots, true); place(flakMesh, G.flak); },
    /** Jump ahead, for testing: 0..1 of the stage. */
    skip(to) { G.z = G.goal + LEVEL * (1 - to); P.pz = G.z + P.dz; for (const f of [...G.foes]) remove(f); } };
}
