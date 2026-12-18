import * as THREE from 'three/webgpu';
import { pass, vec3, vec4, screenUV, length, smoothstep, mix, luminance, Fn } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { noiseTexture } from './noise.js';
import { makeHeightTexture, heightAt } from './river.js';
import { createSimulation } from './simulation.js';
import { createWater } from './water.js';
import { createLand } from './land.js';
import { createParticles } from './particles.js';
import { createSound } from './sound.js';
import { createGame, SCROLL } from './game.js';
import { loadModels } from './models.js';
import { level, asked, TUNES, campaign } from './level.js';
let jukebox = null;

const $ = (id) => document.getElementById(id);
if (!navigator.gpu) { $('fail').hidden = false; throw new Error('WebGPU not available'); }

const renderer = new THREE.WebGPURenderer({ antialias: false, powerPreference: 'high-performance' });
let ratio = Math.min(devicePixelRatio, 1.5); renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
document.body.prepend(renderer.domElement);
await renderer.init();

const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fb4b8);
const camera = new THREE.PerspectiveCamera(36, 1, 5, 120);
// Low sun ahead and to the right, so its mirror image lands in the upper right of the screen
const sunDir = new THREE.Vector3(0.42, 0.64, -0.64).normalize(), sunColor = new THREE.Color(1, 0.94, 0.82);
const sun = new THREE.DirectionalLight(sunColor, 4.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 42, bottom: -42, near: 1, far: 140 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target, new THREE.HemisphereLight(0xbcd6e6, 0x3a4426, 1.15));

const noiseTex = noiseTexture(), heightTex = makeHeightTexture();
const sim = createSimulation(heightTex), land = createLand({ heightTex, noiseTex, sim, sunDir });
const water = createWater({ sim, heightTex, noiseTex, sunDir, sunColor }), fx = createParticles(noiseTex, 1400), sound = createSound();
scene.add(land.group, water.mesh, fx.mesh);

// Film look: bloom, cool shadows, vignette
const view = pass(scene, camera), image = view.getTextureNode(), taint = water.u.taint;
const pipeline = new THREE.RenderPipeline(renderer);
const glow = bloom(image, 0.26, 0.4, 1.1);
const look = (glowing) => Fn(() => {
  const c = (glowing ? image.rgb.add(glow.rgb) : image.rgb).toVar(), l = luminance(c);
  c.assign(mix(vec3(l), c, mix(1.06, 0.8, taint)).mul(mix(mix(vec3(0.92, 1.02, 1.06), vec3(1.02, 0.98, 0.84), taint), vec3(1.03, 1, 0.96), smoothstep(0, 0.5, l))));
  return vec4(c.mul(smoothstep(1.05, 0.35, length(screenUV.sub(0.5))).mul(0.45).add(0.6)), 1);
})(), looks = [look(false), look(true)];

// HUD
let sayTimer, flashTimer;
const hud = {
  say(text, sub, secs) { $('say').innerHTML = ''; $('say').append(Object.assign(document.createElement('b'), { textContent: text }), Object.assign(document.createElement('span'), { textContent: sub })); $('say').hidden = false; clearTimeout(sayTimer); sayTimer = setTimeout(() => { $('say').hidden = true; }, secs * 1000); },
  flash(text) { $('flash').textContent = text; $('flash').hidden = false; clearTimeout(flashTimer); flashTimer = setTimeout(() => { $('flash').hidden = true; }, 1400); },
  over(score) { $('say').hidden = true; $('intro').hidden = false; $('introHead').textContent = `Game over: ${score}`; $('introSub').textContent = 'Press Space to fly again'; },
  boss() {}, stage(name) { $('water').textContent = name; },
  /** A score that floats up from where it was earned. */
  pop(x, y, z, n, hot) { const e = pops[popAt++ % pops.length]; spot.set(x, y, z).project(camera); e.textContent = n.toLocaleString('en'); e.style.left = `${(spot.x * 0.5 + 0.5) * innerWidth}px`; e.style.top = `${(0.5 - spot.y * 0.5) * innerHeight}px`; e.classList.toggle('hot', hot); e.hidden = false; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; },
  /** Stage report: a title, up to three medals, then one line each. The last line is the total. */
  tally(title, lines, medals, secs) {
    const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text, className: cls || '' }), row = el('span', '', 'medals');
    for (let i = 0; i < 3; i++) row.append(el(i < medals ? 'u' : 's', '★'));
    $('say').innerHTML = ''; $('say').append(el('b', title), row, ...lines.map((l, i) => el('span', l, i === lines.length - 1 ? 'sum' : ''))); $('say').hidden = false; clearTimeout(sayTimer); sayTimer = setTimeout(() => { $('say').hidden = true; }, secs * 1000);
  },
};
const pops = Array.from({ length: 14 }, () => { const e = document.createElement('i'); e.className = 'pop'; e.hidden = true; document.body.append(e); return e; }), spot = new THREE.Vector3(); let popAt = 0;
await loadModels();
const game = createGame({ scene, fx, sim, land, water, sound, hud }), { G, P } = game;

