// main.js — happy birthday, Ridhima Di. This file is also what her photos are drawn with.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildVocabulary, buildAtlas, buildCake, sampleText, CHARS, PAL, CAKE_H } from './words.js';
import { Sound } from './audio.js';
import { makeSky, makeStars, glowTexture, makeFlame, Sparks, Confetti } from './fx.js';
import { NAME, LETTER, SIGN, ERAS } from './eras.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = Math.min(innerWidth, innerHeight) < 600;

/* ================================================================ renderer */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('scene'), powerPreference: 'high-performance' });
} catch (e) { $('fallback').hidden = false; throw e; }
const PR = Math.min(devicePixelRatio || 1, phone ? 2 : 1.75);
renderer.setPixelRatio(PR);
renderer.setSize(innerWidth, innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.localClippingEnabled = true;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 800);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth * PR, innerHeight * PR, { type: THREE.HalfFloatType, samples: phone ? 0 : 4 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.5, 0.42, 0.34);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ================================================================ state & tweens */
const state = { assemble: 0, core: 0, morph: 0, photo: 0, mix: 0, reveal: 0, plane: 0, ring: 0, rot: 0, fill: 0, floor: 0, bloom: 0.5, phase: 'intro', exploring: false, viewing: false };
const rig = { dist: 30, theta: 0.6, phi: 1.08, ty: 2.75, uT: 0, uP: 0, vT: 0, vP: 0 };
const sound = new Sound();
const confetti = new Confetti($('confetti'));
const tweens = new Set();
let rush = 1;
const ease = {
  linear: (k) => k,
  inOut: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  out: (k) => 1 - Math.pow(1 - k, 3),
  back: (k) => 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2),
};
const tween = (dur, fn, e = ease.inOut) => new Promise((res) => tweens.add({ t: 0, dur: Math.max(dur, 1e-4), fn, e, res }));
const wait = (s) => tween(s, () => {});
const latest = new WeakMap();
function to(obj, key, target, dur, e = ease.inOut) {   // a newer tween on the same value wins
  if (!latest.has(obj)) latest.set(obj, {});
  const mine = (latest.get(obj)[key] = {}), from = obj[key];
  return tween(dur, (k) => { if (latest.get(obj)[key] === mine) obj[key] = from + (target - from) * k; }, e);
}
function stepTweens(dt) {
  for (const w of [...tweens]) {
    w.t += dt; const k = Math.min(w.t / w.dur, 1);
    w.fn(w.e(k)); if (k >= 1) { tweens.delete(w); w.res(); }
  }
}

/* ================================================================ world */
const sky = makeSky(), stars = makeStars();
scene.add(sky, stars);
scene.add(new THREE.HemisphereLight(0xb58adf, 0x2a0a18, 0.7));
const rim = new THREE.DirectionalLight(0xff6fa8, 1.5); rim.position.set(-6, 6, -8); scene.add(rim);
const key = new THREE.DirectionalLight(0xffd6b0, 0.5); key.position.set(4, 8, 10); scene.add(key);
const candleLight = new THREE.PointLight(0xffa860, 0, 0, 1.6); candleLight.position.set(0, 5.7, 0); scene.add(candleLight);
const glowTex = glowTexture(), whiteGlow = glowTexture('rgba(255,255,255,.9)', 'rgba(255,255,255,.28)');
const glowPlane = (s) => new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: whiteGlow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
const floorGlow = glowPlane(17); floorGlow.rotation.x = -Math.PI / 2; floorGlow.position.y = -0.02; scene.add(floorGlow);
const halo = glowPlane(1); halo.position.z = -1.5; scene.add(halo);
const tint = new THREE.Color(0xff6fae), tintTo = tint.clone();
function setTint(hex) { tintTo.set(hex); document.documentElement.style.setProperty('--tint', hex); }

const sparks = new Sparks(5000, { gravity: -1.9, drag: 1.15 });
const smoke = new Sparks(700, { gravity: 0.45, drag: 0.7, grow: 0.7 });
scene.add(sparks.points, smoke.points);
for (const m of [sparks.mat, smoke.mat, stars.material]) m.uniforms.uPR.value = PR;

let words, U, cake, SOURCE = '', LINES = [];
const flames = [], cakeGroup = new THREE.Group();
scene.add(cakeGroup);
const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), -1);

