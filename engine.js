export const GRID_W = 24;
export const GRID_H = 18;
export const DAY_TICKS = 120; // ticks per full day/night cycle

export const TILES = {
  WATER: 'water',
  GRASS: 'grass',
  FOREST: 'forest',
  ROCK: 'rock',
  CRYSTAL_GROUND: 'crystal_ground',
};

export const NODES = {
  NONE: null,
  TREE: 'tree',
  BOULDER: 'boulder',
  BERRY_BUSH: 'berry_bush',
  IRON_VEIN: 'iron_vein',
  CRYSTAL_NODE: 'crystal_node',
};

export const STRUCTURES = {
  CAMPFIRE: {
    id: 'campfire',
    name: 'Campfire',
    desc: 'Warms nearby explorers & repels night wisps.',
    cost: { wood: 3, stone: 2 },
    lightRadius: 4.5,
    era: 1,
  },
  WALL: {
    id: 'wall',
    name: 'Timber Wall',
    desc: 'Sturdy defensive barrier against night wisps.',
    cost: { wood: 2 },
    solid: true,
    era: 1,
  },
  WORKSHOP: {
    id: 'workshop',
    name: 'Workshop',
    desc: 'Unlocks advanced tools & crystal crafting.',
    cost: { wood: 6, stone: 4 },
    solid: true,
    era: 2,
  },
  PLANTER: {
    id: 'planter',
    name: 'Berry Planter',
    desc: 'Grows 2 berries automatically each dawn.',
    cost: { wood: 2, berries: 2 },
    era: 2,
  },
  BEACON: {
    id: 'beacon',
    name: 'Crystal Beacon',
    desc: 'Massive light aura + passive XP each dawn.',
    cost: { stone: 5, crystal: 3 },
    lightRadius: 7.5,
    era: 3,
  },
};

export const RECIPES = {
  cook_ration: {
    id: 'cook_ration',
    name: 'Cooked Ration',
    desc: 'Restores +35 Hunger & +15 Health.',
    cost: { berries: 2, wood: 1 },
    requiresNear: 'campfire',
    era: 1,
    effect: 'item:ration',
  },
  stone_axe: {
    id: 'stone_axe',
    name: 'Stone Axe',
    desc: 'Doubles wood harvested per chop.',
    cost: { wood: 3, stone: 2 },
    era: 1,
    effect: 'tool:axeLevel:2',
  },
  stone_pick: {
    id: 'stone_pick',
    name: 'Stone Pickaxe',
    desc: 'Allows mining Iron Ore & faster stone.',
    cost: { wood: 3, stone: 3 },
    era: 1,
    effect: 'tool:pickLevel:2',
  },
  iron_pick: {
    id: 'iron_pick',
    name: 'Iron Pickaxe',
    desc: 'Required to harvest Ember Crystals.',
    cost: { wood: 3, iron: 3 },
    requiresStructure: 'workshop',
    era: 2,
    effect: 'tool:pickLevel:3',
  },
  aether_lantern: {
    id: 'aether_lantern',
    name: 'Aether Lantern',
    desc: 'Keeps you warm anywhere at night.',
    cost: { iron: 2, crystal: 2 },
    requiresStructure: 'workshop',
    era: 3,
    effect: 'perk:lantern',
  },
  ember_blade: {
    id: 'ember_blade',
    name: 'Ember Blade',
    desc: 'Banishes Shadow Wisps in 1 hit for +15 XP.',
    cost: { iron: 3, crystal: 2 },
    requiresStructure: 'workshop',
    era: 3,
    effect: 'perk:blade',
  },
};

