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
const TILE_SIZE = 32;

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

let state = createInitialState(Date.now() % 1000000);
let paused = false;
let speed = 1;
let buildMode = null;
let floatingTexts = [];
let tickAccumulator = 0;
let lastTime = performance.now();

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

function spawnFloat(x, y, text, color = '#fde68a') {
  floatingTexts.push({
    x: x * TILE_SIZE + TILE_SIZE / 2,
    y: y * TILE_SIZE + 8,
    text,
    color,
    life: 1.0,
  });
}

function saveGame() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  state.logs.unshift('Expedition progress saved.');
  renderUI();
}

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

if (loadGame()) {
  els.btnContinue.hidden = false;
}

els.btnNew.addEventListener('click', () => {
  state = createInitialState(Date.now() % 1000000);
  buildMode = null;
  paused = false;
  els.titleOverlay.hidden = true;
  renderUI();
});

els.btnContinue.addEventListener('click', () => {
  const saved = loadGame();
  if (saved) state = saved;
  buildMode = null;
  paused = false;
  els.titleOverlay.hidden = true;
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
  renderUI();
});

document.getElementById('btn-eat-berries').addEventListener('click', () => {
  if (eatFood(state, 'berries').ok) spawnFloat(state.player.x, state.player.y, '+15 Hunger', '#4ade80');
  renderUI();
});

document.getElementById('btn-eat-ration').addEventListener('click', () => {
  if (eatFood(state, 'ration').ok) spawnFloat(state.player.x, state.player.y, '+35 Hunger', '#fbbf24');
  renderUI();
});

document.getElementById('btn-cancel-build').addEventListener('click', () => {
  buildMode = null;
  renderUI();
});

document.querySelectorAll('.dpad-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const dx = Number(btn.dataset.dx);
    const dy = Number(btn.dataset.dy);
    handleMove(dx, dy);
  });
});

function handleMove(dx, dy) {
  const px = state.player.x;
  const py = state.player.y;
  const res = movePlayer(state, dx, dy);
  if (res.harvested && res.gained) {
    const label = Object.entries(res.gained).map(([k, v]) => `+${v} ${k}`).join(' ');
    spawnFloat(px + dx, py + dy, label);
  } else if (res.banished) {
    spawnFloat(px + dx, py + dy, '+1 Crystal', '#38bdf8');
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

canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const tx = Math.floor(((e.clientX - rect.left) * scaleX) / TILE_SIZE);
  const ty = Math.floor(((e.clientY - rect.top) * scaleY) / TILE_SIZE);

  if (buildMode) {
    const res = buildStructure(state, buildMode, tx, ty);
    if (res.ok) {
      spawnFloat(tx, ty, `Built!`, '#fbbf24');
      buildMode = null;
    } else {
      spawnFloat(tx, ty, res.reason || 'Cannot build', '#f87171');
    }
    renderUI();
    return;
  }

  const dx = tx - state.player.x;
  const dy = ty - state.player.y;
  if (Math.abs(dx) + Math.abs(dy) === 1) {
    const res = interactTile(state, tx, ty);
    if (res.harvested && res.gained) {
      const label = Object.entries(res.gained).map(([k, v]) => `+${v} ${k}`).join(' ');
      spawnFloat(tx, ty, label);
    } else if (!res.ok && res.reason === 'empty') {
      handleMove(dx, dy);
    }
    renderUI();
  } else if (Math.abs(dx) + Math.abs(dy) > 1) {
    const stepX = Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : 0;
    const stepY = Math.abs(dy) > Math.abs(dx) ? Math.sign(dy) : 0;
    handleMove(stepX, stepY);
  }
});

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
    els.buildBannerText.textContent = `Placing ${def.name}: click an open tile within 2 steps`;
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
      const res = craftRecipe(state, btn.dataset.craft);
      if (res.ok) spawnFloat(state.player.x, state.player.y, 'Crafted!', '#c084fc');
      else spawnFloat(state.player.x, state.player.y, res.reason || 'Locked', '#f87171');
      renderUI();
    });
  });

  els.logBox.innerHTML = state.logs.slice(0, 8).map((l) => `<div>${l}</div>`).join('');
}