/* ================================================================ every character on screen */
const WORD_VS = /* glsl */`
  attribute vec3 aStart, aCake, aRight, aUp, aText, aColor, aChar; attribute vec4 aUv, aMisc;
  uniform float uTime, uAssemble, uMorph, uRot, uTextSize, uTextW, uBright, uPhoto, uMix, uReveal;
  uniform vec2 uCharSize; uniform vec4 uGA, uGB; uniform vec3 uCen, uTint; uniform sampler2D uTexA, uTexB;
  varying vec2 vUv; varying vec3 vColor; varying float vAlpha;

  vec3 rotY(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c*p.x + s*p.z, p.y, -s*p.x + c*p.z); }
  float eio(float t){ return t < .5 ? 4.*t*t*t : 1. - pow(-2.*t + 2., 3.) / 2.; }

  // where this character sits when the source code becomes a photograph
  void cell(in vec4 g, in sampler2D tex, out vec3 p, out vec3 c, out vec2 uvc, out float on){
    float i = aChar.z;
    uvc = vec2((mod(i, g.x) + .5) / g.x, 1. - (floor(i / g.x) + .5) / g.y);
    on = step(i, g.x * g.y - .5);
    c = textureLod(tex, uvc, 2.).rgb;
    float l = dot(c, vec3(.3, .6, .1));
    p = uCen + vec3((uvc.x - .5) * g.z, (uvc.y - .5) * g.w, .1 + sqrt(l) * .9);
    vec3 dust = vec3(aStart.x * 1.1, aStart.y * 2.2 - 2., -abs(aStart.z) - 3.);
    p = mix(dust, p, on);
    c = mix(aColor * .5, pow(c, vec3(1.12)) * 1.45 + .012, on);
  }

  void main(){
    float size = aMisc.x, aspect = aMisc.y, delay = aMisc.z, rnd = aMisc.w;
    float ambient = step(1.5, delay);
    vec3 s = aStart; float rr = length(s.xz);
    s = rotY(s, uTime * (.03 + .22 / (1. + rr * .25)));
    s.y += sin(uTime * .5 + rnd * 40.) * .3;

    // galaxy -> cake, on a spiral
    vec3 c = rotY(aCake, uRot), cR = rotY(aRight, uRot), cU = rotY(aUp, uRot);
    float raw = (uAssemble - delay * .7) / .3, t1 = eio(clamp(raw, 0., 1.));
    float tha = atan(s.z, s.x), thb = atan(c.z, c.x);
    float dd = mod(tha - thb, 6.2831853) + 6.2831853 * (.5 + rnd * .5), th = tha - dd * t1;
    float r = mix(length(s.xz), length(c.xz), t1) * (1. + .25 * sin(3.14159 * t1));
    vec3 p = vec3(cos(th) * r, mix(s.y, c.y, t1) + sin(3.14159 * t1) * (.8 + 2.2 * rnd), sin(th) * r);
    p = mix(p, c, smoothstep(.92, 1., t1));

    // cake -> her name
    float md = (1. - min(delay, 1.)) * .8 + fract(rnd * 13.7) * .2;
    float t2 = eio(clamp((uMorph - md * .5) / .5, 0., 1.)) * (1. - ambient);
    vec3 o = normalize(vec3(c.x, (c.y - 2.) * .6, c.z) + .0001);
    p = mix(p, aText, t2) + (o * (2.5 + 3.5 * rnd) + vec3(-o.z, .4, o.x) * 2.) * sin(3.14159 * t2);

    // anything -> photograph, and photograph -> photograph
    vec3 pA, pB, cA, cB; vec2 uA, uB; float onA, onB;
    cell(uGA, uTexA, pA, cA, uA, onA); cell(uGB, uTexB, pB, cB, uB, onB);
    float t4 = eio(clamp((uMix - (uA.x * .6 + rnd * .4) * .55) / .45, 0., 1.)), a4 = sin(3.14159 * t4);
    vec3 pp = mix(pA, pB, t4), pc = mix(cA, cB, t4); vec2 pu = mix(uA, uB, step(.5, t4)); float on = mix(onA, onB, t4);
    float an = rnd * 40. + uTime + t4 * 5.;
    pp += vec3(cos(an) * (.6 + 2.4 * rnd), sin(an) * (.5 + 1.6 * rnd), 1. + 4.5 * rnd) * a4 * mix(.3, 1., on);
    float sd = 1. - min(delay, 1.) * .8 - fract(rnd * 7.3) * .2;
    float t3 = eio(clamp((uPhoto - sd * .55) / .45, 0., 1.)) * (1. - ambient), a3 = sin(3.14159 * t3);
    p = mix(p, pp, t3) + vec3(cos(rnd * 50. + t3 * 5.) * 3., sin(rnd * 50. + t3 * 5.) * 2., 2. * rnd) * a3;

    // facing: loose code looks at you, cake code hugs the cake
    vec3 camR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 camU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    float w = t1 * (1. - t2) * (1. - t3);
    vec3 R = mix(camR, cR, w), Up = mix(camU, cU, w);
    float sz = mix(mix(size * (2.2 + 2.6 * rnd), size, t1), uTextSize, t2);
    float cs = mix(.14, mix(uGA.w / uGA.y, uGB.w / uGB.y, t4) * 1.12, on);
    sz = mix(sz, cs, t3);
    float single = max(step(.4, t2), step(.4, t3) * step(.5, on));
    float asp = mix(aspect, .6, single);
    vUv = mix(aUv.xy + uv * aUv.zw, aChar.xy + uv * uCharSize, single);

    // light
    float flash = smoothstep(.55, 1., raw) * exp(-max(raw - 1., 0.) * 4.);
    float tw = .82 + .18 * sin(uTime * (1.5 + rnd * 2.) + rnd * 60.);
    float xg = clamp(aText.x / max(uTextW, .01) + .5, 0., 1.);
    vec3 grad = xg < .5 ? mix(vec3(1., .3, .12), vec3(1., .3, .6), xg * 2.) : mix(vec3(1., .3, .6), vec3(1., .72, .25), xg * 2. - 1.);
    vec3 col = mix(aColor, grad, t2 * .85);
    col *= (tw + flash * 2.6 + t2 * pow(.5 + .5 * sin(uTime * 5. + rnd * 90.), 10.) * 1.6) * uBright;
    float line = 1. - pu.y, scan = uReveal * 1.08 - .04;
    float edge = exp(-pow((line - scan) * 22., 2.)) * step(.001, uReveal) * step(uReveal, .999) * on;
    pc += uTint * edge * 2.5 + uTint * a4 * .7;
    p.z += edge * .7 * t3;
    vColor = mix(col, pc, t3);
    float hide = on * (1. - smoothstep(scan - .012, scan + .012, line)) * (1. - a4);
    float star = step(.988, rnd) * pow(.5 + .5 * sin(uTime * 3. + rnd * 900.), 6.);
    vAlpha = mix(mix(.5, 1., t1), 1., t2) * (ambient > .5 ? mix(.4, .22, uPhoto) : 1.);
    vAlpha = mix(vAlpha, mix(.4, 1., on) * (1. - hide * (1. - star)), t3);

    vec3 world = p + (R * position.x * asp + Up * position.y) * sz;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
  }`;
const WORD_FS = /* glsl */`
  uniform sampler2D uAtlas; varying vec2 vUv; varying vec3 vColor; varying float vAlpha;
  void main(){ float a = texture2D(uAtlas, vUv).a * vAlpha; if (a < .01) discard; gl_FragColor = vec4(vColor * a, a); }`;

function galaxyPoint() {
  const g = () => Math.random() + Math.random() + Math.random() - 1.5;
  const arm = (Math.random() * 3) | 0, r = 3.2 + Math.pow(Math.random(), 0.85) * 14;
  const a = arm * (Math.PI * 2 / 3) + r * 0.42 + g() * 0.45;
  return [Math.cos(a) * r, 2.4 + g() * (0.5 + r * 0.06), Math.sin(a) * r];
}

