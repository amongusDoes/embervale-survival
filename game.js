import * as THREE from 'https://esm.sh/three@0.170.0';
import {
  GRID_W,
  GRID_H,
  TILES,
  NODES,
  STRUCTURES,
  RECIPES,
  ERAS,
  createInitialState,
  getTimePhase,
  canAfford,
  movePlayer,
  interactTile,
  buildStructure,
  craftRecipe,
  eatFood,
  stepTick,
  hasStructureType,
} from './engine.js';

const SAVE_KEY = 'embervale_survival_save_v1';
const TILE_SIZE = 2.0;

const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#87b5c9');
scene.fog = new THREE.FogExp2('#87b5c9', 0.018);

const camera = new THREE.PerspectiveCamera(44, 4 / 3, 0.1, 180);

// Lighting
const hemiLight = new THREE.HemisphereLight('#fff5e4', '#31493c', 0.9);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight('#fff1d0', 1.45);
sunLight.position.set(22, 34, 18);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.near = 5;
sunLight.shadow.camera.far = 90;
const d = 28;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

// Groups
const terrainGroup = new THREE.Group();
const objectsGroup = new THREE.Group();
const wispsGroup = new THREE.Group();
scene.add(terrainGroup, objectsGroup, wispsGroup);

// Cozy Low-Poly Materials
const mat = {
  water: new THREE.MeshStandardMaterial({ color: '#3b82a6', roughness: 0.25, metalness: 0.1, flatShading: true }),
  grass: new THREE.MeshStandardMaterial({ color: '#6ba368', roughness: 0.9, flatShading: true }),
  forest: new THREE.MeshStandardMaterial({ color: '#518a58', roughness: 0.9, flatShading: true }),
  rock: new THREE.MeshStandardMaterial({ color: '#7c8594', roughness: 0.85, flatShading: true }),
  crystalGround: new THREE.MeshStandardMaterial({ color: '#4c5b7d', roughness: 0.75, flatShading: true }),
  trunk: new THREE.MeshStandardMaterial({ color: '#7c5338', roughness: 0.9, flatShading: true }),
  leaves: new THREE.MeshStandardMaterial({ color: '#3d7a47', roughness: 0.85, flatShading: true }),
  leavesAlt: new THREE.MeshStandardMaterial({ color: '#4f9456', roughness: 0.85, flatShading: true }),
  stone: new THREE.MeshStandardMaterial({ color: '#949eab', roughness: 0.8, flatShading: true }),
  iron: new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.35, metalness: 0.65, flatShading: true }),
  berry: new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.4, flatShading: true }),
  crystal: new THREE.MeshStandardMaterial({ color: '#22d3ee', emissive: '#0891b2', emissiveIntensity: 0.65, roughness: 0.2, flatShading: true }),
  wood: new THREE.MeshStandardMaterial({ color: '#a16207', roughness: 0.85, flatShading: true }),
  roof: new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.8, flatShading: true }),
  flame: new THREE.MeshStandardMaterial({ color: '#fb923c', emissive: '#f97316', emissiveIntensity: 1.4, flatShading: true }),
  wisp: new THREE.MeshStandardMaterial({ color: '#c084fc', emissive: '#9333ea', emissiveIntensity: 1.1, flatShading: true }),
  highlight: new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.32, side: THREE.DoubleSide }),
};

// Player Low-Poly Mesh
const playerGroup = new THREE.Group();
const cloakMesh = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.95, 6), new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.8, flatShading: true }));
cloakMesh.position.y = 0.55;
cloakMesh.castShadow = true;
const headMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 0), new THREE.MeshStandardMaterial({ color: '#fde68a', roughness: 0.7, flatShading: true }));
headMesh.position.y = 1.12;
headMesh.castShadow = true;
const hatMesh = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.36, 6), new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.8, flatShading: true }));
hatMesh.position.y = 1.34;
hatMesh.castShadow = true;
const lanternMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.14), mat.flame);
lanternMesh.position.set(0.36, 0.72, 0.18);
const playerLight = new THREE.PointLight('#fbbf24', 1.2, 8);
playerLight.position.set(0.36, 0.85, 0.18);
playerGroup.add(cloakMesh, headMesh, hatMesh, lanternMesh, playerLight);
scene.add(playerGroup);

// Hover / Build cursor
const cursorMesh = new THREE.Mesh(new THREE.PlaneGeometry(TILE_SIZE * 0.92, TILE_SIZE * 0.92), mat.highlight);
cursorMesh.rotation.x = -Math.PI / 2;
cursorMesh.position.y = 0.22;
cursorMesh.visible = false;
scene.add(cursorMesh);

