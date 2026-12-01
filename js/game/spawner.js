// 적 등장: 화면 밖 가장자리에서 나타난다. 너무 멀어진 적은 다시 가까이 배치한다.
// 엘리트 일정, 무리·포위·폭주 이벤트도 여기서 진행한다. 보스전이 시작되면 멈춘다(boss.js).
import { CONFIG } from '../config.js';
import { spawnEnemy } from './enemies.js';
import { showBanner, frenzyActive, emit } from './world.js';
import { addEffect } from './effects.js';

const S = CONFIG.spawn;
const E = CONFIG.enemies;
const EV = CONFIG.events;

export function createSpawner() {
  return {
    budget: 0,
    started: false,
    eliteIndex: 0,           // 다음에 나올 엘리트 순번(0부터)
    eliteAt: EV.eliteFirst,  // 다음 엘리트 등장 시각
    siegeIndex: 0,
    hordeAt: EV.horde.firstAt, // 다음 무리 시각
    frenzyShown: false,
  };
}

// 2:00, 3:30은 드론. 5:00부터는 방제 로봇과 드론이 번갈아 나온다.
export function eliteTypeFor(index) {
  const fumigatorStart = Math.ceil((EV.fumigatorFrom - EV.eliteFirst) / EV.eliteInterval);
  if (index < fumigatorStart) return 'drone';
  return (index - fumigatorStart) % 2 === 0 ? 'fumigator' : 'drone';
}

// 진화 조건을 처음 채웠을 때: 다음 엘리트가 너무 늦으면 앞당긴다.
export function pullNextElite(world) {
  const s = world.spawner;
  if (s.eliteAt - world.time > CONFIG.chest.pullIfLaterThan) s.eliteAt = world.time + CONFIG.chest.pullDelay;
}

export function spawnElite(world, type) {
  if (world.enemies.active.length >= E.maxAlive) {
    // 상한이 찼으면 가장 먼 잡몹 하나를 빼고(보상 없이) 자리를 만든다.
    const far = farthestEnemy(world);
    if (far) {
      far.dead = true;
      world.enemies.sweep();
    }
  }
  const p = edgePoint(world);
  emit(world, 'alert');
  showBanner(world, type === 'drone' ? '정찰 드론 출현!' : '방제 로봇 출현!', '#ffb13d', 1.8);
  return spawnEnemy(world, type, p.x, p.y);
}

// 포위: 플레이어 둘레에 링으로 소환하고 한 곳만 비운다. 비운 방향(라디안)을 돌려준다.
export function spawnSiege(world, count) {
  const gap = (EV.siegeGapDeg * Math.PI) / 180;
  const gapAt = world.rng() * Math.PI * 2;
  for (let i = 0; i < count; i++) {
    if (world.enemies.active.length >= E.maxAlive) break;
    const a = gapAt + gap / 2 + ((i + 0.5) / count) * (Math.PI * 2 - gap);
    spawnEnemy(world, EV.siegeTypes[i % EV.siegeTypes.length],
      world.player.x + Math.cos(a) * EV.siegeRadius, world.player.y + Math.sin(a) * EV.siegeRadius);
  }
  showBanner(world, '포위! 빈틈으로 돌파하세요', '#ff8a94', 2.2);
  emit(world, 'alert');
  return gapAt;
}

// 무리: 24호 근처 한쪽에 적이 한꺼번에 몰려 나타난다.
export function spawnHorde(world) {
  const h = EV.horde;
  const count = Math.round((h.countBase + h.countPerMinute * Math.floor(world.time / 60)) * world.rules.countMult);
  const a = world.rng() * Math.PI * 2;
  const cx = world.player.x + Math.cos(a) * h.distance;
  const cy = world.player.y + Math.sin(a) * h.distance;
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt(world.rng()) * h.spread;
    const t = world.rng() * Math.PI * 2;
    const x = cx + Math.cos(t) * r;
    const y = cy + Math.sin(t) * r;
    if (world.enemies.active.length >= E.maxAlive) {
      const far = farthestEnemy(world);
      if (far) moveTo(far, { x, y }, world.player);
      continue;
    }
    spawnEnemy(world, h.types[i % h.types.length], x, y);
  }
  addEffect(world, { type: 'ring', x: cx, y: cy, r: h.spread + 40, life: 0.6, color: '#c8141e' });
  showBanner(world, '무리가 몰려와요!', '#ffd0a0', 1.8);
  emit(world, 'alert');
  return count;
}

// 포위·폭주와 겹치는 시간인지
function nearBigEvent(time) {
  const w = EV.horde.avoidWindow;
  return EV.sieges.some((s) => Math.abs(time - s.at) < w)
    || (time > EV.frenzy.at - w && time < EV.frenzy.at + EV.frenzy.duration + w);
}

