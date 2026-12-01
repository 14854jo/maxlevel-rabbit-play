// 보스 '청소부-01'과 보스전 흐름: WARNING → 잡몹 폭발·젬 흡수 → 보스 입장 → 승리/패배.
import { CONFIG } from '../config.js';
import { generateChoices } from './leveling.js';
import { addEffect } from './effects.js';
import { drawSprite } from '../engine/assets.js';
import { spawnEnemy } from './enemies.js';
import { dropGem } from './pickups.js';
import { showBanner, damagePlayer, applyChoice, shakeScreen, emit } from './world.js';

const B = CONFIG.boss;
const TAU = Math.PI * 2;
const HIT = CONFIG.player.hitRadius;

export const clockText = (seconds) => {
  const s = Math.max(0, Math.ceil(seconds));
  return s % 60 ? `${Math.floor(s / 60)}분 ${s % 60}초`.replace(/^0분 /, '') : `${s / 60}분`;
};

export const bossRadius = () => (B.height * CONFIG.enemies.hitboxRatio) / 2;

// ── 흐름 ──
export function bossTriggered(world) {
  return world.kills >= CONFIG.bossTrigger.kills[world.difficulty]
    || world.time >= CONFIG.bossTrigger.timeLimit;
}

export function startWarning(world) {
  if (world.phase !== 'waves') return;
  world.phase = 'warning';
  world.phaseTimer = CONFIG.bossTrigger.warningTime;
  // 보스전이 시작되기 전부터 제한 시간을 알려 준다(WARNING과 젬 흡수 동안 계속 보인다).
  world.notice = `보스전 제한 시간 ${clockText(B.timeLimit[world.difficulty])} · 시간 안에 못 잡으면 패배`;
  showBanner(world, 'WARNING', '#ff3b3b', CONFIG.bossTrigger.warningTime);
  emit(world, 'warning');
}

// 남은 잡몹·엘리트가 한꺼번에 터지고, 바닥의 젬이 전부 빨려 온다. (처치 수·상자는 없음)
function clearField(world) {
  for (const e of world.enemies.active) {
    if (e.dead) continue;
    e.dead = true;
    dropGem(world, e.x, e.y, e.xp);
    addEffect(world, { type: 'poof', x: e.x, y: e.y, r: e.r * 2.2, life: 0.4, color: '#ffffff' });
  }
  for (const s of world.enemyShots.active) s.dead = true;
  for (const g of world.pickups.gems.active) g.pulled = true;
  world.absorbing = true;
  world.screensLeft = CONFIG.leveling.bossScreens; // 이후 레벨업 선택 화면은 이 횟수까지만
  shakeScreen(world, 8, 0.5);
  emit(world, 'clear');
  world.phase = 'absorb';
  world.phaseTimer = 0;
}

// 선택 화면 횟수를 다 쓰면 남은 레벨업은 무작위로 자동 선택한다.
export function autoPickExcess(world) {
  if (world.screensLeft !== 0) return;
  while (world.pendingLevels.length) {
    const level = world.pendingLevels.shift();
    const choices = generateChoices(world.build, level, world.rng);
    applyChoice(world, choices[Math.floor(world.rng() * choices.length)]);
    world.autoPicked += 1;
  }
}

export function spawnBoss(world) {
  const hp = world.bossTest ? 1e9 : B.hp[world.difficulty];
  const def = {
    boss: true, sprite: 'boss_phase1', height: B.height, rank: 2, knockbackScale: 0,
    hp, speed: B.speed, contact: B.contactDamage, xp: 0,
  };
  const boss = world.enemies.spawn((e) => {
    Object.assign(e, {
      id: world.nextId++, type: 'boss', def, x: world.player.x, y: world.player.y - B.spawnDistance,
      r: bossRadius(), hp, maxHp: hp, speed: B.speed, contact: B.contactDamage, xp: 0,
      faceX: 1, kx: 0, ky: 0, flash: 0, slow: 0, orbitHitAt: -99, heading: 0,
      stage: 1, state: 'enter', stateTime: 0, patternIndex: 0, aim: 0, volleys: 0, dashed: 0,
      // bossTest(시뮬레이터용): 체력은 무한이고, 정해진 피해를 받으면 2페이즈가 된다.
      phaseAtHp: world.bossTest ? hp - world.bossTest.phaseDamage : hp * B.phase2At,
    });
  });
  world.boss = boss;
  world.phase = 'boss';
  world.bossStartedAt = world.time;
  world.bossTimeLeft = world.bossTest ? 1e9 : B.timeLimit[world.difficulty];
  world.screensLeft = null;
  world.absorbing = false;
  world.notice = null;
  showBanner(world, `청소부-01 등장! 제한 시간 ${clockText(B.timeLimit[world.difficulty])}`, '#ffb0b0', 2.6);
  shakeScreen(world, 10, 0.8);
  emit(world, 'bossEnter');
  return boss;
}

