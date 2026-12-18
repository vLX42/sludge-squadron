// Rules of the game. Knows nothing about rendering beyond moving models around.
import * as THREE from 'three/webgpu';
import { Fn, color, positionLocal, length, pow, smoothstep, uniform, vec3, normalView, mix, sin, time } from 'three/tsl';
import { LENGTH, SITES, PAD_Y, heightAt, riverCenter, built, smooth } from './river.js';
import * as models from './models.js';
import { createBoss } from './boss.js';
import { level } from './level.js';

export const FLY = 5.5, SCROLL = 8.5, LEVEL = LENGTH, STAGES = level.waters;
const R = (a) => (Math.random() * 2 - 1) * a, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// Each enemy has one job, and fires in groups that are easy to read:
//   row  = that many shots in a line, aimed where the ship was when the first one left (pressure)
//   fan  = each shot of the row splits into these angles (hard to slip past)
//   ring = shots all round, turned a little each time, never aimed (blocks space)
const FOES = {                       // hp, points, hit half-width, hit half-length, seconds between volleys, shot speed
  beetle: { hp: 2, pts: 150, w: 1.2, l: 1.2, rate: 2.6, row: 2, v: 9.5 }, rib: { hp: 1, pts: 80, w: 1.05, l: 0.9, rate: 0 },
  turret: { hp: 9, pts: 600, w: 1.6, l: 1.6, rate: 2.3, row: 3, v: 10 }, pump: { hp: 14, pts: 900, w: 1.7, l: 1.7, rate: 0 },
  raft: { hp: 8, pts: 500, w: 1.6, l: 1.6, rate: 2.2, ring: 8, v: 6 }, barge: { hp: 14, pts: 800, w: 1.3, l: 2.9, rate: 2.5, row: 2, fan: [-0.3, 0, 0.3], v: 8.5 },
  mine: { hp: 2, pts: 100, w: 0.9, l: 0.9, rate: 0 }, crablet: { hp: 3, pts: 120, w: 1.1, l: 1.1, rate: 0 },
};
// The stage is the same every time, so a run can be learned: the level says what comes, and where. A wave is sent off when its place
// on the map is this far ahead of the camera, just off the top of the screen.
const WAVES = [...level.waves].sort((a, b) => a.s - b.s), AHEAD = 28;
// Where a boss catches fire as it is hurt: x, z on the back of the first one, stretched to fit the others
const WOUNDS = [[-3.6, 0.6], [3.2, -1.2], [-1.6, -2.4], [2.2, 2.2], [-4.6, -1.4], [4.6, 0.8], [0.4, -3.2], [-2.6, 2.6]];
const SPEED = 16, CORE = 0.26, CHAIN_TIME = 3, FIRST_LIFE = 40000, NEXT_LIFE = 80000, MAX_LIVES = 5;
const BOMBS = 2, MAX_BOMBS = 5, BLAST = 42;
const SHIP_SCALE = [0.56, 0.62, 0.7, 0.78, 0.86];

