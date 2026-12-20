// The 3D board (three.js): a carved wooden mancala board with real hollows,
// varnish and soft shadows on a table, glossy seeds (glass gems, pebbles,
// cowries, beans, marbles) that fly along arcs, glowing rings for playable
// pits, floating badges for krazy pits, sparks and a camera that can be
// nudged by dragging. Same API as board2d.js.

import * as THREE from '../../vendor/three.module.min.js';
import { createSeedModel } from './seeds.js';
import { boardTexture, BOARD_SKINS, SEED_SKINS, seedColor } from './materials.js';
import { surfaceCanvas } from './surfaces.js';
import { SPECIAL_NAMES } from '../engine/rules.js';

const PIT_DEPTH = 0.24;
const TOP = 0.32; // board top surface height
const SEED_R = 0.105;
const SPECIAL_ICON = { star: '★', bomb: '✹', swirl: '↻', double: '×2' };
const SPECIAL_COL = { star: '#ffe14d', bomb: '#ff5a3a', swirl: '#35f0ff', double: '#7dff6a' };

export function createBoard3D(canvas, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.setClearColor(0x000000, 0);

  let o = { skin: 'walnut', seedSkin: 'gems', surface: 'wood_dark', accent: '#ffb02e', reducedMotion: false, ...opts };
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200);
  let model = null, state = null;
  let w = 1, h = 1, time = 0;
  let shakeT = 0, shakeS = 0;
  let portrait = false;
  let hi = { legal: [], focus: null, hint: null, landing: null };
  let hideSide = null;
  const drag = { on: false, x: 0, y: 0, yaw: 0, pitch: 0, tyaw: 0, tpitch: 0 };

  // environment map for glossy seeds
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(envScene(), 0.04).texture;

  // ---------------------------------------------------------------- lights
  scene.add(new THREE.HemisphereLight(0xfff0dc, 0x30200f, 0.7));
  const key = new THREE.DirectionalLight(0xfff2dd, 2.4);
  key.position.set(-4, 12, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 6, bottom: -6, near: 1, far: 40 });
  key.shadow.bias = -0.0005;
  key.shadow.radius = 5;
  scene.add(key);
  const fill = new THREE.PointLight(0xffc888, 18, 30, 1.7);
  fill.position.set(3, 5, 4);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(new THREE.Color(o.accent), 0.8);
  rim.position.set(6, 3, -8);
  scene.add(rim);
  const flash = new THREE.PointLight(0xffffff, 0, 6, 2);
  scene.add(flash);

  const root = new THREE.Group();
  scene.add(root);
  const boardGroup = new THREE.Group();
  const seedGroup = new THREE.Group();
  const fxGroup = new THREE.Group();
  root.add(boardGroup, seedGroup, fxGroup);

  // labels (DOM overlay)
  const labels = document.createElement('div');
  labels.className = 'board-labels';
  labels.hidden = true;
  canvas.insertAdjacentElement('afterend', labels);
  let labelEls = [];

  let cellMeshes = []; // invisible discs for picking
  let rings = [];
  let badges = [];
  const seedMeshes = new Map();
  let seedMats = new Map();
  let seedGeo = null;

  const toWorld = (x, y, z = 0) => {
    const L = model.layout;
    return new THREE.Vector3(x - L.W / 2, z, y - L.H / 2);
  };

  function roundedRectShape(wd, dp, r) {
    const s = new THREE.Shape();
    const x = -wd / 2, y = -dp / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + wd - r, y); s.quadraticCurveTo(x + wd, y, x + wd, y + r);
    s.lineTo(x + wd, y + dp - r); s.quadraticCurveTo(x + wd, y + dp, x + wd - r, y + dp);
    s.lineTo(x + r, y + dp); s.quadraticCurveTo(x, y + dp, x, y + dp - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }

  function buildBoard() {
    boardGroup.clear();
    cellMeshes = []; rings = []; badges = [];
    const L = model.layout;
    const sk = BOARD_SKINS[o.skin] || BOARD_SKINS.walnut;
    const tex = new THREE.CanvasTexture(boardTexture(o.skin, 1024));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1 / L.W, 1 / L.H);
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const woodMat = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.55 - sk.gloss * 0.35, metalness: 0, clearcoat: sk.gloss, clearcoatRoughness: 0.25 });
    // board body with holes for the pits
    const shape = roundedRectShape(L.W, L.H, 0.5);
    for (const c of L.cells) {
      const hole = new THREE.Path();
      const rx = c.kind === 'store' ? c.rx : c.r, ry = c.kind === 'store' ? c.ry : c.r;
      hole.absellipse(c.x - L.W / 2, -(c.y - L.H / 2), rx, ry, 0, Math.PI * 2, true);
      shape.holes.push(hole);
    }
    const g = new THREE.ExtrudeGeometry(shape, { depth: TOP - 0.06, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 4, curveSegments: 40 });
    g.rotateX(-Math.PI / 2);
    // planar UVs from x/z
    const pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) + L.W / 2, pos.getZ(i) + L.H / 2 + pos.getY(i) * 0.3);
    const body = new THREE.Mesh(g, woodMat);
    body.castShadow = true; body.receiveShadow = true;
    boardGroup.add(body);
    // the hollows: half-spheres / half-ellipsoids opening upward
    const pitMat = new THREE.MeshStandardMaterial({ map: tex, color: new THREE.Color(sk.pit).lerp(new THREE.Color('#ffffff'), 0.35), roughness: 0.8, side: THREE.BackSide });
    L.cells.forEach((c, idx) => {
      const bowl = new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
      const m = new THREE.Mesh(bowl, pitMat);
      const rx = c.kind === 'store' ? c.rx : c.r, ry = c.kind === 'store' ? c.ry : c.r;
      m.scale.set(rx, PIT_DEPTH * (c.kind === 'store' ? 1.2 : 1), ry);
      m.position.copy(toWorld(c.x, c.y, TOP));
      m.receiveShadow = true;
      boardGroup.add(m);
      // pick target
      const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ visible: false }));
      disc.rotation.x = -Math.PI / 2;
      disc.scale.set(rx, ry, 1);
      disc.position.copy(toWorld(c.x, c.y, TOP + 0.01));
      disc.userData.cell = idx;
      boardGroup.add(disc);
      cellMeshes.push(disc);
      // highlight ring
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 8, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
      ring.rotation.x = Math.PI / 2;
      ring.scale.set(rx * 1.07, ry * 1.07, 1);
      ring.position.copy(toWorld(c.x, c.y, TOP + 0.02));
      ring.renderOrder = 3;
      boardGroup.add(ring);
      rings.push(ring);
    });
    // krazy badges
    if (state && state.specials) {
      state.specials.forEach((k, cell) => {
        if (!k) return;
        const name = SPECIAL_NAMES[k];
        const c = L.cells[cell];
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTexture(name), depthWrite: false, transparent: true }));
        sp.scale.set(0.34, 0.34, 1);
        const off = (c.owner === 0 ? 1 : -1) * c.r * 0.85;
        sp.position.copy(toWorld(c.x + c.r * 0.7, c.y + off, TOP + 0.2));
        sp.userData.base = sp.position.y;
        sp.userData.phase = cell;
        boardGroup.add(sp);
        badges.push(sp);
      });
    }
    // the table
    const tt = new THREE.CanvasTexture(surfaceCanvas(o.surface, 512));
    tt.wrapS = tt.wrapT = THREE.RepeatWrapping;
    tt.repeat.set(3, 2);
    tt.colorSpace = THREE.SRGBColorSpace;
    const tableMat = new THREE.MeshStandardMaterial({ map: tt, roughness: o.surface.startsWith('felt') ? 0.95 : 0.5 });
    const tg = new THREE.ExtrudeGeometry(roundedRectShape(L.W + 4.5, L.H + 3.2, 1.0), { depth: 0.4, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.1, bevelSegments: 3 });
    tg.rotateX(-Math.PI / 2);
    const tpos = tg.attributes.position, tuv = tg.attributes.uv;
    for (let i = 0; i < tpos.count; i++) tuv.setXY(i, tpos.getX(i) / 4, tpos.getZ(i) / 4);
    const table = new THREE.Mesh(tg, tableMat);
    table.position.y = -0.48;
    table.receiveShadow = true;
    boardGroup.add(table);
    // labels
    labels.innerHTML = '';
    labelEls = L.cells.map((c) => {
      const d = document.createElement('div');
      d.className = 'bl' + (c.kind === 'store' ? ' st' : '') + (c.owner === 0 ? ' me' : '');
      labels.appendChild(d);
      return d;
    });
    labels.hidden = false;
  }

  function badgeTexture(name) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.shadowColor = SPECIAL_COL[name]; g.shadowBlur = 24;
    g.fillStyle = 'rgba(12,6,24,0.9)';
    g.beginPath(); g.arc(64, 64, 44, 0, Math.PI * 2); g.fill();
    g.shadowBlur = 0;
    g.lineWidth = 6; g.strokeStyle = SPECIAL_COL[name]; g.stroke();
    g.fillStyle = SPECIAL_COL[name];
    g.font = `900 ${name === 'double' ? 46 : 60}px system-ui, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(SPECIAL_ICON[name], 64, 68);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // ---------------------------------------------------------------- seeds
  function seedMaterial(color) {
    const k = o.seedSkin + color;
    let m = seedMats.get(k);
    if (m) return m;
    const shape = (SEED_SKINS[o.seedSkin] || SEED_SKINS.gems).shape;
    const col = new THREE.Color(color);
    if (shape === 'gem') m = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.08, metalness: 0, transmission: 0.55, thickness: 0.3, ior: 1.5, clearcoat: 1, clearcoatRoughness: 0.05, attenuationColor: col, attenuationDistance: 0.4 });
    else if (shape === 'marble') m = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.05, clearcoat: 1, transmission: 0.3, thickness: 0.2 });
    else if (shape === 'shell') m = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.25, clearcoat: 0.8, sheen: 0.5 });
    else if (shape === 'bean') m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 });
    else m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.75 });
    seedMats.set(k, m);
    return m;
  }
  function seedGeometry() {
    if (seedGeo) return seedGeo;
    const shape = (SEED_SKINS[o.seedSkin] || SEED_SKINS.gems).shape;
    seedGeo = new THREE.SphereGeometry(SEED_R, 20, 14);
    if (shape === 'pebble') seedGeo.scale(1.15, 0.62, 0.95);
    else if (shape === 'bean') seedGeo.scale(1.25, 0.7, 0.8);
    else if (shape === 'shell') seedGeo.scale(1.15, 0.7, 0.85);
    return seedGeo;
  }
  function resetSeeds() {
    for (const m of seedMeshes.values()) seedGroup.remove(m);
    seedMeshes.clear();
    seedMats = new Map();
    seedGeo = null;
  }
  function syncSeeds() {
    const now = performance.now();
    const alive = new Set();
    for (const s of model.seeds) {
      alive.add(s.id);
      let m = seedMeshes.get(s.id);
      if (!m) {
        m = new THREE.Mesh(seedGeometry(), seedMaterial(seedColor(o.seedSkin, s.id)));
        m.castShadow = true;
        m.rotation.set((s.id * 1.3) % 6.28, (s.id * 2.1) % 6.28, 0);
        seedGroup.add(m);
        seedMeshes.set(s.id, m);
      }
      const p = model.pos(s, now);
      // resting seeds sit in the hollow; flying ones rise above the board
      const cellDepth = TOP - PIT_DEPTH * 0.82 + SEED_R * 0.7;
      const y = cellDepth + p.z * 0.95 + (p.z > 0.3 ? (p.z - 0.3) * 0.6 : 0);
      m.position.copy(toWorld(p.x, p.y, y));
      if (s.flight) m.rotation.x += 0.15;
    }
    for (const [id, m] of seedMeshes) if (!alive.has(id)) { seedGroup.remove(m); seedMeshes.delete(id); }
  }

  // ---------------------------------------------------------------- camera
  function frameCamera() {
    if (!model) return;
    const L = model.layout;
    portrait = w / h < 1.05;
    root.rotation.y = portrait ? Math.PI / 2 : 0;
    const tt = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--table-top')) || 38;
    void tt;
    const span = portrait ? L.H + 1.2 : L.W + 1.0;
    const depthSpan = portrait ? L.W + 1.0 : L.H + 1.0;
    const pitch = (portrait ? 62 : 52) * Math.PI / 180 + drag.pitch;
    const vfov = camera.fov * Math.PI / 180;
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * (w / h));
    const distW = (span / 2) / Math.tan(hfov / 2);
    const distD = (depthSpan * Math.sin(pitch) / 2 + 0.5) / Math.tan(vfov / 2);
    const dist = Math.max(distW, distD) * 1.04;
    const yaw = drag.yaw;
    camera.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist);
    camera.lookAt(0, 0, portrait ? 0 : 0.15);
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    w = Math.max(1, r.width); h = Math.max(1, r.height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, o.maxDpr || 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    frameCamera();
  }

  // ---------------------------------------------------------------- fx
  const sparks = [];
  const sparkGeo = new THREE.SphereGeometry(0.03, 6, 4);
  function burst(cell, kind = 'sparkle', text) {
    if (!model) return;
    const c = model.layout.cells[cell];
    const p = toWorld(c.x, c.y, TOP + 0.15);
    const color = new THREE.Color({ sparkle: '#ffe14d', capture: o.accent, bomb: '#ff5a3a', swirl: '#35f0ff', star: '#ffe14d', double: '#7dff6a', extra: '#9af0ff' }[kind] || '#ffffff');
    flash.color = color;
    flash.position.copy(p).add(new THREE.Vector3(0, 0.6, 0));
    flash.intensity = kind === 'bomb' ? 30 : 12;
    const n = o.reducedMotion ? 6 : kind === 'bomb' ? 50 : 22;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: i % 3 ? color : 0xffffff, transparent: true }));
      m.position.copy(p);
      const a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 2.5 * (kind === 'bomb' ? 1.6 : 1);
      sparks.push({ m, v: new THREE.Vector3(Math.cos(a) * v, 2 + Math.random() * 3, Math.sin(a) * v), t: 0, life: 0.6 + Math.random() * 0.5 });
      fxGroup.add(m);
    }
    if (text) popText(cell, text, color.getStyle());
  }
  function popText(cell, text, color) {
    const s = api.cellScreen(cell);
    const d = document.createElement('div');
    d.className = 'pop';
    d.textContent = text;
    d.style.left = s.x + 'px';
    d.style.top = s.y + 'px';
    d.style.color = color;
    document.getElementById('fx')?.appendChild(d);
    setTimeout(() => d.remove(), 1500);
  }

  // ---------------------------------------------------------------- frame
  const vtmp = new THREE.Vector3();
  function frame(dt) {
    if (!model) return;
    time += dt;
    drag.yaw += (drag.tyaw - drag.yaw) * Math.min(1, dt * 6);
    drag.pitch += (drag.tpitch - drag.pitch) * Math.min(1, dt * 6);
    if (!drag.on) { drag.tyaw *= Math.pow(0.4, dt); drag.tpitch *= Math.pow(0.4, dt); }
    frameCamera();
    if (shakeT > 0) {
      shakeT -= dt;
      const a = shakeS * 0.06 * Math.max(0, shakeT / 0.4);
      camera.position.x += (Math.random() - 0.5) * a;
      camera.position.y += (Math.random() - 0.5) * a;
    }
    syncSeeds();
    // rings
    const pulse = o.reducedMotion ? 0.7 : 0.55 + 0.45 * Math.sin(time * 4);
    const legal = new Set(hi.legal || []);
    rings.forEach((r, i) => {
      let op = 0, col = o.accent, sc = 1;
      if (legal.has(i)) op = 0.35 + 0.25 * pulse;
      if (hi.hint === i) { op = 0.6 + 0.4 * pulse; col = '#ffe14d'; sc = 1.06; }
      if (hi.focus === i) { op = 0.95; col = '#ffffff'; sc = 1.04 + 0.03 * pulse; }
      if (hi.landing === i) { op = Math.max(op, 0.6); col = hi.landingColor || '#9af0ff'; }
      r.material.opacity = op;
      r.material.color.set(col);
      r.visible = op > 0;
      const base = r.userData.base || (r.userData.base = r.scale.clone());
      r.scale.set(base.x * sc, base.y * sc, 1);
    });
    for (const b of badges) b.position.y = b.userData.base + Math.sin(time * 2 + b.userData.phase) * 0.04;
    // sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.t += dt;
      if (s.t >= s.life) { fxGroup.remove(s.m); s.m.material.dispose(); sparks.splice(i, 1); continue; }
      s.v.y -= 9 * dt;
      s.m.position.addScaledVector(s.v, dt);
      s.m.material.opacity = 1 - s.t / s.life;
    }
    flash.intensity *= Math.pow(0.02, dt);
    renderer.render(scene, camera);
    // labels
    const L = model.layout;
    const rect = canvas.getBoundingClientRect();
    labels.style.left = canvas.offsetLeft + 'px';
    labels.style.top = canvas.offsetTop + 'px';
    labels.style.width = rect.width + 'px';
    labels.style.height = rect.height + 'px';
    L.cells.forEach((c, i) => {
      const el = labelEls[i];
      if (!el) return;
      const off = c.kind === 'store' ? 0 : (c.owner === 0 ? 1 : -1) * (c.r + 0.16);
      c.kind === 'store' ? vtmp.copy(toWorld(c.x, c.y + (c.owner === 0 ? 1 : -1) * (c.ry + 0.2), TOP)) : vtmp.copy(toWorld(c.x, c.y + off, TOP));
      vtmp.applyMatrix4(root.matrixWorld).project(camera);
      const hidden = hideSide != null && c.owner === hideSide && c.kind === 'pit';
      const txt = hidden ? '?' : String(model.count(i));
      if (el.textContent !== txt) { el.textContent = txt; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
      el.style.transform = `translate(${((vtmp.x + 1) / 2 * w).toFixed(1)}px, ${((1 - vtmp.y) / 2 * h).toFixed(1)}px) translate(-50%,-50%)`;
    });
  }

  // ---------------------------------------------------------------- input
  const ray = new THREE.Raycaster();
  function pick(cx, cy) {
    const r = canvas.getBoundingClientRect();
    const v = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v, camera);
    const hit = ray.intersectObjects(cellMeshes, false)[0];
    return hit ? hit.object.userData.cell : null;
  }
  canvas.addEventListener('pointerdown', (e) => {
    drag.on = true; drag.x = e.clientX; drag.y = e.clientY; drag.moved = false;
  });
  addEventListener('pointermove', (e) => {
    if (!drag.on) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 6) drag.moved = true;
    if (drag.moved && pick(drag.x, drag.y) == null) {
      drag.tyaw = Math.max(-0.5, Math.min(0.5, dx / w * 1.2));
      drag.tpitch = Math.max(-0.35, Math.min(0.3, dy / h * 0.8));
    }
  });
  addEventListener('pointerup', () => { drag.on = false; });

  const api = {
    kind: '3d',
    get model() { return model; },
    setGame(st, opt = {}) {
      const skinChanged = opt.seedSkin && opt.seedSkin !== o.seedSkin;
      Object.assign(o, opt);
      state = st;
      if (skinChanged) resetSeeds();
      if (!model || model.layout.pits !== st.rules.pits) { resetSeeds(); model = createSeedModel(st.rules.pits); }
      model.setCounts(st.board);
      rim.color.set(o.accent);
      buildBoard();
      frameCamera();
    },
    setState(st) { state = st; },
    setCounts(board) { if (model) model.setCounts(board); },
    async play(events, hooks = {}, speed = 1) {
      const wrapped = {
        ...hooks,
        onCapture: (c, to, n) => { burst(c, 'capture', n ? '+' + n : null); hooks.onCapture && hooks.onCapture(c, to, n); },
      };
      await model.play(events, wrapped, speed);
    },
    reconcile(board) { if (model) model.reconcile(board); },
    setHighlights(h2) { hi = { legal: [], focus: null, hint: null, landing: null, ...h2 }; },
    setHideCounts(side) { hideSide = side; },
    hitTest(cx, cy) { return drag.moved ? null : pick(cx, cy); },
    cellScreen(cell) {
      const r = canvas.getBoundingClientRect();
      const c = model.layout.cells[cell];
      const v = toWorld(c.x, c.y, TOP).applyMatrix4(root.matrixWorld).project(camera);
      return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
    },
    frame,
    resize,
    shake(s = 1) { if (!o.reducedMotion) { shakeT = 0.4; shakeS = s; } },
    burst,
    setOptions(opt) {
      const seedChanged = opt.seedSkin && opt.seedSkin !== o.seedSkin;
      Object.assign(o, opt);
      if (seedChanged) resetSeeds();
      if (model) buildBoard();
    },
    setVisible(v) { labels.hidden = !v; },
    destroy() { labels.remove(); renderer.dispose(); },
  };
  resize();
  return api;
}

/** A small studio scene for the environment map (soft lights, warm walls). */
function envScene() {
  const s = new THREE.Scene();
  const geo = new THREE.SphereGeometry(10, 32, 16);
  const mat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true });
  const col = [];
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 10;
    const c = new THREE.Color().setHSL(0.08, 0.35, 0.15 + Math.max(0, y) * 0.55);
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  s.add(new THREE.Mesh(geo, mat));
  const lightGeo = new THREE.PlaneGeometry(6, 3);
  const lm = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const l1 = new THREE.Mesh(lightGeo, lm);
  l1.position.set(-3, 7, 3); l1.lookAt(0, 0, 0);
  const l2 = new THREE.Mesh(lightGeo, new THREE.MeshBasicMaterial({ color: 0xffd8a0, side: THREE.DoubleSide }));
  l2.position.set(6, 3, -4); l2.lookAt(0, 0, 0);
  s.add(l1, l2);
  return s;
}
