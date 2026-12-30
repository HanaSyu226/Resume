/* A day in the studio: the scroll-driven 3D room on the homepage.
   Furniture, wood and plaster are CC0 scans from Poly Haven; the photos and designs are Aina's own. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/three/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from '../vendor/three/environments/RoomEnvironment.js';
import { GLTFLoader } from '../vendor/three/loaders/GLTFLoader.js';
import { EffectComposer } from '../vendor/three/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/three/postprocessing/RenderPass.js';
import { GTAOPass } from '../vendor/three/postprocessing/GTAOPass.js';
import { OutputPass } from '../vendor/three/postprocessing/OutputPass.js';

const root = document.documentElement;
const story = document.getElementById('story');
const stage = story.querySelector('.stage');
const canvas = document.getElementById('scene');
const chapters = [...document.querySelectorAll('.ch')];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = matchMedia('(max-width: 860px)').matches;
const DIR = 'assets/studio/';

/* signs and book spines are drawn with the page's font, so wait for it (but not for long) */
await Promise.race([Promise.all(['600', '700', '800'].map(w => document.fonts.load(w + ' 40px "Schibsted Grotesk"'))).catch(() => {}), new Promise(ok => setTimeout(ok, 2500))]);

/* the three looks a visitor can pick */
const PAINTS = { sunset: '#c9795c', river: '#55827f', turmeric: '#c99a45', orchid: '#8d7599' };
const LOOKS = {
  warm:   { wall: '#e9dfd0', key: .8, env: .3,  sun: 1.9,   lamp: 0,  exp: 1.0 },
  colour: { wall: null,      key: .8, env: .3,  sun: 1.9,   lamp: 0,  exp: 1.0 },
  cinema: { wall: '#36403f', key: .16,  env: .13, sun: .85, lamp: 1,  exp: 1.05 }
};
/* one camera view per chapter: look-at point, angle round, angle down, distance, lens */
const VIEWS = [
  { t: [-.15, 2.0, -1.3],   az: 37, pol: 81, r: 10.2, f: 42 },
  { t: [1.35, 2.6, -3.0],  az: -16, pol: 83, r: 6.2, f: 38 },
  { t: [-3.9, 2.75, 1.25],  az: 72, pol: 85, r: 6.2, f: 38 },
  { t: [-2.45, 2.85, -3.8], az: 12, pol: 86, r: 5.6, f: 38 },
  { t: [1.3, 3.2, -3.9],    az: -6, pol: 86, r: 6.6, f: 40 },
  { t: [7.75, 2.6, -3.9],   az: 7, pol: 86, r: 8.0, f: 40 },      // the career wall, then each job
  { t: [7.0, 2.75, -3.9],   az: -12, pol: 86, r: 3.9, f: 38 },
  { t: [8.5, 2.75, -3.9],   az: 0, pol: 86, r: 3.9, f: 38 },
  { t: [10.0, 2.75, -3.9],  az: 12, pol: 86, r: 3.9, f: 38 },
  { t: [13.2, 2.15, -2.3],  az: 10, pol: 77, r: 6.4, f: 40 },     // interior design: the longhouse table stands here
  { t: [17.6, 2.75, -3.7],  az: -8, pol: 85, r: 6.4, f: 38 },     // recognition
  { t: [21.8, 2.1, -3.6],   az: 8, pol: 85, r: 6.8, f: 38 },      // skills
  { t: [-.15, 2.0, -1.3],   az: 38, pol: 80, r: 11.2, f: 42 }     // lights out
];
/* sunlight through the window as the day goes by */
const MOODS = [
  { sun: [-9, 4.6, -1.6],  c: '#ffdcb0', i: 7,   k: .9,  kc: '#fff3e4', lamp: 0,  time: 450 },
  { sun: [-9, 5.4, -1.2],  c: '#ffe9cc', i: 7,   k: 1,   kc: '#fff6ea', lamp: 0,  time: 540 },
  { sun: [-7, 8, -2.4],    c: '#fff6ea', i: 6.5, k: 1.1, kc: '#ffffff', lamp: 0,  time: 690 },
  { sun: [-8, 7, -.4],     c: '#fff0d8', i: 6.5, k: 1.05, kc: '#fff8ee', lamp: 0, time: 870 },
  { sun: [-9, 3.0, 2.0],   c: '#ffb066', i: 9,   k: .7,  kc: '#ffe0bd', lamp: .3, time: 1050 },
  ...[1140, 1155, 1170, 1185, 1215, 1260, 1305].map(time => ({ sun: [-7, 8, -2], c: '#8fa3e8', i: 1.2, k: .05, kc: '#8fa0d8', lamp: 1, time })),
  { sun: [-7, 8, -2],      c: '#9fb2f2', i: 3.4, k: .04, kc: '#8fa0d8', lamp: 1,  time: 1410 }
];
const STOP = { software: 1, teaching: 2, design: 3, awards: 4, energy: 6, satok: 7, lecturer: 8, interiors: 9 };
const LINKS = { 'tribune-science': 'https://www.sarawaktribune.com/international-day-of-women-and-girls-in-science-pioneering-the-future-of-tech/', 'tribune-youth': 'https://www.sarawaktribune.com/international-youth-day-2025-sarawaks-youth-tech-visionary/' };
const ANCHORS = { software: [1.2, 2.5, -3.4], teaching: [-3.9, 2.85, 1.35], design: [-2.5, 3.5, -3.9], awards: [1.45, 3.9, -3.9], interiors: [2.95, 1.95, .6], energy: [7.0, 3.05, -3.85], satok: [8.5, 3.05, -3.85], lecturer: [10.0, 3.05, -3.85] };

/* ---------- renderer ---------- */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#d8cfc2');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
const camera = new THREE.PerspectiveCamera(40, 1, .1, 60);
const room = new THREE.Group();
scene.add(room);

/* ---------- materials ---------- */
const manager = new THREE.LoadingManager();
const ready = new Promise(ok => { manager.onLoad = ok; setTimeout(ok, 20000); });
const loader = new THREE.TextureLoader(manager);
function surfaceMap(name, colour, x = 1, y = 1) {
  const t = loader.load(DIR + 'surfaces/' + name + '.webp');
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); t.anisotropy = 8;
  return t;
}
const oakMap = surfaceMap('oak_veneer_01_Diffuse', true), oakNor = surfaceMap('oak_veneer_01_nor_gl'), oakArm = surfaceMap('oak_veneer_01_arm');
const lattice = new Float32Array(65536);
let seed = 7;
for (let i = 0; i < 65536; i++) { seed = (seed * 16807) % 2147483647; lattice[i] = seed / 2147483647; }
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let u = x - xi, v = y - yi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const at = (a, b) => lattice[((b & 255) << 8) | (a & 255)];
  const top = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * u;
  const low = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * u;
  return top + (low - top) * v;
}
const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.1, y * 2.1) * .28 + noise(x * 4.3, y * 4.3) * .17;
function surface(size, fn) {            // fn returns [r, g, b, height 0..1]
  const make = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c; };
  const a = make(), b = make(), ga = a.getContext('2d'), gb = b.getContext('2d');
  const ia = ga.createImageData(size, size), ib = gb.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const p = fn(x / size, y / size), k = (y * size + x) * 4;
    ia.data[k] = p[0]; ia.data[k + 1] = p[1]; ia.data[k + 2] = p[2]; ia.data[k + 3] = 255;
    ib.data[k] = ib.data[k + 1] = ib.data[k + 2] = p[3] * 255; ib.data[k + 3] = 255;
  }
  ga.putImageData(ia, 0, 0); gb.putImageData(ib, 0, 0);
  const map = new THREE.CanvasTexture(a), bump = new THREE.CanvasTexture(b);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
  return { map, bump };
}

const cloth = surface(256, (u, v) => {
  const a = Math.sin(u * 256 * .785), b = Math.sin(v * 256 * .785), k = .5 + .25 * (a * Math.sign(b) + b * Math.sign(a)), m = 200 + k * 55;
  return [m, m, m, k];
});
cloth.map.repeat.set(6, 6); cloth.bump.repeat.set(6, 6);

