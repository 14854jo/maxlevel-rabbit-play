// 엘리트 2종: 정찰 드론(직선 레이저), 방제 로봇(부채꼴 화염). 공격 전에는 반드시 예고를 보여 준다.
import { CONFIG } from '../config.js';
import { damagePlayer, emit } from './world.js';

const DEG = Math.PI / 180;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// 점(px, py)에서 선분까지의 거리
function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}

export function initElite(e) {
  e.state = 'move'; // move → warn → fire → move
  e.stateTime = 0;
  e.attackTimer = e.def.attackInterval ?? 1;
  e.aim = 0;
  e.attackHit = false;
  e.strafe = e.id % 2 ? 1 : -1;
}

export function laserLine(e) {
  const len = e.def.laserLength;
  return { x1: e.x, y1: e.y, x2: e.x + Math.cos(e.aim) * len, y2: e.y + Math.sin(e.aim) * len };
}

export const nozzleOf = (e) => ({ x: e.x + e.faceX * e.def.nozzleX, y: e.y + e.def.nozzleY });

export function inFlameCone(e, x, y, pad = 0) {
  const n = nozzleOf(e);
  const d = Math.hypot(x - n.x, y - n.y);
  if (d > e.def.coneRadius + pad) return false;
  if (d <= pad) return true;
  const margin = Math.asin(Math.min(1, pad / d));
  return Math.abs(wrap(Math.atan2(y - n.y, x - n.x) - e.aim)) <= (e.def.coneDeg / 2) * DEG + margin;
}

// 노즐은 그림의 왼쪽(반전하면 오른쪽)에 있으므로, 화염은 바라보는 쪽 수평에서 위아래로 제한된 각도만 기운다.
function flameAim(e, player) {
  const n = nozzleOf(e);
  const base = e.faceX > 0 ? 0 : Math.PI;
  const max = e.def.maxTiltDeg * DEG;
  const want = wrap(Math.atan2(player.y - n.y, player.x - n.x) - base);
  return base + Math.max(-max, Math.min(max, want));
}

function setState(e, state) {
  e.state = state;
  e.stateTime = 0;
  e.attackHit = false;
}

// 이동 방향(mx, my, 속도 배율)을 돌려준다. 공격 중에는 멈춘다.
function updateDrone(world, e, dt, dx, dy, dist) {
  const def = e.def;
  const { player } = world;
  if (e.state === 'warn') {
    if (e.stateTime >= def.warnTime) setState(e, 'fire');
    return null;
  }
  if (e.state === 'fire') {
    if (!e.attackHit) {
      const l = laserLine(e);
      if (distanceToSegment(player.x, player.y, l.x1, l.y1, l.x2, l.y2)
        < def.laserWidth / 2 + CONFIG.player.hitRadius && !player.invulnerable) {
        e.attackHit = true;
        damagePlayer(world, def.laserDamage);
      }
    }
    if (e.stateTime >= def.fireTime) setState(e, 'move');
    return null;
  }

  e.faceX = Math.sign(dx) || 1;
  e.attackTimer -= dt;
  if (e.attackTimer <= 0 && dist < def.attackRange) {
    e.attackTimer = def.attackInterval;
    e.aim = Math.atan2(dy, dx); // 예고 시작 때의 방향으로 고정
    setState(e, 'warn');
    return null;
  }
  const nx = dx / dist;
  const ny = dy / dist;
  if (dist > def.keepDistance + 25) return { x: nx, y: ny, scale: 1 };
  if (dist < def.keepDistance - 25) return { x: -nx, y: -ny, scale: 1 };
  return { x: -ny * e.strafe, y: nx * e.strafe, scale: 0.5 };
}

function updateFumigator(world, e, dt, dx, dy, dist) {
  const def = e.def;
  const { player } = world;
  if (e.state === 'warn') {
    if (e.stateTime >= def.warnTime) setState(e, 'fire');
    return null;
  }
  if (e.state === 'fire') {
    if (!e.attackHit && !player.invulnerable && inFlameCone(e, player.x, player.y, CONFIG.player.hitRadius)) {
      e.attackHit = true;
      damagePlayer(world, def.flameDamage);
    }
    if (e.stateTime >= def.fireTime) {
      setState(e, 'move');
      e.attackTimer = def.cooldown;
    }
    return null;
  }

  if (Math.abs(dx) > 8) e.faceX = Math.sign(dx);
  e.attackTimer -= dt;
  const n = nozzleOf(e);
  if (e.attackTimer <= 0 && Math.hypot(player.x - n.x, player.y - n.y) < def.startRange) {
    e.aim = flameAim(e, player);
    setState(e, 'warn');
    return null;
  }
  return dist > 40 ? { x: dx / dist, y: dy / dist, scale: 1 } : null;
}

const SOUND_NAMES = {
  drone: { warn: 'laserWarn', fire: 'laser' },
  fumigator: { warn: 'flameWarn', fire: 'flame' },
};

export function updateEliteBrain(world, e, dt, dx, dy, dist) {
  e.stateTime += dt;
  const before = e.state;
  const move = e.type === 'drone'
    ? updateDrone(world, e, dt, dx, dy, dist)
    : updateFumigator(world, e, dt, dx, dy, dist);
  if (e.state !== before && SOUND_NAMES[e.type][e.state]) emit(world, SOUND_NAMES[e.type][e.state]);
  return move;
}

// 바닥에 깔리는 예고 표시
export function drawEliteWarnings(ctx, enemies) {
  for (const e of enemies) {
    if (!e.def.elite || e.state === 'move') continue;
    const def = e.def;
    const warn = e.state === 'warn';
    const k = warn ? e.stateTime / def.warnTime : 1;
    if (e.type === 'drone') {
      const l = laserLine(e);
      ctx.lineCap = 'round';
      ctx.strokeStyle = warn ? `rgba(220, 20, 40, ${0.35 + 0.4 * k})` : '#ff2d55';
      ctx.lineWidth = warn ? 3 : def.laserWidth;
      ctx.setLineDash(warn ? [14, 8] : []);
      ctx.beginPath();
      ctx.moveTo(l.x1, l.y1);
      ctx.lineTo(l.x2, l.y2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (!warn) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    } else {
      const n = nozzleOf(e);
      const half = (def.coneDeg / 2) * DEG;
      const cone = (radius) => {
        ctx.beginPath();
        ctx.moveTo(n.x, n.y);
        ctx.arc(n.x, n.y, radius, e.aim - half, e.aim + half);
        ctx.closePath();
      };
      cone(def.coneRadius);
      ctx.fillStyle = warn ? 'rgba(230, 30, 30, 0.22)' : 'rgba(255, 120, 20, 0.75)';
      ctx.fill();
      ctx.strokeStyle = warn ? '#c8141e' : '#ffe066';
      ctx.lineWidth = 3;
      ctx.stroke();
      // 차오르는 부분: 언제 터지는지 보이게
      cone(def.coneRadius * (warn ? k : 0.6));
      ctx.fillStyle = warn ? 'rgba(230, 30, 30, 0.3)' : 'rgba(255, 224, 102, 0.8)';
      ctx.fill();
    }
  }
}
