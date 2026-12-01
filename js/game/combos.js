// 조합의 재료와 조건을 따지는 계산(게임 상태를 바꾸지 않는다).
import { CONFIG } from '../config.js';
import { UPGRADE_BY_ID, EVOLUTIONS } from '../data/upgrades.js';

const levelOf = (build, id) => build.levels[id] ?? 0;

export function recipeOf(id) {
  const spec = CONFIG.evolutions[id];
  const weapons = spec.weapons ?? [spec.weapon];
  return {
    weapons,
    passive: spec.passive ?? null,
    merge: weapons.length > 1,
    // 상자를 열 때 여러 개가 가능하면: 유성우(재료 3개) → 합체 → 진화
    priority: weapons.length > 1 ? (spec.passive ? 3 : 2) : 1,
  };
}

// 선택지가 재료로 들어가는 조합 id들
export const combosUsing = (upgradeId) => EVOLUTIONS.map((e) => e.id).filter((id) => {
  const r = recipeOf(id);
  return r.weapons.includes(upgradeId) || r.passive === upgradeId;
});

// 이미 가진 재료와 이어지는 선택지인지. 이어지는 보유 재료 id 목록을 돌려준다.
export function comboPartners(build, upgradeId) {
  const partners = new Set();
  for (const id of combosUsing(upgradeId)) {
    const r = recipeOf(id);
    if (r.weapons.some((w) => build.used.has(w))) continue; // 이미 쓴 무기가 들어가면 못 만든다.
    for (const other of [...r.weapons, r.passive]) {
      if (other && other !== upgradeId && levelOf(build, other) > 0) partners.add(other);
    }
  }
  return [...partners];
}

export function meetsCondition(build, id) {
  const r = recipeOf(id);
  if (r.weapons.some((w) => build.used.has(w))) return false; // 무기 하나는 조합에 한 번만
  if (r.passive && levelOf(build, r.passive) < 1) return false;
  const maxed = (w) => levelOf(build, w) >= UPGRADE_BY_ID[w].max;
  if (!r.merge) return maxed(r.weapons[0]);
  const [a, b] = r.weapons;
  const min = CONFIG.mergeMinLevel;
  return (maxed(a) && levelOf(build, b) >= min) || (maxed(b) && levelOf(build, a) >= min);
}