/* ---------- small helpers ---------- */
const mat = (color, rough = 0.85, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
const phys = o => new THREE.MeshPhysicalMaterial(o);
const wood = (color, rough = .55, coat = .15) => new THREE.MeshStandardMaterial({ color, map: oakMap, normalMap: oakNor, roughnessMap: oakArm, roughness: rough + .3 - coat * .3 });
const fabric = color => new THREE.MeshStandardMaterial({ color, map: cloth.map, bumpMap: cloth.bump, bumpScale: 1.6, roughness: .95 });
const glass = phys({ color: '#fff', transparent: true, opacity: .03, roughness: .05, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: .5, depthWrite: false });
const M = {
  wood: wood('#e8cfae'), woodDark: wood('#5b3a28', .5, .3), woodPale: wood('#f0dcc0'),
  white: mat('#ece7df', .6), ink: phys({ color: '#17161a', roughness: .42, clearcoat: .3, clearcoatRoughness: .35 }), metal: mat('#b9bcc2', .32, .9),
  leaf: mat('#5d7a4a', .8), leafDark: mat('#43603a', .85), orange: mat('#b5532a', .6), yellow: mat('#c79a45', .5), red: mat('#8e2a2a', .75),
  glaze: phys({ color: '#24504e', roughness: .25, clearcoat: 1, clearcoatRoughness: .1 }), teal: fabric('#2d5d5b')
};
function mesh(geo, material, x = 0, y = 0, z = 0, parent = room) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
const box = (w, h, d, material, x, y, z, parent) => mesh(new THREE.BoxGeometry(w, h, d), material, x, y, z, parent);
const soft = (w, h, d, r, material, x, y, z, parent) => mesh(new RoundedBoxGeometry(w, h, d, 4, r), material, x, y, z, parent);
const cyl = (a, b, h, material, x, y, z, parent, seg = 28) => mesh(new THREE.CylinderGeometry(a, b, h, seg), material, x, y, z, parent);
const ball = (r, material, x, y, z, parent) => mesh(new THREE.SphereGeometry(r, 28, 20), material, x, y, z, parent);

const props = [];                       // things that pop in, one after another
function prop(x, y, z, hot) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (hot) g.userData.hot = hot;
  room.add(g);
  props.push(g);
  return g;
}
function drawn(w, h, paint) {           // texture drawn on a 2D canvas
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function photo(name) {
  const t = loader.load(DIR + name + '.jpg');
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const flat = map => new THREE.MeshStandardMaterial({ map, roughness: 0.9 });


/* a scanned piece of furniture, at real size times 2.05 */
const gltf = new GLTFLoader(manager), pieces = {};
function scan(name, parent, { x = 0, y = 0, z = 0, turn = 0, s = 2.05 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = turn;
  Array.isArray(s) ? g.scale.set(...s) : g.scale.setScalar(s);
  parent.add(g);
  pieces[name] ||= new Promise((ok, no) => gltf.load(DIR + 'models/' + name + '/' + name + '.gltf', o => {
    o.scene.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; if (m.material.map) m.material.map.anisotropy = 8; } });
    ok(o.scene);
  }, undefined, no));
  pieces[name].then(o => g.add(o.clone())).catch(() => {});
  return g;
}

/* ---------- the room ---------- */
const plasterNor = surfaceMap('painted_plaster_wall_nor_gl', false, 4, 2), plasterArm = surfaceMap('painted_plaster_wall_arm', false, 4, 2);
const wallMat = new THREE.MeshStandardMaterial({ color: '#e9dfd0', roughness: 1, normalMap: plasterNor, roughnessMap: plasterArm, normalScale: new THREE.Vector2(.45, .45) });
const floorMat = new THREE.MeshStandardMaterial({ map: surfaceMap('herringbone_parquet_Diffuse', true, 12, 6), normalMap: surfaceMap('herringbone_parquet_nor_gl', false, 12, 6), roughnessMap: surfaceMap('herringbone_parquet_arm', false, 12, 6), roughness: .8 });
const floor = mesh(new THREE.PlaneGeometry(36, 18), floorMat, 14, 0, 5); floor.rotation.x = -Math.PI / 2; floor.castShadow = false;
const ceiling = mesh(new THREE.PlaneGeometry(36, 18), mat('#f1ece4', .95), 14, 5.4, 5); ceiling.rotation.x = Math.PI / 2; ceiling.castShadow = false;
const wall = (w, h, x, y, z, side) => {
  const g = new THREE.BoxGeometry(side ? .24 : w, h, side ? w : .24), uv = g.attributes.uv, p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ((Math.abs(n.getX(i)) > .5 ? p.getZ(i) + z : p.getX(i) + x) + 4) / 18, (p.getY(i) + y) / 9);
  return mesh(g, wallMat, x, y, z);
};
wall(36.4, 5.6, 14, 2.7, -4.12);
/* window opening: z -3.5 to -.9, y 1.5 to 4.4 */
wall(.8, 5.6, -4.12, 2.7, -3.9, true); wall(15, 5.6, -4.12, 2.7, 6.6, true);
wall(2.6, 1.5, -4.12, .75, -2.2, true); wall(2.6, 1.2, -4.12, 5, -2.2, true);
box(36, .22, .05, M.white, 14, .11, -3.98); box(.05, .22, 18, M.white, -3.98, .11, 5);

/* outside, out of focus as a camera would see it */
const outside = drawn(512, 512, (g, w, h) => {
  const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#cfe4f2'); s.addColorStop(.55, '#f6f3e6'); s.addColorStop(1, '#a9bd8e');
  g.fillStyle = s; g.fillRect(0, 0, w, h); g.filter = 'blur(16px)';
  for (let i = 0; i < 90; i++) { const y = 300 + lattice[i + 40] * 230; g.fillStyle = ['#6f8f5a', '#8fae70', '#557548', '#c3cf9a'][i % 4]; g.globalAlpha = .55; g.beginPath(); g.arc(lattice[i] * w, y, 18 + lattice[i + 200] * 46, 0, 7); g.fill(); }
});
const view = new THREE.Mesh(new THREE.PlaneGeometry(9, 7), new THREE.MeshBasicMaterial({ map: outside }));
view.position.set(-6.5, 2.6, -2.2); view.rotation.y = Math.PI / 2; room.add(view);
const frameMat = mat('#f3efe8', .5);
for (const [d, h, y, z] of [[2.8, .1, 4.4, -2.2], [.1, 2.9, 2.95, -3.5], [.1, 2.9, 2.95, -.9], [.06, 2.9, 2.95, -2.2], [2.6, .05, 3.5, -2.2]]) box(.16, h, d, frameMat, -4.08, y, z);
box(.42, .07, 2.9, frameMat, -3.95, 1.5, -2.2);
/* linen curtains */
const linen = new THREE.MeshStandardMaterial({ color: '#efe6d8', map: cloth.map, roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: .93 });
for (const [z, w] of [[-3.62, .55], [-.72, .6]]) {
  const g = new THREE.PlaneGeometry(w, 4.3, 60, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) / w * 34) * .055 + Math.sin(p.getX(i) / w * 13) * .03);
  g.computeVertexNormals();
  const c = mesh(g, linen, -3.8, 2.55, z); c.rotation.y = Math.PI / 2;
}
const rod = cyl(.022, .022, 3.9, M.woodDark, -3.8, 4.74, -2.2); rod.rotation.x = Math.PI / 2;

/* woven rug: triangle "pucuk rebung" (bamboo shoot) pattern */
const weave = drawn(1024, 768, (g, w, h) => {
  g.fillStyle = '#6f2028'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#d8c09a'; g.lineWidth = 10; g.strokeRect(36, 36, w - 72, h - 72);
  const tri = (x, y, s, up, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s, y); g.lineTo(x + s / 2, y + (up ? -s : s)); g.fill(); };
  for (let i = 0; i < 9; i++) {
    const x = 62 + i * 100;
    tri(x, 176, 100, true, '#241722'); tri(x + 22, 170, 56, true, '#b9752f');
    tri(x, h - 176, 100, false, '#241722'); tri(x + 22, h - 170, 56, false, '#b9752f');
  }
  for (let r = 0; r < 4; r++) for (let i = 0; i < 11; i++) {
    const x = 62 + i * 90, y = 240 + r * 96;
    g.fillStyle = (i + r) % 2 ? '#d8c09a' : '#8f3a30';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 38, y - 40); g.lineTo(x + 76, y); g.lineTo(x + 38, y + 40); g.fill();
    g.fillStyle = '#241722';
    g.beginPath(); g.moveTo(x + 22, y); g.lineTo(x + 38, y - 17); g.lineTo(x + 54, y); g.lineTo(x + 38, y + 17); g.fill();
  }
});

const rug = mesh(new THREE.BoxGeometry(4.4, .035, 3.2), [M.red, M.red, new THREE.MeshStandardMaterial({ map: weave, roughness: 1, bumpMap: cloth.bump, bumpScale: 2.4 }), M.red, M.red, M.red], -.5, .02, .5);
rug.rotation.y = .06;