export function createGame({ scene, fx, sim, land, water, sound, hud }) {
  const tracer = (hex, k, geo, n) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicNodeMaterial(), n); m.material.colorNode = color(hex).mul(k); m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
  const shotMesh = tracer(0x7fd0ff, 5, new THREE.CapsuleGeometry(0.1, 0.95, 3, 8).rotateX(Math.PI / 2), 300);
  // Enemy shots must never be missed: pink with a white core and a dark rim, steady, drawn over everything else
  const flakMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 16, 10), new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false }), 260);
  flakMesh.material.colorNode = Fn(() => { const f = normalView.z; return mix(vec3(0.16, 0, 0.09), mix(vec3(7, 0.35, 3.2), vec3(9, 7, 9), smoothstep(0.78, 0.95, f)), smoothstep(0.42, 0.56, f)); })();
  flakMesh.frustumCulled = false; flakMesh.count = 0; flakMesh.renderOrder = 8; scene.add(flakMesh);
  // The only part of the ship that can be hit
  const core = new THREE.Mesh(new THREE.SphereGeometry(CORE, 14, 10), new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false }));
  core.material.colorNode = vec3(1.4, 4.6, 5.6).mul(sin(time.mul(9)).mul(0.25).add(0.85)); core.renderOrder = 7; core.frustumCulled = false; scene.add(core);
  // While the ship cannot be hurt it wears a soft shield, brightest at the rim, instead of blinking
  const guard = uniform(0), shield = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  shield.material.colorNode = vec3(0.25, 0.75, 1).mul(pow(normalView.z.oneMinus(), 2.4)).mul(guard).mul(sin(time.mul(6)).mul(0.15).add(0.85)); shield.renderOrder = 6; shield.frustumCulled = false; scene.add(shield);
  // Bomb shockwave: a flat glowing ring that runs out over the whole screen
  const fade = uniform(0), ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
  ring.material.colorNode = Fn(() => { const r = length(positionLocal.xz), hot = smoothstep(0.955, 0.985, r).mul(smoothstep(1, 0.985, r)), trail = pow(smoothstep(0.72, 0.98, r), 2.5).mul(smoothstep(1, 0.985, r)); return vec3(5, 4.4, 3.4).mul(hot).add(vec3(1.9, 0.62, 0.1).mul(trail)).add(vec3(0.5, 0.2, 0.06).mul(smoothstep(1, 0.2, r))).mul(fade); })();
  ring.renderOrder = 6; ring.frustumCulled = false; ring.scale.setScalar(0.001);   // always drawn, so the first bomb has no compile hitch
  scene.add(ring);
  const ship = models.player(), hero = ship.group; scene.add(hero);
  const boss = createBoss(models.bossJunk); scene.add(boss.root);
  let cfg = level.boss; boss.configure(cfg);
  const G = { z: 0, x: 0, t: 0, speed: SCROLL, level: 1, goal: -LEVEL, phase: 'run', attract: true, score: 0, high: +(localStorage.getItem('sludge-high') || 0), lives: 3, power: 1, bombs: BOMBS, blast: null, taint: 0, heat: 0, safe: 2, shake: 0, knock: 0, doom: 0, shots: [], flak: [], foes: [], drops: [], groups: new Map(), nextOil: 0, boss: null, si: 0, chain: 0, chainT: 0, nextLife: FIRST_LIFE, stat: { total: 0, killed: 0, lost: 0 } };
  const P = { x: 0, dz: 5, px: 0, pz: 5, size: SHIP_SCALE[0], bank: 0 };
  let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);   // what the stage decides by chance is the same every run

  const pool = {}, makers = { ...models, crablet: () => boss.drone() }, take = (k) => { const m = pool[k]?.pop() || makers[k](); scene.add(m); return m; }, give = (k, m) => { scene.remove(m); (pool[k] ||= []).push(m); };
  const spawn = (kind, o) => { const f = { kind, d: FOES[kind], m: take(kind), t: 0, hp: FOES[kind].hp + (G.level - 1) * 2 * (FOES[kind].hp > 2), r: rnd(), fire: 0.7 + rnd() * 1.1, vol: 0, pop: 0, y: 1, ...o }; if (!f.extra) G.stat.total++; if (f.group) G.groups.set(f.group, (G.groups.get(f.group) || 0) + 1); G.foes.push(f); return f; };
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
  /** A shot or a collision. A bomb dropped in the next instant still saves the ship; a tree is final. */
  function hit(why) {
    if (G.safe > 0 || G.attract || G.doom > 0) return;
    if (G.god) { G.safe = 0.7; hud.flash(`Hit ${++G.hits}`); return; }                         // trying a level out: count the hits, lose nothing
    if (why === 'tree') lose(why); else G.doom = 0.1;
  }
  /** Any hit costs one power level first, then a life. Either way the chain is gone and the shots around the ship are cleared. */
  function lose(why) {
    const z = G.z + P.dz; G.safe = 1.6; G.doom = 0; G.chain = 0;
    if (why === 'tree') { leaves(P.x, z); G.knock = P.x > riverCenter(z) ? -20 : 20; }
    if (G.power > 1) { setPower(G.power - 1); explode(P.x, FLY, z, 0, false); G.flak = G.flak.filter((s) => Math.hypot(s.x - P.x, s.z - z) > 9); hud.flash(why === 'tree' ? 'Tree! Cannon lost' : 'Cannon lost'); return; }
    explode(P.x, FLY, z, 1); G.safe = 2.6; G.flak.length = 0; G.stat.lost++; hud.flash(why === 'tree' ? 'Tree! Ship lost' : 'Ship lost');
    if (--G.lives <= 0) { G.attract = true; hud.over(G.score); }
  }
  const mult = () => 1 + Math.min(7, Math.floor(G.chain / 5));
  const points = (n) => {
    if (G.attract) return; G.score += n; if (G.score > G.high) { G.high = G.score; localStorage.setItem('sludge-high', G.high); }
    while (G.score >= G.nextLife) { G.nextLife += NEXT_LIFE; if (G.lives < MAX_LIVES) { G.lives++; hud.flash('Extra ship'); sound.power(); } }
  };
  /** Points for something destroyed. Kills in quick succession build the chain; a bomb scores plain points. */
  const score = (pts, x, y, z, bombed) => {
    if (G.attract) return; if (!bombed) { G.chain++; G.chainT = CHAIN_TIME; }
    const m = bombed ? 1 : mult(); points(pts * m); hud.pop(x, y, z, pts * m, m > 1);
  };
  const CANNONS = [[[-0.72, 0], [0.72, 0]], [[0, 0], [-1.5, 0], [1.5, 0]], [[-0.72, 0], [0.72, 0], [-2.35, 0], [2.35, 0]], [[-0.72, 0], [0.72, 0], [-1.5, -7], [1.5, 7], [0, 0]], [[-0.72, 0], [0.72, 0], [0, 0], [-1.5, -6], [1.5, 6], [-2.35, -14], [2.35, 14]]];

  function reset(attract) {
    for (const f of [...G.foes]) remove(f); for (const d of G.drops.splice(0)) give(d.kind, d.m); G.blast = null; ring.scale.setScalar(0.001);
    G.shots.length = G.flak.length = 0; G.groups.clear(); G.hits = 0; SITES.forEach((s) => { s.last = null; });
    Object.assign(G, { z: Math.ceil(G.z / LENGTH) * LENGTH, level: 1, phase: 'run', attract, score: 0, lives: 3, bombs: BOMBS, taint: 0, safe: 2, boss: null, speed: SCROLL, si: 0, chain: 0, doom: 0, knock: 0, nextLife: FIRST_LIFE, stat: { total: 0, killed: 0, lost: 0 } }); seed = 7;
    G.goal = G.z - LEVEL; boss.root.visible = false; hud.boss(null); setPower(attract ? 3 : 1); P.x = 0; P.dz = 5; P.px = 0; P.pz = G.z + 5; water.setPreset(STAGES[0]); hud.stage(STAGES[0]); sim.clean.value = 1; setTimeout(() => { if (G.phase === 'run') sim.clean.value = 0; }, 1500);
  }

  const dropItem = (kind, x, z) => G.drops.push({ kind, m: take(kind), x, z, t: 0 });
  /** Big bomb: the blast wave kills what it passes, see blastTick. */
  function dropBomb() {
    if (G.attract || G.bombs < 1 || G.blast) return;
    G.bombs--; G.doom = 0; G.blast = { x: P.x, dz: P.dz, r: 0, boss: false }; G.safe = Math.max(G.safe, 1.2); G.shake = 0.9; sound.bomb();
  }
  function blastTick(dt) {
    const b = G.blast, z = G.z + b.dz; b.r += 48 * dt;
    ring.position.set(b.x, FLY + 1, z); ring.scale.setScalar(b.r); fade.value = Math.pow(1 - b.r / BLAST, 0.6);
    for (let i = 0; i < 8; i++) { const a = (i + Math.random()) * 0.785, x = b.x + Math.sin(a) * b.r, wz = z + Math.cos(a) * b.r; if (Math.abs(x) < 30 && Math.abs(wz - G.z) < 30 && heightAt(x, wz) < 0) sim.disturb(x, wz, x + Math.cos(a) * 2, wz - Math.sin(a) * 2, 0.9, -0.3, 0.1); }
    for (const f of [...G.foes]) if (f.z > G.z - 27 && Math.hypot(f.x - b.x, f.z - z) < b.r) kill(f, true);
    G.flak = G.flak.filter((s) => Math.hypot(s.x - b.x, s.z - z) > b.r);
    if (G.boss && !b.boss && Math.hypot(G.boss.x - b.x, G.boss.wz - z) < b.r) { b.boss = true; if (!G.boss.dead && G.boss.rise >= 0.9) { for (const a of boss.arms) if (a.hp > 0) hurtArm(a, 10, true); hurtBoss(30); } }
    if (b.r >= BLAST) { G.blast = null; ring.scale.setScalar(0.001); }
  }

  function kill(f, bombed) {
    const land_ = f.kind === 'turret' || f.kind === 'pump', air = f.kind === 'beetle' || f.kind === 'rib' || !!f.chase;
    explode(f.x, air ? FLY : f.y + 0.6, f.z, air ? 0 : 1, !land_); score(f.d.pts, f.x, air ? FLY : f.y + 1, f.z, bombed); if (!f.extra) G.stat.killed++;
    if (land_) { const m = take('wreck'); m.position.copy(f.m.position); G.drops.push({ kind: 'wreck', m, x: f.x, z: f.z, t: 0 }); }
    if (f.kind === 'mine') for (let i = 0; i < 6; i++) fireAt(f.x, 1, f.z, i * 1.047, 7);
    if (f.kind === 'barge') sim.disturb(f.x, f.z, f.x, f.z, 2.4, 0, 0, 0.9);
    let drop = land_ ? f.r < 0.4 : f.kind === 'barge';
    if (f.group) { const n = G.groups.get(f.group) - 1; G.groups.set(f.group, n); f.group.killed = (f.group.killed || 0) + 1; if (!n && f.group.killed === f.group.size) drop = true; }
    if ((f.kind === 'pump' || f.kind === 'barge') && f.r > 0.65) dropItem('bomb', f.x, f.z); else if (drop && !(bombed && f.group)) dropItem('capsule', f.x, f.z);   // no free cannons for bombing formations
    remove(f);
  }
  const fireAt = (x, y, z, a, v = 10) => { if (G.flak.length < 250) G.flak.push({ x, y, z, vx: Math.sin(a) * v, vz: Math.cos(a) * v, t: 0 }); };
  const aim = (x, z) => Math.atan2(P.x - x, G.z + P.dz - z);

  // ---- waves of enemies, see WAVES
  /** Deep water at or near x, for things that float. */
  const deep = (x0, z) => { for (let i = 0; i < 17; i++) { const x = x0 + Math.ceil(i / 2) * 1.5 * (i % 2 ? 1 : -1); if (!built(x, z, 4) && Math.min(-heightAt(x, z), -heightAt(x, z + 4), -heightAt(x, z + 9)) >= 1) return x; } return null; };
  function wave(kind, x0) {
    const z = G.z - AHEAD, off = x0 - riverCenter(z - 2), swing = off > 1 ? -1 : off < -1 ? 1 : G.si % 2 ? 1 : -1, more = Math.min(2, G.level - 1);
    if (kind === 'ribs') { const n = 6 + more, group = { size: n }; for (let i = 0; i < n; i++) spawn('rib', { x: x0, z: z - i * 1.3, y: FLY, path: (t) => x0 + Math.sin(t * 1.9) * 3 * swing, v: 8.5, group }); }
    else if (kind === 'beetles') { const group = { size: 5 }; for (let i = 0; i < 5; i++) spawn('beetle', { x: x0, z: z - i * 2.4, y: FLY, path: (t) => x0 + Math.sin(Math.max(0, t - i * 0.2) * 1.5) * 8 * swing, v: 10, group }); }
    else if (kind === 'vee') { const group = { size: 5 }; for (let k = -2; k <= 2; k++) { const x = x0 + k * 1.9; spawn('beetle', { x, z: z - Math.abs(k) * 1.6, y: FLY, path: () => x, v: 13, group }); } }   // a fast dive, point first
    else {
      const x = deep(x0, z); if (x === null) return;
      if (kind === 'barge') spawn('barge', { x, z, off: x - riverCenter(z) });
      else if (kind === 'raft') spawn('raft', { x, z });
      else for (let i = 0; i < 4 + more; i++) { const a = i * 2.4, d = 1.5 + i * 0.8, mx = x + Math.cos(a) * d, mz = z - Math.sin(a) * d; if (heightAt(mx, mz) < -0.8 && !built(mx, mz)) spawn('mine', { x: mx, z: mz }); }
    }
  }
  function sites() {
    for (const s of SITES) { const wz = s.z + LENGTH * Math.round((G.z - 30 - s.z) / LENGTH); if (Math.abs(wz - (G.z - 30)) < 2 && s.last !== wz && wz > G.goal - 4) { s.last = wz; spawn(s.kind, { x: s.x, z: wz, y: PAD_Y, side: s.side, still: true }); } }
  }

  // ---- boss: level.boss has the numbers, ATTACKS in level.js says what each attack is and how to get through it
  const TAU = Math.PI * 2, GAPS = [-12, -4, 4, 12, 4, -4], hard = () => 1 + (G.level - 1) * 0.25;
  function startBoss() {
    const hp = Math.round(cfg.hp * hard());
    G.phase = 'boss'; G.tune = cfg.music; G.boss = { t: 0, rise: 0, hp, max: hp, x: 0, z: G.goal - 13, dead: 0, phase: -1, turn: 0, turnT: 0, st: [], spit: 0 };
    boss.arms.forEach((a) => { a.hp = Math.round(cfg.armHp * hard()); a.size = 1; }); boss.root.visible = true; say('Warning', cfg.name, 3.5); sound.roar();
  }
  /** Change the boss while the game runs: the editor does this as its sliders move. */
  function setBoss(next, again) {
    const arms = boss.arms.length; cfg = next; boss.configure(cfg); if (G.boss) G.tune = cfg.music;
    const b = G.boss; if (!b) return; if (again) { startBoss(); G.boss.rise = 1; return; }
    const f = b.hp / b.max; b.max = Math.round(cfg.hp * hard()); b.hp = Math.max(1, b.max * f); b.phase = -1;
    const full = Math.round(cfg.armHp * hard()); boss.arms.forEach((a) => { if (boss.arms.length !== arms) { a.hp = full; a.size = 1; } else if (a.hp > 0) a.hp = Math.min(a.hp, full); });
  }
  /** One shot or volley of each attack; returns the seconds until its next one. st.n counts them, which is what makes them repeat the same way. */
  const ATTACK = {
    aimed(b, st, a, v, live) { const arm = live[Math.floor(Math.random() * live.length)], x = b.x + (arm ? arm.tip.x : 0), z = b.wz + (arm ? arm.tip.z : boss.eyeZ), q = aim(x, z); for (const o of G.level > 1 ? [-0.2, 0, 0.2] : [0]) for (let i = 0; i < a.n; i++) fireAt(x, 2, z, q + o, v * (1 - i * 0.11)); return a.every / (1 + (boss.arms.length - live.length) * 0.18); },
    ring(b, st, a, v) { if (!b.open) return 0.1; for (let i = 0; i < a.n; i++) fireAt(b.x, 4, b.wz + boss.eyeZ, ((i + (st.n % 2) / 2) / a.n) * TAU, v); return a.every; },
    spiral(b, st, a, v) { for (let i = 0; i < a.n; i++) fireAt(b.x, 4, b.wz + boss.eyeZ, st.n * 0.23 + (i / a.n) * TAU, v); return a.every; },
    sweep(b, st, a, v) { const q = Math.sin(st.n * a.every * 1.3) * 1.05; for (let i = 0; i < a.n; i++) fireAt(b.x, 4, b.wz + boss.eyeZ, q + (i - (a.n - 1) / 2) * 0.55, v); return a.every; },
    wall(b, st, a, v) { const z = b.wz + boss.B.z + 1; for (let x = -21; x <= 21; x += 1.75) { let gap = false; for (let g = 0; g < a.n; g++) if (Math.abs(x - GAPS[(st.n + g * 3) % 6]) < 2.7) gap = true; if (!gap) fireAt(x, 2, z, 0, v); } return a.every; },
    spokes(b, st, a, v) { if (st.n % 22 < 15) { const turn = (Math.floor(st.n / 22) % 2) / 2; for (let i = 0; i < a.n; i++) { const q = ((i + turn) / a.n) * TAU; if (Math.cos(q) > -0.35) fireAt(b.x, 4, b.wz + boss.eyeZ, q, v); } } return a.every; },
    // Small crabs thrown out of her back. They come after the ship, turn slowly and give up after a while.
    crabs(b, st, a, v) { if (G.foes.filter((f) => f.chase).length + a.n > 9) return 0.6; boss.launch(); for (let i = 0; i < a.n; i++) { const q = (i - (a.n - 1) / 2) * 1.1 + R(0.2); spawn('crablet', { x: b.x + boss.hatch.x, z: b.wz + boss.hatch.z, y: boss.root.position.y + boss.hatch.y, vx: Math.sin(q) * 6, vz: 2 + Math.cos(q) * 3, vy: 11, h: q, chase: v, life: 9, extra: true }); } return a.every; },
    shotgun(b, st, a, v) { const z = b.wz + boss.eyeZ, q = aim(b.x, z); for (let i = 0; i < a.n; i++) fireAt(b.x, 4, z, q + (a.n > 1 ? (i / (a.n - 1) - 0.5) * 0.75 : 0), v * (0.78 + (0.44 * ((i * 7) % a.n)) / a.n)); return a.every; },
  };
  function bossTick(dt) {
    const b = G.boss, B = boss.B, kx = B.x / 6.2, kz = B.z / 4.6; b.t += dt; b.rise = b.dead ? b.rise : Math.min(1, b.rise + dt / 3.2);
    // The eye is the only place she can be hurt. It opens for a set share of the time, and much more once the arms are gone.
    const alive = boss.arms.filter((a) => a.hp > 0).length, share = !alive && boss.arms.length ? Math.max(cfg.eye, 0.68) : cfg.eye;
    const openEye = !b.dead && b.rise >= 1 && Math.sin(b.t * (alive ? 0.7 : 1.1)) > Math.cos(Math.PI * share) - 0.001;
    if (!b.dead) { b.x = clamp(Math.sin(b.t * 0.45) * 5 * cfg.sway, -11, 11) * b.rise; b.wz = b.z + Math.sin(b.t * 0.7) * 1.2; }
    boss.root.position.x = b.x; boss.root.position.z = b.wz; boss.pose(b.t, dt, smooth(0, 1, b.rise), openEye); b.open = openEye;

    // Bleed oil, churn the water
    const k = b.rise * (b.dead ? 0 : 1);
    if (k > 0.2) { const a = b.t * 2.3; sim.disturb(b.x + Math.cos(a) * B.x, b.wz + Math.sin(a) * B.z, b.x + Math.cos(a + 0.15) * B.x, b.wz + Math.sin(a + 0.15) * B.z, 1.5, -0.03, 0.02, 0.05 * k); sim.disturb(b.x, b.wz, b.x, b.wz + 0.1, 5, 0, 0, 0.012 * k); }
    boss.arms.forEach((arm, i) => { if (arm.hp > 0 && i % 3 === Math.floor(b.t * 20) % 3) sim.disturb(b.x + arm.tip.x, b.wz + arm.tip.z, b.x + arm.tip.x, b.wz + arm.tip.z, 0.9, -0.04, 0.015, 0.05); });
    const j = boss.stacks; if (j && b.rise > 0.5 && Math.random() < dt * 22 * cfg.smoke) { const [x, y, z, a] = j[Math.floor(Math.random() * 4)]; fx.add(b.x + x + a, y + 1.5 + boss.root.position.y, b.wz + z, R(0.5), 3, 1.2 + R(0.5), { color: Math.random() < 0.35 ? [0.2, 0.24, 0.03] : [0.05, 0.04, 0.06], add: 0, size: 0.7, grow: 3, life: 2, drag: 0.4, alpha: 0.55 }); }
    // The worse she is hurt, the more she burns. Near the end smoke drifts over the eye in gusts, so the weak spot has to be found.
    if (b.rise > 0.5) {
      const hurt = b.dead ? 1 : 1 - b.hp / b.max, lost = boss.arms.length ? (boss.arms.length - alive) / boss.arms.length : 0, y0 = boss.root.position.y;
      const heat = Math.min(1, Math.max(hurt, lost * 0.55) * (0.5 + 0.5 * cfg.fire) + Math.max(0, cfg.fire - 1) * 0.3) * Math.min(1, cfg.fire * 4);
      const flame = (x, y, z, s) => fx.add(x + R(0.5), y, z + R(0.5), R(0.7), 2.5 + Math.random() * 2.5, R(0.7), { color: [9, 3.2, 0.7], add: 0.9, cool: true, size: 0.6 * s, grow: 1.4 * s, life: 0.35 + Math.random() * 0.35, drag: 1 });
      const GREY = [[0.05, 0.045, 0.05], [0.26, 0.23, 0.2], [0.12, 0.11, 0.11]];                                    // soot, with some puffs lit by the fire
      const smoke = (x, y, z, s, a, rise) => fx.add(x + R(0.6), y, z + R(0.6), 0.4 + R(0.5), rise, R(0.5), { color: GREY[Math.floor(Math.random() * 3)], add: 0, size: s, grow: s * 1.2, life: 2.6, drag: 0.35, alpha: a });
      WOUNDS.forEach(([wx, wz], i) => {
        if (heat < (i + 1) / (WOUNDS.length + 2)) return; const x = wx * kx, z = wz * kz, y = y0 + B.y * Math.sqrt(Math.max(0, 1 - (x / B.x) ** 2 - (z / B.z) ** 2)) + 0.2;
        if (Math.random() < dt * 15 * cfg.fire) flame(b.x + x, y, b.wz + z, 1 + heat); if (Math.random() < dt * 8 * cfg.smoke) smoke(b.x + x, y + 1, b.wz + z, 1.4, 0.6, 2 + Math.random());
      });
      for (const arm of boss.arms) if (arm.hp <= 0 && Math.random() < dt * 9 * cfg.fire) flame(b.x + Math.sin(arm.a) * 4.4 * kx, y0 + 1.2, b.wz + Math.cos(arm.a) * 2.6 * kz, 1.3);   // the stumps burn
      const veil = b.dead ? 0 : smooth(0.45 - 0.25 * Math.max(0, cfg.veil - 1), 0.95, hurt) * (0.55 + 0.45 * Math.sin(b.t * 0.9)) * cfg.veil;
      if (Math.random() < dt * 40 * veil) { const up = 2.4 + Math.random() * 1.6; smoke(b.x + R(2), y0 + boss.eyeY + up, b.wz + boss.eyeZ + up * 0.82 + R(1.4), 2.3, 0.85, 0.3); }   // 0.82: straight between the eye and the camera
    }

    if (b.dead) {
      b.dead += dt; if (b.dead < 2.8 && Math.random() < dt * 11) explode(b.x + R(B.x), 2 + R(1), b.wz + R(B.z), Math.random() < 0.4 ? 1 : 0); b.rise = Math.max(0, 1 - Math.max(0, b.dead - 1.6) / 2.4);
      if (b.dead > 2.9 && !b.gone) { b.gone = true; for (let i = 0; i < 3; i++) explode(b.x + R(2), 2, b.wz + R(2), 1); for (let i = 0; i < 10; i++) { const a = i * 0.628; sim.disturb(b.x + Math.cos(a) * 4, b.wz + Math.sin(a) * 4, b.x + Math.cos(a) * 5, b.wz + Math.sin(a) * 5, 1.8, -0.9, 0.5); } G.shake = 1.1; sim.clean.value = 1; if (G.attract) say('River clean', `Stage ${G.level} complete`, 4); else tally(); }
      if (b.dead > 8.6 && G.again) { sim.clean.value = 0; startBoss(); return; }                                    // trying a boss out: she comes straight back
      if (b.dead > 8.6) { boss.root.visible = false; G.boss = null; G.phase = 'run'; G.level++; G.si = 0; seed = 7; G.stat = { total: 0, killed: 0, lost: 0 }; if (!G.attract) G.bombs = Math.min(MAX_BOMBS, G.bombs + 1); G.goal -= LEVEL; sim.clean.value = 0; const s = STAGES[(G.level - 1) % STAGES.length]; water.setPreset(s); hud.stage(s); say(`Stage ${G.level}`, s, 3); }
      return;
    }
    if (b.rise < 1) return;
    // Attacks. Her health picks the phase; within a phase the attacks all run at once, or take turns with a second of quiet between.
    const hp = b.hp / b.max; let pi = 0; cfg.phases.forEach((p, i) => { if (hp <= p.below) pi = i; });
    if (pi !== b.phase) { if (b.phase >= 0 && pi > b.phase) { sound.roar(); G.shake = Math.max(G.shake, 0.5); } b.phase = pi; b.turn = 0; b.turnT = 0; b.st = cfg.phases[pi].attacks.map((_, i) => ({ t: 0.5 + i * 0.45, n: 0 })); }
    const ph = cfg.phases[pi], turns = ph.turns && ph.attacks.length > 1, live = boss.arms.filter((a) => a.hp > 0); b.spit -= dt;
    if (turns && (b.turnT += dt) > ph.hold) { b.turnT = -1; b.turn = (b.turn + 1) % ph.attacks.length; }
    ph.attacks.forEach((a, i) => {
      const st = b.st[i]; if ((turns && (i !== b.turn || b.turnT < 0)) || (st.t -= dt) > 0) return;
      st.t = ATTACK[a.kind](b, st, a, a.speed + (G.level - 1) * 0.5, live); st.n++; if (b.spit < 0 && st.t > 0.1) { b.spit = 0.22; sound.spit(); }
    });
    if (Math.hypot((b.x - P.x) / (B.x * 1.03), (b.wz - G.z - P.dz) / (B.z * 1.04)) < 1) hit('boss');
  }
  function hurtArm(a, n, bombed) {
    const b = G.boss, x = b.x + a.tip.x, z = b.wz + a.tip.z; boss.armSkin.hurt.value = 0.1; a.hp -= n; G.chainT = CHAIN_TIME;
    if (a.hp <= 0) { explode(x, 2, z, 1); score(1500, x, 2, z, bombed); if (Math.random() < 0.5) dropItem('capsule', x, z); }
  }
  function hurtBoss(n) {
    const b = G.boss; boss.skin.hurt.value = 0.22; b.hp -= n; G.chainT = CHAIN_TIME;
    if (b.hp <= 0) { b.dead = 0.01; for (const f of [...G.foes]) if (f.chase) { explode(f.x, f.y, f.z, 0, false); remove(f); } points(20000); hud.pop(b.x, 4, b.wz, 20000, true); G.flak.length = 0; sound.roar(); }
  }
  /** Stage report, in the spirit of Sky Force: how much was destroyed, and three medals to play for. */
  function tally() {
    const s = G.stat, pct = s.total ? Math.round(100 * s.killed / s.total) : 0, clean = s.lost === 0, bonus = pct * 100 * G.level + (clean ? 10000 : 0) + G.bombs * 2000;
    points(bonus);
    hud.tally(`Stage ${G.stage ?? G.level} clear`, [`Destroyed ${pct}%`, clean ? 'No ship lost  +10,000' : `Ships lost: ${s.lost}`, `Bombs saved: ${G.bombs} x 2,000`, `Bonus ${bonus.toLocaleString('en')}`], (pct >= 70) + (pct >= 90) + clean, 5.5);
  }
  /** Returns true when the shot is used up. */
  function shootBoss(s) {
    const b = G.boss; if (!b || b.dead || b.rise < 0.9) return false;
    for (const a of boss.arms) if (a.hp > 0 && Math.hypot(b.x + a.tip.x - s.x, b.wz + a.tip.z - s.z) < 1.15) { hurtArm(a, 1); return true; }
    if (b.open && Math.abs(s.x - b.x) < boss.eyeR && Math.abs(s.z - b.wz - boss.eyeZ) < boss.eyeR) { hurtBoss(1); fx.add(s.x, boss.eyeY + 1.7, s.z, R(2), 3, R(2), { color: [4, 7, 1], add: 1, size: 0.4, grow: 1, life: 0.2 }); return true; }
    if (Math.hypot((b.x - s.x) / (boss.B.x * 0.87), (b.wz - s.z) / (boss.B.z * 0.85)) < 1) { fx.add(s.x, boss.B.y + 0.3, s.z, R(2), 3, 2, { color: [0.1, 0.13, 0.02], add: 0, size: 0.35, grow: 0.5, life: 0.5, gravity: 9 }); return true; }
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
    if (G.doom > 0 && (G.doom -= dt) <= 0) lose();
    if (G.chain && (G.chainT -= dt) < 0) { G.chain = Math.max(0, (mult() - 2) * 5); G.chainT = CHAIN_TIME; }   // too slow: one step down, not all the way
    const left = G.z - G.goal, want = G.phase === 'run' ? Math.min(SCROLL, left * 0.75 + 0.15) : 0;
    G.speed += (want - G.speed) * Math.min(1, dt * 2.5); G.z = Math.max(G.goal, G.z - G.speed * dt);
    const progress = clamp(1 - left / LEVEL, 0, 1);
    if (G.phase === 'run' && left < 0.6) startBoss();
    // Pollution creeps in from a third of the way, and only lifts when the boss dies
    const goalTaint = G.boss?.gone ? 0 : Math.pow(smooth(0.12, 1, progress), 1.15); G.taint += (goalTaint - G.taint) * Math.min(1, dt * (G.boss?.gone ? 0.7 : 2)); water.u.taint.value = G.taint; land.blight.value = G.taint * 0.9;
    if (G.phase === 'run' && (G.nextOil -= dt) < 0) { G.nextOil = 0.5; if (Math.random() < progress * 1.5 - 0.25) { const z = G.z - 29 - Math.random() * 5, x = riverCenter(z) + R(17); for (let i = 0; i < 4; i++) { const ox = x + R(2.5), oz = z + R(2); sim.disturb(ox, oz, ox + R(2), oz + R(1), 0.8 + progress * 1.1, 0, 0, 0.25 + progress * 0.45); } } }

    // Ship
    // The same speed in every direction and no lag at all; only the banking of the model is eased
    const [ix, iy, fire] = G.attract ? pilot() : input(), len = Math.max(1, Math.hypot(ix, iy)), mx = ix / len, my = iy / len;
    G.knock *= Math.exp(-7 * dt); P.bank += (mx - P.bank) * Math.min(1, dt * 14);
    P.x = clamp(P.x + (mx * SPEED + G.knock) * dt, -21, 21); P.dz = clamp(P.dz + my * SPEED * dt, -12, 9); const pz = G.z + P.dz;
    P.size += (SHIP_SCALE[G.power - 1] - P.size) * Math.min(1, dt * 6);
    hero.scale.setScalar(P.size); hero.position.set(P.x, FLY + Math.sin(G.t * 2) * 0.08, pz); hero.rotation.set(0, 0, -P.bank * 0.55); core.position.set(P.x, FLY + 0.55, pz); core.visible = !G.attract;
    guard.value = G.attract ? 0 : clamp(G.safe / 0.6, 0, 1) * 1.5; shield.visible = guard.value > 0.01; shield.position.copy(hero.position); shield.scale.set((1.5 + G.power * 0.42) * P.size, 1.3 * P.size, 2.9 * P.size);
    if (heightAt(P.x, pz) < 0) for (const s of [-0.45, 0.45]) sim.disturb(P.px + s * P.size * 2, P.pz, P.x + s * P.size * 2, pz, 0.5, -0.011, 0.006);
    P.px = P.x; P.pz = pz;
    if (land.treeAt(P.x, pz, 0.5)) hit('tree');
    if (fire && G.heat <= 0) { G.heat = G.power >= 5 ? 0.1 : 0.12; for (const [x, a] of CANNONS[G.power - 1]) G.shots.push({ x: P.x + x * P.size, z: pz - 1.3 * P.size, vx: a, t: 0 }); sound.shot(); }

    // Shots glide down and land after 30 units
    const v = 47 + G.speed;
    for (let i = G.shots.length - 1; i >= 0; i--) {
      const s = G.shots[i]; s.t += dt; s.z -= v * dt; s.x += s.vx * dt; const f = (s.t * v) / 31; s.y = FLY + (0.1 - FLY) * f * f; let gone = shootBoss(s);
      if (!gone) for (const e of G.foes) if (e.z > G.z - 25.5 && Math.abs(e.x - s.x) < e.d.w && Math.abs(e.z - s.z) < e.d.l) { gone = true; e.pop = 1; fx.add(s.x, e.y + 1, s.z, 0, 1, 0, { color: [3, 6, 9], add: 1, size: 0.4, grow: 0.7, life: 0.12 }); if (--e.hp <= 0) kill(e); break; }
      if (!gone && f >= 1) { splash(s.x, s.z, 0.04); gone = true; } if (gone) G.shots.splice(i, 1);
    }

    if (G.phase === 'run') {
      sites(); for (const flown = LEVEL - left; G.si < WAVES.length && WAVES[G.si].s - AHEAD <= flown;) { const w = WAVES[G.si++]; wave(w.kind, w.x); }
    }
    if (G.boss) bossTick(dt);
    if (G.blast) blastTick(dt);

    for (const f of [...G.foes]) {
      f.t += dt; const ox = f.x, oz = f.z, m = f.m, flying = !!f.path;
      if (f.chase) {
        // Thrown up and out, then after the ship: it can only turn so fast, which is the way past it
        if (f.t < 0.75) { f.x += f.vx * dt; f.z += f.vz * dt; f.y += f.vy * dt; f.vy -= 16 * dt; }
        else { const want = Math.atan2(P.x - f.x, pz - f.z), d = Math.atan2(Math.sin(want - f.h), Math.cos(want - f.h)); f.h += clamp(d, -1.5 * dt, 1.5 * dt); f.x += Math.sin(f.h) * f.chase * dt; f.z += Math.cos(f.h) * f.chase * dt; f.y += (FLY - f.y) * Math.min(1, dt * 4); }
        m.position.set(f.x, f.y, f.z); m.rotation.set(Math.sin(f.t * 11) * 0.12, f.h, Math.sin(f.t * 9) * 0.2);
        if (f.t > f.life || Math.abs(f.x) > 30) { explode(f.x, f.y, f.z, 0, false); remove(f); continue; }
        if (f.t > 0.75 && Math.hypot(f.x - P.x, f.z - pz) < 0.75 + CORE) { hit(); if (!G.attract) { f.hp = 0; kill(f); continue; } }
      }
      else if (flying) { f.z += (f.v - G.speed) * dt; f.x = f.path(f.t); m.position.set(f.x, FLY, f.z); m.rotation.set(0, Math.PI, clamp((f.x - ox) / dt * 0.05, -0.8, 0.8)); if (Math.hypot(f.x - P.x, f.z - pz) < f.d.w * 0.7 + CORE) { hit(); if (!G.attract) { f.hp = 0; kill(f); continue; } } }
      else if (f.still) { m.position.set(f.x, f.y, f.z); if (f.kind === 'pump' && heightAt(f.x - f.side * 7, f.z) < 0) sim.disturb(f.x - f.side * 6.6, f.z - 1.1, f.x - f.side * 7.4, f.z + 1.1, 0.8, 0.012, 0.005, 0.045); }
      else if (f.kind === 'barge') {
        f.z += 2.6 * dt; f.x = riverCenter(f.z) + f.off; const a = Math.atan2(f.x - ox, f.z - oz) + Math.PI, sx = -Math.sin(a), cz = -Math.cos(a); m.rotation.set(Math.sin(f.t * 2) * 0.02, a, Math.sin(f.t * 1.6) * 0.04); m.position.set(f.x, -0.1 + Math.sin(f.t * 2.2) * 0.05, f.z);
        sim.disturb(ox + sx * 2.7, oz + cz * 2.7, f.x + sx * 2.7, f.z + cz * 2.7, 0.6, 0.016, 0.012);
        for (const s of [-1.1, 1.1]) sim.disturb(ox + sx + cz * s, oz + cz - sx * s, f.x + sx + cz * s, f.z + cz - sx * s, 0.24, 0.03, 0.045);
        sim.disturb(ox - sx * 2.7, oz - cz * 2.7, f.x - sx * 2.7, f.z - cz * 2.7, 0.75, -0.045, 0.02, 0.035);
      } else { m.position.set(f.x, Math.sin(f.t * 1.8 + f.x) * 0.1, f.z); m.rotation.set(Math.sin(f.t * 1.3) * 0.06, f.t * 0.3, Math.sin(f.t * 1.7) * 0.06); if (Math.random() < dt * 4) sim.disturb(f.x, f.z, f.x, f.z, f.kind === 'mine' ? 0.6 : 1.5, -0.03, 0.02); }
      f.pop *= Math.exp(-14 * dt); m.scale.setScalar((flying ? (f.kind === 'rib' ? 0.85 : 0.9) : 1) * (1 + f.pop * 0.13));          // a hit shows
      const h = m.userData.head; if (h) h.rotation.y = aim(f.x, f.z) - m.rotation.y;
      // Volleys. Nothing fires from off the top of the screen, from behind the ship, or (on ground and water) with the ship right on top of it.
      const y = flying ? FLY : f.y + 1, v = (f.d.v || 0) + G.level * 0.6;
      if (f.vol) { if ((f.gap -= dt) < 0) { f.gap = 0.11; f.vol--; for (const o of f.d.fan || [0]) fireAt(f.x, y, f.z, f.aim + o, v); } }
      else if (f.d.rate && (f.fire -= dt) < 0 && f.z > G.z - 24 && f.z < pz - (flying ? 0 : 3) && (flying || Math.hypot(f.x - P.x, f.z - pz) > 4.5)) {
        f.fire = f.d.rate * (0.9 + 0.2 * f.r) / (1 + (G.level - 1) * 0.2);
        if (f.d.ring) { f.spin = (f.spin || 0) + 0.39; for (let i = 0; i < f.d.ring; i++) fireAt(f.x, y, f.z, f.spin + (i * 6.283) / f.d.ring, v); }
        else { f.aim = aim(f.x, f.z); f.vol = f.d.row + (G.level > 2 ? 1 : 0); f.gap = 0; }
      }
      if (f.z > G.z + 22) { if (f.group) G.groups.set(f.group, G.groups.get(f.group) - 1); remove(f); }
    }
    for (let i = G.flak.length - 1; i >= 0; i--) { const b = G.flak[i]; b.t += dt; b.x += b.vx * dt; b.z += (b.vz - G.speed) * dt; b.y += (FLY - b.y) * Math.min(1, dt * 4); if (Math.hypot(b.x - P.x, b.z - pz) < CORE + 0.16) { hit(); G.flak.splice(i, 1); } else if (b.t > 6 || Math.abs(b.x) > 32 || b.z > G.z + 20) G.flak.splice(i, 1); }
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
    skip(to) { G.z = G.goal + LEVEL * (1 - to); P.pz = G.z + P.dz; for (const f of [...G.foes]) remove(f); G.si = WAVES.findIndex((w) => w.s - AHEAD > LEVEL * to); if (G.si < 0) G.si = WAVES.length; },
    mult, WAVES, setBoss, startBoss };
}