function updateEvents(world) {
  const s = world.spawner;
  if (world.time >= s.eliteAt) {
    spawnElite(world, eliteTypeFor(s.eliteIndex));
    s.eliteIndex += 1;
    // 앞당겨 나온 경우에도 그다음부터는 원래 시간표를 따른다.
    s.eliteAt = Math.max(EV.eliteFirst + EV.eliteInterval * s.eliteIndex, world.time + 1);
  }
  if (world.time >= s.hordeAt) {
    if (nearBigEvent(world.time)) {
      s.hordeAt += EV.horde.avoidWindow;
    } else {
      spawnHorde(world);
      const { intervalMin, intervalMax } = EV.horde;
      s.hordeAt = world.time + intervalMin + world.rng() * (intervalMax - intervalMin);
    }
  }
  const siege = EV.sieges[s.siegeIndex];
  if (siege && world.time >= siege.at) {
    s.siegeIndex += 1;
    const base = siege.countMin + Math.floor(world.rng() * (siege.countMax - siege.countMin + 1));
    spawnSiege(world, Math.round(base * world.rules.countMult));
  }
  if (!s.frenzyShown && frenzyActive(world)) {
    s.frenzyShown = true;
    showBanner(world, '폭주!', '#ff6b6b', 2.5);
    emit(world, 'alert');
  }
}

// 화면 바로 바깥 테두리의 임의의 점
export function edgePoint(world) {
  const hw = CONFIG.screen.width / 2 + E.spawnMargin;
  const hh = CONFIG.screen.height / 2 + E.spawnMargin;
  let t = world.rng() * (hw * 4 + hh * 4);
  let x;
  let y;
  if (t < hw * 2) { x = t - hw; y = -hh; }
  else if ((t -= hw * 2) < hw * 2) { x = t - hw; y = hh; }
  else if ((t -= hw * 2) < hh * 2) { x = -hw; y = t - hh; }
  else { t -= hh * 2; x = hw; y = t - hh; }
  return { x: world.player.x + x, y: world.player.y + y };
}

export function spawnRate(world) {
  let rate = S.perSecond * world.rules.countMult;
  for (const step of S.steps) if (world.time >= step.at) rate *= step.mult;
  if (frenzyActive(world)) rate *= EV.frenzy.spawnMult;
  return rate;
}

function pickType(world) {
  const list = S.mix.filter((m) => world.time >= m.at);
  let roll = world.rng() * list.reduce((sum, m) => sum + m.weight, 0);
  for (const m of list) {
    roll -= m.weight;
    if (roll < 0) return m.type;
  }
  return list[list.length - 1].type;
}

function farthestEnemy(world) {
  let best = null;
  let bestD = 0;
  for (const e of world.enemies.active) {
    if (e.dead || e.def.elite) continue;
    const d = (e.x - world.player.x) ** 2 + (e.y - world.player.y) ** 2;
    if (d > bestD) { bestD = d; best = e; }
  }
  return best;
}

function moveTo(enemy, point, player) {
  enemy.x = point.x;
  enemy.y = point.y;
  enemy.kx = 0;
  enemy.ky = 0;
  enemy.heading = Math.atan2(player.y - point.y, player.x - point.x);
}

// 한 번 소환하고 실제로 쓴 마릿수를 돌려준다.
function spawnOne(world) {
  const type = pickType(world);
  const def = CONFIG.mobs[type];
  const point = edgePoint(world);
  const size = def.groupMin
    ? def.groupMin + Math.floor(world.rng() * (def.groupMax - def.groupMin + 1))
    : 1;
  for (let i = 0; i < size; i++) {
    if (world.enemies.active.length >= E.maxAlive) {
      // 상한: 새로 만들지 않고 가장 먼 적을 가까이 데려온다.
      const far = farthestEnemy(world);
      if (far) moveTo(far, point, world.player);
      return Math.max(1, i);
    }
    const spread = size > 1 ? 70 : 0;
    spawnEnemy(world, type, point.x + (world.rng() - 0.5) * spread, point.y + (world.rng() - 0.5) * spread);
  }
  return size;
}

export function updateSpawner(world, dt) {
  const spawner = world.spawner;
  if (!spawner.started) {
    // 시작하자마자 가까이에 몇 마리: 첫 레벨업을 빨리 맛보게 한다.
    spawner.started = true;
    for (let i = 0; i < S.initialBurst; i++) {
      const a = ((i + world.rng() * 0.5) / S.initialBurst) * Math.PI * 2;
      spawnEnemy(world, i % 2 ? 'beetle' : 'slime',
        world.player.x + Math.cos(a) * S.initialDistance, world.player.y + Math.sin(a) * S.initialDistance);
    }
  }

  updateEvents(world);
  spawner.budget += spawnRate(world) * dt;
  while (spawner.budget >= 1) spawner.budget -= spawnOne(world);

  const far2 = E.farDistance ** 2;
  for (const e of world.enemies.active) {
    if ((e.x - world.player.x) ** 2 + (e.y - world.player.y) ** 2 > far2) {
      moveTo(e, edgePoint(world), world.player);
    }
  }
}