// Game State
let state = createInitialState(Date.now() % 1000000);
let paused = false;
let speed = 1;
let buildMode = null;
let tickAccumulator = 0;
let lastTime = performance.now();

// Camera Orbit State
let camYaw = Math.PI / 4;
let camDist = 18;
let isDragging = false;
let dragMoved = false;
let prevMouse = { x: 0, y: 0 };

const tileMeshes = [];
const animatedProps = [];
const tilePickables = [];

function gridToWorld(gx, gy) {
  return {
    x: (gx - GRID_W / 2 + 0.5) * TILE_SIZE,
    z: (gy - GRID_H / 2 + 0.5) * TILE_SIZE,
  };
}

function buildTerrain() {
  terrainGroup.clear();
  tilePickables.length = 0;
  for (let y = 0; y < GRID_H; y++) {
    tileMeshes[y] = [];
    for (let x = 0; x < GRID_W; x++) {
      const t = state.tiles[y][x];
      const isWater = t === TILES.WATER;
      const h = isWater ? 0.25 : 0.4 + ((x * 7 + y * 13) % 3) * 0.04;
      const geo = new THREE.BoxGeometry(TILE_SIZE * 0.98, h, TILE_SIZE * 0.98);
      const m = mat[t === TILES.CRYSTAL_GROUND ? 'crystalGround' : t] || mat.grass;
      const mesh = new THREE.Mesh(geo, m);
      const pos = gridToWorld(x, y);
      mesh.position.set(pos.x, isWater ? -0.1 : h / 2 - 0.2, pos.z);
      mesh.receiveShadow = true;
      mesh.userData = { gx: x, gy: y };
      terrainGroup.add(mesh);
      tileMeshes[y][x] = mesh;
      tilePickables.push(mesh);
    }
  }
}

function makeTree(x, y) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.8, 5), mat.trunk);
  trunk.position.y = 0.4;
  trunk.castShadow = true;
  const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.1, 6), mat.leaves);
  c1.position.y = 1.15;
  c1.castShadow = true;
  const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.9, 6), mat.leavesAlt);
  c2.position.y = 1.75;
  c2.castShadow = true;
  g.add(trunk, c1, c2);
  const pos = gridToWorld(x, y);
  g.position.set(pos.x, 0.2, pos.z);
  g.userData = { type: 'sway', phase: x * 0.7 + y * 1.1 };
  animatedProps.push(g);
  return g;
}

function makeBoulder(x, y, isIron = false) {
  const g = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), isIron ? mat.rock : mat.stone);
  rock.scale.set(1.1, 0.78, 0.95);
  rock.position.y = 0.35;
  rock.rotation.y = (x + y) * 0.8;
  rock.castShadow = true;
  rock.receiveShadow = true;
  g.add(rock);
  if (isIron) {
    const ore = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), mat.iron);
    ore.position.set(0.25, 0.6, 0.15);
    ore.castShadow = true;
    g.add(ore);
  }
  const pos = gridToWorld(x, y);
  g.position.set(pos.x, 0.2, pos.z);
  return g;
}

function makeBerryBush(x, y) {
  const g = new THREE.Group();
  const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 0), mat.leavesAlt);
  bush.position.y = 0.38;
  bush.castShadow = true;
  g.add(bush);
  const offsets = [[0.25, 0.55, 0.2], [-0.22, 0.5, 0.24], [0.05, 0.62, -0.25]];
  for (const [bx, by, bz] of offsets) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), mat.berry);
    b.position.set(bx, by, bz);
    g.add(b);
  }
  const pos = gridToWorld(x, y);
  g.position.set(pos.x, 0.2, pos.z);
  return g;
}

function makeCrystalNode(x, y) {
  const g = new THREE.Group();
  const c1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), mat.crystal);
  c1.scale.set(0.7, 1.5, 0.7);
  c1.position.y = 0.65;
  c1.castShadow = true;
  const c2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), mat.crystal);
  c2.scale.set(0.7, 1.2, 0.7);
  c2.position.set(0.32, 0.42, 0.15);
  c2.rotation.z = -0.4;
  g.add(c1, c2);
  const pos = gridToWorld(x, y);
  g.position.set(pos.x, 0.2, pos.z);
  g.userData = { type: 'bob', target: c1, phase: x + y };
  animatedProps.push(g);
  return g;
}