/* ---------- desk ---------- */
const desk = prop(1.2, 0, -3.15);
scan('wooden_table_02', desk, { s: [3.3, 1.915, 2.25] });
const pc = prop(1.2, 1.53, -3.3, 'software');
soft(2.3, 1.4, 0.09, 0.04, M.ink, 0, 0.98, -0.2, pc);
cyl(0.06, 0.06, 0.4, M.metal, 0, 0.2, -0.24, pc);
soft(0.8, 0.04, 0.45, 0.02, M.metal, 0, 0.02, -0.2, pc);
const screenMap = photo('masjid');
const screenMat = new THREE.MeshStandardMaterial({ map: screenMap, emissiveMap: screenMap, emissive: '#ffffff', emissiveIntensity: .75, roughness: .4 });
const screen = mesh(new THREE.PlaneGeometry(2.14, 1.26), screenMat, 0, 0.98, -0.15, pc);
screen.castShadow = false;
/* the same page as wireframe, code and finished design */
const wire = drawn(1024, 604, (g, w, h) => {
  g.fillStyle = '#eef4fb'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3b6ea8'; g.lineWidth = 4;
  const b = (x, y, a, c, d) => { g.strokeRect(x, y, a, c); if (d) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + a, y + c); g.moveTo(x + a, y); g.lineTo(x, y + c); g.stroke(); } };
  b(20, 16, 984, 46); b(30, 24, 30, 30, 1); for (let i = 0; i < 5; i++) b(480 + i * 92, 28, 70, 22);
  b(270, 84, 480, 64); b(72, 200, 610, 44); b(72, 258, 320, 18); b(720, 188, 232, 88, 1); b(410, 346, 204, 26);
  for (let i = 0; i < 5; i++) { b(110 + i * 163, 394, 150, 120); b(150 + i * 163, 412, 70, 28, 1); b(140 + i * 163, 462, 90, 14); }
  b(370, 550, 280, 34);
});
const code = drawn(1024, 604, (g, w, h) => {
  g.fillStyle = '#171d2b'; g.fillRect(0, 0, w, h); g.fillStyle = '#212a3d'; g.fillRect(0, 0, w, 44);
  ['#ff6b5e', '#ffc93c', '#4fc37a'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(30 + i * 28, 22, 8, 0, 7); g.fill(); });
  g.font = '600 25px Consolas, Menlo, monospace';
  [['<header class="top">', 0, 1], ['<nav>Reservations  Events  Donations</nav>', 1, 2], ['</header>', 0, 1], ['', 0, 0], ['<main lang="ms">', 0, 1], ['<h1>Welcome to Masjid Al-Hakim</h1>', 1, 2], ['<section id="prayer-times">', 1, 1], ['<PrayerCard name="Subuh" />', 2, 3], ['<PrayerCard name="Zohor" />', 2, 3], ['<PrayerCard name="Asar" />', 2, 3], ['<PrayerCard name="Maghrib" />', 2, 3], ['<PrayerCard name="Isyak" />', 2, 3], ['</section>', 1, 1], ['</main>', 0, 1]].forEach(([t, d, c], i) => {
    g.fillStyle = '#5c6a86'; g.fillText(String(i + 1).padStart(2), 24, 88 + i * 37);
    g.fillStyle = ['#fff', '#7fdcd2', '#ffd9a0', '#c3b0ff'][c]; g.fillText(t, 84 + d * 40, 88 + i * 37);
  });
});
const layers = [wire, code, screenMap].map((map, n) => {
  const l = mesh(new THREE.PlaneGeometry(2.14, 1.26), new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#fff', emissiveIntensity: .5, roughness: .25, transparent: n < 2, side: THREE.DoubleSide }), 0, .98, -.145, pc);
  l.renderOrder = n; return l;
});
soft(1.25, 0.05, 0.42, 0.02, M.metal, 0, 0.03, 0.4, pc);
for (let r = 0; r < 3; r++) for (let i = 0; i < 11; i++) box(0.085, 0.03, 0.085, M.white, -0.52 + i * 0.104, 0.065, 0.29 + r * 0.108, pc);
soft(0.16, 0.06, 0.25, 0.03, M.white, 0.88, 0.03, 0.42, pc);

const mug = prop(2.55, 1.53, -2.7);
cyl(0.13, 0.11, 0.27, M.glaze, 0, 0.14, 0, mug);
cyl(0.11, 0.11, 0.01, M.woodDark, 0, 0.275, 0, mug);
const handle = mesh(new THREE.TorusGeometry(0.075, 0.022, 10, 20), M.glaze, -0.14, 0.14, 0, mug);
handle.castShadow = false;

scan('modern_arm_chair_01', prop(1.55, 0, -1.5), { turn: Math.PI - .35 });
const lamp = prop(-.25, 1.52, -3.45, 'lamp');
scan('desk_lamp_arm_01', lamp, { y: .163, turn: 1.1, s: 1.75 });
const ghost = new THREE.MeshBasicMaterial({ visible: false });
box(1.0, 1.7, .9, ghost, 0, .8, 0, lamp);

/* ---------- framed awards ---------- */
const awards = prop(1.45, 3.75, -3.95, 'awards');
const frames = [['sic-2023', -1.66, 0, 1.12, .84], ['tribune-youth', 0, 0, 1.24, .67], ['sic-2024', 1.66, 0, 1.12, .83]].map(([n, x, y, w, h]) => {
  const f = new THREE.Group(); f.position.set(x, y, 0); awards.add(f);
  box(w + .16, h + .16, .07, M.woodDark, 0, 0, 0, f);
  box(w + .08, h + .08, .02, M.white, 0, 0, .035, f);
  mesh(new THREE.PlaneGeometry(w, h), flat(photo(n)), 0, 0, .05, f).castShadow = false;
  mesh(new THREE.PlaneGeometry(w + .08, h + .08), glass, 0, 0, .06, f).castShadow = false;
  return f;
});
const medals = [];
for (const x of [-.85, .85]) {
  const g = new THREE.Group();
  g.position.set(x, .42, .04);
  awards.add(g);
  for (const s of [-1, 1]) { const r = box(.07, .5, .015, s < 0 ? M.red : M.white, s * .06, -.24, 0, g); r.rotation.z = s * .24; }
  const disc = cyl(.15, .15, .035, mat('#eef0f4', .3, .5), 0, -.58, .02, g, 40);
  disc.rotation.x = Math.PI / 2;
  mesh(new THREE.TorusGeometry(.115, .012, 8, 36), mat('#c3c8d1', .35, .5), 0, -.58, .04, g);
  medals.push(g);
}

/* ---------- posters ---------- */
const sheets = [];
const posters = prop(-2.55, 3.4, -3.96, 'design');
[['poster-gawai', -.52, .16, 1.05, 1.1], ['poster-secure', .55, .05, .86, 1.13]].forEach(([n, x, y, w, h], i) => {
  const p = new THREE.Group();
  p.position.set(x, y, 0); p.userData.tilt = i ? -.035 : .025; sheets.push(p);
  posters.add(p);
  box(w + .06, h + .06, .02, M.white, 0, 0, 0, p);
  mesh(new THREE.PlaneGeometry(w, h), flat(photo(n)), 0, 0, .015, p).castShadow = false;
  ball(.035, M.orange, 0, h / 2 - .02, .03, p);
});


/* ---------- cabinet, plants, chair ---------- */
scan('modern_wooden_cabinet', prop(-2.35, 0, -3.42), { s: [1.24, 1.6, 1.55] });
scan('book_encyclopedia_set_01', prop(-2.1, 1.09, -3.45), { s: 1.9 });
scan('ceramic_vase_01', prop(-1.12, 1.09, -3.4), { s: 1.75 });
scan('potted_plant_01', prop(-3.2, 0, -.45), { s: 1.95, turn: 1 });
const lounge = prop(-2.55, 0, 3.55); scan('mid_century_lounge_chair', lounge, { turn: 1.95 });
scan('ceramic_vase_01', prop(-3.7, 0, 2.3), { s: [2.4, 1.9, 2.4] });
scan('potted_plant_02', prop(2.9, 1.53, -3.45), { s: 1.15 });
scan('throw_pillows_01', prop(-3.68, 0, .98), { s: 2.05, turn: Math.PI / 2 });

/* carved hornbill, the kenyalang of Sarawak */
const carved = wood('#2b211e', .5, .3);
const bird = prop(-3.25, 1.09, -3.35);
box(.62, .1, .5, M.woodDark, 0, .05, 0, bird); cyl(.03, .03, .2, M.metal, 0, .2, 0, bird);
const bBody = new THREE.Group(); bBody.position.y = .32; bBody.rotation.y = 1.25; bBody.scale.setScalar(.92); bird.add(bBody);
const torso = ball(.24, carved, 0, .28, 0, bBody); torso.scale.set(.74, 1.3, .82); torso.rotation.x = .22;
const belly = ball(.17, M.white, 0, .06, -.02, bBody); belly.scale.set(.8, .8, .95);
const neck = cyl(.085, .15, .3, carved, 0, .58, .1, bBody, 20); neck.rotation.x = .2;
for (const s of [-1, 1]) {
  const wing = ball(.19, wood('#3a2a24'), s * .135, .26, -.07, bBody); wing.scale.set(.34, 1.45, .8); wing.rotation.x = .38;
  cyl(.018, .018, .13, M.yellow, s * .07, .0, .04, bBody, 8);
}
const tail = new THREE.Group(); tail.position.set(0, .06, -.16); tail.rotation.x = .42; bBody.add(tail);
soft(.17, .72, .035, .015, M.white, 0, -.3, 0, tail); soft(.18, .13, .04, .015, carved, 0, -.46, 0, tail);
const head = new THREE.Group(); head.position.set(0, .78, .15); bBody.add(head);
ball(.125, carved, 0, 0, 0, head);
for (const s of [-1, 1]) { ball(.026, M.white, s * .098, .03, .055, head); ball(.016, carved, s * .116, .031, .062, head); }
/* long curved bill, with the upturned casque on top */
const curveTube = (pts, r, m) => {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(c, 22, r, 12), pos = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i <= 22; i++) {
    const centre = c.getPointAt(i / 22), k = 1 - .85 * Math.pow(i / 22, 1.4);
    for (let j = 0; j <= 12; j++) { const n = i * 13 + j; v.fromBufferAttribute(pos, n).sub(centre).multiplyScalar(k).add(centre); pos.setXYZ(n, v.x, v.y, v.z); }
  }
  g.computeVertexNormals();
  return mesh(g, m, 0, 0, 0, head);
};
const bill = wood('#ead7b0');
curveTube([[0, -.03, .06], [0, .01, .28], [0, -.03, .5], [0, -.15, .7]], .07, bill);
curveTube([[0, .07, .0], [0, .14, .16], [0, .17, .32], [0, .3, .42]], .068, wood('#a8452a'));