function buildWords() {
  const vocab = buildVocabulary(NAME), atlas = buildAtlas(vocab.words, vocab.scripted);
  cake = buildCake(atlas.info, vocab.groups);
  const inst = cake.instances, cakeN = inst.length;
  const RING = phone ? 900 : 2200, AMB = phone ? 160 : 320, N = cakeN + RING, total = N + AMB;
  const A = (k) => new Float32Array(total * k);
  const d = { aStart: A(3), aCake: A(3), aRight: A(3), aUp: A(3), aText: A(3), aColor: A(3), aChar: A(3), aUv: A(4), aMisc: A(4) };
  const order = Array.from({ length: N }, (_, i) => i);
  for (let i = N - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [order[i], order[j]] = [order[j], order[i]]; }
  const loose = [PAL.pink, PAL.lav, PAL.gold, PAL.sky, PAL.mint, PAL.peach], any = (a) => a[(Math.random() * a.length) | 0];
  for (let i = 0; i < total; i++) {
    let w, misc; const j = i * 3;
    if (i < cakeN) {
      const it = inst[i]; w = it.w;
      d.aStart.set(galaxyPoint(), j); d.aCake.set(it.p, j); d.aRight.set(it.r, j); d.aUp.set(it.u, j); d.aColor.set(it.c, j);
      misc = [it.s, Math.min(1, it.o * 0.85 + Math.random() * 0.15)];
    } else if (i < N) { // a ring of loose code orbiting the cake
      w = any(vocab.groups.tiny);
      const a = Math.random() * 6.2832, r = 4.3 + Math.pow(Math.random(), 1.6) * 2.6;
      d.aStart.set(galaxyPoint(), j); d.aCake.set([Math.cos(a) * r, 0.25 + (Math.random() - 0.5) * 0.18, Math.sin(a) * r], j);
      d.aRight.set([Math.sin(a), 0, -Math.cos(a)], j); d.aUp.set([-Math.cos(a), 0, -Math.sin(a)], j);
      d.aColor.set(any(loose).map((v) => v * 0.55), j); misc = [0.1, Math.random()];
    } else {
      w = any(vocab.groups.main);
      const a = Math.random() * 6.2832, r = 30 + Math.random() * 26, p = [Math.cos(a) * r, -6 + Math.random() * 26, Math.sin(a) * r];
      for (const k of ['aStart', 'aCake', 'aText']) d[k].set(p, j);
      d.aColor.set(any(loose), j); misc = [0.2 + Math.random() * 0.2, 2];
    }
    const info = atlas.info[w], idx = i < N ? order[i] : 0, ch = CHARS.indexOf(SOURCE[idx % SOURCE.length]);
    const cuv = atlas.chars[ch < 0 ? 94 : ch];
    d.aChar.set([cuv[0], cuv[1], idx], j);
    d.aUv.set([info.u, info.v, info.w, info.h], i * 4);
    d.aMisc.set([misc[0], info.aspect, misc[1], Math.random()], i * 4);
  }
  const base = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index; geo.setAttribute('position', base.attributes.position); geo.setAttribute('uv', base.attributes.uv);
  for (const [k, arr] of Object.entries(d)) geo.setAttribute(k, new THREE.InstancedBufferAttribute(arr, arr.length / total));
  geo.instanceCount = total;
  const v = (value) => ({ value });
  U = {
    uAtlas: v(atlas.texture), uTime: v(0), uAssemble: v(0), uMorph: v(0), uRot: v(0), uTextSize: v(0.1), uTextW: v(10), uBright: v(1.9),
    uPhoto: v(0), uMix: v(0), uReveal: v(0), uCharSize: v(new THREE.Vector2(...atlas.charSize)), uGA: v(new THREE.Vector4(10, 10, 1, 1)), uGB: v(new THREE.Vector4(10, 10, 1, 1)),
    uCen: v(new THREE.Vector3()), uTint: v(tint), uTexA: v(null), uTexB: v(null),
  };
  words = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: WORD_VS, fragmentShader: WORD_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  words.frustumCulled = false; words.renderOrder = 2; words.userData = { N, aText: d.aText };
  scene.add(words);

  // the sponge under the code
  const sponge = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, emissive: color, emissiveIntensity: 0.12, clippingPlanes: [clip] });
  const mats = [0x3a2208, 0x4a0f2c, 0x2c1552, 0x5a1430].map(sponge);
  cake.tiers.forEach((t, i) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(t.r - 0.035, t.r - 0.035, t.y1 - t.y0, 96), mats[i]);
    m.position.y = (t.y0 + t.y1) / 2; cakeGroup.add(m);
  });
  const wick = new THREE.MeshBasicMaterial({ color: 0x050303, clippingPlanes: [clip] }), wax = sponge(0x2a1420);
  cake.candles.forEach((c, i) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(c.r - 0.012, c.r - 0.012, c.h, 16), wax); m.position.set(c.x, c.y + c.h / 2, c.z);
    const k = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 6), wick); k.position.set(c.x, c.top + 0.04, c.z);
    cakeGroup.add(m, k);
    const f = makeFlame(glowTex, i * 1.7); f.c = c; f.life = 0; f.glow.scale.setScalar(1.05);
    scene.add(f.mesh, f.glow); flames.push(f);
  });
}

/* ================================================================ photographs */
const shots = ERAS.map((e) => ({ ...e }));
const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
  transparent: true,
  uniforms: { map: { value: null }, uRev: { value: 0 }, uA: { value: 0 }, uTint: { value: tint } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: /* glsl */`
    varying vec2 vUv; uniform sampler2D map; uniform float uRev, uA; uniform vec3 uTint;
    void main(){
      float v = 1. - vUv.y, scan = uRev * 1.08 - .04;
      vec3 t = texture2D(map, vUv).rgb;
      vec3 c = mix(t * .26, t * 1.02, smoothstep(scan + .004, scan - .004, v));
      float on = step(.001, uRev) * step(uRev, .999);
      c += uTint * on * (exp(-abs(v - scan) * 260.) * 3. + exp(-max(scan - v, 0.) * 26.) * step(v, scan) * .5);
      gl_FragColor = vec4(c, uA);
    }`,
}));
plane.renderOrder = 1; plane.visible = false; scene.add(plane);

