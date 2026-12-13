import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GRID_W,
  GRID_H,
  createInitialState,
  movePlayer,
  buildStructure,
  craftRecipe,
  eatFood,
  stepTick,
} from '../engine.js';

test('world initialization creates valid grid and starter inventory', () => {
  const state = createInitialState(12345);
  assert.equal(state.tiles.length, GRID_H);
  assert.equal(state.tiles[0].length, GRID_W);
  assert.equal(state.player.x, Math.floor(GRID_W / 2));
  assert.equal(state.player.y, Math.floor(GRID_H / 2));
  assert.equal(state.era, 1);
  assert.equal(state.inventory.wood, 2);
});

test('building a campfire consumes resources and grants XP', () => {
  const state = createInitialState(12345);
  state.inventory.wood = 5;
  state.inventory.stone = 3;
  const tx = state.player.x + 1;
  const ty = state.player.y;
  state.nodes[ty][tx] = null;
  const res = buildStructure(state, 'campfire', tx, ty);
  assert.equal(res.ok, true);
  assert.equal(state.structures[ty][tx].id, 'campfire');
  assert.equal(state.inventory.wood, 2);
  assert.equal(state.inventory.stone, 1);
  assert.ok(state.player.xp >= 15);
});

test('crafting stone axe upgrades axeLevel', () => {
  const state = createInitialState(12345);
  state.inventory.wood = 4;
  state.inventory.stone = 4;
  const res = craftRecipe(state, 'stone_axe');
  assert.equal(res.ok, true);
  assert.equal(state.player.axeLevel, 2);
});

test('day/night cycle advances day and triggers berry planters', () => {
  const state = createInitialState(12345);
  state.inventory.wood = 5;
  state.inventory.berries = 5;
  const tx = state.player.x + 1;
  const ty = state.player.y;
  state.nodes[ty][tx] = null;
  buildStructure(state, 'planter', tx, ty);
  const berriesBefore = state.inventory.berries;

  while (state.day === 1) {
    stepTick(state);
  }
  assert.equal(state.day, 2);
  assert.equal(state.inventory.berries, berriesBefore + 2);
  assert.equal(state.era, 2);
});

test('movement respects water borders and eating restores hunger', () => {
  const state = createInitialState(12345);
  state.player.hunger = 50;
  eatFood(state, 'berries');
  assert.equal(state.player.hunger, 65);

  state.player.x = 1;
  const moveRes = movePlayer(state, -1, 0);
  assert.equal(moveRes.moved, false);
  assert.equal(moveRes.reason, 'water');
});
