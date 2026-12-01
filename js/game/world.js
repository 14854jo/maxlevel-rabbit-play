// 한 판의 상태와 진행. 화면(DOM)과 무관해서 테스트·시뮬레이터에서도 그대로 돌린다.
import { CONFIG } from '../config.js';
import { createGrid } from '../engine/grid.js';
import { createPool } from '../engine/pool.js';
import { createPlayer, updatePlayer } from './player.js';
import { createBuild, applyToBuild, xpToNext } from './leveling.js';
import { UPGRADES } from '../data/upgrades.js';
import { computeStats } from './stats.js';
import { createEnemyPool, updateEnemies, updateEnemyShots, damagePlayerOnContact } from './enemies.js';
import { createSpawner, updateSpawner } from './spawner.js';
import { createWeapons, updateWeapons } from './weapons.js';
import { createPickups, updatePickups, dropGem, rollHealDrop, dropEliteLoot } from './pickups.js';
import { addEffect, updateEffects } from './effects.js';
import { checkEvolutionReady } from './evolutions.js';
import { updateBossFlow, defeatBoss } from './boss.js';

export const KNOCKBACK_DECAY = 12; // 밀려남이 줄어드는 빠르기

const SHARD_COLORS = {
  slime: '#3f9e2a', beetle: '#8a2f2f', rat: '#8d7f99', mushroom: '#9b3fc4', drone: '#c2bccd', fumigator: '#e8a21d',
};

export function createWorld({ difficulty = 'easy', rng = Math.random, card = null } = {}) {
  const world = {
    difficulty,
    rules: CONFIG.difficulty[difficulty],
    rng,
    time: 0,
    kills: 0,
    level: 1,
    xp: 0,
    xpTotal: 0,              // 지금까지 얻은 경험치 총량(만렙 뒤 포함, 시뮬레이터용)
    pendingLevels: [],       // 아직 선택하지 않은 레벨업(도달한 레벨 번호)
    build: createBuild(difficulty),
    stats: null,
    player: createPlayer(),
    grid: createGrid(CONFIG.performance.gridCell),
    enemies: createEnemyPool(),
    enemyShots: createPool(() => ({}), 120),
    projectiles: createPool(() => ({ hits: new Set() }), CONFIG.performance.maxProjectiles),
    pickups: createPickups(),
    weapons: createWeapons(),
    spawner: createSpawner(),
    effects: [],
    gutsUsed: false,
    combo: 0,
    comboTimer: 0,
    evolved: [],             // 진화한 것
    evolutionQueue: [],      // 조건을 채워 상자를 기다리는 것(채운 순서)
    banner: null,            // 화면 가운데 알림 문구
    flash: 0,                // 화면 번쩍임 남은 시간
    over: false,
    result: null,            // 'win' | 'dead' | 'timeout'
    phase: 'waves',          // waves → warning → absorb → boss → victory
    phaseTimer: 0,
    boss: null,
    bossStartedAt: null,
    bossTimeLeft: 0,
    notice: null,            // 경고 아래에 계속 보여 주는 안내
    bossTest: null,          // 시뮬레이터용: { phaseDamage }
    hazards: [],             // 보스의 폐수 웅덩이
    screensLeft: null,       // 남은 레벨업 선택 화면 수(null = 제한 없음)
    autoPicked: 0,
    chestsOpened: 0,
    chestsDropped: 0,
    absorbing: false,
    shake: null,             // 화면 흔들림
    slowmo: 0,
    events: [],              // 이번에 일어난 일(소리 재생용)
    awakenPending: 0,        // 보여 줄 각성 레벨
    invincible: false,       // 디버그용
    card,                    // 고른 실험체 카드
    startGift: null,         // 카드로 받은 시작 서브 무기
    showDamage: false,       // 데미지 숫자 표시(설정)
    numbers: [],
    nextId: 1,
  };
  world.build.mods = card?.mods ?? {};
  if (world.build.mods.startSubWeapon) {
    const subs = UPGRADES.filter((u) => u.kind === 'sub');
    world.startGift = subs[Math.floor(world.rng() * subs.length)].id;
    applyToBuild(world.build, world.startGift);
  }
  refreshStats(world);
  world.player.hp = world.player.maxHp;
  return world;
}

// 지금 레벨에서 다음 레벨까지 필요한 경험치
export const xpNeeded = (world) => Math.round(xpToNext(world.level) * (world.build.mods.xpNeedMult ?? 1));

export function refreshStats(world) {
  world.stats = computeStats(world.build, world.level);
  world.player.maxHp = world.stats.maxHp;
  world.player.hp = Math.min(world.player.hp, world.player.maxHp);
}

// 게임에서 일어난 일을 알린다. 소리는 화면 쪽(main.js)에서 듣고 재생한다(시뮬레이터는 무시).
export function emit(world, name) {
  if (world.events.length < 96) world.events.push(name);
}