export function updateBossFlow(world, dt) {
  if (world.phase === 'waves') {
    if (bossTriggered(world)) startWarning(world);
  } else if (world.phase === 'warning') {
    world.phaseTimer -= dt;
    if (world.phaseTimer <= 0) clearField(world);
  } else if (world.phase === 'absorb') {
    world.phaseTimer += dt;
    const done = world.phaseTimer > B.absorbMinTime
      && !world.pickups.gems.active.length && !world.pendingLevels.length;
    if (done || world.phaseTimer > B.absorbMaxTime) spawnBoss(world);
  } else if (world.phase === 'boss') {
    updateBoss(world, dt);
    updateHazards(world, dt);
    if (world.boss && world.boss.state !== 'enter') {
      const before = world.bossTimeLeft;
      world.bossTimeLeft -= dt;
      const alert = B.timeAlerts.find((t) => before > t && world.bossTimeLeft <= t);
      if (alert) {
        showBanner(world, `남은 시간 ${alert}초!`, '#ffb13d', 1.8);
        emit(world, 'alert');
      }
      if (world.bossTimeLeft <= 0 && !world.over) {
        world.over = true;
        world.result = 'timeout';
      }
    }
  } else if (world.phase === 'victory') {
    world.phaseTimer -= dt;
    if (world.phaseTimer <= 0) {
      world.over = true;
      world.result = 'win';
    }
  }
}

export function defeatBoss(world, boss) {
  boss.dead = true;
  world.boss = null;
  world.corpse = { x: boss.x, y: boss.y };
  world.phase = 'victory';
  // 슬로모션 속에서도 실제 시간으로 deathDelay초 뒤에 결과가 뜨도록 게임 시간을 줄여 잰다.
  const delay = B.deathDelay * B.slowmoRate;
  world.phaseTimer = delay;
  emit(world, 'bossDeath');
  world.hazards.length = 0;
  world.slowmo = delay;
  world.flash = 0.4;
  world.player.graceTimer = B.deathDelay + 1; // 승리 연출 중에는 맞지 않는다.
  for (const s of world.enemyShots.active) s.dead = true;
  for (const e of world.enemies.active) e.dead = true;
  for (let i = 0; i < 9; i++) {
    const x = boss.x + (world.rng() - 0.5) * 220;
    const y = boss.y + (world.rng() - 0.5) * 160;
    addEffect(world, { type: 'burst', x, y, r: 40 + world.rng() * 60, life: (0.4 + i * 0.12) * B.slowmoRate, color: i % 2 ? '#ffb13d' : '#ff5a1f' });
    addEffect(world, { type: 'sparks', x, y, r: 150, life: (0.6 + i * 0.12) * B.slowmoRate, color: '#ffe066' });
  }
  shakeScreen(world, 14, 1.0);
  showBanner(world, '청소 완료!', '#ffe066', delay + 1);
}

// ── 보스 행동 ──
function setState(boss, state) {
  boss.state = state;
  boss.stateTime = 0;
}

const patternsOf = (world, boss) => B.patterns[world.difficulty][boss.stage - 1];

function startPattern(world, boss) {
  const list = patternsOf(world, boss);
  const name = list[boss.patternIndex % list.length];
  boss.patternIndex += 1;
  const { player } = world;
  if (name === 'puddle') {
    const P = B.puddle;
    const count = P.count[world.difficulty];
    const base = world.rng() * TAU;
    for (let i = 0; i < count; i++) {
      // 첫 장판은 24호 발밑 근처, 나머지는 주변에
      const a = base + (i / count) * TAU;
      const d = i === 0 ? 0 : P.spread * (0.7 + 0.5 * world.rng());
      world.hazards.push({
        x: player.x + Math.cos(a) * d, y: player.y + Math.sin(a) * d, r: P.radius,
        warn: P.warnTime, life: P.duration, tick: 0,
      });
    }
    emit(world, 'puddle');
    setState(boss, 'cast');
  } else if (name === 'summon') {
    const S = B.summon;
    const alive = world.enemies.active.filter((e) => !e.dead && e.def.summoned).length;
    const count = Math.min(S.count[world.difficulty], S.maxAlive - alive);
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? 1 : -1;
      const drone = spawnEnemy(world, 'drone', boss.x + side * (110 + i * 20), boss.y - 40);
      // 소환 드론은 상자를 떨어뜨리지 않는다.
      drone.def = { ...drone.def, summoned: true };
      drone.hp = S.hp;
      drone.maxHp = S.hp;
    }
    emit(world, 'summon');
    setState(boss, 'cast');
  } else if (name === 'dash') {
    boss.aim = Math.atan2(player.y - boss.y, player.x - boss.x); // 예고 시작 때의 방향으로 고정
    boss.dashed = 0;
    emit(world, 'dashWarn');
    setState(boss, 'dashWarn');
  } else if (name === 'barrage') {
    boss.volleys = 0;
    setState(boss, 'barrage');
  }
}

