import test from 'node:test';
import assert from 'node:assert/strict';
import { getLevelConfig, getWeaponCost, calculateEscapeScore, getNextLevel } from './game-core.mjs';

test('level config scales up with difficulty', () => {
  const first = getLevelConfig(1);
  const second = getLevelConfig(2);

  assert.equal(first.bots, 3);
  assert.equal(second.bots, 4);
  assert.ok(second.creatureSpeed > first.creatureSpeed);
  assert.ok(second.icebergs >= first.icebergs);
});

test('weapon costs and escape scoring are predictable', () => {
  assert.equal(getWeaponCost('harpoon'), 30);
  assert.equal(getWeaponCost('bubbleCannon'), 50);
  assert.equal(calculateEscapeScore(3), 35);
  assert.equal(getNextLevel(2), 3);
});
