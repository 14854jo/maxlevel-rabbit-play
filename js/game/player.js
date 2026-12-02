import { CONFIG } from '../config.js';
import { drawSprite } from '../engine/assets.js';

const P = CONFIG.player;
// 플레이어의 (x, y)는 몸 가운데. 그림의 발밑은 이만큼 아래에 있다.
export const FOOT_OFFSET = 28;

const WALK_FRAMES = 4;
const IDLE_FRAME = 1; // 서 있을 때 쓰는 프레임(2번)

const BASE_STATS = { moveSpeed: P.moveSpeed, dashCooldown: P.dashCooldown, dashCharges: 1 };

export function createPlayer() {
  return {
    x: 0,
    y: 0,
    hp: P.maxHp,
    maxHp: P.maxHp,
    facingX: 1,              // 마지막으로 바라본 좌우 방향(1=오른쪽, -1=왼쪽)
    lastDir: { x: 1, y: 0 }, // 가만히 있을 때 대시하면 이 방향으로 나간다
    dashTime: 0,             // 대시가 끝날 때까지 남은 시간
    dashDir: { x: 1, y: 0 },
    charges: [0],            // 대시 칸마다 남은 대기 시간(0 = 사용 가능)
    dashCooldown: 0,         // 쓸 수 있는 칸이 없을 때, 가장 빨리 차는 칸의 남은 시간
    dashCooldownMax: P.dashCooldown,
    hurtTimer: 0,            // 맞은 직후 무적
    graceTimer: 0,           // 버티기 발동 후 무적
    invulnerable: false,
    trail: [],
    trailTimer: 0,
    walkTime: 0,             // 걷기 그림 진행도(1.0마다 한 프레임). 멈추면 0
    walkFrame: 1,            // 지금 그릴 프레임 번호(0~3). 서 있을 때는 2번 프레임(=1)
    dashCount: 0,            // 지금까지 대시한 횟수(대시 충격파가 새 대시를 알아차리는 데 사용)
    dashBuff: 0,             // '대시 직후'로 치는 남은 시간(돌진 시너지)
  };
}

export function updatePlayer(player, input, dt, stats = BASE_STATS) {
  const dir = input.direction();
  const moving = dir.x !== 0 || dir.y !== 0;
  if (moving) {
    // 대시 방향은 항상 길이 1로(조이스틱을 살짝 밀어도 대시 거리는 같다).
    const length = Math.hypot(dir.x, dir.y);
    player.lastDir = { x: dir.x / length, y: dir.y / length };
  }
  if (Math.abs(dir.x) > 0.2) player.facingX = Math.sign(dir.x); // 위아래로 밀 때 좌우가 떨리지 않게

  player.hurtTimer = Math.max(0, player.hurtTimer - dt);
  player.graceTimer = Math.max(0, player.graceTimer - dt);
  const charges = stats.dashCharges ?? 1;
  while (player.charges.length < charges) player.charges.push(0);
  for (let i = 0; i < player.charges.length; i++) player.charges[i] = Math.max(0, player.charges[i] - dt);
  player.dashBuff = Math.max(0, player.dashBuff - dt);
  const ready = player.charges.indexOf(0);
  if (input.consumeDash() && ready >= 0 && player.dashTime === 0) {
    player.dashTime = P.dashDuration;
    player.charges[ready] = stats.dashCooldown; // 칸마다 따로 충전된다.
    player.dashCooldownMax = stats.dashCooldown;
    player.dashDir = { ...player.lastDir };
    player.trailTimer = 0;
    player.dashCount += 1;
  }
  player.dashCooldown = player.charges.includes(0) ? 0 : Math.min(...player.charges);

  if (player.dashTime > 0) {
    // 남은 시간만큼만 움직여서 이동 거리가 정확히 dashDistance가 되게 한다.
    const slice = Math.min(dt, player.dashTime);
    const speed = P.dashDistance / P.dashDuration;
    player.x += player.dashDir.x * speed * slice;
    player.y += player.dashDir.y * speed * slice;
    player.dashTime -= slice;
    if (player.dashTime < 1e-6) {
      player.dashTime = 0;
      player.dashBuff = CONFIG.synergy.dashDamageWindow;
    }

    player.trailTimer -= dt;
    if (player.trailTimer <= 0) {
      player.trailTimer = P.trailInterval;
      player.trail.push({ x: player.x, y: player.y, facingX: player.facingX, frame: player.walkFrame, life: P.trailLife });
    }
  } else {
    player.x += dir.x * stats.moveSpeed * dt;
    player.y += dir.y * stats.moveSpeed * dt;
  }

  // 걷기 그림: 움직이는 동안 1→2→3→4 반복(속도에 비례), 멈추면 2번에 선다. 대시 중에는 그대로 둔다.
  if (player.dashTime > 0) {
    // 유지
  } else if (moving) {
    const pace = Math.min(1, Math.hypot(dir.x, dir.y)) * stats.moveSpeed / P.moveSpeed;
    player.walkTime += dt * P.walkFps * pace;
    player.walkFrame = Math.floor(player.walkTime) % WALK_FRAMES;
  } else {
    player.walkTime = 0;
    player.walkFrame = IDLE_FRAME;
  }
  player.invulnerable = player.dashTime > 0 || player.hurtTimer > 0 || player.graceTimer > 0;

  for (const ghost of player.trail) ghost.life -= dt;
  if (player.trail.length) player.trail = player.trail.filter((g) => g.life > 0);
}

export function shouldFlip(facingX) {
  // 이동 방향만 기준이다. 그림이 바라보는 쪽(P.spriteFacing)과 반대로 갈 때 뒤집는다.
  return P.spriteFacing === 'left' ? facingX > 0 : facingX < 0;
}

export function drawPlayer(ctx, player, images, awakened) {
  const set = awakened ? 'b' : 'a';
  const frameOf = (n) => images[`player_walk_${set}_${(n ?? IDLE_FRAME) + 1}`];
  const img = frameOf(player.walkFrame);
  const footY = player.y + FOOT_OFFSET;

  for (const ghost of player.trail) {
    ctx.globalAlpha = 0.45 * (ghost.life / P.trailLife);
    drawSprite(ctx, frameOf(ghost.frame), ghost.x, ghost.y + FOOT_OFFSET, shouldFlip(ghost.facingX));
  }
  ctx.globalAlpha = 1;

  // 발밑 그림자
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(Math.round(player.x), Math.round(footY) - 2, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // 맞은 직후·버티기 중에는 깜빡인다.
  const blinking = (player.hurtTimer > 0 || player.graceTimer > 0)
    && Math.floor((player.hurtTimer + player.graceTimer) * 14) % 2 === 0;
  if (blinking) ctx.globalAlpha = 0.45;
  drawSprite(ctx, img, player.x, footY, shouldFlip(player.facingX));
  ctx.globalAlpha = 1;
}