export const AWAKEN_LEVELS = [10, 20, 30];

// 각성 연출: 레벨업 선택을 모두 마치고 게임이 다시 움직일 때 한 번에 보여 준다(능력치는 이미 적용됨).
function playAwakening(world) {
  const level = world.awakenPending;
  world.awakenPending = 0;
  const final = level >= 30;
  const J = CONFIG.juice;
  showBanner(world, final ? '만렙 각성!' : `각성!  Lv ${level}`, '#ffe066', final ? 2.4 : 1.8);
  world.flash = J.awakenFlash;
  world.slowmo = Math.max(world.slowmo, J.awakenSlowmo * CONFIG.boss.slowmoRate);
  const { x, y } = world.player;
  addEffect(world, { type: 'ring', x, y, r: final ? 320 : 220, life: 0.5, color: '#ffe066' });
  addEffect(world, { type: 'sparks', x, y, r: final ? 240 : 160, life: 0.6, color: final ? '#7ff6ff' : '#ffe066' });
  emit(world, final ? 'awaken30' : 'awaken');
}

export function shakeScreen(world, strength, time) {
  world.shake = { strength, time, left: time };
}

export function showBanner(world, text, color = '#fff', life = 2) {
  world.banner = { text, color, life, age: 0 };
}

export const comboBonus = (combo) => Math.min(CONFIG.combo.bonusMax,
  Math.floor(combo / CONFIG.combo.stepKills) * CONFIG.combo.bonusPerStep);

export const frenzyActive = (world) => {
  const f = CONFIG.events.frenzy;
  return world.time >= f.at && world.time < f.at + f.duration;
};

export function healPlayer(world, amount) {
  world.player.hp = Math.min(world.player.maxHp, world.player.hp + amount);
}

export function addXp(world, amount) {
  const max = CONFIG.leveling.maxLevel;
  amount *= world.build.mods.xpGainMult ?? 1;
  world.xpTotal += amount;
  if (world.level >= max) return;
  world.xp += amount;
  while (world.level < max && world.xp >= xpNeeded(world)) {
    world.xp -= xpNeeded(world);
    world.level += 1;
    world.pendingLevels.push(world.level);
    refreshStats(world);
    emit(world, 'levelup');
    if (AWAKEN_LEVELS.includes(world.level)) world.awakenPending = world.level;
  }
  if (world.level >= max) world.xp = 0;
}

export function applyChoice(world, id) {
  const hpBefore = world.player.maxHp;
  applyToBuild(world.build, id);
  refreshStats(world);
  // 최대 체력이 늘면(패시브·생존 시너지) 늘어난 만큼 회복한다.
  if (world.player.maxHp > hpBefore) healPlayer(world, world.player.maxHp - hpBefore);
  if (id === 'heal') healPlayer(world, CONFIG.leveling.healBonus);
  if (id === 'xp') addXp(world, CONFIG.leveling.xpBonus);
  checkEvolutionReady(world);
}

// knockX/knockY: 밀려날 거리(픽셀). xpMult: 이 공격으로 처치하면 경험치에 곱하는 값
export function damageEnemy(world, enemy, amount, knockX = 0, knockY = 0, xpMult = 1) {
  if (enemy.dead) return;
  if (enemy.def.boss && enemy.state === 'enter') return; // 입장 중에는 맞지 않는다.
  const dashing = world.player.dashTime > 0 || world.player.dashBuff > 0;
  const stunned = enemy.def.boss && enemy.state === 'stun' ? CONFIG.boss.dash.stunDamageMult : 1;
  const dealt = amount * world.stats.damageMult * (dashing ? 1 + world.stats.dashDamage : 1) * stunned;
  enemy.hp -= dealt;
  if (enemy.def.boss) world.bossDamage = (world.bossDamage ?? 0) + dealt;
  if (world.showDamage) addDamageNumber(world, enemy, dealt);
  enemy.flash = CONFIG.enemies.flashTime;
  const knock = KNOCKBACK_DECAY * (enemy.def.knockbackScale ?? 1);
  enemy.kx += knockX * knock;
  enemy.ky += knockY * knock;
  if (enemy.hp > 0) {
    emit(world, 'hit');
    return;
  }
  if (enemy.def.boss) {
    defeatBoss(world, enemy);
    return;
  }

  enemy.dead = true;
  world.kills += 1;
  world.combo += 1;
  world.comboTimer = CONFIG.combo.window;
  if (world.combo === 50) emit(world, 'combo50');
  if (world.combo === 100) emit(world, 'combo100');
  emit(world, enemy.def.elite ? 'eliteKill' : 'kill');
  const frenzy = frenzyActive(world) ? CONFIG.events.frenzy.xpMult : 1;
  dropGem(world, enemy.x, enemy.y, enemy.xp * xpMult * frenzy);
  if (enemy.def.elite && !enemy.def.summoned) dropEliteLoot(world, enemy.x, enemy.y);
  else rollHealDrop(world, enemy.x, enemy.y);
  addEffect(world, {
    type: 'poof', x: enemy.x, y: enemy.y, r: enemy.r * (enemy.def.elite ? 3 : 1.6),
    life: enemy.def.elite ? 0.5 : 0.25, color: '#ffffff',
  });
  // 적의 색 조각이 튄다.
  addEffect(world, {
    type: 'shards', x: enemy.x, y: enemy.y, r: enemy.r * (enemy.def.elite ? 4.5 : 2.4),
    life: enemy.def.elite ? 0.7 : 0.36, color: SHARD_COLORS[enemy.type] ?? '#ffffff', seed: enemy.id,
    count: enemy.def.elite ? 18 : 7,
  });
}