export const ERAS = [
  { id: 1, name: 'Castaway', subtitle: 'Survive your first night & kindle a campfire' },
  { id: 2, name: 'Homesteader', subtitle: 'Build a Workshop & sustainable food' },
  { id: 3, name: 'Crystal Seeker', subtitle: 'Tap the Crystal Hollow & forge Aether gear' },
  { id: 4, name: 'Frontier Architect', subtitle: 'Master Embervale & light the Crystal Beacon' },
];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createInitialState(seed = 421337) {
  const rng = mulberry32(seed);
  const tiles = [];
  const nodes = [];
  const structures = [];

  for (let y = 0; y < GRID_H; y++) {
    const tRow = [];
    const nRow = [];
    const sRow = [];
    for (let x = 0; x < GRID_W; x++) {
      sRow.push(null);
      const isBorder = x === 0 || y === 0 || x === GRID_W - 1 || y === GRID_H - 1;
      if (isBorder) {
        tRow.push(TILES.WATER);
        nRow.push(null);
        continue;
      }

      const dxCenter = Math.abs(x - Math.floor(GRID_W / 2));
      const dyCenter = Math.abs(y - Math.floor(GRID_H / 2));
      const nearSpawn = dxCenter <= 2 && dyCenter <= 2;

      if (nearSpawn) {
        tRow.push(TILES.GRASS);
        nRow.push(null);
        continue;
      }

      if (x >= GRID_W - 6 && y <= 6) {
        tRow.push(TILES.CRYSTAL_GROUND);
        const r = rng();
        if (r < 0.24) nRow.push({ type: NODES.CRYSTAL_NODE, hp: 3 });
        else if (r < 0.36) nRow.push({ type: NODES.IRON_VEIN, hp: 3 });
        else nRow.push(null);
      } else if (x <= 6 && y <= 7) {
        tRow.push(TILES.ROCK);
        const r = rng();
        if (r < 0.28) nRow.push({ type: NODES.BOULDER, hp: 2 });
        else if (r < 0.40) nRow.push({ type: NODES.IRON_VEIN, hp: 3 });
        else nRow.push(null);
      } else if (rng() < 0.36) {
        tRow.push(TILES.FOREST);
        const r = rng();
        if (r < 0.42) nRow.push({ type: NODES.TREE, hp: 2 });
        else if (r < 0.56) nRow.push({ type: NODES.BERRY_BUSH, hp: 1 });
        else nRow.push(null);
      } else {
        tRow.push(TILES.GRASS);
        const r = rng();
        if (r < 0.14) nRow.push({ type: NODES.TREE, hp: 2 });
        else if (r < 0.24) nRow.push({ type: NODES.BERRY_BUSH, hp: 1 });
        else if (r < 0.30) nRow.push({ type: NODES.BOULDER, hp: 2 });
        else nRow.push(null);
      }
    }
    tiles.push(tRow);
    nodes.push(nRow);
    structures.push(sRow);
  }

  return {
    seed,
    day: 1,
    tick: 15,
    era: 1,
    gameOver: false,
    player: {
      x: Math.floor(GRID_W / 2),
      y: Math.floor(GRID_H / 2),
      hp: 100,
      hunger: 100,
      warmth: 100,
      xp: 0,
      level: 1,
      axeLevel: 1,
      pickLevel: 1,
      hasLantern: false,
      hasBlade: false,
    },
    inventory: {
      wood: 2,
      stone: 1,
      berries: 2,
      iron: 0,
      crystal: 0,
      ration: 0,
    },
    tiles,
    nodes,
    structures,
    wisps: [],
    stats: {
      harvested: 0,
      built: 0,
      crafted: 0,
      wispsBanished: 0,
    },
    logs: ['You wash ashore in Embervale. Gather wood & stone to build a Campfire before nightfall!'],
  };
}

export function getTimePhase(tick) {
  const frac = (tick % DAY_TICKS) / DAY_TICKS;
  if (frac < 0.2) return { name: 'Dawn', isNight: false, darkness: 0.12 };
  if (frac < 0.6) return { name: 'Day', isNight: false, darkness: 0.0 };
  if (frac < 0.75) return { name: 'Dusk', isNight: false, darkness: 0.28 };
  return { name: 'Night', isNight: true, darkness: 0.58 };
}

export function canAfford(inventory, cost) {
  return Object.entries(cost).every(([k, v]) => (inventory[k] || 0) >= v);
}

export function spendCost(inventory, cost) {
  for (const [k, v] of Object.entries(cost)) {
    inventory[k] = (inventory[k] || 0) - v;
  }
}

export function addXp(state, amount) {
  state.player.xp += amount;
  const needed = state.player.level * 50;
  if (state.player.xp >= needed) {
    state.player.xp -= needed;
    state.player.level += 1;
    state.player.hp = Math.min(100, state.player.hp + 20);
    state.logs.unshift(`Level Up! You reached Level ${state.player.level}.`);
  }
  updateEra(state);
}

