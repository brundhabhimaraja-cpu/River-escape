import { getLevelConfig, getWeaponCost, calculateEscapeScore } from './game-core.mjs';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const levelLabel = document.getElementById('levelLabel');
const scoreLabel = document.getElementById('scoreLabel');
const coinsLabel = document.getElementById('coinsLabel');
const healthLabel = document.getElementById('healthLabel');
const restartLevelBtn = document.getElementById('restartLevelBtn');
const restartGameBtn = document.getElementById('restartGameBtn');
const weaponButtons = Array.from(document.querySelectorAll('.weapon-btn'));

let currentLevel = 1;
let totalPoints = 0;
let bonusPoints = 0;
let health = 100;
let selectedWeapon = 'none';
let levelState = null;
let animationFrame = null;
let lastTimestamp = 0;
let nextShotPending = false;
const keysPressed = new Set();

function initLevel(level) {
  const config = getLevelConfig(level);
  currentLevel = level;
  health = 100;
  selectedWeapon = selectedWeapon === 'none' ? 'none' : selectedWeapon;
  levelState = {
    ...config,
    player: { x: 120, y: canvas.height / 2, width: 30, height: 30, speed: 5 },
    creature: { x: canvas.width - 140, y: canvas.height / 2, width: 96, height: 96, speed: config.creatureSpeed, health: 100 + level * 25 },
    bots: Array.from({ length: config.bots }, (_, i) => ({
      x: 220 + i * 90,
      y: 120 + (i % 3) * 110,
      width: 26,
      height: 26,
      infected: false,
      vx: 1.2 + i * 0.1,
      vy: 0.4,
      targetX: 0,
      targetY: 0,
    })),
    smallCreatures: Array.from({ length: config.smallCreatures }, (_, i) => ({
      x: 120 + i * 55,
      y: 70 + (i % 5) * 80,
      width: 18,
      height: 18,
      vx: 1 + i * 0.08,
    })),
    icebergs: Array.from({ length: config.icebergs }, (_, i) => ({
      x: 250 + i * 110,
      y: 70 + (i % 4) * 100,
      width: 50,
      height: 40,
    })),
    coins: Array.from({ length: config.coinCount }, (_, i) => ({
      x: 180 + (i % 8) * 90,
      y: 90 + Math.floor(i / 8) * 70,
      width: 16,
      height: 16,
      collected: false,
    })),
    escaped: false,
    lost: false,
    defeated: false,
    flashTimer: 0,
  };
  updateHud();
  startLoop();
}

function startLoop() {
  cancelAnimationFrame(animationFrame);
  lastTimestamp = performance.now();
  animationFrame = requestAnimationFrame(loop);
}

function loop(timestamp) {
  const delta = (timestamp - lastTimestamp) / 16.67;
  lastTimestamp = timestamp;
  update(delta, timestamp);
  draw();
  animationFrame = requestAnimationFrame(loop);
}

function update(delta, timestamp) {
  if (!levelState) return;
  const { player, creature, bots, smallCreatures, icebergs, coins } = levelState;

  if (levelState.lost || levelState.escaped || levelState.defeated) {
    return;
  }

  if (keysPressed.has('ArrowUp')) player.y -= player.speed * delta;
  if (keysPressed.has('ArrowDown')) player.y += player.speed * delta;
  if (keysPressed.has('ArrowLeft')) player.x -= player.speed * delta;
  if (keysPressed.has('ArrowRight')) player.x += player.speed * delta;

  player.x = Math.max(20, Math.min(canvas.width - 40, player.x));
  player.y = Math.max(40, Math.min(canvas.height - 40, player.y));

  creature.x -= creature.speed * delta;
  creature.y += Math.sin(timestamp / 500) * 0.7;
  creature.y = Math.max(80, Math.min(canvas.height - 120, creature.y));

  if (levelState.flashTimer > 0) {
    levelState.flashTimer -= 1;
  }

  bots.forEach((bot) => {
    const uninfectedBot = bots.find((candidate) => !candidate.infected && candidate !== bot);
    if (!bot.infected) {
      bot.x += bot.vx * delta;
      bot.y += bot.vy * delta;
      if (bot.y > canvas.height - 120 || bot.y < 80) bot.vy *= -1;
    } else {
      const target = uninfectedBot || player;
      bot.targetX = target.x;
      bot.targetY = target.y;
      bot.x += (target.x - bot.x) * 0.03 * delta;
      bot.y += (target.y - bot.y) * 0.03 * delta;
    }

    if (distance(creature, bot) < 70 && !bot.infected) {
      bot.infected = true;
      totalPoints += 2;
    }

    if (distance(player, bot) < 28) {
      if (!bot.infected) {
        bot.infected = true;
        totalPoints += 2;
      } else {
        health -= 3;
      }
    }

    if (bot.infected && uninfectedBot && distance(bot, uninfectedBot) < 20) {
      uninfectedBot.infected = true;
      totalPoints += 3;
    }
  });

  smallCreatures.forEach((small) => {
    small.x += small.vx * delta;
    if (small.x > canvas.width - 60 || small.x < 40) small.vx *= -1;
    if (distance(player, small) < 24) {
      bonusPoints += 1;
      totalPoints += 1;
      small.x = -100;
      small.y = -100;
    }
  });

  icebergs.forEach((iceberg) => {
    if (distance(player, iceberg) < 36) {
      health -= 4;
    }
  });

  coins.forEach((coin) => {
    if (!coin.collected && distance(player, coin) < 24) {
      coin.collected = true;
      bonusPoints += 5;
      totalPoints += 5;
    }
  });

  if (nextShotPending) {
    nextShotPending = false;
    if (selectedWeapon !== 'none') {
      const damage = selectedWeapon === 'harpoon' ? 28 : selectedWeapon === 'bubbleCannon' ? 34 : 40;
      levelState.creature.health -= damage;
      levelState.flashTimer = 8;
      if (levelState.creature.health <= 0) {
        levelState.defeated = true;
        totalPoints += 50 + currentLevel * 10;
        updateHud();
      }
    }
  }

  if (creature.x < 40 && !levelState.defeated) {
    levelState.escaped = true;
    totalPoints += calculateEscapeScore(currentLevel);
    updateHud();
  }

  if (health <= 0) {
    levelState.lost = true;
  }

  updateHud();
}