function addDamageNumber(world, enemy, amount) {
  if (world.numbers.length >= CONFIG.performance.maxDamageNumbers) world.numbers.shift();
  world.numbers.push({
    x: enemy.x + (Math.random() - 0.5) * 18, y: enemy.y - enemy.r - 4,
    value: Math.max(1, Math.round(amount)), age: 0, big: amount >= 20,
  });
}

// 쉬움 초반 보호의 세기(1 = 완전 보호, 0 = 없음)
export function earlyGuardStrength(world) {
  const g = CONFIG.earlyGuard;
  if (!world.rules.earlyGuard) return 0;
  return Math.max(0, Math.min(1, 1 - (world.kills - g.kills) / g.fadeKills));
}

export function damagePlayer(world, amount) {
  const player = world.player;
  if (world.over || world.invincible || player.invulnerable) return;
  const G0 = CONFIG.earlyGuard;
  const taken = amount * world.stats.damageTakenMult * (1 - earlyGuardStrength(world) * (1 - G0.damageMult));
  player.hp -= taken;
  emit(world, 'hurt');
  if (taken >= CONFIG.juice.bigHit) shakeScreen(world, ...CONFIG.juice.bigHitShake);
  if (world.rules.earlyGuard && world.kills < G0.kills) player.hp = Math.max(player.hp, G0.minHp);
  player.hurtTimer = CONFIG.player.hurtInvulnerable;
  player.invulnerable = true;
  if (player.hp > 0) return;

  if (world.rules.guts && !world.gutsUsed) {
    // 버티기: 체력 1로 살아남고 주변을 밀쳐낸다.
    const G = CONFIG.guts;
    world.gutsUsed = true;
    emit(world, 'guts');
    showBanner(world, '버텼다!', '#ff9db0', 1.5);
    player.hp = 1;
    player.graceTimer = G.invulnerable;
    for (const e of world.enemies.active) {
      const dx = e.x - player.x;
      const dy = e.y - player.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < G.pushRadius) {
        e.kx += (dx / d) * G.pushDistance * KNOCKBACK_DECAY;
        e.ky += (dy / d) * G.pushDistance * KNOCKBACK_DECAY;
      }
    }
    addEffect(world, { type: 'ring', x: player.x, y: player.y, r: G.pushRadius, life: 0.5, color: '#ff9db0' });
  } else {
    player.hp = 0;
    world.over = true;
    world.result = 'dead';
  }
}

function rebuildGrid(world) {
  world.grid.clear();
  // 보스는 커서 격자에 넣지 않고 따로 판정한다.
  for (const e of world.enemies.active) if (!e.dead && !e.def.boss) world.grid.insert(e);
}

export function updateWorld(world, input, dt) {
  if (world.over) return;
  world.time += dt;
  world.comboTimer -= dt;
  if (world.comboTimer <= 0) world.combo = 0;
  world.flash = Math.max(0, world.flash - dt);
  if (world.banner && (world.banner.age += dt) >= world.banner.life) world.banner = null;
  if (world.shake && (world.shake.left -= dt) <= 0) world.shake = null;
  world.slowmo = Math.max(0, world.slowmo - dt);
  if (world.awakenPending && !world.pendingLevels.length) playAwakening(world);
  const dashes = world.player.dashCount;
  updatePlayer(world.player, input, dt, world.stats);
  if (world.player.dashCount !== dashes) {
    emit(world, 'dash');
    addEffect(world, { type: 'ring', x: world.player.x, y: world.player.y + 22, r: 34, life: 0.22, color: '#eafff0' });
  }
  if (world.phase === 'waves') updateSpawner(world, dt);
  rebuildGrid(world);          // 적끼리 밀어내기용
  updateEnemies(world, dt);
  rebuildGrid(world);          // 무기 충돌용(이동한 위치 기준)
  updateWeapons(world, dt);
  updateEnemyShots(world, dt);
  damagePlayerOnContact(world);
  updatePickups(world, dt);
  updateEffects(world, dt);
  if (!world.over) updateBossFlow(world, dt);
  world.enemies.sweep();
  world.projectiles.sweep();
  world.enemyShots.sweep();
  world.grid.prune();
}
