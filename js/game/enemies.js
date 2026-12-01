// 잡몹 4종의 행동, 엘리트 공통 처리, 그리기.
import { CONFIG } from '../config.js';
import { createPool } from '../engine/pool.js';
import { drawSprite } from '../engine/assets.js';
import { damagePlayer, KNOCKBACK_DECAY } from './world.js';
import { initElite, updateEliteBrain } from './elites.js';

const E = CONFIG.enemies;
export const MAX_ENEMY_RADIUS = 27;

export const enemyDef = (type) => CONFIG.mobs[type] ?? CONFIG.elites[type];

export const radiusOf = (def) => (def.height * E.hitboxRatio) / 2;

export function createEnemyPool() {
  return createPool(() => ({}));
}

export function spawnEnemy(world, type, x, y) {
  const def = enemyDef(type);
  const minutes = world.time / 60;
  const perMinute = def.elite ? world.rules.eliteHpPerMinute : world.rules.hpPerMinute;
  const mult = def.elite ? world.rules.eliteHpMult : world.rules.hpMult;
  const hp = def.hp * mult * (1 + perMinute * minutes);
  const toPlayer = Math.atan2(world.player.y - y, world.player.x - x);
  return world.enemies.spawn((e) => {
    Object.assign(e, {
      id: world.nextId++,
      type,
      def,
      x,
      y,
      r: radiusOf(def),
      hp,
      maxHp: hp,
      speed: def.speed,
      contact: def.contact,
      xp: def.xp,
      heading: toPlayer,
      faceX: 1,
      kx: 0,
      ky: 0,
      flash: 0,
      slow: 0,
      orbitHitAt: -99,
      attackTimer: def.sporeInterval ? def.sporeInterval * (0.5 + world.rng() * 0.5) : 0,
      state: 'move',
    });
    if (def.elite) initElite(e);
  });
}

function turnToward(current, target, maxTurn) {
  const diff = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + Math.max(-maxTurn, Math.min(maxTurn, diff));
}

export function updateEnemies(world, dt) {
  const { player, grid } = world;
  const decay = Math.exp(-KNOCKBACK_DECAY * dt);
  const slowFactor = CONFIG.subWeapons.wave.slowFactor;

  for (const e of world.enemies.active) {
    if (e.dead || e.def.boss) continue; // 보스는 boss.js에서 움직인다.
    e.flash = Math.max(0, e.flash - dt);
    e.slow = Math.max(0, e.slow - dt);
    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = e.speed * (e.slow > 0 ? slowFactor : 1);

    if (e.def.elite) {
      const move = updateEliteBrain(world, e, dt, dx, dy, dist);
      if (move) {
        e.x += move.x * speed * move.scale * dt;
        e.y += move.y * speed * move.scale * dt;
      }
    } else {
      let mx = dx / dist;
      let my = dy / dist;
      if (e.def.turnRate) {
        // 풍뎅이: 빠르지만 방향 전환이 느린 돌진
        e.heading = turnToward(e.heading, Math.atan2(dy, dx), e.def.turnRate * dt);
        mx = Math.cos(e.heading);
        my = Math.sin(e.heading);
      }
      if (dist > 2) {
        e.x += mx * speed * dt;
        e.y += my * speed * dt;
        if (Math.abs(mx) > 0.2) e.faceX = Math.sign(mx);
      }
    }

    e.x += e.kx * dt;
    e.y += e.ky * dt;
    e.kx *= decay;
    e.ky *= decay;

    if (e.def.sporeInterval) {
      e.attackTimer -= dt;
      if (e.attackTimer <= 0 && dist < e.def.sporeRange) {
        e.attackTimer = e.def.sporeInterval;
        world.enemyShots.spawn((s) => {
          s.x = e.x;
          s.y = e.y;
          s.vx = (dx / dist) * e.def.sporeSpeed;
          s.vy = (dy / dist) * e.def.sporeSpeed;
          s.r = e.def.sporeRadius;
          s.damage = e.def.sporeDamage;
          s.life = 6;
        });
      }
    }

    // 겹친 적끼리 서로 밀어낸다(한 쌍은 한 번만).
    if (E.separation > 0) {
      grid.forNear(e.x, e.y, e.r + MAX_ENEMY_RADIUS, (o) => {
        if (o.id <= e.id || o.dead) return;
        const ox = o.x - e.x;
        const oy = o.y - e.y;
        const min = e.r + o.r;
        const d2 = ox * ox + oy * oy;
        if (d2 >= min * min || d2 === 0) return;
        const d = Math.sqrt(d2);
        const push = ((min - d) / d) * 0.5 * E.separation;
        e.x -= ox * push;
        e.y -= oy * push;
        o.x += ox * push;
        o.y += oy * push;
      });
    }
  }
}

export function updateEnemyShots(world, dt) {
  const { player } = world;
  for (const s of world.enemyShots.active) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
    if (s.life <= 0) s.dead = true;
    const hit = s.r + CONFIG.player.hitRadius;
    // 대시 중이거나 무적이면 포자는 그냥 통과한다.
    if (!s.dead && !player.invulnerable && (s.x - player.x) ** 2 + (s.y - player.y) ** 2 < hit * hit) {
      damagePlayer(world, s.damage);
      s.dead = true;
    }
  }
}

export function damagePlayerOnContact(world) {
  const { player } = world;
  const hitRadius = CONFIG.player.hitRadius;
  let worst = 0; // 여러 마리가 겹쳐 있으면 가장 아픈 것 하나만
  world.grid.forNear(player.x, player.y, hitRadius + MAX_ENEMY_RADIUS, (e) => {
    const reach = e.r + hitRadius;
    if (!e.dead && (e.x - player.x) ** 2 + (e.y - player.y) ** 2 < reach * reach) {
      worst = Math.max(worst, e.contact);
    }
  });
  if (worst > 0) damagePlayer(world, worst);
}

export function drawEnemy(ctx, e, images) {
  const name = e.def.sprite;
  const img = e.flash > 0 ? images.white[name] : images[name];
  const footY = e.y + e.def.height / 2;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(Math.round(e.x), Math.round(footY) - 2, e.r + 3, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // 쥐는 원본이 왼쪽을 보므로 오른쪽으로 갈 때 반전한다.
  drawSprite(ctx, img, e.x, footY, Boolean(e.def.facesLeft) && e.faceX > 0);
  if (e.def.elite) {
    const w = 70;
    const x = Math.round(e.x - w / 2);
    const y = Math.round(e.y - e.def.height / 2 - 12);
    ctx.fillStyle = 'rgba(10, 10, 20, 0.75)';
    ctx.fillRect(x - 2, y - 2, w + 4, 9);
    ctx.fillStyle = '#ff9d2e';
    ctx.fillRect(x, y, Math.round(w * Math.max(0, e.hp / e.maxHp)), 5);
  }
}

export function drawEnemyShots(ctx, shots) {
  for (const s of shots) {
    ctx.fillStyle = '#3d1250';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d85cff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r - 1, 0, Math.PI * 2);
    ctx.fill();
  }
}
