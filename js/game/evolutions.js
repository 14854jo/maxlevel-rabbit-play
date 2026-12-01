// 조합 8종. 모두 엘리트가 떨어뜨린 상자를 주워야 완성된다.
// · 진화(무기 + 패시브)  · 합체(무기 + 무기, 칸이 1칸 빈다)  · 합체 + 패시브(당근 유성우)
import { CONFIG } from '../config.js';
import { EVOLUTIONS } from '../data/upgrades.js';
import { recipeOf, meetsCondition } from './combos.js';
import { addXp, healPlayer, showBanner, refreshStats, shakeScreen, emit } from './world.js';
import { pullNextElite } from './spawner.js';
import { addEffect } from './effects.js';

export { recipeOf, combosUsing, comboPartners, meetsCondition } from './combos.js';

export const hasEvolved = (world, id) => world.evolved.includes(id);

// 레벨업 선택 직후에 부른다. 조건을 처음 채운 조합이 있으면 기록하고 다음 엘리트를 앞당긴다.
export function checkEvolutionReady(world) {
  let newlyReady = false;
  for (const { id } of EVOLUTIONS) {
    if (world.evolutionQueue.includes(id) || hasEvolved(world, id) || !meetsCondition(world.build, id)) continue;
    world.evolutionQueue.push(id); // 먼저 조건을 채운 순서
    newlyReady = true;
  }
  if (newlyReady) pullNextElite(world);
}

export function applyCombo(world, id) {
  const build = world.build;
  const r = recipeOf(id);
  for (const w of r.weapons) build.used.add(w); // 이후 선택지에 나오지 않는다.
  if (r.merge) {
    for (const w of r.weapons) build.replaced.add(w);
    // 두 무기 칸을 하나로 합쳐 1칸을 비운다.
    const at = Math.min(...r.weapons.map((w) => build.subs.indexOf(w)).filter((i) => i >= 0));
    build.subs = build.subs.filter((w) => !r.weapons.includes(w));
    build.subs.splice(at, 0, id);
  } else if (id === 'boomerangAura') {
    build.replaced.add('boomerang'); // 던지는 부메랑 대신 오라가 된다.
  }
  world.evolved.push(id);
  world.evolutionQueue = world.evolutionQueue.filter((q) => q !== id && meetsCondition(build, q));
  refreshStats(world);
}

export function openChest(world) {
  world.chestsOpened += 1;
  emit(world, 'chest');
  const order = (id) => {
    const i = world.evolutionQueue.indexOf(id);
    return i < 0 ? 99 : i;
  };
  const [id] = EVOLUTIONS.map((e) => e.id)
    .filter((e) => !hasEvolved(world, e) && meetsCondition(world.build, e))
    .sort((a, b) => recipeOf(b).priority - recipeOf(a).priority || order(a) - order(b));
  const { x, y } = world.player;
  if (!id) {
    addXp(world, CONFIG.chest.bonusXp);
    healPlayer(world, CONFIG.chest.bonusHeal);
    showBanner(world, `상자 보너스: 경험치 +${CONFIG.chest.bonusXp}, 체력 +${CONFIG.chest.bonusHeal}`, '#ffffff', 1.6);
    return null;
  }
  applyCombo(world, id);
  const evolution = EVOLUTIONS.find((e) => e.id === id);
  showBanner(world, `${recipeOf(id).merge ? '합체' : '진화'}!  ${evolution.name}`, '#ffe066', 2.4);
  world.flash = 0.45;
  emit(world, 'evolve');
  shakeScreen(world, ...CONFIG.juice.evolveShake);
  addEffect(world, { type: 'ring', x, y, r: 260, life: 0.6, color: '#ffe066' });
  addEffect(world, { type: 'sparks', x, y, r: 150, life: 0.8, color: '#ffe066' });
  return id;
}