function loadShots() {
  const L = new THREE.TextureLoader();
  // the first photo gets the whole line to itself; the rest arrive while the show runs
  const get = (s) => L.loadAsync(`photos/${s.id}.webp`).catch(() => L.loadAsync(`photos/${s.id}.webp?again`)).then((t) => {
    t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8;
    renderer.initTexture(t); s.tex = t;
  });
  shots[0].ready = get(shots[0]);
  let queue = shots[0].ready;
  for (const s of shots.slice(1)) queue = s.ready = queue.then(() => get(s));
  queue.then(buildRing);
}
const PD = 16;
const tall = () => innerWidth <= innerHeight;
function view(dist) { const h = 2 * dist * Math.tan(THREE.MathUtils.degToRad(20)); return [h * camera.aspect, h]; }
function frameFor(s) {
  const [vw, vh] = view(PD), room = [68 / innerHeight, Math.max(0.36, ($('ide').offsetTop - 8) / innerHeight)];  // free space above the editor on phones
  const bw = vw * (tall() ? 0.92 : 0.47), bh = vh * (tall() ? Math.min(0.56, room[1] - room[0]) : 0.88);
  const w = Math.min(bw, bh * s.ar), h = w / s.ar, max = Math.min(words.userData.N, phone ? 7600 : 10500);
  const rows = Math.floor(Math.sqrt(max * 0.6 / s.ar)), cols = Math.floor(max / rows);
  return { grid: new THREE.Vector4(cols, rows, w, h), cx: tall() ? 0 : vw * 0.235, cy: rig.ty + (tall() ? vh * (0.5 - (room[0] + room[1]) / 2) : 0), w, h, vw, vh };
}
let current = 0;
function place(i) {
  const s = shots[i], f = frameFor(s);
  current = i;
  U.uGA.value.copy(f.grid); U.uTexA.value = s.tex; U.uCen.value.set(f.cx, f.cy, 0);
  plane.position.set(f.cx, f.cy, 0); plane.scale.set(f.w, f.h, 1); plane.material.uniforms.map.value = s.tex;
  halo.position.set(f.cx, f.cy, -1.5); halo.scale.set(f.w * 2.6, f.h * 2.1, 1);
}
const nearTurn = (a) => Math.round(a / (Math.PI * 2)) * Math.PI * 2;
function faceFront(dur) {
  to(rig, 'theta', nearTurn(rig.theta), dur); to(rig, 'uT', nearTurn(rig.uT), dur); to(rig, 'uP', 0, dur); to(rig, 'phi', Math.PI / 2, dur);
}

/* the show moves on by itself; a tap hurries it along */
let cmd = null, wake = null;
function go(c) { stopSong(); cmd = c; rush = 5; wake?.(); }
const hold = (s) => new Promise((res) => {
  if (cmd !== null) return res();
  const id = s < 1e4 ? setTimeout(() => { if (song) overdue = true; else wake?.(); }, s * 1000) : 0;
  wake = () => { clearTimeout(id); wake = null; res(); };
});

/* the real song, from her official channel; the show waits while it plays */
let song = false, overdue = false;
function playSong() {
  const s = shots[Math.max(0, shots.findIndex((x) => x.id === $('ide').dataset.era))].song, f = document.createElement('iframe');
  song = true; sound.duck(true);
  f.src = `https://www.youtube-nocookie.com/embed/${s.yt}?autoplay=1&playsinline=1&rel=0`;
  f.title = `${s.title} by Taylor Swift, official lyric video`; f.allow = 'autoplay; encrypted-media; fullscreen'; f.referrerPolicy = 'strict-origin-when-cross-origin';
  $('video').replaceChildren(f); $('video').hidden = false; $('song').setAttribute('aria-pressed', 'true');
}
function stopSong() {
  if (!song) return;
  song = false; sound.duck(false); $('video').replaceChildren(); $('video').hidden = true; $('song').setAttribute('aria-pressed', 'false');
  if (overdue) { overdue = false; const w = wake; setTimeout(() => { if (!song && w === wake) wake?.(); }, 2500); }
}
async function renderEra(i) {
  const s = shots[i], e = $('ide');
  await s.ready;
  setTint(s.tint); sound.groove(s.key); to(state, 'bloom', 0.2, 1);
  const label = () => { e.dataset.era = s.id; $('eraName').textContent = s.name; $('songName').textContent = s.song.title; $('songLine').textContent = s.song.line; };
  if (e.classList.contains('off')) label();   // so the photo knows how much room it has
  e.classList.add('off');
  setTimeout(() => {
    label(); $('file').textContent = `${s.id}.js`; $('track').textContent = `${i + 1}/7`;
    [...$('dots').children].forEach((b, k) => b.setAttribute('aria-current', k === i));
    $('next').textContent = i === 6 ? 'Bake cake' : 'Next era'; $('stat').textContent = 'assembling'; $('prog').style.transform = 'scaleX(0)';
    e.classList.remove('off'); typeCode($('code'), s.code, 26);
  }, 500);
  if (state.photo < 0.01) {
    place(i); state.mix = 0; faceFront(2.6); to(rig, 'dist', PD, 2.8);
    await to(state, 'photo', 1, 3.2, ease.linear);
  } else {
    const f = frameFor(s);
    U.uGB.value.copy(f.grid); U.uTexB.value = s.tex;
    await to(state, 'mix', 1, 2.5, ease.linear);
    place(i); latest.get(state).mix = {}; state.mix = 0;
  }
  to(state, 'plane', 1, 0.7, ease.linear);
  await wait(1.7);
  $('stat').textContent = 'rendering'; sound.scan();
  await tween(1.9, (k) => { state.reveal = k; $('prog').style.transform = `scaleX(${k})`; });
  $('stat').textContent = 'rendered';
}
async function unrender(fast) {
  await tween(fast ? 0.35 : 0.75, (k) => { state.reveal = 1 - k; });
  to(state, 'plane', 0, 0.3, ease.linear);
}
async function tour(i, auto) {
  state.viewing = true; $('back').textContent = auto ? 'Skip to cake' : 'Back to cake';
  while (i < shots.length) {
    cmd = null; rush = 1;
    await renderEra(i);
    await hold(auto ? 6.5 : 1e9);
    const c = cmd; cmd = null; rush = 1;
    await unrender();
    if (c === 'back') break;
    i = typeof c === 'number' ? c : i + 1;
  }
  $('ide').classList.add('off'); state.viewing = false;
}