export function hasStructureType(state, typeId) {
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      if (state.structures[y][x]?.id === typeId) return true;
    }
  }
  return false;
}

export function updateEra(state) {
  let newEra = 1;
  const hasCampfire = hasStructureType(state, 'campfire');
  const hasWorkshop = hasStructureType(state, 'workshop');
  const hasBeacon = hasStructureType(state, 'beacon');

  if (state.day >= 2 || (hasCampfire && state.stats.built >= 2)) newEra = Math.max(newEra, 2);
  if (hasWorkshop && (state.inventory.crystal > 0 || state.player.pickLevel >= 3)) newEra = Math.max(newEra, 3);
  if (hasBeacon && state.player.level >= 4) newEra = 4;

  if (newEra > state.era) {
    state.era = newEra;
    const eraInfo = ERAS.find((e) => e.id === newEra);
    state.logs.unshift(`Era Unlocked: ${eraInfo.name} — ${eraInfo.subtitle}!`);
  }
}

export function isNearLight(state, px, py) {
  if (state.player.hasLantern) return true;
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const s = state.structures[y][x];
      if (!s) continue;
      const def = Object.values(STRUCTURES).find((d) => d.id === s.id);
      if (def?.lightRadius) {
        const dist = Math.hypot(px - x, py - y);
        if (dist <= def.lightRadius) return true;
      }
    }
  }
  return false;
}

export function movePlayer(state, dx, dy) {
  if (state.gameOver) return { moved: false };
  const nx = state.player.x + dx;
  const ny = state.player.y + dy;
  if (nx < 0 || ny < 0 || nx >= GRID_W || ny >= GRID_H) return { moved: false };
  if (state.tiles[ny][nx] === TILES.WATER) return { moved: false, reason: 'water' };
  const struct = state.structures[ny][nx];
  if (struct) {
    const def = Object.values(STRUCTURES).find((d) => d.id === struct.id);
    if (def?.solid) return { moved: false, reason: 'blocked' };
  }
  const node = state.nodes[ny][nx];
  if (node) {
    return interactTile(state, nx, ny);
  }
  const wispIdx = state.wisps.findIndex((w) => w.x === nx && w.y === ny);
  if (wispIdx !== -1) {
    return banishWisp(state, wispIdx);
  }
  state.player.x = nx;
  state.player.y = ny;
  return { moved: true };
}

export function banishWisp(state, wispIdx) {
  const wisp = state.wisps[wispIdx];
  if (!wisp) return { hit: false };
  const dmg = state.player.hasBlade ? 2 : 1;
  wisp.hp -= dmg;
  if (wisp.hp <= 0) {
    state.wisps.splice(wispIdx, 1);
    state.inventory.crystal += 1;
    state.stats.wispsBanished += 1;
    addXp(state, 15);
    state.logs.unshift('Banished a Shadow Wisp! (+1 Ember Crystal, +15 XP)');
    return { hit: true, banished: true };
  }
  return { hit: true, banished: false };
}

