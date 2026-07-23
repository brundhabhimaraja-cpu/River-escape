export function getLevelConfig(level) {
  const base = {
    level,
    bots: 3 + Math.min(level - 1, 4),
    smallCreatures: 4 + level,
    icebergs: 3 + level,
    creatureSpeed: 2 + level * 0.5,
    botSpeed: 1.2 + level * 0.2,
    coinCount: 8 + level * 2,
    spawnRate: Math.max(0.6, 1.2 - level * 0.1),
  };

  return base;
}

export function getWeaponCost(weapon) {
  const costs = { harpoon: 30, bubbleCannon: 50, netLauncher: 70 };
  return costs[weapon] ?? 0;
}

export function calculateEscapeScore(level) {
  return 20 + level * 5;
}

export function getNextLevel(level) {
  return level + 1;
}