// A level from the editor: ?level=name plays it, auto skips the title, start=0..1 begins part of the way in,
// boss goes straight to the end monster and brings it back when it dies, god counts hits instead of taking lives.
const ask = new URLSearchParams(location.search), framed = parent !== window, title = campaign ? campaign.name : asked ? level.name : 'Stage 1';
// A campaign is a chain of levels, each stage a page load of its own. Score, ships, bombs and cannons ride along in the
// tab's session storage. After the last stage it starts over, one round harder. Shot down means back to the first stage.
let carry = null, lap = 1, first = true, leaving = false;
try { const c = JSON.parse(sessionStorage.getItem('sludge-run')); if (campaign && c.campaign === campaign.id && c.stage === campaign.stage) carry = c; } catch { /* a fresh start */ }
sessionStorage.removeItem('sludge-run'); if (campaign) G.stage = campaign.stage;
const stageUrl = (n) => { const u = new URL(location.href); u.searchParams.set('stage', n); return u.href; };
function nextStage() {
  leaving = true; const next = campaign.stage % campaign.stages + 1;
  sessionStorage.setItem('sludge-run', JSON.stringify({ campaign: campaign.id, stage: next, lap: next === 1 ? lap + 1 : lap, score: G.score, lives: G.lives, bombs: G.bombs, power: G.power, nextLife: G.nextLife }));
  location.replace(stageUrl(next));
}
const begin = () => {
  if (campaign && !first && campaign.stage > 1) { location.replace(stageUrl(1)); return; }
  const on = first && carry; first = false; lap = on ? on.lap : 1; $('intro').hidden = true; game.reset(false);
  if (on) { Object.assign(G, { score: on.score, lives: on.lives, bombs: on.bombs, level: lap, nextLife: on.nextLife }); game.setPower(on.power); }
  if (ask.has('boss')) { game.skip(0.999); game.setPower(4); } else if (+ask.get('start') > 0) { game.skip(Math.min(0.98, +ask.get('start'))); game.setPower(3); }
  if (campaign && lap > 1 && campaign.stage === 1 && on) hud.say('Campaign complete', `Round ${lap} begins`, 3.5); else hud.say(title, campaign ? `Stage ${campaign.stage} of ${campaign.stages}: ${level.name}` : level.waters[0], 2.5);
};
G.god = ask.has('god'); G.again = ask.has('boss');
if (campaign) $('introSub').textContent = `Campaign: ${campaign.name} by ${campaign.author}, stage ${campaign.stage} of ${campaign.stages}. ${$('introSub').textContent}`;
else if (ask.has('campaign')) $('introSub').textContent = `That campaign could not be loaded, so this is the standard river. ${$('introSub').textContent}`;
else if (asked) $('introSub').textContent = `Level: ${level.name}. ${$('introSub').textContent}`;
if (ask.has('auto') || carry) begin();
addEventListener('message', (e) => {
  if (e.origin !== location.origin || !e.data) return;
  if (e.data.type === 'sludge-boss') game.setBoss(e.data.boss, e.data.again); else if (e.data.type === 'sludge-god') G.god = !!e.data.on;
});