function fireRing(world, boss) {
  const R = B.barrage;
  emit(world, 'barrage');
  const offset = boss.volleys % 2 ? TAU / R.count / 2 : 0;
  for (let i = 0; i < R.count; i++) {
    const a = offset + (i / R.count) * TAU;
    world.enemyShots.spawn((s) => {
      s.x = boss.x + Math.cos(a) * boss.r * 0.6;
      s.y = boss.y + Math.sin(a) * boss.r * 0.6;
      s.vx = Math.cos(a) * R.speed;
      s.vy = Math.sin(a) * R.speed;
      s.r = R.radius;
      s.damage = R.damage;
      s.life = 5;
    });
  }
}

function updateBoss(world, dt) {
  const boss = world.boss;
  if (!boss || boss.dead) return;
  const { player } = world;
  boss.flash = Math.max(0, boss.flash - dt);
  boss.slow = 0; // 보스는 느려지지 않는다.
  boss.stateTime += dt;

  if (boss.stage === 1 && boss.hp <= boss.phaseAtHp && boss.state !== 'enter') {
    // 2페이즈: 그림 교체, 잠깐 멈칫, 속도 증가
    boss.stage = 2;
    boss.patternIndex = 0;
    boss.def = { ...boss.def, sprite: 'boss_phase2' };
    boss.speed = B.speed * B.phase2Speed;
    setState(boss, 'shift');
    shakeScreen(world, 12, 0.8);
    showBanner(world, '2페이즈!', '#ff6b6b', 1.8);
    emit(world, 'phase2');
    addEffect(world, { type: 'ring', x: boss.x, y: boss.y, r: 230, life: 0.6, color: '#c8141e' });
  }

  const dx = player.x - boss.x;
  const dy = player.y - boss.y;
  const dist = Math.hypot(dx, dy) || 1;
  const D = B.dash;

  if (boss.state === 'enter') {
    if (boss.stateTime >= B.enterTime) setState(boss, 'chase');
  } else if (boss.state === 'chase') {
    if (dist > boss.r * 0.5) {
      boss.x += (dx / dist) * boss.speed * dt;
      boss.y += (dy / dist) * boss.speed * dt;
    }
    if (boss.stateTime >= B.rest) startPattern(world, boss);
  } else if (boss.state === 'cast') {
    if (boss.stateTime >= B.castTime) setState(boss, 'chase');
  } else if (boss.state === 'shift') {
    if (boss.stateTime >= B.phaseStun) setState(boss, 'chase');
  } else if (boss.state === 'dashWarn') {
    if (boss.stateTime >= D.warnTime) {
      emit(world, 'bossDash');
      setState(boss, 'dash');
    }
  } else if (boss.state === 'dash') {
    const step = Math.min(D.speed * dt, D.distance - boss.dashed);
    boss.x += Math.cos(boss.aim) * step;
    boss.y += Math.sin(boss.aim) * step;
    boss.dashed += step;
    if (boss.dashed >= D.distance - 1e-6) {
      setState(boss, 'stun');
      emit(world, 'stun');
    }
  } else if (boss.state === 'stun') {
    if (boss.stateTime >= D.stunTime) setState(boss, 'chase');
  } else if (boss.state === 'barrage') {
    const R = B.barrage;
    if (boss.volleys < R.repeats && boss.stateTime >= 0.3 + boss.volleys * R.gap) {
      fireRing(world, boss);
      boss.volleys += 1;
    }
    if (boss.stateTime >= 0.3 + R.repeats * R.gap + 0.3) setState(boss, 'chase');
  }

  // 몸에 닿으면 피해(기절 중에는 안전하게 때릴 수 있다)
  const reach = boss.r * B.contactRatio + HIT;
  if (boss.state !== 'stun' && boss.state !== 'enter' && boss.state !== 'shift'
    && (player.x - boss.x) ** 2 + (player.y - boss.y) ** 2 < reach * reach) {
    damagePlayer(world, boss.contact);
  }
}