function drawWorld(now) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const tileColors = {
    [TILES.WATER]: '#143652',
    [TILES.GRASS]: '#23472c',
    [TILES.FOREST]: '#1a3824',
    [TILES.ROCK]: '#3b424d',
    [TILES.CRYSTAL_GROUND]: '#1f2b44',
  };

  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const px = x * TILE_SIZE;
      const py = y * TILE_SIZE;
      const t = state.tiles[y][x];
      ctx.fillStyle = tileColors[t] || '#23472c';
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.strokeRect(px, py, TILE_SIZE, TILE_SIZE);

      if (buildMode && Math.abs(x - state.player.x) + Math.abs(y - state.player.y) <= 2 && t !== TILES.WATER && !state.nodes[y][x] && !state.structures[y][x]) {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
        ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      }

      const n = state.nodes[y][x];
      if (n) {
        if (n.type === NODES.TREE) {
          ctx.fillStyle = '#5c3a21';
          ctx.fillRect(px + 13, py + 18, 6, 10);
          ctx.fillStyle = '#2e7d32';
          ctx.beginPath();
          ctx.arc(px + 16, py + 14, 10, 0, Math.PI * 2);
          ctx.fill();
        } else if (n.type === NODES.BOULDER) {
          ctx.fillStyle = '#788496';
          ctx.beginPath();
          ctx.arc(px + 16, py + 18, 9, 0, Math.PI * 2);
          ctx.fill();
        } else if (n.type === NODES.BERRY_BUSH) {
          ctx.fillStyle = '#2f6f3e';
          ctx.beginPath();
          ctx.arc(px + 16, py + 17, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(px + 12, py + 14, 3, 3);
          ctx.fillRect(px + 18, py + 16, 3, 3);
        } else if (n.type === NODES.IRON_VEIN) {
          ctx.fillStyle = '#475569';
          ctx.fillRect(px + 7, py + 9, 18, 16);
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(px + 11, py + 13, 5, 5);
        } else if (n.type === NODES.CRYSTAL_NODE) {
          ctx.fillStyle = '#22d3ee';
          ctx.beginPath();
          ctx.moveTo(px + 16, py + 5);
          ctx.lineTo(px + 24, py + 24);
          ctx.lineTo(px + 8, py + 24);
          ctx.closePath();
          ctx.fill();
        }
      }

      const s = state.structures[y][x];
      if (s) {
        if (s.id === 'campfire') {
          const pulse = 5 + Math.sin(now / 120) * 1.5;
          ctx.fillStyle = '#57534e';
          ctx.beginPath();
          ctx.arc(px + 16, py + 18, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.arc(px + 16, py + 16, pulse, 0, Math.PI * 2);
          ctx.fill();
        } else if (s.id === 'wall') {
          ctx.fillStyle = '#854d0e';
          ctx.fillRect(px + 3, py + 3, TILE_SIZE - 6, TILE_SIZE - 6);
          ctx.strokeStyle = '#ca8a04';
          ctx.strokeRect(px + 5, py + 5, TILE_SIZE - 10, TILE_SIZE - 10);
        } else if (s.id === 'workshop') {
          ctx.fillStyle = '#7c2d12';
          ctx.fillRect(px + 3, py + 6, TILE_SIZE - 6, TILE_SIZE - 9);
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(px + 10, py + 14, 12, 8);
        } else if (s.id === 'planter') {
          ctx.fillStyle = '#4d7c0f';
          ctx.fillRect(px + 4, py + 6, TILE_SIZE - 8, TILE_SIZE - 12);
          ctx.fillStyle = '#f43f5e';
          ctx.fillRect(px + 10, py + 12, 4, 4);
          ctx.fillRect(px + 18, py + 16, 4, 4);
        } else if (s.id === 'beacon') {
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(px + 16, py + 16, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#e0f2fe';
          ctx.beginPath();
          ctx.arc(px + 16, py + 16, 4 + Math.sin(now / 180), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  for (const w of state.wisps) {
    const wx = w.x * TILE_SIZE + 16;
    const wy = w.y * TILE_SIZE + 16;
    ctx.fillStyle = 'rgba(168, 85, 247, 0.85)';
    ctx.beginPath();
    ctx.arc(wx, wy, 9 + Math.sin(now / 140) * 2, 0, Math.PI * 2);
    ctx.fill();
  }

  const ppx = state.player.x * TILE_SIZE + 16;
  const ppy = state.player.y * TILE_SIZE + 16;
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(ppx, ppy, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.lineWidth = 1;

  const phase = getTimePhase(state.tick);
  if (phase.darkness > 0) {
    ctx.fillStyle = `rgba(6, 10, 20, ${phase.darkness})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  floatingTexts = floatingTexts.filter((f) => f.life > 0);
  for (const f of floatingTexts) {
    ctx.fillStyle = f.color;
    ctx.globalAlpha = Math.max(0, f.life);
    ctx.font = 'bold 12px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(f.text, f.x, f.y);
    f.y -= 0.45;
    f.life -= 0.018;
  }
  ctx.globalAlpha = 1;
}

function loop(now) {
  const dt = (now - lastTime) / 1000;
  lastTime = now;

  if (!paused && els.titleOverlay.hidden && !state.gameOver) {
    tickAccumulator += dt * speed;
    if (tickAccumulator >= 0.75) {
      tickAccumulator = 0;
      stepTick(state);
      renderUI();
    }
  }

  drawWorld(now);
  requestAnimationFrame(loop);
}

renderUI();
requestAnimationFrame(loop);
