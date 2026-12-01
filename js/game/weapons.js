// 당근 기본 공격, 부메랑, 서브 무기 6종, 조합 8종. 새 조합도 당근 그림에 색·크기·파티클만 더해 그린다.
import { CONFIG } from '../config.js';
import { levelOf } from './leveling.js';
import { damageEnemy, healPlayer, emit } from './world.js';
import { hasEvolved } from './evolutions.js';
import { MAX_ENEMY_RADIUS } from './enemies.js';
import { addEffect } from './effects.js';

const { carrot: C, carrotUpgrades: U, subWeapons: S, awakening: A, evolutions: EVO } = CONFIG;
const TAU = Math.PI * 2;
const SUB_START_DELAY = 0.5; // 새로 얻은 무기가 처음 발동하기까지

export function createWeapons() {
  return {
    timers: { carrot: 0.3 },
    orbitAngle: 0,
    orbitBlades: [],
    auraAngle: 0,
    auraBlades: [],
    auraHits: new Map(),       // 적 id → 마지막으로 맞은 시각
    bombs: [],
    mines: [],
    meteors: [],
    stormBlades: [],
    stormAngle: 0,
    dashSeen: 0,
    shieldHealed: 0,           // 이번 1초 동안 방패로 회복한 양
    shieldWindow: 0,
  };
}

const dist2 = (ax, ay, bx, by) => (ax - bx) ** 2 + (ay - by) ** 2;