// 폐수 웅덩이: 붉은 원 예고 후 장판
function updateHazards(world, dt) {
  const { player } = world;
  const P = B.puddle;
  for (const h of world.hazards) {
    if (h.warn > 0) {
      h.warn -= dt;
      continue;
    }
    h.life -= dt;
    h.tick -= dt;
    if (h.tick <= 0 && (player.x - h.x) ** 2 + (player.y - h.y) ** 2 < (h.r + HIT * 0.5) ** 2 && !player.invulnerable) {
      h.tick = P.tickTime;
      damagePlayer(world, P.damagePerSecond * P.tickTime);
    }
  }
  if (world.hazards.some((h) => h.life <= 0)) world.hazards = world.hazards.filter((h) => h.life > 0);
}

// ── 그리기 ──
export function drawBossGround(ctx, world) {
  const P = B.puddle;
  for (const h of world.hazards) {
    ctx.beginPath();
    ctx.arc(h.x, h.y, h.r, 0, TAU);
    if (h.warn > 0) {
      const k = 1 - h.warn / P.warnTime;
      ctx.fillStyle = 'rgba(230, 30, 30, 0.2)';
      ctx.fill();
      ctx.strokeStyle = '#c8141e';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.r * k, 0, TAU);
      ctx.fillStyle = 'rgba(230, 30, 30, 0.35)';
      ctx.fill();
    } else {
      ctx.globalAlpha = Math.min(1, h.life * 2);
      ctx.fillStyle = 'rgba(90, 140, 10, 0.75)';
      ctx.fill();
      ctx.strokeStyle = '#2f4a05';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#c9f24a';
      for (let i = 0; i < 6; i++) {
        const a = i * 2.4 + h.x;
        const bob = (Math.sin(world.time * 5 + i * 1.7) + 1) / 2;
        ctx.beginPath();
        ctx.arc(h.x + Math.cos(a) * h.r * 0.6, h.y + Math.sin(a) * h.r * 0.5, 2 + bob * 5, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  const boss = world.boss;
  if (boss?.state === 'dashWarn') {
    // 돌진 방향 예고
    const D = B.dash;
    ctx.save();
    ctx.translate(boss.x, boss.y);
    ctx.rotate(boss.aim);
    const half = boss.r * B.contactRatio;
    ctx.fillStyle = 'rgba(230, 30, 30, 0.22)';
    ctx.fillRect(0, -half, D.distance, half * 2);
    ctx.fillStyle = 'rgba(230, 30, 30, 0.35)';
    ctx.fillRect(0, -half, D.distance * Math.min(1, boss.stateTime / D.warnTime), half * 2);
    ctx.strokeStyle = '#c8141e';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, -half, D.distance, half * 2);
    ctx.restore();
  }
}

export function drawBoss(ctx, boss, images, time) {
  const name = boss.def.sprite;
  const img = boss.flash > 0 ? images.white[name] : images[name];
  let { x } = boss;
  let footY = boss.y + B.height / 2;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x, footY - 10, 130, 26, 0, 0, TAU);
  ctx.fill();
  if (boss.state === 'enter') footY -= (1 - Math.min(1, boss.stateTime / B.enterTime)) ** 2 * 420; // 위에서 내려온다.
  if (boss.state === 'shift' || boss.state === 'dashWarn') x += Math.sin(time * 60) * 4;
  // 번쩍일 때는 원래 그림 위에 옅게 덧그려 모습이 사라지지 않게 한다.
  drawSprite(ctx, images[name], x, footY);
  if (boss.flash > 0) {
    ctx.globalAlpha = 0.5;
    drawSprite(ctx, img, x, footY);
    ctx.globalAlpha = 1;
  }
  if (boss.state === 'stun') {
    // 기절: 머리 위에서 별이 돈다(받는 피해 증가 표시)
    ctx.fillStyle = '#ffe066';
    ctx.strokeStyle = '#5a3a00';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const a = time * 4 + (i / 5) * TAU;
      const sx = x + Math.cos(a) * 80;
      const sy = footY - B.height - 6 + Math.sin(a) * 18;
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const r = k % 2 ? 5 : 13;
        const ang = (k / 10) * TAU - Math.PI / 2;
        ctx.lineTo(sx + Math.cos(ang) * r, sy + Math.sin(ang) * r);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
    }
  }
}