export function interactTile(state, tx, ty) {
  if (state.gameOver) return { ok: false };
  const dist = Math.abs(tx - state.player.x) + Math.abs(ty - state.player.y);
  if (dist > 1) return { ok: false, reason: 'too_far' };

  const wispIdx = state.wisps.findIndex((w) => w.x === tx && w.y === ty);
  if (wispIdx !== -1) {
    return banishWisp(state, wispIdx);
  }

  const node = state.nodes[ty][tx];
  if (!node) return { ok: false, reason: 'empty' };

  if (node.type === NODES.IRON_VEIN && state.player.pickLevel < 2) {
    state.logs.unshift('Need a Stone Pickaxe to mine Iron Ore.');
    return { ok: false, reason: 'tool_required' };
  }
  if (node.type === NODES.CRYSTAL_NODE && state.player.pickLevel < 3) {
    state.logs.unshift('Need an Iron Pickaxe to harvest Ember Crystals.');
    return { ok: false, reason: 'tool_required' };
  }

  let power = 1;
  if (node.type === NODES.TREE) power = state.player.axeLevel;
  if (node.type === NODES.BOULDER || node.type === NODES.IRON_VEIN || node.type === NODES.CRYSTAL_NODE) {
    power = state.player.pickLevel;
  }

  node.hp -= power;
  if (node.hp <= 0) {
    state.nodes[ty][tx] = null;
    state.stats.harvested += 1;
    let gained = {};
    if (node.type === NODES.TREE) gained = { wood: 2 + (state.player.axeLevel > 1 ? 1 : 0) };
    if (node.type === NODES.BOULDER) gained = { stone: 2 };
    if (node.type === NODES.BERRY_BUSH) gained = { berries: 2 };
    if (node.type === NODES.IRON_VEIN) gained = { iron: 2, stone: 1 };
    if (node.type === NODES.CRYSTAL_NODE) gained = { crystal: 2 };

    for (const [k, v] of Object.entries(gained)) {
      state.inventory[k] = (state.inventory[k] || 0) + v;
    }
    addXp(state, 8);
    return { ok: true, harvested: true, gained };
  }
  return { ok: true, harvested: false };
}

export function buildStructure(state, structKey, tx, ty) {
  if (state.gameOver) return { ok: false };
  const def = Object.values(STRUCTURES).find((s) => s.id === structKey);
  if (!def) return { ok: false, reason: 'invalid_structure' };
  if (tx < 0 || ty < 0 || tx >= GRID_W || ty >= GRID_H) return { ok: false, reason: 'oob' };
  const dist = Math.abs(tx - state.player.x) + Math.abs(ty - state.player.y);
  if (dist > 2) return { ok: false, reason: 'too_far' };
  if (state.tiles[ty][tx] === TILES.WATER) return { ok: false, reason: 'water' };
  if (state.nodes[ty][tx] || state.structures[ty][tx]) return { ok: false, reason: 'occupied' };
  if (!canAfford(state.inventory, def.cost)) return { ok: false, reason: 'cost' };

  spendCost(state.inventory, def.cost);
  state.structures[ty][tx] = { id: def.id };
  state.stats.built += 1;
  addXp(state, 15);
  state.logs.unshift(`Built ${def.name}! (+15 XP)`);
  updateEra(state);
  return { ok: true, structure: def.id };
}

export function craftRecipe(state, recipeId) {
  if (state.gameOver) return { ok: false };
  const recipe = RECIPES[recipeId];
  if (!recipe) return { ok: false, reason: 'invalid_recipe' };
  if (recipe.requiresStructure && !hasStructureType(state, recipe.requiresStructure)) {
    return { ok: false, reason: 'missing_structure' };
  }
  if (recipe.requiresNear) {
    let near = false;
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) {
        if (state.structures[y][x]?.id === recipe.requiresNear) {
          if (Math.hypot(x - state.player.x, y - state.player.y) <= 2.5) near = true;
        }
      }
    }
    if (!near) return { ok: false, reason: 'not_near_campfire' };
  }
  if (!canAfford(state.inventory, recipe.cost)) return { ok: false, reason: 'cost' };

  if (recipe.effect === 'tool:axeLevel:2' && state.player.axeLevel >= 2) return { ok: false, reason: 'already_owned' };
  if (recipe.effect === 'tool:pickLevel:2' && state.player.pickLevel >= 2) return { ok: false, reason: 'already_owned' };
  if (recipe.effect === 'tool:pickLevel:3' && state.player.pickLevel >= 3) return { ok: false, reason: 'already_owned' };
  if (recipe.effect === 'perk:lantern' && state.player.hasLantern) return { ok: false, reason: 'already_owned' };
  if (recipe.effect === 'perk:blade' && state.player.hasBlade) return { ok: false, reason: 'already_owned' };

  spendCost(state.inventory, recipe.cost);
  state.stats.crafted += 1;

  if (recipe.effect === 'item:ration') state.inventory.ration += 1;
  if (recipe.effect === 'tool:axeLevel:2') state.player.axeLevel = 2;
  if (recipe.effect === 'tool:pickLevel:2') state.player.pickLevel = 2;
  if (recipe.effect === 'tool:pickLevel:3') state.player.pickLevel = 3;
  if (recipe.effect === 'perk:lantern') state.player.hasLantern = true;
  if (recipe.effect === 'perk:blade') state.player.hasBlade = true;

  addXp(state, 12);
  state.logs.unshift(`Crafted ${recipe.name}!`);
  updateEra(state);
  return { ok: true };
}

