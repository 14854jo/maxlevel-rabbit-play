// 태그 시너지: 같은 태그를 가진 선택지를 몇 '종류' 가졌는지에 따라 보너스를 준다.
// 합체로 칸에서 빠진 무기도 가진 것으로 센다(합쳐도 시너지가 줄지 않게).
import { CONFIG } from '../config.js';
import { UPGRADE_BY_ID } from '../data/upgrades.js';

const S = CONFIG.synergy;

export function tagCounts(build) {
  const counts = Object.fromEntries(Object.keys(S.tags).map((t) => [t, 0]));
  for (const [id, lv] of Object.entries(build.levels)) {
    if (lv > 0) for (const tag of UPGRADE_BY_ID[id].tags) counts[tag] += 1;
  }
  return counts;
}

export const tierOf = (tag, count) => {
  if (count >= S.bigAt && S.tags[tag].big) return 2;
  return count >= S.smallAt ? 1 : 0;
};

// 지금 켜진 보너스를 하나로 합친다. 같은 항목이 두 번 나오면 큰보너스 값에 작은보너스를 더하지 않고,
// 에너지의 대기 시간처럼 설정에 적은 값 그대로(큰 쪽) 쓴다.
export function synergyBonus(build) {
  const counts = tagCounts(build);
  const bonus = {
    rotationSpeed: 0, damage: 0, pierce: 0, attackSpeed: 0, extraCount: 0, subCooldown: 0,
    area: 0, maxHp: 0, damageTaken: 0, moveSpeed: 0, dashDamage: 0,
  };
  const active = [];
  for (const [tag, spec] of Object.entries(S.tags)) {
    const tier = tierOf(tag, counts[tag]);
    if (!tier) continue;
    active.push({ tag, tier, count: counts[tag] });
    const merged = tier === 2 ? { ...spec.small, ...spec.big } : spec.small;
    for (const [key, value] of Object.entries(merged)) bonus[key] += value;
  }
  return { bonus, active, counts };
}

const pct = (v) => `${Math.round(v * 100)}%`;
const LABELS = {
  rotationSpeed: (v) => `회전 속도 +${pct(v)}`,
  damage: (v) => `피해 +${pct(v)}`,
  pierce: (v) => `관통 +${v}`,
  attackSpeed: (v) => `공격속도 +${pct(v)}`,
  extraCount: (v) => `서브 무기 개수 +${v}`,
  subCooldown: (v) => `서브 무기 대기 -${pct(v)}`,
  area: (v) => `범위 +${pct(v)}`,
  maxHp: (v) => `최대 체력 +${v}`,
  damageTaken: (v) => `받는 피해 -${pct(v)}`,
  moveSpeed: (v) => `이동속도 +${pct(v)}`,
  dashDamage: (v) => `대시 직후 피해 +${pct(v)}`,
};

// 새로 켜지는 단계의 효과 설명
export function describeTier(tag, tier) {
  const spec = S.tags[tag];
  const effects = tier === 2 ? spec.big : spec.small;
  return Object.entries(effects).map(([key, value]) => LABELS[key](value)).join(', ');
}

// 지금 적용 중인 효과 전체(대보너스가 같은 항목을 덮어쓰면 큰 값만 보인다)
export function describeActive(tag, tier) {
  const spec = S.tags[tag];
  const effects = tier === 2 ? { ...spec.small, ...spec.big } : spec.small;
  return Object.entries(effects).map(([key, value]) => LABELS[key](value)).join(', ');
}