function makeStructure(id, x, y) {
  const g = new THREE.Group();
  const pos = gridToWorld(x, y);
  g.position.set(pos.x, 0.2, pos.z);

  if (id === 'campfire') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), mat.stone);
      s.position.set(Math.cos(a) * 0.45, 0.1, Math.sin(a) * 0.45);
      g.add(s);
    }
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.62, 5), mat.flame);
    flame.position.y = 0.35;
    const light = new THREE.PointLight('#fb923c', 2.4, 11);
    light.position.y = 0.7;
    light.castShadow = true;
    g.add(flame, light);
    g.userData = { type: 'flicker', target: flame, light, phase: x * 2 + y };
    animatedProps.push(g);
  } else if (id === 'wall') {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.15, 0.65), mat.wood);
    wall.position.y = 0.58;
    wall.castShadow = true;
    wall.receiveShadow = true;
    g.add(wall);
  } else if (id === 'workshop') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 1.3), mat.wood);
    base.position.y = 0.5;
    base.castShadow = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.25, 0.8, 4), mat.roof);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 1.4;
    roof.castShadow = true;
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), mat.flame);
    lamp.position.set(0.65, 0.75, 0.68);
    g.add(base, roof, lamp);
  } else if (id === 'planter') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.35, 1.4), mat.wood);
    box.position.y = 0.18;
    box.castShadow = true;
    const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), mat.leavesAlt);
    shrub.position.y = 0.52;
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), mat.berry);
    b1.position.set(0.2, 0.65, 0.2);
    g.add(box, shrub, b1);
  } else if (id === 'beacon') {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.52, 0.9, 6), mat.stone);
    ped.position.y = 0.45;
    ped.castShadow = true;
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), mat.crystal);
    orb.position.y = 1.4;
    const light = new THREE.PointLight('#38bdf8', 3.0, 18);
    light.position.y = 1.6;
    g.add(ped, orb, light);
    g.userData = { type: 'spin', target: orb, phase: x + y };
    animatedProps.push(g);
  }
  return g;
}

function syncWorldObjects() {
  objectsGroup.clear();
  animatedProps.length = 0;

  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const n = state.nodes[y][x];
      if (n) {
        if (n.type === NODES.TREE) objectsGroup.add(makeTree(x, y));
        else if (n.type === NODES.BOULDER) objectsGroup.add(makeBoulder(x, y, false));
        else if (n.type === NODES.IRON_VEIN) objectsGroup.add(makeBoulder(x, y, true));
        else if (n.type === NODES.BERRY_BUSH) objectsGroup.add(makeBerryBush(x, y));
        else if (n.type === NODES.CRYSTAL_NODE) objectsGroup.add(makeCrystalNode(x, y));
      }
      const s = state.structures[y][x];
      if (s) {
        objectsGroup.add(makeStructure(s.id, x, y));
      }
    }
  }

  wispsGroup.clear();
  for (const w of state.wisps) {
    const wm = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 0), mat.wisp);
    const pos = gridToWorld(w.x, w.y);
    wm.position.set(pos.x, 1.0, pos.z);
    wispsGroup.add(wm);
  }
}

// UI Elements
const els = {
  titleOverlay: document.getElementById('title-overlay'),
  btnNew: document.getElementById('btn-new-game'),
  btnContinue: document.getElementById('btn-continue-game'),
  eraBadge: document.getElementById('era-badge'),
  eraSubtitle: document.getElementById('era-subtitle'),
  levelLabel: document.getElementById('level-label'),
  xpLabel: document.getElementById('xp-label'),
  xpBar: document.getElementById('xp-bar'),
  hpVal: document.getElementById('hp-val'),
  hpBar: document.getElementById('hp-bar'),
  hungerVal: document.getElementById('hunger-val'),
  hungerBar: document.getElementById('hunger-bar'),
  warmthVal: document.getElementById('warmth-val'),
  warmthBar: document.getElementById('warmth-bar'),
  sceneImg: document.getElementById('scene-img'),
  sceneTitle: document.getElementById('scene-title'),
  sceneTag: document.getElementById('scene-tag'),
  dayLabel: document.getElementById('day-label'),
  phaseLabel: document.getElementById('phase-label'),
  toolBadges: document.getElementById('tool-badges'),
  invGrid: document.getElementById('inv-grid'),
  buildList: document.getElementById('build-list'),
  craftList: document.getElementById('craft-list'),
  logBox: document.getElementById('log-box'),
  buildBanner: document.getElementById('build-banner'),
  buildBannerText: document.getElementById('build-banner-text'),
};