const keys = new Set(), has = (...k) => k.some((c) => keys.has(c)) ? 1 : 0;
const input = () => [has('ArrowRight', 'KeyD') - has('ArrowLeft', 'KeyA'), has('ArrowDown', 'KeyS') - has('ArrowUp', 'KeyW'), keys.has('Space')];
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey) return;
  if (framed && e.code === 'Escape') parent.postMessage({ type: 'sludge-close' }, location.origin);
  if (!framed && G.attract && e.code === 'KeyL') location.href = './editor.html';
  if (!framed && G.attract && e.code === 'KeyC') location.href = './campaigns.html';
  if (e.code === 'KeyQ' && !e.repeat) { pinned = pinned < 0 ? 2 : pinned - 1; if (pinned < 0) localStorage.removeItem('sludge-quality'); else localStorage.setItem('sludge-quality', QUALITY[pinned].name.toLowerCase()); setQuality(pinned < 0 ? guess : pinned); hud.flash(`Effects: ${pinned < 0 ? 'Auto' : QUALITY[pinned].name}`); }
  if (e.code === 'KeyH') $('bar').hidden = !$('bar').hidden; else if (e.code === 'KeyM') sound.mute(); else if (e.code === 'KeyN') { sound.unlock(); hud.flash(sound.toggleMusic() ? 'Music on' : 'Music off'); } else if (e.code === 'KeyJ') { if (!e.repeat) { const ids = Object.keys(TUNES), now = jukebox ?? sound.status().wants; jukebox = ids[(ids.indexOf(now) + 1) % ids.length]; sound.unlock(); hud.flash(TUNES[jukebox].replace(/ \(.*/, '')); } } else if (e.code === 'KeyB') { if (!e.repeat) game.dropBomb(); }
  else if (/^(Arrow|Space|Key[WASD])/.test(e.code)) {
    e.preventDefault(); sound.unlock();
    if (G.attract) { if (e.code !== 'Space' || e.repeat) return; begin(); }
    keys.add(e.code);
  }
});
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
for (const on of ['pointerdown', 'keydown']) addEventListener(on, () => { $('hush').hidden = true; if (on === 'pointerdown') sound.unlock(); }); document.addEventListener('visibilitychange', () => sound.pause(document.hidden));
for (const [id, u] of [['glitter', water.u.glitter], ['foam', water.u.foam]]) { $(id).oninput = (e) => { u.value = +e.target.value; }; $(id).onchange = (e) => e.target.blur(); }

function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const STEP = 1 / 60, R = (a) => (Math.random() * 2 - 1) * a;
let last = performance.now(), acc = 0, fps = 60, shown = 0, slow = 0, calm = 0;

// Effects follow the machine. Each level down is cheaper: fewer pixels and smaller shadows, then no shadows and no bloom.
// It starts on High (Medium on a phone, Low on a software renderer) and steps down when the work for one frame, measured
// up to the moment the graphics card is done with it, no longer fits in a 60th of a second. A screen that only shows
// 30 pictures a second, as a laptop saving battery does, is not a slow machine and keeps its effects.
// Q steps through Auto, High, Medium and Low by hand, and ?quality=low fixes it for one visit.
const QUALITY = [{ name: 'Low', ratio: 0.75, shadow: 0, bloom: 0 }, { name: 'Medium', ratio: 1, shadow: 1024, bloom: 1 }, { name: 'High', ratio: 1.5, shadow: 2048, bloom: 1 }];
const named = (s) => QUALITY.findIndex((q) => q.name.toLowerCase() === s), adapter = await navigator.gpu.requestAdapter().catch(() => null);
const guess = adapter?.isFallbackAdapter || adapter?.info?.isFallbackAdapter ? 0 : navigator.userAgentData?.mobile || /Android|iPhone|iPad/.test(navigator.userAgent) ? 1 : 2;
let pinned = named(ask.get('quality') ?? localStorage.getItem('sludge-quality')), quality = -1, load = 0, timing = false;
function setQuality(n) {
  if (n === quality) return; quality = n; const q = QUALITY[n];
  ratio = Math.min(devicePixelRatio, q.ratio); renderer.setPixelRatio(ratio);
  sun.castShadow = q.shadow > 0; if (q.shadow) sun.shadow.mapSize.set(q.shadow, q.shadow);
  pipeline.outputNode = looks[q.bloom]; pipeline.needsUpdate = true;
  slow = 0; load = 0; calm = performance.now() + 2500;               // the switch itself costs a few frames: do not count those
}
setQuality(pinned >= 0 ? pinned : guess); calm += 3500;                // and the first seconds go to building shaders

