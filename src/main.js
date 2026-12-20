// SPDX-License-Identifier: Apache-2.0
// Model Smoother page. Everything runs in the browser; nothing is sent anywhere.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TrackballControls } from 'three/addons/controls/TrackballControls.js';
import { computeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import * as core from '../vendor/smoothing-core/index.js';
import { toMesh } from './load.js';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;   // fast "what's under the mouse"
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const $ = id => document.getElementById(id);
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const status = t => { $('status').textContent = t; };
const bar = f => { $('bar').firstElementChild.style.width = (f * 100) + '%'; };
const frame = () => new Promise(r => setTimeout(r, 16));

// ---------- scene ----------
const view = $('view');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
view.prepend(renderer.domElement);
renderer.domElement.setAttribute('role', 'img');
renderer.domElement.setAttribute('aria-label', 'The model, in 3D. Drag to turn it.');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 1, 5000);
// Two ways to steer. Free spin turns in any direction; Turntable keeps the top of the model up.
let controls = null, mode = 'free';
const HOW = {
  free: 'Left-drag: spin any way. Right-drag: slide. Scroll: zoom. Double-click a spot: centre on it and spin around it.',
  turn: 'Left-drag: turn, the top stays upright. Right-drag: slide. Scroll: zoom toward the mouse. Double-click a spot: centre on it.',
  brush: 'Brush on: left-drag paints, Shift + left-drag erases. Right-drag spins, middle-drag slides, scroll zooms.',
};
// With the brush on, left-drag paints, so turning moves to the right button and sliding to the middle one.
let brushOn = false;
function makeControls(m) {
  const target = controls ? controls.target.clone() : new THREE.Vector3();
  if (controls) controls.dispose();
  mode = m;
  if (m === 'free') {
    controls = new TrackballControls(camera, renderer.domElement);
    controls.rotateSpeed = 2.5; controls.zoomSpeed = 1.2; controls.panSpeed = 0.6;
    controls.staticMoving = false; controls.dynamicDampingFactor = 0.25;
  } else {
    camera.up.set(0, 0, 1);
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = 0.12;
    controls.zoomToCursor = true; controls.rotateSpeed = 0.8;
  }
  controls.target.copy(target);
  setButtons();
  $('modeFree').classList.toggle('primary', m === 'free');
  $('modeTurn').classList.toggle('primary', m === 'turn');
  $('howTo').textContent = brushOn ? HOW.brush : HOW[m];
}
function setButtons() {
  const mb = controls.mouseButtons;
  if (brushOn) { mb.LEFT = -1; mb.MIDDLE = THREE.MOUSE.PAN; mb.RIGHT = THREE.MOUSE.ROTATE; }
  else { mb.LEFT = THREE.MOUSE.ROTATE; mb.MIDDLE = THREE.MOUSE.DOLLY; mb.RIGHT = THREE.MOUSE.PAN; }
}
makeControls('free');
$('modeFree').onclick = () => makeControls('free');
$('modeTurn').onclick = () => makeControls('turn');

let box = null;                               // centre and size of the model, for the view buttons
function setView(dir) {
  if (!box) return;
  const { c, r } = box, d = r * 3.4;
  const at = { left: [-d, 0, 0], right: [d, 0, 0], front: [0, d, 0], back: [0, -d, 0], top: [0, 0, d], bottom: [0, 0, -d] }[dir];
  controls.target.copy(c);
  camera.position.set(c.x + at[0], c.y + at[1], c.z + at[2]);
  if (dir === 'top') camera.up.set(0, 1, 0); else if (dir === 'bottom') camera.up.set(0, -1, 0); else camera.up.set(0, 0, 1);
  camera.lookAt(c);
  if (mode === 'turn' && (dir === 'top' || dir === 'bottom')) { camera.up.set(0, 0, 1); camera.position.y -= r * 0.01; }
  makeControls(mode);
}
document.querySelectorAll('[data-view]').forEach(b => { b.onclick = () => setView(b.dataset.view); });