function saveGame() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  state.logs.unshift('Expedition progress saved.');
  renderUI();
}

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

if (loadGame()) els.btnContinue.hidden = false;

els.btnNew.addEventListener('click', () => {
  state = createInitialState(Date.now() % 1000000);
  buildMode = null;
  paused = false;
  els.titleOverlay.hidden = true;
  buildTerrain();
  syncWorldObjects();
  renderUI();
});

els.btnContinue.addEventListener('click', () => {
  const saved = loadGame();
  if (saved) state = saved;
  buildMode = null;
  paused = false;
  els.titleOverlay.hidden = true;
  buildTerrain();
  syncWorldObjects();
  renderUI();
});

document.getElementById('btn-pause').addEventListener('click', (e) => {
  paused = !paused;
  e.target.textContent = paused ? 'Resume' : 'Pause';
});

document.getElementById('btn-speed').addEventListener('click', (e) => {
  speed = speed === 1 ? 2 : 1;
  e.target.textContent = `${speed}x`;
});

document.getElementById('btn-save').addEventListener('click', saveGame);

document.getElementById('btn-reset').addEventListener('click', () => {
  state = createInitialState(Date.now() % 1000000);
  buildMode = null;
  paused = false;
  buildTerrain();
  syncWorldObjects();
  renderUI();
});

document.getElementById('btn-eat-berries').addEventListener('click', () => {
  eatFood(state, 'berries');
  renderUI();
});

document.getElementById('btn-eat-ration').addEventListener('click', () => {
  eatFood(state, 'ration');
  renderUI();
});

document.getElementById('btn-cancel-build').addEventListener('click', () => {
  buildMode = null;
  renderUI();
});

document.querySelectorAll('.dpad-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    handleMove(Number(btn.dataset.dx), Number(btn.dataset.dy));
  });
});

function handleMove(dx, dy) {
  const prevX = state.player.x;
  const prevY = state.player.y;
  movePlayer(state, dx, dy);
  if (dx !== 0 || dy !== 0) {
    playerGroup.rotation.y = Math.atan2(dx, dy);
  }
  if (prevX === state.player.x && prevY === state.player.y) {
    syncWorldObjects();
  }
  renderUI();
}

window.addEventListener('keydown', (e) => {
  if (!els.titleOverlay.hidden) return;
  if (e.key === 'Escape' && buildMode) {
    buildMode = null;
    renderUI();
    return;
  }
  const map = {
    ArrowUp: [0, -1], w: [0, -1], W: [0, -1],
    ArrowDown: [0, 1], s: [0, 1], S: [0, 1],
    ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0],
    ArrowRight: [1, 0], d: [1, 0], D: [1, 0],
  };
  if (map[e.key]) {
    e.preventDefault();
    handleMove(map[e.key][0], map[e.key][1]);
  }
});

// Raycasting & Orbit Camera Controls
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

function pickTile(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(tilePickables, false);
  return hits.length > 0 ? hits[0].object.userData : null;
}

canvas.addEventListener('pointerdown', (e) => {
  isDragging = true;
  dragMoved = false;
  prevMouse = { x: e.clientX, y: e.clientY };
});

window.addEventListener('pointermove', (e) => {
  if (isDragging) {
    const dx = e.clientX - prevMouse.x;
    if (Math.abs(dx) > 4) dragMoved = true;
    camYaw -= dx * 0.008;
    prevMouse = { x: e.clientX, y: e.clientY };
  }
  const hit = pickTile(e.clientX, e.clientY);
  if (hit) {
    const pos = gridToWorld(hit.gx, hit.gy);
    cursorMesh.position.set(pos.x, 0.24, pos.z);
    cursorMesh.visible = true;
  } else {
    cursorMesh.visible = false;
  }
});

window.addEventListener('pointerup', (e) => {
  if (!isDragging) return;
  isDragging = false;
  if (dragMoved || e.target !== canvas) return;

  const hit = pickTile(e.clientX, e.clientY);
  if (!hit) return;
  const { gx, gy } = hit;

  if (buildMode) {
    const res = buildStructure(state, buildMode, gx, gy);
    if (res.ok) {
      buildMode = null;
      syncWorldObjects();
    }
    renderUI();
    return;
  }

  const dx = gx - state.player.x;
  const dy = gy - state.player.y;
  if (Math.abs(dx) + Math.abs(dy) === 1) {
    const res = interactTile(state, gx, gy);
    if (res.ok) {
      syncWorldObjects();
    } else if (res.reason === 'empty') {
      handleMove(dx, dy);
      return;
    }
    renderUI();
  } else if (Math.abs(dx) + Math.abs(dy) > 1) {
    const stepX = Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : 0;
    const stepY = Math.abs(dy) > Math.abs(dx) ? Math.sign(dy) : 0;
    handleMove(stepX, stepY);
  }
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  camDist = Math.max(9, Math.min(32, camDist + e.deltaY * 0.015));
}, { passive: false });