/* ================================================================ code that types itself */
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const RX = /(\/\/.*)|("[^"]*"?|'[^']*'?|`[^`]*`?)|\b(const|let|for|of|if|else|try|catch|while|await|async|return|new|import|from|export|default|function|true|null|undefined)\b|\b(\d[\d.]*|Infinity)\b|([A-Za-z_$][\w$]*)(?=\()/g;
function paint(s) {
  let out = '', at = 0;
  for (const m of s.matchAll(RX)) {
    out += esc(s.slice(at, m.index)) + `<span class="${m[1] ? 'c' : m[2] ? 's' : m[3] ? 'k' : m[4] ? 'n' : 'f'}">${esc(m[0])}</span>`;
    at = m.index + m[0].length;
  }
  return out + esc(s.slice(at));
}
let typing = 0;
async function typeCode(el, text, ms) {
  const me = ++typing;
  for (let n = calm ? text.length : 1; n <= text.length; n++) {
    if (me !== typing) return;
    el.innerHTML = text.slice(0, n).split('\n').map((l) => `<div>${paint(l)}</div>`).join('');
    if (n % 3 === 0) sound.key_();
    await new Promise((r) => setTimeout(r, (text[n - 1] === '\n' ? 130 : ms * (0.5 + Math.random())) / rush));
  }
}
// real lines from this file, appearing here and there
const floating = [];
function scatter() {
  const quiet = state.phase === 'wish' || document.hidden || !$('letter').classList.contains('off');
  if (quiet || floating.length >= (tall() ? 5 : 11) || !LINES.length) return;
  const line = LINES[(Math.random() * LINES.length) | 0].slice(0, tall() ? 30 : 58);
  const big = !tall() && Math.random() < 0.14, fs = big ? 30 + Math.random() * 16 : tall() ? 11 : 13 + Math.random() * 4;
  const w = line.length * fs * 0.6 + 12, h = fs * 1.6, W = innerWidth, H = innerHeight, pad = 14, busy = [...floating.map((f) => f.box)];
  for (const id of ['ide', 'intro', 'title', 'hud', 'wish', 'sound', 'caption']) {
    const e = $(id); if (e.classList.contains('off') && !(id === 'ide' && state.viewing)) continue;
    if (id === 'intro') { if (state.phase === 'intro') for (const k of e.children) { const b = k.getBoundingClientRect(); busy.push([b.left, b.top, b.right, b.bottom]); } continue; }
    const b = e.getBoundingClientRect(); if (b.width && e.textContent) busy.push([b.left, b.top, b.right, b.bottom]);
  }
  if (state.viewing || state.photo > 0.5) {
    for (const s of [shots[current], shots[Math.min(current + 1, 6)]]) {
      const f = frameFor(s), sx = W / f.vw, sy = H / f.vh, x = W / 2 + f.cx * sx, y = H / 2 - (f.cy - rig.ty) * sy;
      busy.push([x - f.w * sx / 2, y - f.h * sy / 2, x + f.w * sx / 2, y + f.h * sy / 2]);
    }
  }
  if (!state.viewing && state.phase !== 'intro') busy.push([W * 0.12, H * 0.8, W * 0.88, H]);
  if (!state.viewing && !['intro', 'gather'].includes(state.phase)) busy.push(state.morph > 0.1 ? [W * 0.04, H * 0.15, W * 0.96, H * 0.8] : state.ring > 0 ? [W * 0.06, H * 0.12, W * 0.94, H * 0.95] : [W * (tall() ? 0.1 : 0.27), H * 0.2, W * (tall() ? 0.9 : 0.73), H * 0.92]);
  let box;
  for (let t = 0; t < 14 && !box; t++) {
    const x = pad + Math.random() * Math.max(0, W - w - pad * 2), y = pad + Math.random() * (H - h - pad * 2), b = [x, y, x + w, y + h];
    if (x + w <= W && busy.every((q) => b[2] + 8 < q[0] || b[0] - 8 > q[2] || b[3] + 6 < q[1] || b[1] - 6 > q[3])) box = b;
  }
  if (!box) return;
  const el = document.createElement('span'), item = { box, el };
  el.style.cssText = `left:${box[0]}px;top:${box[1]}px;--fs:${fs}px;--o:${big ? 0.3 : 0.78}`;
  $('scatter').append(el); floating.push(item);
  let n = 0; requestAnimationFrame(() => el.classList.add('on'));
  const id = setInterval(() => {
    n += 2; el.innerHTML = paint(line.slice(0, n));
    if (n >= line.length) {
      clearInterval(id); el.classList.add('end');
      setTimeout(() => el.classList.remove('on'), 2200 + Math.random() * 1800);
      setTimeout(() => { el.remove(); floating.splice(floating.indexOf(item), 1); }, 5000);
    }
  }, 34);
}
const clearScatter = () => floating.forEach((f) => f.el.classList.remove('on'));

/* ================================================================ giant name */
function setText() {
  const lines = camera.aspect < 0.8 ? ['Happy', 'Birthday', NAME] : ['Happy Birthday', NAME], { N, aText } = words.userData;
  const { points, aspect, char } = sampleText(lines, N), [vw, vh] = view(rig.dist);
  const w = Math.min(vw * 0.9, (vh * 0.72) / aspect);
  U.uTextW.value = w; U.uTextSize.value = char * w * 1.12;
  for (let i = 0; i < N; i++) aText.set([points[i * 2] * w, rig.ty + 0.3 + points[i * 2 + 1] * w, (Math.random() - 0.5) * 0.12], i * 3);
  words.geometry.attributes.aText.needsUpdate = true;
}

/* ================================================================ her photos orbit the cake */
const ring = [];
function buildRing() {
  shots.forEach((s, i) => {
    const g = new THREE.Group(), h = s.ar > 1 ? 1.35 : 1.9, w = h * s.ar;
    const mk = (W, H, o, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ transparent: true, ...o })); m.position.z = z; m.userData.i = i; g.add(m); return m; };
    mk(w + 0.16, h + 0.16, { color: new THREE.Color(s.tint).multiplyScalar(0.55) }, 0); mk(w, h, { map: s.tex, color: 0xb0b0b0 }, 0.01);
    g.visible = false; g.children.forEach((m) => { m.renderOrder = 3; }); scene.add(g); ring.push(g);
  });
}
function updateRing(time, th) {
  const [vw] = view(rig.dist), R = Math.min(6.6, vw * 0.4), scale = Math.min(1, vw / 13 + 0.12);
  ring.forEach((g, i) => {
    g.visible = state.ring > 0.01; if (!g.visible) return;
    const a = time * 0.16 + i / ring.length * Math.PI * 2, x = Math.sin(a) * R, z = Math.cos(a) * R;
    // tilted orbit: low in front of the cake, high behind it
    g.position.set(Math.cos(th) * x + Math.sin(th) * z, 2.5 - Math.cos(a) * 1.85 + Math.sin(time + i * 2) * 0.08, -Math.sin(th) * x + Math.cos(th) * z);
    g.quaternion.copy(camera.quaternion); g.rotateZ(Math.sin(time * 0.7 + i) * 0.06);
    g.scale.setScalar(scale * state.ring * (0.86 - Math.cos(a) * 0.2)); g.children.forEach((m) => { m.material.opacity = state.ring; });
  });
}