/* ---------- whiteboard ---------- */
const boardCanvas = document.createElement('canvas'); boardCanvas.width = 1024; boardCanvas.height = 640;
const boardMap = new THREE.CanvasTexture(boardCanvas); boardMap.colorSpace = THREE.SRGBColorSpace; boardMap.anisotropy = 8;
/* k runs from an empty board (0) to the finished lesson (1) */
function drawBoard(k) {
  const g = boardCanvas.getContext('2d'), part = (a, b) => Math.min(1, Math.max(0, (k - a) / (b - a)));
  const f = (s, b = 700) => { g.font = `${b} ${s}px "Schibsted Grotesk", sans-serif`; };
  const write = (t, x, y, q) => g.fillText(t.slice(0, Math.round(t.length * q)), x, y);
  const pen = (len, q) => g.setLineDash([len * q, len * 2]);
  g.fillStyle = '#fbfbf9'; g.fillRect(0, 0, 1024, 640); g.lineCap = 'round'; g.lineWidth = 7;
  g.textAlign = 'left'; g.fillStyle = '#1b2a6b'; f(56, 800); write('How a computer works', 60, 100, part(0, .25));
  if (k > .22) { g.strokeStyle = '#d5452f'; pen(545, part(.22, .32)); g.beginPath(); g.moveTo(62, 124); g.quadraticCurveTo(300, 112, 600, 126); g.stroke(); }
  [['Input', 170], ['Process', 512], ['Output', 854]].forEach(([t, x], i) => {
    const s = .3 + i * .16, q = part(s, s + .12); if (!q) return;
    g.strokeStyle = ['#0f7a72', '#d5452f', '#1b2a6b'][i]; pen(740, q); g.beginPath(); g.roundRect(x - 125, 210, 250, 130, 26); g.stroke();
    g.fillStyle = '#241722'; f(46); g.textAlign = 'center'; g.setLineDash([]); if (q > .6) g.fillText(t, x, 290);
    if (i < 2 && k > s + .13) { const a = x + 142; g.strokeStyle = '#241722'; g.beginPath(); g.moveTo(a, 275); g.lineTo(a + 56, 275); g.moveTo(a + 38, 257); g.lineTo(a + 58, 275); g.lineTo(a + 38, 293); g.stroke(); }
  });
  if (k > .78) { g.strokeStyle = '#241722'; pen(540, part(.78, .86)); g.beginPath(); g.roundRect(412, 420, 200, 86, 20); g.stroke(); g.fillStyle = '#241722'; f(38); g.textAlign = 'center'; g.fillText('Memory', 512, 476); g.setLineDash([12, 14]); g.beginPath(); g.moveTo(512, 350); g.lineTo(512, 412); g.stroke(); }
  g.setLineDash([]); g.textAlign = 'left'; f(34, 600); g.fillStyle = '#0f7a72'; write('Next week: Digital Literacy', 60, 580, part(.88, 1));
  boardMap.needsUpdate = true;
}
drawBoard(1);
const board = prop(-3.96, 2.85, 1.35, 'teaching');
board.rotation.y = Math.PI / 2;
soft(3.1, 2.0, .08, .03, M.metal, 0, 0, 0, board);
const boardFace = mesh(new THREE.PlaneGeometry(2.94, 1.84), phys({ map: boardMap, roughness: .3, clearcoat: .7, clearcoatRoughness: .15 }), 0, 0, .046, board);
boardFace.castShadow = false;
soft(2.2, .05, .16, .02, M.metal, 0, -1.02, .1, board);
[['#d5452f', -.6], ['#1b2a6b', -.2], ['#0f7a72', .2]].forEach(([c, x]) => { const p = cyl(.028, .028, .3, mat(c), x, -.97, .12, board, 12); p.rotation.z = Math.PI / 2; });
document.fonts?.load('800 40px "Schibsted Grotesk"').then(() => { boardK = -1; }).catch(() => {});


/* ---------- table with the longhouse model ---------- */
const table = prop(2.95, 0, .6);                  // stands by the desk, and by the interior design pictures during that part of the walk
scan('round_wooden_table_01', table, { s: [1.75, 1.245, 1.75] });
const model = prop(2.95, 1.25, .6, 'interiors');
const turn = new THREE.Group(); model.add(turn);
turn.rotation.y = .35;
cyl(1.08, 1.08, .05, M.woodPale, 0, .025, 0, turn, 56);
for (let i = 0; i < 6; i++) for (const z of [-.3, .1, .42]) cyl(.022, .022, .34, M.woodDark, -.75 + i * .3, .2, z, turn, 8);
box(1.7, .05, .92, M.woodPale, 0, .38, .05, turn);
const inner = mat('#efe9df', .8);
box(1.62, .42, .03, inner, 0, .61, -.36, turn);
for (const x of [-.8, .8]) box(.03, .42, .56, inner, x, .61, -.09, turn);
for (const x of [-.27, .27]) box(.03, .42, .56, inner, x, .61, -.09, turn);
for (const [x, w] of [[-.7, .18], [-.36, .16], [-.17, .18], [.17, .18], [.36, .16], [.7, .18]]) box(w, .42, .03, inner, x, .61, .19, turn);
/* little furniture, visible when the roof lifts */
box(.3, .08, .22, M.white, -.55, .45, -.18, turn); box(.3, .04, .13, M.teal, -.55, .5, -.13, turn);
box(.3, .1, .12, M.orange, 0, .46, -.26, turn); box(.3, .13, .04, M.orange, 0, .53, -.33, turn); cyl(.07, .07, .05, M.woodDark, 0, .47, -.05, turn);
box(.36, .16, .1, M.white, .53, .49, -.29, turn); cyl(.08, .08, .1, M.red, .53, .46, -.03, turn);
for (let i = 0; i < 6; i++) cyl(.015, .015, .42, M.woodDark, -.8 + i * .32, .6, .47, turn, 8);
box(1.68, .025, .02, M.woodDark, 0, .52, .48, turn);
const steps = new THREE.Group(); steps.position.set(0, .2, .68); steps.rotation.x = -.85; turn.add(steps);
for (const x of [-.1, .1]) box(.02, .5, .02, M.woodDark, x, 0, 0, steps);
for (let i = 0; i < 5; i++) box(.2, .018, .035, M.woodDark, 0, -.2 + i * .1, 0, steps);
const inside = new THREE.PointLight('#ffcf94', 0, 3, 1.6); inside.position.set(0, 1.0, .05); turn.add(inside);
const roof = new THREE.Group(); roof.position.y = .82; turn.add(roof);
const gable = new THREE.Shape(); gable.moveTo(-.62, 0); gable.lineTo(0, .46); gable.lineTo(.62, 0); gable.lineTo(.55, -.02); gable.lineTo(0, .39); gable.lineTo(-.55, -.02);
const roofGeo = new THREE.ExtrudeGeometry(gable, { depth: 1.9, bevelEnabled: false }); roofGeo.translate(0, 0, -.95); roofGeo.rotateY(Math.PI / 2);
mesh(roofGeo, wood('#6a4632'), 0, 0, .05, roof);
for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const r = box(.02, .02, .74, M.woodDark, -.88 + i * .22, .225, .05 + s * .31, roof); r.rotation.x = s * .636; }
for (const x of [-.95, .95]) for (const s of [-1, 1]) { const horn = box(.03, .26, .035, M.yellow, x, .52, .05 + s * .07, roof); horn.rotation.x = s * .55; }
for (const [x, z, s] of [[-.85, -.6, 1], [.8, -.62, 1.2], [.92, .35, .8]]) { cyl(.02, .025, .16, M.woodDark, x, .12, z, turn, 8); const c = ball(.12 * s, M.leafDark, x, .25, z, turn); c.scale.y = 1.2; }