function formatCost(cost) {
  return Object.entries(cost).map(([k, v]) => `${v} ${k}`).join(' · ');
}

function renderUI() {
  const eraInfo = ERAS.find((e) => e.id === state.era) || ERAS[0];
  els.eraBadge.textContent = `Era ${eraInfo.id} · ${eraInfo.name}`;
  els.eraSubtitle.textContent = eraInfo.subtitle;

  const xpNeed = state.player.level * 50;
  els.levelLabel.textContent = `Level ${state.player.level}`;
  els.xpLabel.textContent = `${state.player.xp} / ${xpNeed} XP`;
  els.xpBar.style.width = `${Math.min(100, (state.player.xp / xpNeed) * 100)}%`;

  els.hpVal.textContent = state.player.hp;
  els.hpBar.style.width = `${state.player.hp}%`;
  els.hungerVal.textContent = state.player.hunger;
  els.hungerBar.style.width = `${state.player.hunger}%`;
  els.warmthVal.textContent = state.player.warmth;
  els.warmthBar.style.width = `${state.player.warmth}%`;

  const phase = getTimePhase(state.tick);
  els.dayLabel.textContent = `Day ${state.day}`;
  els.phaseLabel.textContent = phase.name;

  const tools = [];
  if (state.player.axeLevel >= 2) tools.push('Stone Axe');
  if (state.player.pickLevel === 2) tools.push('Stone Pick');
  if (state.player.pickLevel >= 3) tools.push('Iron Pick');
  if (state.player.hasLantern) tools.push('Aether Lantern');
  if (state.player.hasBlade) tools.push('Ember Blade');
  els.toolBadges.textContent = tools.join(' · ');

  const currentTile = state.tiles[state.player.y][state.player.x];
  if (currentTile === TILES.CRYSTAL_GROUND || state.era >= 3) {
    els.sceneImg.src = 'assets/crystal-cavern.jpg';
    els.sceneTitle.textContent = 'Crystal Hollow';
    els.sceneTag.textContent = 'Aether Zone';
  } else if (phase.isNight || hasStructureType(state, 'campfire')) {
    els.sceneImg.src = 'assets/camp-night.jpg';
    els.sceneTitle.textContent = 'Woodland Basecamp';
    els.sceneTag.textContent = phase.name;
  } else {
    els.sceneImg.src = 'assets/title-world.jpg';
    els.sceneTitle.textContent = 'Emerald Frontier';
    els.sceneTag.textContent = phase.name;
  }

  els.buildBanner.hidden = !buildMode;
  if (buildMode) {
    const def = Object.values(STRUCTURES).find((s) => s.id === buildMode);
    els.buildBannerText.textContent = `Placing ${def.name}: click an open 3D tile within 2 steps`;
  }

  const invItems = [
    ['wood', 'Wood'],
    ['stone', 'Stone'],
    ['berries', 'Berries'],
    ['iron', 'Iron Ore'],
    ['crystal', 'Crystal'],
    ['ration', 'Rations'],
  ];
  els.invGrid.innerHTML = invItems
    .map(([k, label]) => `<div class="inv-item"><span class="inv-count">${state.inventory[k] || 0}</span><span class="inv-name">${label}</span></div>`)
    .join('');

  els.buildList.innerHTML = Object.values(STRUCTURES)
    .map((s) => {
      const affordable = canAfford(state.inventory, s.cost);
      const locked = state.era < s.era;
      const active = buildMode === s.id;
      return `
        <div class="action-card ${active ? 'active-build' : ''}">
          <div class="action-card-top">
            <span class="action-card-title">${s.name}</span>
            <button class="btn btn-sm" data-build="${s.id}" ${!affordable || locked ? 'disabled' : ''}>
              ${locked ? `Era ${s.era}` : active ? 'Selected' : 'Place'}
            </button>
          </div>
          <div class="action-card-desc">${s.desc}</div>
          <div class="action-card-cost">${formatCost(s.cost)}</div>
        </div>
      `;
    })
    .join('');

  els.buildList.querySelectorAll('[data-build]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.build;
      buildMode = buildMode === id ? null : id;
      renderUI();
    });
  });

  els.craftList.innerHTML = Object.values(RECIPES)
    .map((r) => {
      const affordable = canAfford(state.inventory, r.cost);
      const locked = state.era < r.era;
      return `
        <div class="action-card">
          <div class="action-card-top">
            <span class="action-card-title">${r.name}</span>
            <button class="btn btn-sm" data-craft="${r.id}" ${!affordable || locked ? 'disabled' : ''}>
              ${locked ? `Era ${r.era}` : 'Craft'}
            </button>
          </div>
          <div class="action-card-desc">${r.desc}</div>
          <div class="action-card-cost">${formatCost(r.cost)}</div>
        </div>
      `;
    })
    .join('');

  els.craftList.querySelectorAll('[data-craft]').forEach((btn) => {
    btn.addEventListener('click', () => {
      craftRecipe(state, btn.dataset.craft);
      renderUI();
    });
  });

  els.logBox.innerHTML = state.logs.slice(0, 8).map((l) => `<div>${l}</div>`).join('');
}