/* ================================================================ fireworks */
const rockets = [], FW = [PAL.pink, PAL.gold, PAL.lav, PAL.mint, PAL.sky, PAL.white, PAL.rose, PAL.peach];
const V = new THREE.Vector3(), cR = new THREE.Vector3(), cU = new THREE.Vector3(), cF = new THREE.Vector3();
const basis = () => { camera.matrixWorld.extractBasis(cR, cU, cF); cF.negate(); };
const pick = (a) => a[(Math.random() * a.length) | 0];
function launch(target) {
  basis();
  const from = target.clone(); from.y = -1.5; from.addScaledVector(cR, (Math.random() - 0.5) * 3);
  rockets.push({ from, target, t: 0, T: 0.9 + Math.random() * 0.4, kind: pick(['peony', 'peony', 'heart', 'heart', 'ring', 'willow']), c1: pick(FW), c2: pick(FW) }); sound.launch();
}
function randomTarget() {
  basis(); const [vw] = view(rig.dist + 7);
  return new THREE.Vector3(0, rig.ty + 1, 0).addScaledVector(cF, 7).addScaledVector(cR, (Math.random() - 0.5) * vw * 0.85).addScaledVector(cU, 1.5 + Math.random() * 5);
}
function explode(r) {
  const p = r.target, hot = (c) => c.map((v) => v * 3), a = hot(r.c1), b = hot(r.c2); sound.boom(); basis();
  if (r.kind === 'heart' || r.kind === 'ring') {
    for (let i = 0; i < 160; i++) {
      const t = i / 160 * 6.2832, h = r.kind === 'heart';
      const x = h ? 0.34 * 16 * Math.sin(t) ** 3 : Math.cos(t) * 5.2, y = h ? 0.34 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) : Math.sin(t) * 3.4;
      V.set(0, 0, 0).addScaledVector(cR, x).addScaledVector(cU, y + 0.5);
      sparks.emit(p.x, p.y, p.z, V.x, V.y, V.z, i % 3 ? a : b, 2 + Math.random() * 0.5, 0.18, 0);
    }
  } else {
    const wl = r.kind === 'willow';
    for (let i = 0; i < 180; i++) {
      V.randomDirection().multiplyScalar((wl ? 3.8 : 5) * (0.75 + Math.random() * 0.35));
      sparks.emit(p.x, p.y, p.z, V.x, V.y, V.z, wl ? hot(PAL.gold) : i % 4 ? a : b, wl ? 3.2 + Math.random() : 1.8 + Math.random() * 0.7, 0.17, wl ? 1 : 0);
    }
  }
  for (let i = 0; i < 50; i++) { V.randomDirection().multiplyScalar(2 + Math.random() * 3); sparks.emit(p.x, p.y, p.z, V.x, V.y, V.z, [3, 2.8, 2.5], 1.4 + Math.random() * 1.4, 0.09, 1); }
}
function updateRockets(dt) {
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i]; r.t += dt; const k = Math.min(1, r.t / r.T);
    V.lerpVectors(r.from, r.target, 1 - Math.pow(1 - k, 2.2));
    sparks.emit(V.x, V.y, V.z, (Math.random() - 0.5) * 0.4, -0.6 - Math.random(), 0, [1.8, 1.3, 0.7], 0.5, 0.07, 0);
    if (k >= 1) { explode(r); rockets.splice(i, 1); }
  }
}
const fireworks = (n, gap) => { for (let i = 0; i < n; i++) setTimeout(() => launch(randomTarget()), i * gap * 1000 + Math.random() * 300); };

/* ================================================================ candles & breath */
function flameAt(f, out) { const c = Math.cos(state.rot), s = Math.sin(state.rot); return out.set(c * f.c.x + s * f.c.z, f.c.top + 0.06, -s * f.c.x + c * f.c.z); }
async function lightCandles(gap = 0.2) {
  for (const f of [...flames.slice(1), flames[0]]) {
    sound.ignite(); flameAt(f, V);
    for (let k = 0; k < 16; k++) sparks.emit(V.x, V.y + 0.15, V.z, (Math.random() - 0.5) * 2, Math.random() * 2.2, (Math.random() - 0.5) * 2, [2.2, 1.5, 0.7], 0.5 + Math.random() * 0.4, 0.05, 1);
    to(f, 'life', 1, 0.6, ease.back); await wait(gap);
  }
}
async function blowOut() {
  sound.whoosh();
  for (const f of [...flames].sort(() => Math.random() - 0.5)) {
    to(f, 'life', 0, 0.28, ease.out).then(() => {
      flameAt(f, V);
      for (let k = 0; k < 26; k++) smoke.emit(V.x, V.y + 0.05, V.z, (Math.random() - 0.5) * 0.25, 0.3 + Math.random() * 0.4, (Math.random() - 0.5) * 0.25, [0.16, 0.14, 0.18], 1.8 + Math.random() * 1.4, 0.08, 0);
    });
    await wait(0.06);
  }
}
let mic = null, blown = null, wind = 0;
const blow = () => { const r = blown; blown = null; r?.(); };
async function startMic() {
  try {
    sound.init();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    if (!blown) { stream.getTracks().forEach((t) => t.stop()); return; }
    const an = sound.ctx.createAnalyser(); an.fftSize = 1024; sound.ctx.createMediaStreamSource(stream).connect(an);
    mic = { stream, an, buf: new Float32Array(1024), acc: 0 };
    $('mic').textContent = 'Listening. Now blow!'; $('meter').classList.add('on');
  } catch { $('mic').textContent = 'No mic. Tap instead'; $('mic').disabled = true; }
}
function stopMic() { mic?.stream.getTracks().forEach((t) => t.stop()); mic = null; }
function updateMic(dt) {
  if (!mic) { wind *= 0.9; return; }
  mic.an.getFloatTimeDomainData(mic.buf);
  const rms = Math.sqrt(mic.buf.reduce((a, v) => a + v * v, 0) / mic.buf.length);
  wind = wind * 0.7 + rms * 0.3; $('meter').firstElementChild.style.transform = `scaleX(${Math.min(1, wind * 7)})`;
  mic.acc = rms > 0.085 ? mic.acc + dt : Math.max(0, mic.acc - dt * 0.6);
  if (mic.acc > 0.3) blow();
}