function draw() {
  if (!levelState) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  drawBackground();
  drawRiver();
  drawObstacles();
  drawCoins();
  drawSmallCreatures();
  drawBots();
  drawCreature();
  drawPlayer();
  drawStatus();
}

function drawBackground() {
  ctx.fillStyle = '#176a98';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, '#2f7fb7');
  gradient.addColorStop(1, '#0d2341');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function drawRiver() {
  ctx.fillStyle = 'rgba(120, 220, 255, 0.28)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i += 1) {
    ctx.beginPath();
    ctx.moveTo(0, 70 + i * 60);
    ctx.lineTo(canvas.width, 40 + i * 65);
    ctx.stroke();
  }
}

function drawObstacles() {
  levelState.icebergs.forEach((iceberg) => {
    ctx.fillStyle = '#dfeeff';
    ctx.beginPath();
    ctx.moveTo(iceberg.x, iceberg.y + iceberg.height);
    ctx.lineTo(iceberg.x + 16, iceberg.y + 6);
    ctx.lineTo(iceberg.x + 34, iceberg.y + 8);
    ctx.lineTo(iceberg.x + 50, iceberg.y + iceberg.height);
    ctx.closePath();
    ctx.fill();
  });
}

function drawCoins() {
  levelState.coins.forEach((coin) => {
    if (!coin.collected) {
      ctx.fillStyle = '#ffd84d';
      ctx.beginPath();
      ctx.arc(coin.x, coin.y, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function drawSmallCreatures() {
  levelState.smallCreatures.forEach((small) => {
    ctx.fillStyle = '#70f3c1';
    ctx.beginPath();
    ctx.arc(small.x, small.y, 8, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawBots() {
  levelState.bots.forEach((bot) => {
    ctx.fillStyle = bot.infected ? '#ff6b6b' : '#79d2ff';
    ctx.fillRect(bot.x, bot.y, bot.width, bot.height);
    ctx.fillStyle = '#112233';
    ctx.fillRect(bot.x + 8, bot.y + 8, 10, 10);
  });
}

function drawCreature() {
  const creature = levelState.creature;
  ctx.fillStyle = levelState.flashTimer > 0 ? '#ffd166' : '#1fd8c3';
  ctx.beginPath();
  ctx.arc(creature.x, creature.y, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0b7480';
  ctx.fillRect(creature.x - 20, creature.y - 12, 40, 20);
  ctx.fillStyle = '#fff';
  ctx.fillRect(creature.x - 8, creature.y - 4, 16, 8);
}

function drawPlayer() {
  const player = levelState.player;
  ctx.fillStyle = '#ffe082';
  ctx.fillRect(player.x, player.y, player.width, player.height);
  ctx.fillStyle = '#6a4f00';
  ctx.fillRect(player.x + 8, player.y + 8, 14, 14);
}

function drawStatus() {
  if (levelState.escaped) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#fff';
    ctx.font = '28px Arial';
    ctx.fillText(`Escape complete! +${calculateEscapeScore(currentLevel)} points`, 220, 240);
    ctx.font = '18px Arial';
    ctx.fillText('The next level will begin soon.', 260, 280);
    if (!levelState.nextLevelTimer) {
      levelState.nextLevelTimer = window.setTimeout(() => {
        initLevel(currentLevel + 1);
      }, 1200);
    }
  }

  if (levelState.lost) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffb3b3';
    ctx.font = '28px Arial';
    ctx.fillText('The creature caught you.', 260, 240);
    ctx.font = '18px Arial';
    ctx.fillText('Restart the level or the whole run.', 280, 280);
  }

  if (levelState.defeated) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#7bffb2';
    ctx.font = '28px Arial';
    ctx.fillText('You defeated the giant aqua creature!', 200, 240);
    ctx.font = '18px Arial';
    ctx.fillText('The next level will begin soon.', 270, 280);
    if (!levelState.nextLevelTimer) {
      levelState.nextLevelTimer = window.setTimeout(() => {
        initLevel(currentLevel + 1);
      }, 1200);
    }
  }
}

function updateHud() {
  levelLabel.textContent = `Level ${currentLevel}`;
  scoreLabel.textContent = `Points: ${totalPoints}`;
  coinsLabel.textContent = `Bonus: ${bonusPoints}`;
  healthLabel.textContent = `Health: ${Math.max(0, health)}`;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

window.addEventListener('keydown', (event) => {
  if (event.code === 'Space') {
    nextShotPending = true;
    event.preventDefault();
  }
  keysPressed.add(event.key);
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
    event.preventDefault();
  }
});
window.addEventListener('keyup', (event) => {
  keysPressed.delete(event.key);
});

weaponButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const weaponName = button.dataset.weapon;
    const cost = getWeaponCost(weaponName);
    if (totalPoints >= cost) {
      totalPoints -= cost;
      selectedWeapon = weaponName;
      updateHud();
    }
  });
});

restartLevelBtn.addEventListener('click', () => {
  initLevel(currentLevel);
});

restartGameBtn.addEventListener('click', () => {
  totalPoints = 0;
  bonusPoints = 0;
  currentLevel = 1;
  initLevel(1);
});

initLevel(1);