const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
renderer.domElement.addEventListener('dblclick', e => {
  if (!mesh) return;
  const rc = renderer.domElement.getBoundingClientRect();
  ptr.set(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const hit = ray.intersectObject(mesh, false)[0];
  if (!hit || brushOn) return;
  const shift = hit.point.clone().sub(controls.target);
  controls.target.add(shift); camera.position.add(shift);
  status('Centred on that spot. Spinning now turns around it.');
});
scene.add(new THREE.HemisphereLight(new THREE.Color().setScalar(1), new THREE.Color().setScalar(0.27), 1.6));
const key = new THREE.DirectionalLight(new THREE.Color().setScalar(1), 1.6); camera.add(key); key.position.set(1, 1, 2);
scene.add(camera);

function colours() {
  scene.background = new THREE.Color(css('--fr-bg') || 'black');
  $('swTop').style.background = 'var(--fr-series-1)';
  $('swGroove').style.background = 'var(--fr-series-2)';
}
const mat = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.0, vertexColors: true });
let mesh = null, geo = null;

// Colours on the model: a base (plain, or the tops/grooves map) with the painted area tinted on top.
let baseCol = null, mask = null, painted = false;
function plainBase() {
  const c = new THREE.Color(css('--fr-series-1') || 'white');
  for (let i = 0; i < nV; i++) { baseCol[3*i] = c.r; baseCol[3*i+1] = c.g; baseCol[3*i+2] = c.b; }
}
function recolour(list) {
  const col = geo.attributes.color.array, p = new THREE.Color(css('--fr-series-3') || 'orange');
  const one = i => {
    const m = mask[i] * 0.9;
    col[3*i]   = baseCol[3*i]   + (p.r - baseCol[3*i])   * m;
    col[3*i+1] = baseCol[3*i+1] + (p.g - baseCol[3*i+1]) * m;
    col[3*i+2] = baseCol[3*i+2] + (p.b - baseCol[3*i+2]) * m;
  };
  if (list) for (const i of list) one(i); else for (let i = 0; i < nV; i++) one(i);
  geo.attributes.color.needsUpdate = true;
}

function resize() {
  const w = view.clientWidth, h = view.clientHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  if (controls && controls.handleResize) controls.handleResize();
}
addEventListener('resize', resize);
(function loop() { controls.update(); renderer.render(scene, camera); requestAnimationFrame(loop); })();

// ---------- mesh data ----------
let nV = 0, nF = 0, faces = null, orig = null, pos = null, cmesh = null;
let name = 'model';
const undoStack = [];

function show(p) {
  geo.attributes.position.array.set(p);
  geo.attributes.position.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  if (geo.boundsTree) geo.boundsTree.refit();
  if ($('showMap').checked) paintMap(p);
}

function paintMap(p) {
  const map = core.regionMap(cmesh, p, +$('scale').value);
  const a = new THREE.Color(css('--fr-series-1')), b = new THREE.Color(css('--fr-series-2')), c = new THREE.Color();
  for (let i = 0; i < nV; i++) {
    const x = Math.max(-1, Math.min(1, map.h[i] / map.sd));
    c.copy(a).lerp(b, (x + 1) / 2);
    baseCol[3*i] = c.r; baseCol[3*i+1] = c.g; baseCol[3*i+2] = c.b;
  }
  recolour();
}

function setMesh(verts, tris, label) {
  nV = verts.length / 3; nF = tris.length / 3; faces = tris; name = label;
  orig = new Float32Array(verts); pos = new Float32Array(verts); undoStack.length = 0;
  cmesh = core.createMesh(pos, faces);
  if (mesh) { scene.remove(mesh); geo.dispose(); }
  geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts), 3));
  geo.setIndex(new THREE.BufferAttribute(tris, 1));
  geo.computeVertexNormals(); geo.computeBoundingBox();
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nV * 3), 3));
  baseCol = new Float32Array(nV * 3); mask = new Float32Array(nV); painted = false;
  $('clearPaint').disabled = true; $('shave').disabled = true; $('onlyPaint').checked = false;
  colours(); plainBase(); if ($('showMap').checked) paintMap(pos); else recolour();
  geo.computeBoundsTree();
  mesh = new THREE.Mesh(geo, mat); scene.add(mesh);
  const bb = geo.boundingBox, c = bb.getCenter(new THREE.Vector3()), s = bb.getSize(new THREE.Vector3());
  box = { c, r: s.length() / 2 };              // model coordinates: z is up, y is front, x is right
  camera.near = s.length() / 100; camera.far = s.length() * 20; camera.updateProjectionMatrix();
  setView('left');
  $('info').textContent = `${label}: ${(s.x/10).toFixed(1)} × ${(s.y/10).toFixed(1)} × ${(s.z/10).toFixed(1)} cm, ${nF.toLocaleString()} triangles.`;
  $('apply').disabled = false; $('save').disabled = false;
  buttons(); resize();
  status('Ready. Drag to turn it, scroll to zoom.');
}