export function eatFood(state, type = 'berries') {
  if (state.gameOver) return { ok: false };
  if (type === 'ration' && state.inventory.ration > 0) {
    state.inventory.ration -= 1;
    state.player.hunger = Math.min(100, state.player.hunger + 35);
    state.player.hp = Math.min(100, state.player.hp + 15);
    return { ok: true };
  }
  if (type === 'berries' && state.inventory.berries > 0) {
    state.inventory.berries -= 1;
    state.player.hunger = Math.min(100, state.player.hunger + 15);
    state.player.hp = Math.min(100, state.player.hp + 4);
    return { ok: true };
  }
  return { ok: false };
}

export function stepTick(state) {
  if (state.gameOver) return;
  const prevPhase = getTimePhase(state.tick);
  state.tick += 1;
  const phase = getTimePhase(state.tick);

  if (state.tick % DAY_TICKS === 0) {
    state.day += 1;
    state.wisps = [];
    let planterCount = 0;
    let beaconCount = 0;
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) {
        const s = state.structures[y][x];
        if (s?.id === 'planter') planterCount += 1;
        if (s?.id === 'beacon') beaconCount += 1;
      }
    }
    if (planterCount > 0) state.inventory.berries += planterCount * 2;
    if (beaconCount > 0) addXp(state, beaconCount * 10);
    state.logs.unshift(`Dawn of Day ${state.day}!${planterCount ? ` (+${planterCount * 2} Berries from Planters)` : ''}`);
    updateEra(state);
  }

  if (state.tick % 3 === 0) {
    state.player.hunger = Math.max(0, state.player.hunger - 1);
  }
  const warm = !phase.isNight || isNearLight(state, state.player.x, state.player.y);
  if (warm) {
    state.player.warmth = Math.min(100, state.player.warmth + 3);
  } else {
    state.player.warmth = Math.max(0, state.player.warmth - 3);
  }

  if (state.player.hunger === 0 || state.player.warmth === 0) {
    state.player.hp = Math.max(0, state.player.hp - 2);
  } else if (warm && state.player.hunger > 50 && state.tick % 4 === 0) {
    state.player.hp = Math.min(100, state.player.hp + 1);
  }

  if (phase.isNight && !prevPhase.isNight) {
    state.logs.unshift('Night has fallen! Stay near a Campfire or Crystal Beacon.');
  }
  if (phase.isNight && state.tick % 12 === 0 && state.wisps.length < 4) {
    const wx = state.tick % 2 === 0 ? 2 : GRID_W - 3;
    const wy = (state.day * 5 + state.tick) % (GRID_H - 4) + 2;
    if (!isNearLight(state, wx, wy)) {
      state.wisps.push({ x: wx, y: wy, hp: 2 });
    }
  }
  if (phase.isNight && state.tick % 4 === 0) {
    for (const w of state.wisps) {
      const dx = Math.sign(state.player.x - w.x);
      const dy = Math.sign(state.player.y - w.y);
      const nx = w.x + (Math.abs(state.player.x - w.x) >= Math.abs(state.player.y - w.y) ? dx : 0);
      const ny = w.y + (Math.abs(state.player.x - w.x) < Math.abs(state.player.y - w.y) ? dy : 0);
      const blocked = state.structures[ny]?.[nx]?.id === 'wall' || isNearLight(state, nx, ny);
      if (!blocked) {
        w.x = nx;
        w.y = ny;
      }
      if (Math.abs(w.x - state.player.x) + Math.abs(w.y - state.player.y) <= 1) {
        state.player.hp = Math.max(0, state.player.hp - 4);
      }
    }
  }

  if (state.player.hp <= 0) {
    state.gameOver = true;
    state.logs.unshift('You succumbed to the frontier. Press Restart Expedition to try again.');
  }
  if (state.logs.length > 25) state.logs.length = 25;
}
