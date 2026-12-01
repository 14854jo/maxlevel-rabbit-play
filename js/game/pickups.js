// 경험치 젬, 회복 당근, 진화 상자.
import { CONFIG } from '../config.js';
import { createPool } from '../engine/pool.js';
import { addXp, healPlayer, comboBonus, emit } from './world.js';
import { openChest } from './evolutions.js';

const D = CONFIG.drops;

export function createPickups() {
  return { gems: createPool(() => ({})), heals: [], chests: [] };
}

// 엘리트 처치 보상: 황금 회복 당근과 진화 상자(항상). 경험치 30은 큰 젬으로 떨어진다.
export function dropEliteLoot(world, x, y) {
  world.pickups.heals.push({ x: x - 28, y: y + 6, taken: false });
  world.pickups.chests.push({ x: x + 28, y: y + 6, taken: false });
  world.chestsDropped += 1;
}

export function dropGem(world, x, y, value) {
  const gems = world.pickups.gems;
  if (gems.active.length >= D.maxGems) {
    // 젬이 너무 많으면 가장 가까운 젬에 경험치를 합친다.
    let best = null;
    let bestD = Infinity;
    for (const g of gems.active) {
      const d = (g.x - x) ** 2 + (g.y - y) ** 2;
      if (!g.dead && d < bestD) { bestD = d; best = g; }
    }
    if (best) {
      best.value += value;
      return;
    }
  }
  gems.spawn((g) => {
    g.x = x;
    g.y = y;
    g.value = value;
    g.pulled = false;
    g.speed = 0;
  });
}

export function healDropChance(world) {
  let chance = D.healChance;
  const ratio = world.player.hp / world.player.maxHp;
  if (world.rules.guts && ratio < D.lowHpThreshold) {
    chance += (D.healChanceLowHp - D.healChance) * (1 - ratio / D.lowHpThreshold);
  }
  return chance + world.stats.healDropBonus;
}

export function rollHealDrop(world, x, y) {
  if (world.rng() < healDropChance(world)) {
    world.pickups.heals.push({ x: x + 10, y, taken: false });
    if (world.pickups.heals.length > 30) world.pickups.heals.shift();
  }
}

export function updatePickups(world, dt) {
  const { player, pickups } = world;
  const magnet2 = world.stats.magnetRadius ** 2;

  for (const g of pickups.gems.active) {
    const dx = player.x - g.x;
    const dy = player.y - g.y;
    const d2 = dx * dx + dy * dy;
    if (!g.pulled && d2 < magnet2) {
      g.pulled = true;
      g.speed = -140; // 살짝 튕겨 나갔다가 빨려 온다.
    }
    if (!g.pulled) continue;
    // 보스 직전에는 모든 젬이 빠르게 빨려 온다.
    g.speed = world.absorbing
      ? Math.min(D.gemSpeed * 3.5, g.speed + 4000 * dt)
      : Math.min(D.gemSpeed, g.speed + 1400 * dt);
    const d = Math.sqrt(d2) || 1;
    const step = g.speed * dt;
    if (d <= D.pickupRadius || (step > 0 && step >= d)) {
      g.dead = true;
      emit(world, 'gem');
      addXp(world, g.value * (1 + comboBonus(world.combo)));
    } else {
      g.x += (dx / d) * step;
      g.y += (dy / d) * step;
    }
  }
  pickups.gems.sweep();

  const reach2 = (D.pickupRadius + 12) ** 2;
  for (const h of pickups.heals) {
    if ((h.x - player.x) ** 2 + (h.y - player.y) ** 2 < reach2) {
      h.taken = true;
      emit(world, 'heal');
      healPlayer(world, D.healAmount);
    }
  }
  if (pickups.heals.some((h) => h.taken)) pickups.heals = pickups.heals.filter((h) => !h.taken);

  const chestReach2 = CONFIG.chest.pickupRadius ** 2;
  for (const c of pickups.chests) {
    if ((c.x - player.x) ** 2 + (c.y - player.y) ** 2 < chestReach2) {
      c.taken = true;
      openChest(world);
    }
  }
  if (pickups.chests.some((c) => c.taken)) pickups.chests = pickups.chests.filter((c) => !c.taken);
}

// 코드로 그린 보물 상자
function drawChest(ctx, x, y, time) {
  ctx.fillStyle = `rgba(255, 224, 102, ${0.35 + 0.25 * Math.sin(time * 5)})`;
  ctx.beginPath();
  ctx.arc(x, y, 28, 0, Math.PI * 2);
  ctx.fill();
  const left = Math.round(x) - 18;
  const top = Math.round(y) - 14;
  ctx.fillStyle = '#2b1420';
  ctx.fillRect(left - 3, top - 3, 42, 34);
  ctx.fillStyle = '#a5602a';
  ctx.fillRect(left, top, 36, 28);
  ctx.fillStyle = '#c98139';
  ctx.fillRect(left, top, 36, 10);
  ctx.fillStyle = '#ffd34d';
  ctx.fillRect(left, top + 10, 36, 4);
  ctx.fillRect(left + 14, top + 7, 8, 12);
}

export function drawPickups(ctx, pickups, images, camera, time) {
  const visible = (o) => o.x > camera.left - 30 && o.x < camera.left + camera.width + 30
    && o.y > camera.top - 30 && o.y < camera.top + camera.height + 30;
  const gem = images.exp_gem;
  for (const g of pickups.gems.active) {
    if (!visible(g)) continue;
    const big = g.value >= 8 ? 1.4 : 1;
    ctx.drawImage(gem, Math.round(g.x - (gem.width * big) / 2), Math.round(g.y - (gem.height * big) / 2),
      gem.width * big, gem.height * big);
  }
  for (const c of pickups.chests) {
    if (visible(c)) drawChest(ctx, c.x, c.y + Math.sin(time * 3) * 2, time);
  }
  const heal = images.heal_carrot;
  for (const h of pickups.heals) {
    if (!visible(h)) continue;
    const bob = Math.sin(time * 4 + h.x) * 2;
    ctx.drawImage(heal, Math.round(h.x - heal.width / 2), Math.round(h.y - heal.height / 2 + bob));
  }
}