/* ================================================================ captions & letter */
let saying = 0;
async function say(text) {
  const me = ++saying, el = $('caption'); el.textContent = '';
  for (let n = 1; n <= text.length; n++) { if (me !== saying) return; el.innerHTML = paint(text.slice(0, n)); await new Promise((r) => setTimeout(r, 28)); }
}
let letterRun = 0;
async function openLetter() {
  const me = ++letterRun; clearScatter();
  $('letter').classList.remove('off'); $('letterText').textContent = ''; $('letterSign').textContent = ''; $('closeLetter').focus({ preventScroll: true });
  for (let n = 1; n <= LETTER.length; n++) {
    if (me !== letterRun) return;
    $('letterText').textContent = LETTER.slice(0, n);
    if (!calm) await new Promise((r) => setTimeout(r, /[.,]/.test(LETTER[n - 1]) ? 150 : 24));
  }
  $('letterSign').textContent = SIGN;
}
$('letterText').addEventListener('click', () => { letterRun++; $('letterText').textContent = LETTER; $('letterSign').textContent = SIGN; });
$('closeLetter').onclick = () => { letterRun++; $('letter').classList.add('off'); explore(); };

/* ================================================================ the show */
const cakeDist = () => Math.max(15.5, 11.8 / camera.aspect);
function toCake(dur) {
  state.assemble = 1;
  setTint('#ff6fae'); to(state, 'bloom', 0.5, dur);
  to(rig, 'dist', cakeDist(), dur); to(rig, 'phi', 1.18, dur); to(rig, 'theta', rig.theta - 0.9, dur);
  setTimeout(() => to(state, 'core', 1, dur * 0.62, ease.linear), dur * 260);
  return to(state, 'photo', 0, dur, ease.linear);
}
async function story() {
  state.phase = 'gather'; sound.init(); sound.padOn();
  $('intro').classList.add('off');
  say('const eras = await ridhimaDi.load(7);');
  to(rig, 'dist', 19, 3.6); to(rig, 'theta', rig.theta - 0.9, 3.6);
  for (let i = 0; i < 12; i++) setTimeout(() => sound.chime(0.05), i * 260);
  await wait(3.8); say('');

  state.phase = 'photos';
  await tour(0, true);

  state.phase = 'cake'; say('cake.bake(...eras);  // all seven, mixed');
  to(state, 'floor', 1, 4); sound.grooveOff();
  const bells = setInterval(() => sound.chime(0.045), 240);
  await toCake(6.5); clearInterval(bells);
  await wait(0.6);
  say('candles.length = 13;  // Taylor would approve');
  await wait(1.2); await lightCandles(); await wait(0.6); say('');
  $('title').classList.remove('off'); sound.padOff(4);
  await wait(sound.birthday(0.5) + 0.3);

  state.phase = 'wish'; clearScatter(); say('close your eyes and make a wish'); await wait(3.4); say('');
  $('wish').classList.remove('off');
  await new Promise((r) => { blown = r; });
  stopMic(); $('wish').classList.add('off');

  state.phase = 'celebrate'; await blowOut(); await wait(0.8);
  $('title').classList.add('off'); setText(); sound.celebrate(); faceFront(3.5); to(state, 'fill', 1, 3);
  to(state, 'core', 0, 1.7); to(state, 'bloom', 0.28, 3);
  setTimeout(() => { if (!calm) confetti.cannons(phone ? 110 : 220); fireworks(10, 0.7); }, 1900);
  await to(state, 'morph', 1, 4.6, ease.linear);
  await wait(6);
  say('this.year = new Era("your best one yet");');
  to(rig, 'phi', 1.18, 4); to(state, 'bloom', 0.5, 3); setTimeout(() => to(state, 'core', 1, 1.8, ease.linear), 1700);
  await to(state, 'morph', 0, 4.2, ease.linear);
  say(''); $('title').classList.remove('off'); if (!calm) confetti.rain(110);
  lightCandles(0.08); fireworks(4, 0.6); state.phase = 'after';
  await wait(2.4); openLetter();
}
function explore() {
  state.phase = 'explore'; $('hud').classList.remove('off'); to(state, 'ring', 1, 1.6, ease.back);
  if (state.exploring) return;
  state.exploring = true;
  setInterval(() => { if (!document.hidden && !state.viewing && rockets.length < 2 && !calm) launch(randomTarget()); }, 5200);
}
async function openEra(i) {
  if (state.viewing || state.photo > 0) return;
  $('hud').classList.add('off'); $('title').classList.add('off');
  to(state, 'ring', 0, 0.6); to(state, 'core', 0, 1.1); flames.forEach((f) => to(f, 'life', 0, 0.4));
  await tour(i, false);
  sound.grooveOff(); await toCake(3.6);
  clearScatter(); lightCandles(0.05); $('title').classList.remove('off'); explore();
}

/* ================================================================ input */
let drag = null; const mouse = { x: 0, y: 0 };
const cv = $('scene');
addEventListener('pointermove', (e) => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; });
cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 }; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
  if (state.phase === 'celebrate' || state.photo > 0) return;
  rig.vT = -dx * 0.006; rig.vP = -dy * 0.004; rig.uT += rig.vT; rig.uP = THREE.MathUtils.clamp(rig.uP + rig.vP, -0.7, 0.35);
});
cv.addEventListener('pointercancel', () => { drag = null; });
cv.addEventListener('pointerup', (e) => {
  const tap = drag && drag.moved < 9 && performance.now() - drag.t < 450; drag = null;
  if (!tap) return;
  if (state.viewing) { if (state.phase === 'photos') go('next'); return; }
  if (state.phase === 'wish') return blow();
  if (state.phase !== 'explore') return;
  const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera);
  const hit = ray.intersectObjects(ring, true)[0];
  if (hit) return openEra(hit.object.userData.i);
  const p = ray.ray.origin.clone().addScaledVector(ray.ray.direction, rig.dist * 1.25); p.y = Math.max(p.y, 2.5); launch(p);
});
addEventListener('wheel', (e) => { if (state.phase === 'explore' && !state.viewing) rig.dist = THREE.MathUtils.clamp(rig.dist + e.deltaY * 0.01, cakeDist() * 0.6, cakeDist() * 1.5); }, { passive: true });
addEventListener('keydown', (e) => { if (state.viewing && e.key === 'ArrowRight') go('next'); if (state.viewing && e.key === 'ArrowLeft') go(Math.max(0, current - 1)); if (e.key === 'Escape' && !$('letter').classList.contains('off')) $('closeLetter').click(); });
$('start').onclick = () => { if (state.phase === 'intro') story(); };
$('next').onclick = () => go('next'); $('back').onclick = () => go('back');
$('song').onclick = () => (song ? stopSong() : playSong());
$('tap').onclick = blow; $('mic').onclick = startMic;
$('letterBtn').onclick = openLetter; $('replay').onclick = () => location.reload();
$('sound').onclick = () => { sound.setMuted(!sound.muted); $('sound').textContent = sound.muted ? 'Sound off' : 'Sound on'; $('sound').setAttribute('aria-pressed', !sound.muted); };
shots.forEach((s, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--c', s.tint); b.setAttribute('aria-label', s.name); b.onclick = () => go(i); $('dots').append(b);
});