/* ---------- further along the wall: career, recognition, skills ---------- */
const pops = {};                        // things that step forward when pointed at: name -> { g, z, k }
const poppable = (name, g, by) => { g.userData.hot = name; pops[name] = { g, z: g.position.z, by, k: 0 }; return g; };
const brass = mat('#c39a55', .3, .85), gold = mat('#d9a83f', .28, .9), silver = mat('#dfe3e8', .3, .75);
const shade = mat('#fff1d6', .6); shade.emissive.set('#ffd9a0');
const pictureLight = (w, y, parent) => {
  const arm = cyl(.012, .012, .2, brass, 0, y, .12, parent, 8); arm.rotation.x = Math.PI / 2 - .3;
  const bar = cyl(.035, .035, w, brass, 0, y + .02, .24, parent, 16); bar.rotation.z = Math.PI / 2;
  const tube = cyl(.022, .022, w * .94, shade, 0, y - .012, .235, parent, 12); tube.rotation.z = Math.PI / 2; tube.castShadow = false;
};
/* illustrations for the two office jobs: the kind of work, with no real company data */
const dashboardArt = drawn(1000, 716, (g, w, h) => {
  g.fillStyle = '#f3f5f7'; g.fillRect(0, 0, w, h); g.fillStyle = '#17343f'; g.fillRect(0, 0, w, 92);
  g.fillStyle = '#fff'; g.font = '700 40px "Schibsted Grotesk", sans-serif'; g.fillText('Project Overview', 36, 60);
  const card = (x, y, a, b) => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x, y, a, b, 14); g.fill(); };
  ['#1c7c74', '#d99a34', '#b5532a', '#17343f'].forEach((c, i) => { const x = 30 + i * 238; card(x, 118, 222, 108); g.fillStyle = c; g.fillRect(x + 20, 142, 74, 14); g.globalAlpha = .25; g.fillRect(x + 20, 184, 180, 14); g.globalAlpha = 1; g.fillRect(x + 20, 184, [140, 96, 60, 164][i], 14); });
  card(30, 250, 560, 436); card(614, 250, 356, 210); card(614, 480, 356, 206);
  [.42, .6, .5, .78, .66, .9, .84].forEach((v, i) => { g.fillStyle = i % 2 ? '#1c7c74' : '#8fc3bd'; g.beginPath(); g.roundRect(72 + i * 72, 640 - v * 330, 46, v * 330, 6); g.fill(); });
  let a = -1.57; [['#1c7c74', .5], ['#d99a34', .3], ['#b5532a', .2]].forEach(([c, v]) => { g.strokeStyle = c; g.lineWidth = 34; g.beginPath(); g.arc(790, 355, 62, a, a += v * 6.283); g.stroke(); });
  g.strokeStyle = '#1c7c74'; g.lineWidth = 8; g.lineJoin = 'round'; g.beginPath(); [.2, .35, .3, .55, .5, .8].forEach((v, i) => g.lineTo(650 + i * 56, 660 - v * 150)); g.stroke();
});
const interfaceArt = drawn(1000, 716, (g, w, h) => {
  g.fillStyle = '#e9e1f0'; g.fillRect(0, 0, w, h);
  const phoneAt = (x, y, line) => {
    g.fillStyle = line ? '#fff' : '#2b2338'; g.beginPath(); g.roundRect(x, y, 270, 540, 38); g.fill(); g.strokeStyle = '#2b2338'; g.lineWidth = 6; g.stroke();
    if (!line) { g.fillStyle = '#fbf8f3'; g.beginPath(); g.roundRect(x + 14, y + 14, 242, 512, 28); g.fill(); }
    const b = (a, c, d, e, col, r = 12) => { g.beginPath(); g.roundRect(x + a, y + c, d, e, r); if (line) { g.setLineDash([10, 8]); g.lineWidth = 4; g.strokeStyle = '#6f5b8f'; g.stroke(); g.setLineDash([]); } else { g.fillStyle = col; g.fill(); } };
    b(34, 44, 130, 22, '#2b2338', 6); b(196, 38, 38, 38, '#e0843f', 19); b(34, 96, 202, 140, '#6f5b8f'); b(34, 256, 94, 94, '#f0c56b'); b(142, 256, 94, 94, '#7fb8ad'); b(34, 374, 202, 18, '#cfc5da', 6); b(34, 404, 150, 18, '#cfc5da', 6); b(34, 448, 202, 50, '#e0843f', 25);
  };
  phoneAt(150, 88, true); phoneAt(580, 88, false);
  g.strokeStyle = '#2b2338'; g.lineWidth = 8; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(455, 358); g.lineTo(540, 358); g.moveTo(516, 334); g.lineTo(542, 358); g.lineTo(516, 382); g.stroke();
});
const plaque = (a, b) => drawn(512, 144, (g, w, h) => {
  g.fillStyle = '#d2ad69'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a6a33'; g.lineWidth = 5; g.strokeRect(9, 9, w - 18, h - 18);
  g.fillStyle = '#2a1d0c'; g.textAlign = 'center'; g.font = '800 46px "Schibsted Grotesk", sans-serif'; g.fillText(a, w / 2, 64); g.font = '600 34px "Schibsted Grotesk", sans-serif'; g.fillText(b, w / 2, 112);
});
const CAREER = [
  ['degree', 5.5, null, '2021 – 2025', 'i-CATS University'],
  ['energy', 7.0, dashboardArt, 'Jan – May 2025', 'Sarawak Energy'],
  ['satok', 8.5, interfaceArt, '2025 – 2026', 'Satok Digital Bridge'],
  ['lecturer', 10.0, boardMap, '2026 – now', 'i-CATS University']
];
const thread = cyl(.014, .014, 5.6, brass, 7.75, 2.1, -3.95, room, 8); thread.rotation.z = Math.PI / 2;
for (const [name, x, art, a, b] of CAREER) {
  const g = prop(x, 3.05, -3.95), f = new THREE.Group(); g.add(f);
  box(1.26, .94, .07, M.woodDark, 0, 0, 0, f); box(1.16, .84, .02, M.white, 0, 0, .035, f);
  mesh(new THREE.PlaneGeometry(1.06, .75), flat(art || photo('deans-list')), 0, 0, .05, f).castShadow = false;
  mesh(new THREE.PlaneGeometry(1.16, .84), glass, 0, 0, .06, f).castShadow = false;
  poppable(name, f, .22);
  pictureLight(.6, .6, g);
  const p = mesh(new THREE.BoxGeometry(.8, .225, .02), new THREE.MeshStandardMaterial({ map: plaque(a, b), roughness: .45, metalness: .25 }), 0, -.67, .03, g); p.castShadow = false;
  const pin = ball(.045, gold, 0, -.95, .03, g); pin.castShadow = false;
}
scan('modern_wooden_cabinet', prop(7.75, 0, -3.42), { s: [1.5, 1.6, 1.55] });
scan('ceramic_vase_01', prop(6.5, 1.09, -3.4), { s: 1.5 });
scan('potted_plant_02', prop(9.0, 1.09, -3.42), { s: 1.0, turn: 2 });

/* interior design: two of the renders, behind the longhouse table */
const IX = 13.2;
[['longhouse', -1.32], ['library', 1.32]].forEach(([n, x]) => {
  const g = prop(IX + x, 3.35, -3.95), f = new THREE.Group(); g.add(f);
  box(2.2, 1.32, .07, M.woodDark, 0, 0, 0, f); box(2.1, 1.22, .02, M.white, 0, 0, .035, f);
  mesh(new THREE.PlaneGeometry(1.92, 1.08), flat(photo('int-' + n)), 0, 0, .05, f).castShadow = false;
  mesh(new THREE.PlaneGeometry(2.1, 1.22), glass, 0, 0, .06, f).castShadow = false;
  poppable('int-' + n, f, .22); pictureLight(1, .8, g);
});

/* recognition: two shelves with the medals, the trophy and the newspaper features */
const RX = 17.6;
for (const y of [1.75, 3.15]) { soft(3.9, .09, .62, .02, M.wood, RX, y, -3.7); for (const s of [-1, 1]) box(.05, .2, .42, brass, RX + s * 1.6, y - .13, -3.79); }
[['tribune-science', -.92, 1.42, .78], ['tribune-youth', .92, 1.42, .763]].forEach(([n, x, w, h]) => {
  const g = prop(RX + x, 3.2, -3.66), f = new THREE.Group(); g.add(f);
  const lean = new THREE.Group(); lean.position.y = h / 2 + .07; lean.rotation.x = -.13; f.add(lean);
  box(w + .14, h + .14, .05, M.woodDark, 0, 0, 0, lean); mesh(new THREE.PlaneGeometry(w, h), flat(photo(n)), 0, 0, .03, lean).castShadow = false;
  mesh(new THREE.PlaneGeometry(w, h), glass, 0, 0, .036, lean).castShadow = false;
  poppable(n, f, .22);
});
const stands = [];
[['medal-2023', -1.25, '2023'], ['medal-2024', 1.25, '2024']].forEach(([n, x, year]) => {
  const g = prop(RX + x, 1.795, -3.62), f = new THREE.Group(); g.add(f);
  soft(.62, .07, .3, .02, M.woodDark, 0, .035, 0, f); soft(.6, 1.04, .05, .02, M.teal, 0, .58, -.07, f);
  const m = new THREE.Group(); m.position.set(0, 1.0, -.02); f.add(m);
  for (const s of [-1, 1]) { const r = box(.08, .42, .012, s < 0 ? M.red : M.white, s * .055, -.2, s * .004, m); r.rotation.z = s * .25; }
  const d = cyl(.17, .17, .035, silver, 0, -.55, .02, m, 48); d.rotation.x = Math.PI / 2;
  mesh(new THREE.TorusGeometry(.15, .014, 10, 48), silver, 0, -.55, .04, m);
  const face = drawn(128, 128, c => { c.fillStyle = '#c9ced5'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#4b525c'; c.textAlign = 'center'; c.font = '800 40px "Schibsted Grotesk", sans-serif'; c.fillText(year, 64, 78); });
  mesh(new THREE.CircleGeometry(.128, 40), new THREE.MeshStandardMaterial({ map: face, roughness: .35, metalness: .55 }), 0, -.55, .0385, m).castShadow = false;
  stands.push(m); poppable(n, f, .28);
});
/* the Outstanding Service Award: a star on a swoosh, after the real trophy */
const trophy = prop(RX, 1.795, -3.6), cup = new THREE.Group(); trophy.add(cup);
soft(.56, .2, .34, .015, M.ink, 0, .1, 0, cup); soft(.34, .13, .24, .01, M.ink, 0, .265, 0, cup);
const plate = drawn(512, 150, (g, w, h) => { g.fillStyle = '#d8ab45'; g.fillRect(0, 0, w, h); g.fillStyle = '#23180a'; g.textAlign = 'center'; g.font = '800 40px Georgia, serif'; g.fillText('Outstanding Service', w / 2, 60); g.font = '700 32px Georgia, serif'; g.fillText('Award · FCSE 2023', w / 2, 110); });
mesh(new THREE.PlaneGeometry(.5, .146), new THREE.MeshStandardMaterial({ map: plate, roughness: .4, metalness: .35 }), 0, .1, .172, cup).castShadow = false;
cyl(.05, .1, .09, gold, 0, .37, 0, cup); const knob = ball(.055, gold, 0, .43, 0, cup); knob.castShadow = false;
const solid = (shape, d, m, x, y, z) => { const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 2, curveSegments: 28 }); g.translate(0, 0, -d / 2); return mesh(g, m, x, y, z, cup); };
const swoosh = new THREE.Shape(); swoosh.moveTo(-.02, .42); swoosh.quadraticCurveTo(.34, .62, .2, 1.1); swoosh.lineTo(.1, 1.12); swoosh.quadraticCurveTo(.2, .72, -.07, .47);
solid(swoosh, .04, gold, 0, 0, -.01);
const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .1 : .25; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
const bigStar = solid(star, .04, gold, .0, 1.12, .02); bigStar.rotation.z = .2;
const coin = cyl(.15, .15, .05, gold, -.05, .7, .03, cup, 48); coin.rotation.x = Math.PI / 2; mesh(new THREE.TorusGeometry(.145, .02, 10, 48), M.ink, -.05, .7, .055, cup);
poppable('trophy', cup, .3);