export function nearestEnemy(list, x, y, range, skip) {
  let best = null;
  let bestD = range * range;
  for (const e of list) {
    if (e.dead || skip?.has(e.id)) continue;
    // 보스는 몸집이 커서 가장자리까지의 거리로 따진다.
    const d = e.def.boss ? Math.max(0, Math.sqrt(dist2(e.x, e.y, x, y)) - e.r) ** 2 : dist2(e.x, e.y, x, y);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

// 지금 원래대로 동작하는 무기의 단계(조합이 대신하면 0)
const activeLevel = (world, id) => (world.build.replaced.has(id) ? 0 : levelOf(world.build, id));

// 원 안의 모든 적에게 fn(enemy, 방향x, 방향y)
function forEnemiesInCircle(world, x, y, radius, fn) {
  const test = (e) => {
    if (e.dead) return;
    const reach = radius + e.r;
    const d2 = dist2(e.x, e.y, x, y);
    if (d2 >= reach * reach) return;
    const d = Math.sqrt(d2) || 1;
    fn(e, (e.x - x) / d, (e.y - y) / d);
  };
  world.grid.forNear(x, y, radius + MAX_ENEMY_RADIUS, test);
  if (world.boss) test(world.boss);
}

function explode(world, x, y, radius, damage, color, skip, xpMult = 1) {
  forEnemiesInCircle(world, x, y, radius, (e, nx, ny) => {
    if (e !== skip) damageEnemy(world, e, damage, nx * 8, ny * 8, xpMult);
  });
  addEffect(world, { type: 'burst', x, y, r: radius, life: 0.3, color });
  emit(world, 'explosion');
}

// 타이머를 줄이고 발동할 때가 되었는지 알려준다. 발동에 성공하면 호출한 쪽에서 타이머를 다시 채운다.
function ready(weapons, id, dt, startDelay = SUB_START_DELAY) {
  const t = Math.max(0, (weapons.timers[id] ?? startDelay) - dt);
  weapons.timers[id] = t;
  return t === 0;
}

function shoot(world, kind, angle, props) {
  return world.projectiles.spawn((p) => {
    p.hits.clear();
    Object.assign(p, {
      kind,
      x: world.player.x,
      y: world.player.y,
      angle,
      spin: 0,
      traveled: 0,
      age: 0,
      returning: false,
      target: null,
      targetId: 0,
      explodes: false,
      pierce: 0,
      speedMult: 1,
      blast: null,
    }, props);
  });
}

function updateCarrot(world, dt) {
  const { weapons, player } = world;
  if (!ready(weapons, 'carrot', dt)) return;
  const stat = world.stats.carrot;
  const target = nearestEnemy(world.enemies.active, player.x, player.y, C.range);
  if (!target) return;
  weapons.timers.carrot = stat.cooldown;
  emit(world, 'shoot');
  const aim = Math.atan2(target.y - player.y, target.x - player.x);
  const spread = (C.spreadDeg * Math.PI) / 180;
  for (let i = 0; i < stat.count; i++) {
    shoot(world, 'carrot', aim + (i - (stat.count - 1) / 2) * spread, {
      damage: stat.damage,
      pierce: stat.pierce,
      scale: stat.scale,
      r: C.hitRadius * stat.scale,
      explodes: stat.explodes,
    });
  }
}

function updateBoomerang(world, dt) {
  const lv = activeLevel(world, 'boomerang');
  if (!lv || !ready(world.weapons, 'boomerang', dt)) return;
  const { player } = world;
  const target = nearestEnemy(world.enemies.active, player.x, player.y, U.boomerang.range * 1.4);
  if (!target) return;
  const stat = world.stats.boomerang;
  const spec = U.boomerang.levels[lv - 1];
  world.weapons.timers.boomerang = stat.cooldown;
  emit(world, 'boomerang');
  const aim = Math.atan2(target.y - player.y, target.x - player.x);
  for (let i = 0; i < spec.count; i++) {
    shoot(world, 'boomerang', aim + (i - (spec.count - 1) / 2) * 0.6, {
      damage: spec.damage * stat.damageMult,
      speedMult: world.stats.rotationSpeed,
      scale: stat.scale,
      r: U.boomerang.hitRadius * stat.scale,
      pierce: Infinity,
    });
  }
}

// 주위를 도는 당근 한 묶음. 위치를 blades에 담고 닿은 적에게 피해를 준다.
function spinBlades(world, blades, angle, spec, radius, count, damage) {
  for (let i = 0; i < count; i++) {
    const a = angle + (i / count) * TAU;
    const x = world.player.x + Math.cos(a) * radius;
    const y = world.player.y + Math.sin(a) * radius;
    blades.push({ x, y, a });
    forEnemiesInCircle(world, x, y, S.orbit.hitRadius, (e) => {
      if (world.time - e.orbitHitAt < S.orbit.hitInterval) return;
      e.orbitHitAt = world.time;
      const dx = e.x - world.player.x;
      const dy = e.y - world.player.y;
      const d = Math.hypot(dx, dy) || 1;
      damageEnemy(world, e, damage, (dx / d) * spec.knockback, (dy / d) * spec.knockback);
    });
  }
}

function updateOrbit(world, dt) {
  const weapons = world.weapons;
  weapons.orbitBlades.length = 0;
  const lv = activeLevel(world, 'orbit');
  if (!lv) return;
  const spec = S.orbit.levels[lv - 1];
  const { areaMult, extraCount, rotationSpeed } = world.stats;
  weapons.orbitAngle = (weapons.orbitAngle + (TAU / spec.period) * rotationSpeed * dt) % TAU;
  const boost = hasEvolved(world, 'shieldCarrot') ? EVO.shieldCarrot.damageMult : 1;
  spinBlades(world, weapons.orbitBlades, weapons.orbitAngle, spec,
    spec.radius * areaMult, spec.count + extraCount, spec.damage * boost);
}

// 합체: 폭풍 회전
function updateStorm(world, dt) {
  const weapons = world.weapons;
  weapons.stormBlades.length = 0;
  if (!hasEvolved(world, 'stormSpin')) return;
  const spec = EVO.stormSpin;
  const { areaMult, extraCount, rotationSpeed, subCooldownMult } = world.stats;
  weapons.stormAngle = (weapons.stormAngle + (TAU / spec.period) * rotationSpeed * dt) % TAU;
  spinBlades(world, weapons.stormBlades, weapons.stormAngle, spec,
    spec.radius * areaMult, spec.count + extraCount, spec.damage);
  if (!ready(weapons, 'storm', dt)) return;
  weapons.timers.storm = spec.waveInterval * subCooldownMult;
  fireWave(world, { radius: spec.waveRadius, damage: spec.waveDamage, push: spec.wavePush, slow: 0 });
}

// 진화: 회전 부메랑 오라
function updateAura(world, dt) {
  const weapons = world.weapons;
  weapons.auraBlades.length = 0;
  if (!hasEvolved(world, 'boomerangAura')) return;
  const spec = EVO.boomerangAura;
  weapons.auraAngle = (weapons.auraAngle - (TAU / spec.period) * world.stats.rotationSpeed * dt) % TAU;
  for (let i = 0; i < spec.count; i++) {
    const a = weapons.auraAngle + (i / spec.count) * TAU;
    const x = world.player.x + Math.cos(a) * spec.radius;
    const y = world.player.y + Math.sin(a) * spec.radius;
    weapons.auraBlades.push({ x, y, a });
    forEnemiesInCircle(world, x, y, spec.hitRadius, (e) => {
      if (world.time - (weapons.auraHits.get(e.id) ?? -99) < spec.hitInterval) return;
      weapons.auraHits.set(e.id, world.time);
      damageEnemy(world, e, spec.damage * world.stats.boomerang.damageMult);
    });
  }
  if (weapons.auraHits.size > 600) weapons.auraHits.clear();
}

// 진화: 방패 당근. 도는 당근이 적 탄을 막는다.
function updateShield(world, dt) {
  if (!hasEvolved(world, 'shieldCarrot')) return;
  const weapons = world.weapons;
  const spec = EVO.shieldCarrot;
  weapons.shieldWindow += dt;
  if (weapons.shieldWindow >= 1) {
    weapons.shieldWindow = 0;
    weapons.shieldHealed = 0;
  }
  for (const shot of world.enemyShots.active) {
    if (shot.dead) continue;
    for (const blade of weapons.orbitBlades) {
      if (dist2(shot.x, shot.y, blade.x, blade.y) > (S.orbit.hitRadius + shot.r) ** 2) continue;
      shot.dead = true;
      emit(world, 'block');
      const heal = Math.min(spec.healPerBlock, spec.healPerSecondMax - weapons.shieldHealed);
      if (heal > 0) {
        weapons.shieldHealed += heal;
        healPlayer(world, heal);
      }
      addEffect(world, { type: 'burst', x: shot.x, y: shot.y, r: 16, life: 0.2, color: '#2f7fd0' });
      break;
    }
  }
}

// 진화: 대시 충격파
function updateDashShockwave(world) {
  const weapons = world.weapons;
  if (weapons.dashSeen === world.player.dashCount) return;
  weapons.dashSeen = world.player.dashCount;
  if (hasEvolved(world, 'dashShockwave')) fireWave(world, EVO.dashShockwave);
}

// 적이 가장 몰린 지점들을 고른다.
function densestSpots(world, count, radius, range) {
  const near = world.enemies.active.filter(
    (e) => !e.dead && dist2(e.x, e.y, world.player.x, world.player.y) < range * range);
  const step = Math.max(1, Math.floor(near.length / 40));
  const scored = [];
  for (let i = 0; i < near.length; i += step) {
    let score = 0;
    forEnemiesInCircle(world, near[i].x, near[i].y, radius, () => { score += 1; });
    scored.push({ x: near[i].x, y: near[i].y, score });
  }
  scored.sort((a, b) => b.score - a.score);
  const spots = [];
  for (const s of scored) {
    if (spots.length >= count) break;
    if (spots.every((o) => dist2(o.x, o.y, s.x, s.y) > (radius * 1.5) ** 2)) spots.push(s);
  }
  // 몰린 곳이 모자라면 가장 좋은 곳에 겹쳐 떨어뜨리지 않고 있는 만큼만 쓴다.
  return spots;
}

function updateBomb(world, dt) {
  const bombs = world.weapons.bombs;
  const mega = hasEvolved(world, 'megaBomb');
  const M = EVO.megaBomb;
  const chains = [];
  for (const b of bombs) {
    b.t -= dt;
    if (b.t > 0) continue;
    explode(world, b.x, b.y, b.radius, b.damage, '#ffb13d', null, mega ? 1 + M.xpBonus : 1);
    if (mega && !b.chain) {
      for (let i = 0; i < M.chainCount; i++) {
        const a = world.rng() * TAU;
        chains.push({
          x: b.x + Math.cos(a) * b.radius,
          y: b.y + Math.sin(a) * b.radius,
          t: M.chainDelay * (i + 1),
          radius: b.radius * M.chainRadiusRatio,
          damage: b.damage * M.chainDamageRatio,
          chain: true,
        });
      }
    }
  }
  if (bombs.some((b) => b.t <= 0)) world.weapons.bombs = bombs.filter((b) => b.t > 0);
  world.weapons.bombs.push(...chains);

  const lv = activeLevel(world, 'bomb');
  if (!lv || !ready(world.weapons, 'bomb', dt)) return;
  const spec = S.bomb.levels[lv - 1];
  const radius = spec.radius * world.stats.areaMult;
  const spots = densestSpots(world, spec.count + world.stats.extraCount, radius, S.bomb.searchRange);
  if (!spots.length) return;
  world.weapons.timers.bomb = spec.cooldown * world.stats.subCooldownMult;
  for (const s of spots) {
    world.weapons.bombs.push({ x: s.x, y: s.y, t: S.bomb.fallTime, radius, damage: spec.damage });
  }
}

function updateWave(world, dt) {
  const lv = activeLevel(world, 'wave');
  if (!lv || !ready(world.weapons, 'wave', dt)) return;
  const spec = S.wave.levels[lv - 1];
  const { player } = world;
  // 주변에 적이 있을 때만 터뜨린다.
  if (!nearestEnemy(world.enemies.active, player.x, player.y, spec.radius * world.stats.areaMult)) return;
  world.weapons.timers.wave = spec.cooldown * world.stats.subCooldownMult;
  fireWave(world, spec);
}

export function fireWave(world, spec) {
  const { player } = world;
  const radius = spec.radius * world.stats.areaMult;
  forEnemiesInCircle(world, player.x, player.y, radius, (e, nx, ny) => {
    if (spec.slow) e.slow = spec.slow;
    damageEnemy(world, e, spec.damage, nx * spec.push, ny * spec.push);
  });
  addEffect(world, { type: 'ring', x: player.x, y: player.y, r: radius, life: 0.35, color: '#4fe3e0' });
  emit(world, 'wave');
}

// 시작점에서 가까운 적을 차례로 잇는 번개
function chainLightning(world, from, firstRange, jumpRange, count, damage) {
  let next = nearestEnemy(world.enemies.active, from.x, from.y, firstRange);
  if (!next) return false;
  const points = [from];
  const done = new Set();
  while (next && done.size < count) {
    done.add(next.id);
    const at = { x: next.x, y: next.y };
    points.push(at);
    damageEnemy(world, next, damage);
    next = nearestEnemy(world.enemies.active, at.x, at.y, jumpRange, done);
  }
  addEffect(world, { type: 'bolt', points, life: 0.18, color: '#7ff6ff' });
  emit(world, 'zap');
  return true;
}

// 당근 지뢰와, 합체한 뇌전 지뢰가 같은 목록을 쓴다.
function updateMines(world, dt) {
  const weapons = world.weapons;
  const { areaMult, extraCount, subCooldownMult } = world.stats;
  const thunder = hasEvolved(world, 'thunderMine');
  for (const m of weapons.mines) {
    m.arm -= dt;
    if (m.arm > 0) continue;
    let triggered = false;
    forEnemiesInCircle(world, m.x, m.y, S.mine.triggerRadius, () => { triggered = true; });
    if (!triggered) continue;
    m.done = true;
    explode(world, m.x, m.y, m.radius, m.damage, m.thunder ? '#4fe3e0' : '#ff8a3d');
    if (m.thunder) {
      const T = EVO.thunderMine;
      chainLightning(world, { x: m.x, y: m.y }, T.jumpRange * areaMult, T.jumpRange * areaMult,
        T.chain + extraCount, T.chainDamage);
    }
  }
  if (weapons.mines.some((m) => m.done)) weapons.mines = weapons.mines.filter((m) => !m.done);

  const lv = activeLevel(world, 'mine');
  const spec = thunder ? EVO.thunderMine : lv ? S.mine.levels[lv - 1] : null;
  if (!spec || !ready(weapons, 'mine', dt)) return;
  const { player } = world;
  const last = weapons.mines[weapons.mines.length - 1];
  if (last && dist2(last.x, last.y, player.x, player.y) < 24 * 24) return; // 제자리에는 겹쳐 심지 않는다.
  weapons.timers.mine = spec.interval * subCooldownMult;
  weapons.mines.push({
    x: player.x, y: player.y, arm: S.mine.armTime, radius: spec.radius * areaMult, damage: spec.damage, thunder,
  });
  while (weapons.mines.length > spec.max + extraCount) weapons.mines.shift();
}

// 엘리트·보스를 먼저, 그다음 체력이 많은 적
function strongestEnemies(world, count, range) {
  const { player } = world;
  return world.enemies.active
    .filter((e) => !e.dead && dist2(e.x, e.y, player.x, player.y) < range * range)
    .sort((a, b) => (b.def.rank ?? 0) - (a.def.rank ?? 0) || b.hp - a.hp)
    .slice(0, count);
}

function launchHoming(world, count, props) {
  const targets = strongestEnemies(world, count, S.homing.range * world.stats.areaMult);
  if (!targets.length) return false;
  emit(world, 'homing');
  for (let i = 0; i < count; i++) {
    const target = targets[i % targets.length];
    const aim = Math.atan2(target.y - world.player.y, target.x - world.player.x);
    shoot(world, 'homing', aim + (i - (count - 1) / 2) * 0.8, {
      scale: 1.35, r: S.homing.hitRadius, target, targetId: target.id, ...props,
    });
  }
  return true;
}

function updateHoming(world, dt) {
  const lv = activeLevel(world, 'homing');
  if (!lv || !ready(world.weapons, 'homing', dt)) return;
  const spec = S.homing.levels[lv - 1];
  const fired = launchHoming(world, spec.count + world.stats.extraCount,
    { damage: spec.damage, pierce: spec.pierce + world.stats.homingPierce });
  if (fired) world.weapons.timers.homing = spec.cooldown * world.stats.subCooldownMult;
}

// 합체: 추적 대폭탄
function updateChaser(world, dt) {
  if (!hasEvolved(world, 'chaserBomb') || !ready(world.weapons, 'chaser', dt)) return;
  const spec = EVO.chaserBomb;
  const fired = launchHoming(world, spec.count + world.stats.extraCount, {
    damage: spec.damage,
    pierce: world.stats.homingPierce,
    scale: 2.1,
    blast: { radius: spec.blastRadius * world.stats.areaMult, damage: spec.blastDamage },
  });
  if (fired) world.weapons.timers.chaser = spec.cooldown * world.stats.subCooldownMult;
}

// 합체: 당근 유성우. 화면 안의 적 근처에 당근이 떨어져 폭발한다.
function updateMeteors(world, dt) {
  const weapons = world.weapons;
  const spec = EVO.meteorRain;
  for (const m of weapons.meteors) {
    m.t -= dt;
    if (m.t <= 0) {
      explode(world, m.x, m.y, m.radius, m.damage, '#ff6a2d');
      addEffect(world, { type: 'sparks', x: m.x, y: m.y, r: m.radius, life: 0.35, color: '#ffb13d' });
    }
  }
  if (weapons.meteors.some((m) => m.t <= 0)) weapons.meteors = weapons.meteors.filter((m) => m.t > 0);

  if (!hasEvolved(world, 'meteorRain') || !ready(weapons, 'meteor', dt)) return;
  const { player } = world;
  const onScreen = world.enemies.active.filter((e) => !e.dead
    && Math.abs(e.x - player.x) < CONFIG.screen.width / 2 && Math.abs(e.y - player.y) < CONFIG.screen.height / 2);
  if (!onScreen.length) return;
  weapons.timers.meteor = spec.interval * world.stats.subCooldownMult;
  for (let i = 0; i < spec.count + world.stats.extraCount; i++) {
    const t = onScreen[Math.floor(world.rng() * onScreen.length)];
    weapons.meteors.push({
      x: t.x + (world.rng() - 0.5) * 40,
      y: t.y + (world.rng() - 0.5) * 40,
      t: spec.fallTime * (1 + i * 0.12),
      total: spec.fallTime * (1 + i * 0.12),
      radius: spec.radius * world.stats.areaMult,
      damage: spec.damage,
    });
  }
}

function updateLightning(world, dt) {
  const lv = activeLevel(world, 'lightning');
  if (!lv || !ready(world.weapons, 'lightning', dt)) return;
  const spec = S.lightning.levels[lv - 1];
  const { areaMult, extraCount, subCooldownMult } = world.stats;
  const horn = { x: world.player.x, y: world.player.y - 30 };
  if (chainLightning(world, horn, S.lightning.range * areaMult, S.lightning.jumpRange * areaMult,
    spec.chain + extraCount, spec.damage)) {
    world.weapons.timers.lightning = spec.cooldown * subCooldownMult;
  }
}

function updateProjectiles(world, dt) {
  const { player } = world;
  for (const p of world.projectiles.active) {
    p.age += dt;
    let speed = C.speed;
    if (p.kind === 'boomerang') {
      p.spin += dt * 18;
      const B = U.boomerang;
      if (!p.returning) {
        speed = B.speed * p.speedMult * Math.max(0.3, 1 - p.traveled / B.range);
        if (p.traveled >= B.range) {
          p.returning = true;
          p.hits.clear(); // 돌아올 때 다시 맞힐 수 있다.
        }
      } else {
        speed = B.speed * p.speedMult;
        p.angle = Math.atan2(player.y - p.y, player.x - p.x);
        if (dist2(p.x, p.y, player.x, player.y) < 24 * 24) p.dead = true;
      }
      if (p.age > 4) p.dead = true;
    } else if (p.kind === 'homing') {
      p.spin += dt * 14;
      speed = S.homing.speed;
      if (!p.target || p.target.dead || p.target.id !== p.targetId) {
        p.target = nearestEnemy(world.enemies.active, p.x, p.y, S.homing.range, p.hits);
        p.targetId = p.target?.id ?? 0;
      }
      if (p.target) {
        const want = Math.atan2(p.target.y - p.y, p.target.x - p.x);
        const diff = Math.atan2(Math.sin(want - p.angle), Math.cos(want - p.angle));
        const maxTurn = S.homing.turnRate * dt * (1 + p.age * 2); // 오래 날면 더 급하게 꺾는다.
        p.angle += Math.max(-maxTurn, Math.min(maxTurn, diff));
      }
      if (p.age > S.homing.life) p.dead = true;
    } else if (p.traveled >= C.range) {
      p.dead = true;
    }
    if (p.dead) continue;

    p.x += Math.cos(p.angle) * speed * dt;
    p.y += Math.sin(p.angle) * speed * dt;
    p.traveled += speed * dt;

    forEnemiesInCircle(world, p.x, p.y, p.r, (e) => {
      if (p.dead || p.hits.has(e.id)) return;
      p.hits.add(e.id);
      damageEnemy(world, e, p.damage, Math.cos(p.angle) * C.knockback, Math.sin(p.angle) * C.knockback);
      if (p.blast) {
        explode(world, p.x, p.y, p.blast.radius, p.blast.damage, '#ff5a1f', e);
        addEffect(world, { type: 'sparks', x: p.x, y: p.y, r: p.blast.radius, life: 0.3, color: '#ffe066' });
      }
      if (p.explodes) {
        explode(world, p.x, p.y, A.explosionRadius, p.damage * A.explosionDamageRatio, '#7ff6ff', e);
      }
      if (p.hits.size > p.pierce) p.dead = true;
      else if (p.kind === 'homing') p.target = null;
    });
  }
}

export function updateWeapons(world, dt) {
  updateCarrot(world, dt);
  updateBoomerang(world, dt);
  updateOrbit(world, dt);
  updateShield(world, dt);
  updateStorm(world, dt);
  updateAura(world, dt);
  updateDashShockwave(world);
  updateBomb(world, dt);
  updateWave(world, dt);
  updateMines(world, dt);
  updateHoming(world, dt);
  updateChaser(world, dt);
  updateMeteors(world, dt);
  updateLightning(world, dt);
  updateProjectiles(world, dt);
}

// ── 그리기 ──
function drawCarrot(ctx, img, x, y, rotation, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.drawImage(img, (-img.width * scale) / 2, (-img.height * scale) / 2, img.width * scale, img.height * scale);
  ctx.restore();
}

const TIP = (C.spriteTipAngleDeg * Math.PI) / 180;

// 바닥에 깔리는 것(지뢰, 폭탄 예고 그림자)
export function drawWeaponsUnder(ctx, world, images) {
  for (const m of world.weapons.mines) {
    // 땅에 박힌 작은 당근: 아래쪽 절반을 잘라 낸다.
    const img = images.carrot;
    ctx.fillStyle = 'rgba(70, 45, 20, 0.55)';
    ctx.beginPath();
    ctx.ellipse(m.x, m.y + 4, 10, 4, 0, 0, TAU);
    ctx.fill();
    ctx.drawImage(img, 0, 0, img.width, img.height * 0.55, m.x - 7, m.y - 9, 14, 13);
    if (m.thunder) {
      // 뇌전 지뢰: 청록 고리와 튀는 전기 알갱이
      ctx.strokeStyle = '#0b7f96';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 12 + Math.sin(world.time * 9 + m.x) * 2, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = '#7ff6ff';
      for (let i = 0; i < 3; i++) {
        const a = world.time * 7 + i * 2.1 + m.y;
        ctx.fillRect(m.x + Math.cos(a) * 15 - 2, m.y + Math.sin(a) * 15 - 2, 4, 4);
      }
    }
  }
  for (const m of world.weapons.meteors) {
    ctx.fillStyle = 'rgba(200, 60, 20, 0.22)';
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.radius * (1 - m.t / m.total), 0, TAU);
    ctx.fill();
  }
  for (const b of world.weapons.bombs) {
    if (b.chain) continue;
    ctx.strokeStyle = 'rgba(255, 140, 40, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, TAU);
    ctx.stroke();
  }
}

export function drawWeaponsOver(ctx, world, images) {
  const img = images.carrot;
  const shielded = hasEvolved(world, 'shieldCarrot');
  for (const blade of world.weapons.orbitBlades) {
    if (shielded) {
      ctx.fillStyle = 'rgba(110, 200, 255, 0.4)';
      ctx.strokeStyle = '#1f5fb0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(blade.x, blade.y, 19, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
    drawCarrot(ctx, img, blade.x, blade.y, blade.a - TIP, 1); // 끝이 바깥을 향한다.
  }
  for (const blade of world.weapons.stormBlades) {
    // 폭풍 회전: 청록 소용돌이 꼬리를 끄는 큰 당근
    ctx.strokeStyle = 'rgba(11, 127, 150, 0.6)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    const radius = Math.hypot(blade.x - world.player.x, blade.y - world.player.y);
    ctx.arc(world.player.x, world.player.y, radius, blade.a - 0.55, blade.a - 0.1);
    ctx.stroke();
    ctx.fillStyle = 'rgba(79, 227, 224, 0.4)';
    ctx.beginPath();
    ctx.arc(blade.x, blade.y, 18, 0, TAU);
    ctx.fill();
    drawCarrot(ctx, img, blade.x, blade.y, blade.a - TIP, 1.3);
  }
  for (const m of world.weapons.meteors) {
    // 유성우: 불꼬리를 끌며 비스듬히 떨어지는 큰 당근
    const h = (m.t / m.total) * 330;
    const x = m.x + h * 0.35;
    const y = m.y - h;
    for (let i = 3; i >= 1; i--) {
      ctx.fillStyle = `rgba(255, ${90 + i * 40}, 30, ${0.75 - i * 0.18})`;
      ctx.beginPath();
      ctx.arc(x + i * 7, y - i * 20, 13 - i * 2.5, 0, TAU);
      ctx.fill();
    }
    drawCarrot(ctx, img, x, y, Math.PI / 2 + 0.34 - TIP, 2);
  }
  for (const blade of world.weapons.auraBlades) {
    ctx.fillStyle = 'rgba(20, 150, 170, 0.4)';
    ctx.beginPath();
    ctx.arc(blade.x, blade.y, EVO.boomerangAura.hitRadius + 4, 0, TAU);
    ctx.fill();
    drawCarrot(ctx, img, blade.x, blade.y, world.time * 16, EVO.boomerangAura.scale);
  }
  for (const b of world.weapons.bombs) {
    if (b.chain) continue;
    const height = (b.t / S.bomb.fallTime) * 260;
    drawCarrot(ctx, img, b.x, b.y - height, Math.PI / 2 - TIP, 1.8);
  }
  for (const p of world.projectiles.active) {
    if (world.stats.awakenedLook && p.kind === 'carrot') {
      // 각성 후 당근에는 청록 에너지 잔상이 남는다.
      ctx.fillStyle = 'rgba(79, 227, 224, 0.45)';
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath();
        ctx.arc(p.x - Math.cos(p.angle) * i * 11, p.y - Math.sin(p.angle) * i * 11, (7 - i * 1.5) * p.scale * 0.6, 0, TAU);
        ctx.fill();
      }
    }
    if (p.blast) {
      // 추적 대폭탄: 붉게 달아오른 큰 당근과 불씨
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i ? `rgba(255, ${170 - i * 35}, 30, ${0.6 - i * 0.12})` : 'rgba(255, 60, 20, 0.45)';
        ctx.beginPath();
        ctx.arc(p.x - Math.cos(p.angle) * i * 13, p.y - Math.sin(p.angle) * i * 13, i ? 9 - i * 1.5 : 22, 0, TAU);
        ctx.fill();
      }
    }
    const rotation = p.kind === 'carrot' ? p.angle - TIP : p.spin;
    drawCarrot(ctx, img, p.x, p.y, rotation, p.scale);
  }
}