/* ================================================================ frame */
function onResize() {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight, false); composer.setSize(innerWidth, innerHeight); bloom.setSize(innerWidth / 2, innerHeight / 2); confetti.resize();
  if (!words) return;
  if (state.photo > 0) place(current); else if (state.core > 0.5) rig.dist = cakeDist();
  if (state.morph > 0) setText();
}
addEventListener('resize', onResize);
const clock = new THREE.Clock(); let time = 0;
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05); time += dt;
  stepTweens(dt * rush); updateMic(dt);
  state.rot += dt * 0.12; cakeGroup.rotation.y = state.rot;
  tint.lerp(tintTo, Math.min(1, dt * 2.5));
  U.uTime.value = time; U.uAssemble.value = state.assemble; U.uMorph.value = state.morph; U.uRot.value = state.rot;
  U.uPhoto.value = state.photo; U.uMix.value = state.mix; U.uReveal.value = state.reveal;
  const pu = plane.material.uniforms; pu.uRev.value = state.reveal; pu.uA.value = state.plane; plane.visible = state.plane > 0.01;
  halo.material.opacity = 0.42 * state.photo; halo.material.color.copy(tint); halo.visible = state.photo > 0.01;
  bloom.strength = state.bloom; clip.constant = state.core * CAKE_H - 0.02; cakeGroup.visible = state.core > 0.005;

  let lit = 0;
  for (const f of flames) {
    flameAt(f, V); lit += f.life / flames.length;
    const life = Math.max(0, f.life * (1 - Math.min(0.6, wind * 5) * (0.6 + 0.4 * Math.sin(time * 30 + f.uniforms.uSeed.value))));
    f.uniforms.uLife.value = life; f.uniforms.uTime.value = time;
    f.mesh.position.copy(V); f.mesh.quaternion.copy(camera.quaternion); f.mesh.visible = f.glow.visible = life > 0.01;
    f.glow.position.set(V.x, V.y + 0.16, V.z); f.glow.material.opacity = life * (0.42 + 0.1 * Math.sin(time * 9 + f.uniforms.uSeed.value));
  }
  candleLight.intensity = 20 * lit * (0.9 + 0.1 * Math.sin(time * 17)); key.intensity = 0.5 + state.fill;
  floorGlow.material.opacity = (0.2 * state.floor + 0.1 * lit) * (1 - state.photo); floorGlow.material.color.copy(tint);
  sky.material.uniforms.uTime.value = time; sky.material.uniforms.uWarm.value = lit; sky.material.uniforms.uTint.value.copy(tint); stars.material.uniforms.uTime.value = time;
  updateRockets(dt); sparks.update(dt, time); smoke.update(dt, time); confetti.update(dt);

  if (!drag) { rig.vT *= 0.94; rig.vP *= 0.9; rig.uT += rig.vT; rig.uP = THREE.MathUtils.clamp(rig.uP + rig.vP, -0.7, 0.35); }
  if (state.phase === 'intro') rig.theta -= dt * 0.05;
  const flat = Math.max(state.photo, state.morph);
  rig.mx = (rig.mx || 0) + ((calm ? 0 : mouse.x) - (rig.mx || 0)) * Math.min(1, dt * 3); rig.my = (rig.my || 0) + ((calm ? 0 : mouse.y) - (rig.my || 0)) * Math.min(1, dt * 3);
  const th = rig.theta + rig.uT + Math.sin(time * 0.5) * 0.045 + rig.mx * 0.09 * flat;
  const ph = THREE.MathUtils.clamp(rig.phi + rig.uP + Math.sin(time * 0.37) * 0.02 - rig.my * 0.05 * flat, 0.3, 1.66);
  camera.position.set(rig.dist * Math.sin(ph) * Math.sin(th), rig.ty + rig.dist * Math.cos(ph), rig.dist * Math.sin(ph) * Math.cos(th));
  camera.lookAt(0, rig.ty, 0); camera.updateMatrixWorld();
  updateRing(time, th);
  composer.render();
}

/* ================================================================ boot */
async function boot() {
  loadShots();
  const source = await fetch(import.meta.url).then((r) => r.text()).catch(() => 'const ridhimaDi = love;');
  SOURCE = source.replace(/\s+/g, '·').replace(/[^\x21-\x7e·]/g, '');
  LINES = source.split('\n').map((l) => l.trim()).filter((l) => l.length > 18 && !l.startsWith('/*') && !/^[})\]]/.test(l));
  typeCode($('boot'), `import { ridhimaDi } from "./family";\nconst eras = await ridhimaDi.load(7);\neras.forEach(makeItOutOfCode);`, 30);
  const css = $('fonts');
  if (css.media === 'print') await Promise.race([new Promise((r) => css.addEventListener('load', r)), new Promise((r) => setTimeout(r, 3500))]);
  const fonts = ['700 48px "Dancing Script"', '800 48px "JetBrains Mono"', '400 48px Pacifico'].map((f) => document.fonts.load(f).catch(() => {}));
  await Promise.all([shots[0].ready, Promise.race([Promise.all(fonts), new Promise((r) => setTimeout(r, 4000))])]);
  buildWords(); place(0); U.uGB.value.copy(U.uGA.value); U.uTexB.value = shots[0].tex;
  renderer.setAnimationLoop(frame);
  setInterval(scatter, 420);
  $('start').disabled = false; $('start').textContent = 'Run birthday.js';

  // ?at=photo:3, ?at=cake, ?at=name, ?at=explore jump straight to a scene
  const [at, n] = (params.get('at') || '').split(':');
  if (at) {
    $('intro').classList.add('off'); state.phase = at;
    if (at === 'photo') { state.phase = 'explore'; await openEra(+n || 0); return; }
    state.assemble = state.core = state.floor = 1; rig.dist = cakeDist(); rig.phi = 1.18; flames.forEach((f) => { f.life = 1; }); $('title').classList.remove('off');
    if (at === 'explore') explore();
    if (at === 'name') { $('title').classList.add('off'); rig.theta = 0; rig.phi = Math.PI / 2; setText(); state.morph = 1; state.core = 0; state.bloom = 0.28; flames.forEach((f) => { f.life = 0; }); }
  }
}
window.ridhimaDi = { eras: ERAS, open: openEra };  // hello, curious person in the console
boot();