/* skills: every book on the shelf is one of them */
const SX = 21.8, SW = 3.7, books = [];
for (const x of [-SW / 2, SW / 2]) box(.09, 4.1, .72, M.wood, SX + x, 2.05, -3.62);
box(SW, 4.0, .04, M.woodDark, SX, 2.05, -3.94);
for (const y of [.12, 1.42, 2.72, 4.06]) box(SW + .09, .09, .74, M.wood, SX, y, -3.62);
const SHELVES = [
  [2.765, ['Java', 'Python', 'PHP', 'JavaScript', 'TypeScript', 'HTML', 'CSS']],
  [1.465, ['Laravel', 'Next.js', 'Tailwind CSS', 'MySQL', 'Git', 'Power BI']],
  [.165, ['UI/UX', 'Figma', 'Canva', 'Coohom']]
];
const COVERS = [['#6f2028', '#f0d9ac'], ['#1f4a49', '#f0d9ac'], ['#c48f3a', '#2a1a12'], ['#26304f', '#f0d9ac'], ['#e6d8bf', '#5a2323'], ['#7d3f22', '#f5dfb4'], ['#4b3556', '#f0d9ac']];
SHELVES.forEach(([y, names], row) => {
  let x = SX - SW / 2 + .12;
  names.forEach((name, i) => {
    const w = .4 + ((i * 7 + row * 3) % 4) * .025, h = .98 + ((i * 5 + row) % 3) * .055, [cover, ink] = COVERS[(i + row * 3) % COVERS.length];
    const g = new THREE.Group(); g.position.set(x + w / 2, y, -3.66); room.add(g); x += w + .018;
    const spine = drawn(192, 512, (c, a, b) => {
      c.fillStyle = cover; c.fillRect(0, 0, a, b); c.fillStyle = ink;
      for (const q of [22, 34, b - 40, b - 28]) c.fillRect(0, q, a, 5);
      for (let n = 0; n < 4; n++) for (const q of [66, b - 66]) { const m = 24 + n * 48; c.beginPath(); c.moveTo(m - 16, q); c.lineTo(m, q - 14); c.lineTo(m + 16, q); c.lineTo(m, q + 14); c.fill(); }
      c.translate(a / 2, b / 2); c.rotate(Math.PI / 2); c.textAlign = 'center'; c.textBaseline = 'middle';
      let s = 88; do { c.font = `800 ${s}px "Schibsted Grotesk", sans-serif`; s -= 3; } while (c.measureText(name).width > 318); c.fillText(name, 0, 5);
    });
    const body = fabric(cover); soft(w, h, .5, .02, body, 0, h / 2, 0, g);
    mesh(new THREE.PlaneGeometry(w - .02, h - .02), new THREE.MeshStandardMaterial({ map: spine, bumpMap: cloth.bump, bumpScale: .8, roughness: .75 }), 0, h / 2, .2515, g).castShadow = false;
    poppable('skill-' + name, g, .26); books.push(g);
  });
});
scan('ceramic_vase_01', room, { x: SX + 1.45, y: 1.465, z: -3.6, s: 1.5 });
scan('potted_plant_02', room, { x: SX + .55, y: .165, z: -3.55, s: 1.0, turn: 1 });
scan('ceramic_vase_01', room, { x: SX + 1.35, y: .165, z: -3.6, s: [2, 1.6, 2] });

/* ---------- light ---------- */
const sun = new THREE.DirectionalLight('#fff', 3);
sun.castShadow = true; sun.shadow.mapSize.setScalar(phone ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 12, bottom: -7, near: .5, far: 60 });
box(.3, 20, 34, M.white, -4.6, 15.6, 4);                  // out of sight above the wall: keeps the sun coming only through the window
sun.shadow.bias = -.00025; sun.shadow.normalBias = .02; sun.shadow.radius = 3;
const key = new THREE.DirectionalLight('#fff', 1);       // soft daylight from the open side of the room
key.position.set(5, 8, 7); key.castShadow = true; key.shadow.mapSize.setScalar(1024);
Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: .5, far: 26 });
key.shadow.bias = -.001; key.shadow.normalBias = .04; key.shadow.radius = 9; key.shadow.blurSamples = 16;
const fill = new THREE.HemisphereLight('#ffffff', '#b99b7c', .6);
const bounce = new THREE.PointLight('#ffd3a0', 0, 7, 1.6); bounce.position.set(-.3, .7, -.4);
scene.add(sun, key, fill, bounce);
const hang = new THREE.SpotLight('#ffc083', 0, 9, .95, .75, 1.5);
hang.position.set(2.95, 3.5, .6); hang.target.position.set(2.95, 0, .6);
hang.castShadow = true; hang.shadow.mapSize.setScalar(1024); hang.shadow.bias = -.0008; hang.shadow.normalBias = .03; hang.shadow.radius = 5;
const glow = new THREE.PointLight('#ffb06a', 0, 9, 1.7); glow.position.set(-.1, 2.7, -2.9);
const corner = new THREE.PointLight('#ffae6b', 0, 9, 1.7); corner.position.set(-3, 2.6, 2.4);
room.add(hang, hang.target, glow, corner);

const motes = 90, mp = new Float32Array(motes * 3);
for (let i = 0; i < motes; i++) { mp[i * 3] = -3.6 + lattice[i] * 4.5; mp[i * 3 + 1] = .4 + lattice[i + 300] * 3.2; mp[i * 3 + 2] = -3 + lattice[i + 600] * 3.5; }
const moteGeo = new THREE.BufferGeometry(); moteGeo.setAttribute('position', new THREE.BufferAttribute(mp, 3));
const moteMat = new THREE.PointsMaterial({ color: '#ffe9c8', size: .014, transparent: true, opacity: .4, depthWrite: false });
const dust = new THREE.Points(moteGeo, moteMat); room.add(dust);

/* ---------- finishing ---------- */
let composer = null, ao = null, quality = phone ? 1 : 3;   // 3 = contact shadows, 2 = without them, 1 = fewer pixels, 0 = fewest
if (quality > 1) {
  composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 }));
  composer.addPass(new RenderPass(scene, camera));
  ao = new GTAOPass(scene, camera, 4, 4);
  ao.updateGtaoMaterial({ radius: .7, distanceExponent: 1.2, thickness: 1, scale: 1.25, samples: 8, distanceFallOff: 1 });
  const full = ao.setSize.bind(ao); ao.setSize = (w, h) => full(Math.ceil(w / 2), Math.ceil(h / 2));   // contact shadows at half size: much cheaper, looks the same
  composer.addPass(ao);
  composer.addPass(new OutputPass());
}

/* ---------- state ---------- */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, k) => a + (b - a) * k;
const smooth = k => { k = clamp(k); return k * k * (3 - 2 * k); };
const close = (v, i, w) => smooth(1 - Math.abs(v - i) / w);
/* a flight: after a click, or a big jump, the camera goes straight from where it is to the new stop.
   `from` is the picture we left, `fly` runs from 0 to 1, `fk` is the eased version */
let fly = 1, fk = 1, flyTime = 1.5, jumping = false;
const pose = () => ({ u: 0, t: new THREE.Vector3(), az: 0, pol: 0, r: 0, f: 40, sun: new THREE.Vector3(), c: new THREE.Color(), i: 0, k: 0, kc: new THREE.Color(), lamp: 0, time: 0, night: 0 });
const from = pose(), shot = pose();
const copyPose = (a, b) => { for (const n in b) typeof b[n] === 'number' ? a[n] = b[n] : a[n].copy(b[n]); };
const near = (v, i, w = .55) => fk < 1 ? mix(close(from.u + v - u, i, w), close(v, i, w), fk) : close(v, i, w);
function takeOff(to) {
  if (reduced || !started) return;
  const was = fk < .5 ? from.u : u;
  copyPose(from, shot); from.u = was; fly = fk = 0; flyTime = clamp(1.2 + Math.abs(to - was) * .07, 1.2, 2);
  u = to; held = null; drag.az = drag.pol = 0;
}
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
let awake = 0;                          // keep drawing until this time
let W = 1, H = 1, look = 'warm', paint = 'sunset', lampSwitch = null, visible = true, started = 0;
let goal = 0, u = 0, holdGoal = 0, hold = 0, speed = 0, swing = 0, lampK = 0;
const L = { key: 1, env: .5, sun: 1, lamp: 0, exp: 1 };
const drag = { on: false, x: 0, y: 0, moved: 0, az: 0, pol: 0, saz: 0, spol: 0 };
const pointer = new THREE.Vector2(), gaze = new THREE.Vector2();