function buttons() {
  $('undo').disabled = undoStack.length === 0;
  $('reset').disabled = undoStack.length === 0;
}

// ---------- actions ----------
let busy = false;
async function smooth() {
  if (busy || !pos) return; busy = true; $('apply').disabled = true;
  undoStack.push(pos); if (undoStack.length > 8) undoStack.shift();
  status('Finding the tops and grooves…'); await frame();
  const opts = {
    strength: +$('strength').value, passes: +$('passes').value, protect: +$('protect').value / 100,
    scale: +$('scale').value, keepSize: $('keep').checked,
    paint: painted ? mask : null, protectPaint: +$('protectPaint').value / 100, onlyPaint: $('onlyPaint').checked,
  };
  const it = core.smoothSteps(cmesh, pos, opts);
  let r;
  while (!(r = it.next()).done) {
    const { pass, passes, p } = r.value;
    bar(pass / passes); status(`Smoothing, pass ${pass} of ${passes}…`);
    if (pass % 2 === 0) { show(p); await frame(); }
  }
  pos = r.value; show(pos); bar(0);
  status('Done. Smooth again to go further, or Undo.');
  busy = false; $('apply').disabled = false; buttons();
}
$('apply').onclick = smooth;

$('shave').onclick = () => {
  if (busy || !pos || !painted) return;
  const res = core.shave(cmesh, pos, mask);
  if (!res) { status('Paint a little past the edge of the bump, then shave.'); return; }
  undoStack.push(pos); if (undoStack.length > 8) undoStack.shift();
  pos = res.pos; show(pos); buttons();
  status(res.moved ? `Shaved ${res.moved.toLocaleString()} points down level. Press again to go further, or Undo.` : 'Nothing sticks out there. Paint over the bump itself.');
};
$('undo').onclick = () => { if (undoStack.length) { pos = undoStack.pop(); show(pos); buttons(); status('Undone.'); } };
$('reset').onclick = () => { undoStack.length = 0; pos = new Float32Array(orig); show(pos); buttons(); status('Back to the original.'); };
$('showOrig').onchange = e => { if (pos) show(e.target.checked ? orig : pos); };
$('showMap').onchange = e => {
  $('legend').hidden = !e.target.checked;
  if (!pos) return;
  if (e.target.checked) paintMap(pos); else { plainBase(); recolour(); }
};
$('scale').oninput = () => { label(); if ($('showMap').checked && pos) paintMap(pos); };
for (const id of ['strength', 'passes', 'protect', 'brushSize', 'protectPaint']) $(id).oninput = label;
function label() {
  $('brushSizeV').textContent = $('brushSize').value + ' mm';
  $('protectPaintV').textContent = $('protectPaint').value + '%';
  $('strengthV').textContent = $('strength').value;
  $('passesV').textContent = $('passes').value;
  $('protectV').textContent = $('protect').value + '%';
  $('scaleV').textContent = $('scale').value;
}
label();

// ---------- brush ----------
const cursor = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16),
  new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.25, depthWrite: false }));
cursor.visible = false; scene.add(cursor);

$('brush').onclick = () => {
  brushOn = !brushOn;
  $('brush').textContent = brushOn ? 'Brush is on' : 'Brush is off';
  $('brush').setAttribute('aria-pressed', String(brushOn));
  $('brush').classList.toggle('primary', brushOn);
  cursor.material.color = new THREE.Color(css('--fr-series-3') || 'orange');
  if (!brushOn) cursor.visible = false;
  setButtons(); $('howTo').textContent = brushOn ? HOW.brush : HOW[mode];
  $('brushHow').textContent = brushOn ? HOW.brush : 'Turn the brush on, paint the spots you want smoothed, then press Smooth.';
};
$('clearPaint').onclick = () => {
  mask.fill(0); painted = false; recolour();
  $('clearPaint').disabled = true; $('shave').disabled = true; $('onlyPaint').checked = false;
  status('Paint cleared.');
};