function resizeCanvas() {
  const wrap = canvas.parentElement;
  const w = Math.min(wrap.clientWidth - 16, 820);
  const h = Math.round(w * 0.72);
  if (canvas.width !== w || canvas.height !== h) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
}

const daySky = new THREE.Color('#8ec5db');
const duskSky = new THREE.Color('#c97a63');
const nightSky = new THREE.Color('#131b30');

function loop(now) {
  const dt = (now - lastTime) / 1000;
  lastTime = now;
  resizeCanvas();

  if (!paused && els.titleOverlay.hidden && !state.gameOver) {
    tickAccumulator += dt * speed;
    if (tickAccumulator >= 0.75) {
      tickAccumulator = 0;
      const prevWisps = state.wisps.length;
      stepTick(state);
      if (state.wisps.length !== prevWisps || state.wisps.length > 0) {
        syncWorldObjects();
      }
      renderUI();
    }
  }

  // Smooth player movement
  const targetPos = gridToWorld(state.player.x, state.player.y);
  playerGroup.position.x += (targetPos.x - playerGroup.position.x) * 0.22;
  playerGroup.position.z += (targetPos.z - playerGroup.position.z) * 0.22;
  playerGroup.position.y = 0.2 + Math.sin(now * 0.005) * 0.03;

  // Smooth camera follow + orbit
  const camX = playerGroup.position.x + Math.sin(camYaw) * camDist;
  const camZ = playerGroup.position.z + Math.cos(camYaw) * camDist;
  camera.position.set(camX, camDist * 0.78, camZ);
  camera.lookAt(playerGroup.position.x, 0.5, playerGroup.position.z);

  // Cozy atmosphere transitions
  const phase = getTimePhase(state.tick);
  const targetSky = phase.name === 'Night' ? nightSky : phase.name === 'Dusk' ? duskSky : daySky;
  scene.background.lerp(targetSky, 0.04);
  scene.fog.color.copy(scene.background);
  sunLight.intensity += ((phase.isNight ? 0.25 : phase.name === 'Dusk' ? 0.85 : 1.45) - sunLight.intensity) * 0.05;
  hemiLight.intensity += ((phase.isNight ? 0.35 : 0.9) - hemiLight.intensity) * 0.05;
  playerLight.intensity = phase.isNight || state.player.hasLantern ? 2.2 : 0.6;

  // Animate cozy props
  for (const prop of animatedProps) {
    const u = prop.userData;
    if (u.type === 'sway') {
      prop.rotation.z = Math.sin(now * 0.0018 + u.phase) * 0.03;
    } else if (u.type === 'bob') {
      u.target.position.y = 0.65 + Math.sin(now * 0.003 + u.phase) * 0.08;
      u.target.rotation.y += 0.012;
    } else if (u.type === 'flicker') {
      const f = 1 + Math.sin(now * 0.012 + u.phase) * 0.16;
      u.target.scale.set(1, f, 1);
      u.light.intensity = 2.0 + Math.sin(now * 0.015 + u.phase) * 0.5;
    } else if (u.type === 'spin') {
      u.target.rotation.y += 0.02;
      u.target.position.y = 1.4 + Math.sin(now * 0.003 + u.phase) * 0.08;
    }
  }

  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

buildTerrain();
syncWorldObjects();
renderUI();
requestAnimationFrame(loop);