function resolution() {
  const dpr = Math.min(devicePixelRatio || 1, [.8, 1.25, 1.35, 1.5][quality]);
  renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
  if (composer) { composer.setPixelRatio(dpr); composer.setSize(W, H); }
}
function size() {
  const b = canvas.parentElement.getBoundingClientRect();
  W = Math.max(1, Math.round(b.width)); H = Math.max(1, Math.round(b.height));
  camera.aspect = W / H; resolution(); readScroll(); awake = performance.now() + 1500;
}
new ResizeObserver(size).observe(canvas.parentElement);

/* scroll position -> place in the story: whole numbers are stops, fractions are the journey between them */
function readScroll() {
  const y = -story.getBoundingClientRect().top, vh = stage.clientHeight;
  let at = 0, h = 0;
  chapters.forEach((c, i) => {
    const top = c.offsetTop, stay = Math.max(1, c.offsetHeight - vh);
    if (y < top) return;
    if (y <= top + stay) { at = i; h = (y - top) / stay; }
    else { at = Math.min(chapters.length - 1, i + clamp((y - top - stay) / vh)); h = 1; }
  });
  goal = reduced ? Math.round(at) : at; holdGoal = h;
  if (jumping || Math.abs(goal - u) > 1.3) takeOff(goal);
  jumping = false;
}
addEventListener('scroll', readScroll, { passive: true });
function goTo(i) {
  const c = chapters[i], top = scrollY + story.getBoundingClientRect().top + c.offsetTop + (c.offsetHeight - stage.clientHeight) * .35;
  if (Math.abs(goal - i) < .3) return scrollTo({ top, behavior: reduced ? 'instant' : 'smooth' });
  story.classList.add('jump'); setTimeout(() => story.classList.remove('jump'), 900);
  scrollTo({ top, behavior: 'instant' }); jumping = true; readScroll(); wake();
}
/* the menu and every button that points at a stop */
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'), i = a ? chapters.findIndex(c => c.id && '#' + c.id === a.getAttribute('href')) : -1;
  if (i < 0 || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || !root.classList.contains('has3d')) return;
  e.preventDefault(); history.pushState(null, '', a.getAttribute('href')); goTo(i);
});
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => goTo(STOP[b.dataset.go])));

/* looks and wall colours */
function press(attr, value) { document.querySelectorAll(`[data-${attr}]`).forEach(b => b.setAttribute('aria-pressed', b.dataset[attr] === value)); }
function setLook(name) { if (!LOOKS[name]) return; look = root.dataset.look = name; lampSwitch = null; press('look', name); store.set('studio-look', name); }
function setPaint(name) { if (!PAINTS[name]) return; paint = root.dataset.paint = name; press('paint', name); store.set('studio-paint', name); }
document.querySelectorAll('button[data-look]').forEach(b => b.addEventListener('click', () => setLook(b.dataset.look)));
document.querySelectorAll('button[data-paint]').forEach(b => b.addEventListener('click', () => setPaint(b.dataset.paint)));

/* ---------- pointer ---------- */
const ray = new THREE.Raycaster();
const place = e => { const b = canvas.getBoundingClientRect(); pointer.set(clamp((e.clientX - b.left) / b.width * 2 - 1, -1, 1), clamp(-(e.clientY - b.top) / b.height * 2 + 1, -1, 1)); };
function pick(e) {
  place(e); ray.setFromCamera(pointer, camera);
  for (const h of ray.intersectObjects(room.children, true)) {
    if (h.object.isPoints || h.object.material === glass) continue;
    for (let o = h.object; o; o = o.parent) if (o.userData.hot) return o.userData.hot;
    return null;
  }
  return null;
}
let picked = 0, over = null, held = null;     // what the pointer is on, and what was tapped
const rows = [...document.querySelectorAll('[data-item]')];
const point = name => { if (over === name) return; over = name; rows.forEach(e => e.classList.toggle('on', e._names.includes(name))); };
rows.forEach(e => { e._names = [e.dataset.item, ...e.dataset.item.split(' ')]; });
rows.forEach(e => { e.addEventListener('pointerenter', () => { point(e.dataset.item); wake(); }); e.addEventListener('pointerleave', () => point(null)); });
canvas.addEventListener('pointerdown', e => Object.assign(drag, { on: true, x: e.clientX, y: e.clientY, moved: 0 }));
addEventListener('pointermove', e => {
  if (!drag.on) { place(e); if (e.target !== canvas && !e.target.closest?.('[data-item]')) point(null); if (e.target === canvas && e.timeStamp - picked > 90) { picked = e.timeStamp; const hit = pick(e); canvas.style.cursor = hit ? 'pointer' : 'grab'; point(pops[hit] ? hit : null); } return; }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
  drag.az = clamp(drag.az - dx * .12, -16, 16);
  if (e.pointerType === 'mouse') drag.pol = clamp(drag.pol - dy * .08, -10, 4);
  canvas.style.cursor = 'grabbing';
}, { passive: true });
addEventListener('pointerup', e => {
  if (!drag.on) return;
  drag.on = false; canvas.style.cursor = 'grab';
  if (drag.moved > 8 || e.target !== canvas) return;
  const hit = pick(e);
  if (hit === 'lamp') lampSwitch = lampK < .4 ? 1 : 0;
  else if (STOP[hit] && Math.abs(u - STOP[hit]) > .3) goTo(STOP[hit]);
  else if (LINKS[hit]) open(LINKS[hit], '_blank', 'noopener');
  else if (pops[hit]) held = held === hit ? null : hit;
});
addEventListener('pointercancel', () => { drag.on = false; });

/* ---------- markers ---------- */
const dots = [...document.querySelectorAll('.dot')], v3 = new THREE.Vector3();
function placeDots() {
  for (const d of dots) {
    v3.set(...ANCHORS[d.dataset.go]).project(camera);
    d.style.transform = `translate(${((v3.x + 1) / 2 * W).toFixed(1)}px,${((1 - v3.y) / 2 * H).toFixed(1)}px) translate(-50%,-50%)`;
    d.classList.toggle('off', v3.z > 1 || Math.abs(v3.x) > .94 || Math.abs(v3.y) > .92);
    d.classList.toggle('flip', v3.x > .3);
  }
}
const clock = document.getElementById('clock');
function tellTime(min) {
  min = Math.round(min / 5) * 5;
  const h = Math.floor(min / 60), text = `${(h + 11) % 12 + 1}:${String(min % 60).padStart(2, '0')} ${root.lang === 'ms' ? (h < 12 ? 'pagi' : h < 14 ? 'tengah hari' : h < 19 ? 'petang' : 'malam') : (h < 12 ? 'am' : 'pm')}`;
  if (clock.textContent !== text) clock.textContent = text;
}

/* ---------- loop ---------- */
const c1 = new THREE.Color(), p1 = new THREE.Vector3(), aimAt = new THREE.Vector3(), p2 = { t: new THREE.Vector3(), sun: new THREE.Vector3(), c: new THREE.Color(), kc: new THREE.Color() };
for (const l of [sun, key, hang]) { l.shadow.autoUpdate = false; l.shadow.needsUpdate = true; }
let tick = 0;
const wake = () => { awake = performance.now() + 2500; };
addEventListener('pointermove', wake, { passive: true }); addEventListener('click', wake);
let last = 0, slow = 0, counted = 0, isNight = null, isWide = null, boardK = -1, intro = reduced ? 1 : 0;