function hitAt(e) {
  const rc = renderer.domElement.getBoundingClientRect();
  ptr.set(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
  ray.setFromCamera(ptr, camera); ray.firstHitOnly = true;
  return ray.intersectObject(mesh, false)[0];
}

// Spread out from the vertex under the mouse along the surface, so paint never jumps across a groove.
function paintAt(hit, erase) {
  const { adjStart, adj } = cmesh;
  const R = +$('brushSize').value / 2, R2 = R * R, pt = hit.point, P = geo.attributes.position.array;
  const seen = new Set([hit.face.a]), queue = [hit.face.a], touched = [];
  while (queue.length) {
    const i = queue.pop();
    const dx = P[3*i] - pt.x, dy = P[3*i+1] - pt.y, dz = P[3*i+2] - pt.z, d2 = dx*dx + dy*dy + dz*dz;
    if (d2 > R2) continue;
    const f = 1 - d2 / R2;                       // full in the middle, fading to the edge
    mask[i] = erase ? Math.min(mask[i], 1 - f) : Math.max(mask[i], f);
    touched.push(i);
    for (let j = adjStart[i]; j < adjStart[i+1]; j++) { const k = adj[j]; if (!seen.has(k)) { seen.add(k); queue.push(k); } }
  }
  recolour(touched);
  painted = mask.some(m => m > 0);
  $('clearPaint').disabled = !painted; $('shave').disabled = !painted;
  if (painted && !erase) $('onlyPaint').checked = true;
}

let painting = false, last = null;
const el = renderer.domElement;
el.addEventListener('pointerdown', e => {
  if (!brushOn || e.button !== 0 || !mesh) return;
  painting = true; el.setPointerCapture(e.pointerId); last = { x: e.clientX, y: e.clientY };
  const h = hitAt(e); if (h) paintAt(h, e.shiftKey);
});
el.addEventListener('pointermove', e => {
  if (!brushOn || !mesh) return;
  const h = hitAt(e);
  cursor.visible = !!h;
  if (h) { cursor.position.copy(h.point); cursor.scale.setScalar(+$('brushSize').value / 2); }
  if (!painting) return;
  // fill in between mouse samples so a fast stroke stays one continuous line
  const steps = Math.max(1, Math.ceil(Math.hypot(e.clientX - last.x, e.clientY - last.y) / 6));
  for (let s = 1; s <= steps; s++) {
    const t = s / steps, hs = s === steps ? h : hitAt({ clientX: last.x + (e.clientX - last.x) * t, clientY: last.y + (e.clientY - last.y) * t });
    if (hs) paintAt(hs, e.shiftKey);
  }
  last = { x: e.clientX, y: e.clientY };
});
el.addEventListener('pointerup', () => { if (painting) { painting = false; status('Painted. Press Smooth to smooth just those spots.'); } });
el.addEventListener('pointerleave', () => { cursor.visible = false; });

$('save').onclick = () => {
  if (!nF) { status('Open a model first.'); return; }
  const url = URL.createObjectURL(new Blob([core.encodeStl(faces, pos)], { type: 'model/stl' }));
  const a = document.createElement('a'); a.href = url; a.download = `${name}-smoothed.stl`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  status(`Saved ${name}-smoothed.stl to Downloads.`);
};

// ---------- loading ----------
async function openBuffer(buf, ext, label) {
  try {
    const { verts, tris } = toMesh(buf, ext);
    if (!tris.length) throw new Error('no triangles');
    setMesh(verts, tris, label);
  } catch (err) { status(`Could not open ${label}.`); console.error(err); }
}
async function openFile(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  if (!['stl', 'obj', 'ply'].includes(ext)) { status('That file type does not work here. Use STL, OBJ or PLY.'); return; }
  status(`Opening ${file.name}…`); await frame();
  await openBuffer(await file.arrayBuffer(), ext, file.name.replace(/\.[^.]+$/, ''));
}
// Samples are files served from this same site (samples/), nothing else is ever fetched.
async function openSample(file, label) {
  status(`Loading the ${label}…`); await frame();
  try {
    const res = await fetch(`samples/${file}`);
    if (!res.ok) throw new Error(String(res.status));
    await openBuffer(await res.arrayBuffer(), 'stl', file.replace(/\.stl$/, ''));
  } catch (err) { status(`Could not load the ${label}.`); console.error(err); }
}
$('openBtn').onclick = () => $('file').click();
$('file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) openFile(f); };
$('sampleBrain').onclick = () => openSample('sample-brain.stl', 'sample brain');
$('sampleStone').onclick = () => openSample('sample-stone.stl', 'sample stone');
view.addEventListener('dragover', e => e.preventDefault());
view.addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer.files[0]) openFile(e.dataTransfer.files[0]); });

resize();