function frame(now) {
  if (now - last < 14) return;                                        // 60 fps is enough, and half the heat of 120
  const began = performance.now();
  let dt = Math.min(0.1, (now - last) / 1000); last = now; if (Math.abs(dt - STEP) < 0.003) dt = STEP;
  acc = Math.min(acc + dt, 2 * STEP);                                  // never let a slow frame queue up more work
  if (now > calm) slow = load > 15 ? slow + dt : Math.max(0, slow - dt * 0.5);
  if (slow > 1.5 && pinned < 0 && quality > 0) setQuality(quality - 1);                        // struggling: fewer effects, not less speed
  fps += (1 / dt - fps) * 0.04;

  while (acc >= STEP - 1e-6) { game.tick(STEP, input); sim.step(renderer, G.x, G.z - 4); acc -= STEP; }
  if (campaign && !G.attract && !leaving && G.level > lap) nextStage();
  G.x += (P.x * 0.42 - G.x) * Math.min(1, dt * 4);
  fx.update(dt, camera.quaternion, (p) => { if (heightAt(p.x, p.z) < 0) sim.disturb(p.x, p.z, p.x, p.z, p.debris ? 0.4 : 0.26, p.debris ? -0.2 : -0.04, p.debris ? 0.4 : 0.1); });
  game.place();

  const sx = R(G.shake), sy = R(G.shake), z = G.z;
  camera.position.set(G.x + sx, 41, z + 18 + sy); camera.lookAt(G.x + sx * 0.6, 0, z - 4);
  sun.target.position.set(Math.round(G.x), 0, Math.round(z) - 4); sun.position.copy(sun.target.position).addScaledVector(sunDir, 70);
  land.offset.value.set(0, Math.round(z / 0.4) * 0.4 - 4); land.update(z - 4);
  water.u.offset.value.set(Math.round(G.x / 0.3) * 0.3, Math.round(z / 0.3) * 0.3 - 4);
  sim.waves(renderer); pipeline.render();
  if (!timing) { timing = true; renderer.backend.device.queue.onSubmittedWorkDone().then(() => { const t = performance.now(); if (t > calm) load += (t - began - load) * 0.15; timing = false; }); }

  // Each time through the river has its own tune, and so has each monster. J steps through all of them by hand.
  sound.music(G.attract ? (G.lives > 0 ? 'title' : 'gameover') : G.boss?.gone ? 'victory' : jukebox ?? (G.boss ? G.tune || 'boss' : level.music[(G.level - 1) % level.music.length]));

  if (now - shown > 120) {
    shown = now; $('score').textContent = String(G.score).padStart(8, '0'); $('high').textContent = String(G.high).padStart(8, '0');
    $('lives').textContent = G.attract ? '' : '▲'.repeat(Math.max(0, G.lives)); $('bombs').textContent = G.attract ? '' : '●'.repeat(G.bombs); $('power').style.setProperty('--n', G.power); $('toxic').style.setProperty('--t', G.taint.toFixed(3));
    const m = game.mult(); $('chain').textContent = `x${m}`; $('chainBox').classList.toggle('idle', G.attract || !G.chain); $('chainBox').querySelector('i').style.setProperty('--t', G.chain && !G.attract ? Math.max(0, G.chainT / 3).toFixed(2) : 0);
    const b = G.boss; $('boss').hidden = !b || !!b.dead; if (b) $('boss').style.setProperty('--hp', Math.max(0, b.hp / b.max)); $('fps').textContent = `${Math.round(fps)} fps, ${QUALITY[quality].name}${pinned < 0 ? ' (auto)' : ''}`;
  }
}
renderer.setAnimationLoop(frame);
window.__game = { sound, frame, fx, scene, sim, water, renderer, game, G, P, fps: () => fps, ratio: () => ratio, quality: () => QUALITY[quality].name, load: () => load, setQuality };