function frame(now) {
  requestAnimationFrame(frame);
  if (!visible || document.hidden) { last = 0; return; }
  const raw = last ? now - last : 16, dt = Math.min(.05, raw / 1000), time = now / 1000;
  last = now; if (!started) started = now;
  const t0 = (now - started) / 1000, life = reduced ? 0 : 1, soft = r => reduced ? 1 : 1 - Math.exp(-dt * r);
  if (t0 > 3 && raw < 400 && quality > 0) {               // step quality down if this device struggles
    slow += raw > 24 ? 1 : 0;
    if (++counted === 90) { if (slow > 50) { quality--; resolution(); } slow = counted = 0; }
  }

  const before = u, flying = fly < 1;
  if (flying) { fly = Math.min(1, fly + dt / flyTime); fk = smooth(fly); }
  u += (goal - u) * soft(4.2); if (Math.abs(goal - u) < .0004) u = goal;
  hold += (holdGoal - hold) * soft(4);
  speed = (u - before) / Math.max(dt, .001);
  if (held && Math.abs(goal - u) > .2) held = null;
  const seen = fk < .5 ? from.u : u;                       // the stop we count as being at
  const i = Math.min(chapters.length - 2, Math.floor(u)), k = smooth(u - i), A = VIEWS[i], B = VIEWS[i + 1], travel = Math.sin(clamp(u - i) * Math.PI);

  /* camera: a slow dolly at eye level, a little pull-back between stops */
  intro += (1 - intro) * soft(1.1);
  if (!drag.on && Math.abs(speed) > .05) { drag.az *= 1 - soft(3) * life; drag.pol *= 1 - soft(3) * life; }
  drag.saz += (drag.az - drag.saz) * soft(6); drag.spol += (drag.pol - drag.spol) * soft(6);
  gaze.lerp(pointer, soft(2));
  const M0 = MOODS[i], M1 = MOODS[i + 1];
  shot.t.set(...A.t).lerp(p1.set(...B.t), k); shot.az = mix(A.az, B.az, k) + (hold - .5) * 7 * life * (1 - travel); shot.pol = mix(A.pol, B.pol, k); shot.r = mix(A.r, B.r, k) + travel * .5; shot.f = mix(A.f, B.f, k);
  shot.sun.set(...M0.sun).lerp(p1.set(...M1.sun), k); shot.c.set(M0.c).lerp(c1.set(M1.c), k); shot.i = mix(M0.i, M1.i, k); shot.k = mix(M0.k, M1.k, k);
  shot.kc.set(M0.kc).lerp(c1.set(M1.kc), k); shot.lamp = mix(M0.lamp, M1.lamp, k); shot.time = mix(M0.time, M1.time, u - i); shot.night = smooth((u - 4.3) / .6);
  if (fk < 1) for (const n in shot) if (n !== 'u') typeof shot[n] === 'number' ? shot[n] = mix(from[n], shot[n], fk) : shot[n].copy(p2[n].copy(from[n]).lerp(shot[n], fk));
  aimAt.copy(shot.t);
  const az = shot.az + drag.saz + gaze.x * 1.6 * life;
  const pol = clamp(shot.pol + drag.spol - gaze.y * .9 * life, 55, 90);
  const r = shot.r * clamp(1.12 / camera.aspect, 1, 1.35) + Math.sin(fk * Math.PI) * .9 + (1 - intro) * 1.4;
  const a = THREE.MathUtils.degToRad(az), p = THREE.MathUtils.degToRad(pol);
  camera.position.set(aimAt.x + r * Math.sin(p) * Math.sin(a), Math.min(5.1, aimAt.y + r * Math.cos(p)), aimAt.z + r * Math.sin(p) * Math.cos(a));
  camera.lookAt(aimAt);
  camera.fov = shot.f * (camera.aspect > 1.5 ? clamp(1.5 / camera.aspect, .72, 1) : 1); camera.updateProjectionMatrix();

  /* light */
  const T = LOOKS[look]; for (const n in L) L[n] += (T[n] - L[n]) * soft(4);
  const nightK = shot.night, day = 1 - nightK;
  sun.position.copy(shot.sun).multiplyScalar(2.5);
  sun.color.copy(shot.c); sun.intensity = shot.i * L.sun;
  const soft0 = shot.k;
  key.intensity = soft0 * L.key; key.color.copy(shot.kc);
  scene.environmentIntensity = L.env * mix(.12, 1, soft0); fill.intensity = L.env * mix(.12, 1, soft0) * 1.1;
  /* along the long wall the ceiling spot and the warm fill walk with the visitor */
  const onWall = v => v > 4.5 && v < 11.5, along = onWall(seen), crossing = fk < 1 && onWall(from.u) !== onWall(u);
  const dip = crossing ? smooth(Math.abs(fk * 2 - 1)) : 1 - Math.max(close(u, 4.5, .4), close(u, 11.5, .4)), lx = along ? aimAt.x : 2.95;
  const away = seen > 4.05 && seen < 11.1;                 // moved only while neither place is on screen
  if (table.position.x !== (away ? IX : 2.95)) for (const o of [table, model]) { o.position.x = away ? IX : 2.95; o.position.z = away ? -1.95 : .6; }
  sun.intensity *= crossing ? (onWall(u) ? 1 - fk : fk) : along ? 0 : 1;
  hang.shadow.radius = along ? 2 : 5; hang.angle = along ? .72 : .95;
  hang.position.set(lx, along ? 5.2 : 3.5, along ? .2 : .6); hang.target.position.set(lx, along ? 2.2 : 0, along ? -4 : .6);
  corner.position.set(along ? lx - 1.5 : -3, 2.6, along ? .5 : 2.4);
  bounce.intensity = sun.intensity * .5 * day;
  renderer.toneMappingExposure = L.exp * 1.25;
  if (u > 11.4 && before <= 11.4) lampSwitch = null;
  const lights = seen > 11.94 ? 0 : Math.max(T.lamp, shot.lamp);      // the last stop turns the lamps off
  lampK += ((lampSwitch === null ? lights : lampSwitch) - lampK) * soft(5);
  glow.intensity = lampK * 13; hang.intensity = (along ? 36 : lampK * 42) * dip; corner.intensity = along ? 3.5 * dip : lampK * 5 * dip;
  shade.emissiveIntensity = seen > 4.5 ? 1.6 : .1;
  inside.intensity = near(u, 9, .7) * 1.6 + lampK * .8;
  screenMat.emissiveIntensity = mix(.6, .4, soft0) + (seen > 11.5 ? (1 - lampK) * .5 : 0);
  view.material.color.set('#ffffff').lerp(c1.set('#ff9d62'), near(u, 4.6, 1.1) * .8).lerp(c1.set('#141c3a'), nightK).multiplyScalar(mix(1.5, .5, nightK) * mix(.6, 1, L.sun));
  moteMat.opacity = .45 * day; dust.rotation.y = Math.sin(time * .05) * .04; dust.position.y = Math.sin(time * .1) * .12;
  wallMat.color.lerp(c1.set(T.wall || PAINTS[paint]), soft(4));

  /* 1 software: the website comes apart into its layers */
  const s1 = near(u, 1, .62);
  layers.forEach((l, n) => { l.position.set((n * .85 - .95) * s1, .98 + (.72 - n * .4) * s1, -.145 + n * .004 + (.3 + n * .26) * s1); l.visible = s1 > .004; l.castShadow = s1 > .1; });
  /* 2 teaching: the lesson draws itself */
  const want = u < 1 || reduced ? 60 : Math.round(clamp((fk < 1 && Math.abs(u - 2) < .4 ? fk * 1.15 : (u - 1.35) / .62)) * 60);
  if (want !== boardK) { boardK = want; drawBoard(boardK / 60); }
  /* 3 posters lift off the wall */
  const s3 = near(u, 3, .6);
  sheets.forEach((s, n) => { s.position.z = s3 * (n ? .6 : .35); s.rotation.y = s3 * (n ? -.14 : .16) + Math.sin(time * .7 + n) * .012 * s3 * life; s.rotation.z = s.userData.tilt * (1 - s3); });
  /* 4 awards: frames step forward, medals swing with the scroll */
  const s4 = near(u, 4, .6);
  frames.forEach((f, n) => { f.position.z = near(u + (n - 1) * .05, 4, .55) * (n === 1 ? .4 : .22); f.rotation.y = s4 * (n - 1) * -.1; });
  swing += (clamp(speed * .9, -.7, .7) - swing) * soft(3);
  medals.forEach((m, n) => { m.position.z = .04 + s4 * .16; m.rotation.z = swing + Math.sin(time * 1.4 + n * 2) * (.02 + s4 * .04) * life; });
  /* 9 interiors: the roof lifts and the house turns */
  const s5 = near(u, 9, .62);
  roof.position.y = .82 + s5 * .52; roof.rotation.z = s5 * .08;
  turn.rotation.y = .35 + clamp(u - 9, -.62, .62) * 2.2 * s5 + (hold - .5) * 1.0 * s5;

  /* 5 to 11: frames, awards and books step forward */
  const s11 = near(u, 10, .7), s12 = near(u, 11, .9);
  let popping = false;
  for (const n in pops) { const p = pops[n], to = over === n || held === n || over && over.startsWith('medal-2023 ') && n.startsWith('medal') || STOP[n] > 5 && Math.abs(u - STOP[n]) < .4 ? 1 : 0; if (Math.abs(to - p.k) > .003) popping = true; p.k += (to - p.k) * soft(6); p.g.position.z = p.z + p.by * p.k; }
  cup.rotation.y = ((hold - .5) * 1.3 * s11 + pops.trophy.k * Math.sin(time * 1.2) * .5) * life;
  stands.forEach((m, n) => { m.rotation.z = swing * .8 + Math.sin(time * 1.4 + n * 2) * .03 * s11 * life; });
  if (u > 10.05 && u < 11.9) books.forEach((b, n) => { b.position.z += (1 - smooth((s12 - n * .035) / .4)) * .55 * life; });

  tellTime(shot.time);
  if (isNight !== seen > 4.55) { isNight = seen > 4.55; root.dataset.theme = isNight ? 'night' : 'day'; }
  const wide = fk < 1 ? false : u < .2 || Math.abs(u - 5) < .15 || u > 11.85;
  if (isWide !== wide) { isWide = wide; story.classList.toggle('wide', wide); }
  /* draw only when something moved, so an idle page costs nothing */
  const moved = Math.abs(u - before) > 1e-5 || Math.abs(holdGoal - hold) > .0005, busy = moved || flying || t0 < 4 || drag.on || now < awake || popping || Math.abs(lights - lampK) > .01 && lampSwitch === null || (s3 > .2 || s4 > .2 || s11 > .5) && !reduced;
  if (!busy) return;
  if ((moved || flying || popping || t0 < 4 || s4 > .2 || s3 > .2 || s11 > .5) && ++tick % 2) for (const l of along ? [hang] : [sun, key, hang]) l.shadow.needsUpdate = true;
  if (composer && quality > 2) composer.render(dt); else renderer.render(scene, camera);
  if (isWide) placeDots();
  if (!root.classList.contains('has3d')) root.classList.add('has3d');
}

setLook(store.get('studio-look') || 'warm'); setPaint(store.get('studio-paint') || 'sunset');
Object.assign(L, LOOKS[look]); wallMat.color.set(LOOKS[look].wall || PAINTS[paint]);
size(); u = goal; hold = holdGoal;
new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (!visible && e.boundingClientRect.bottom < 100) { u = goal; root.dataset.theme = 'night'; isNight = true; } }).observe(story);
canvas.addEventListener('webglcontextlost', () => { root.classList.remove('has3d'); window.no3d(); });
ready.then(() => requestAnimationFrame(frame));
