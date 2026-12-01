// 결과 화면에 보여 줄 '이번 빌드 한 줄 요약'.
import { CONFIG } from '../config.js';
import { UPGRADE_BY_ID, EVOLUTIONS } from '../data/upgrades.js';

const comboName = (id) => EVOLUTIONS.find((e) => e.id === id).name;

export function buildSummary(world) {
  const { build } = world;
  const parts = [];
  if (world.card) parts.push(`${world.card.no} ${world.card.name}`);

  // 가장 강하게 켜진 태그 1~2개
  const top = [...world.stats.synergies].sort((a, b) => b.tier - a.tier || b.count - a.count).slice(0, 2);
  parts.push(top.length ? `${top.map((s) => `${s.tag}${s.tier === 2 ? '★' : ''}`).join('+')} 빌드` : '자유 빌드');

  if (world.evolved.length) parts.push(world.evolved.map((id) => `✦${comboName(id)}`).join(' '));

  // 조합에 들어가지 않은 서브 무기 중 높은 것
  const used = new Set(world.evolved.flatMap((id) => {
    const spec = CONFIG.evolutions[id];
    return spec.weapons ?? [spec.weapon];
  }));
  const subs = build.subs
    .filter((id) => UPGRADE_BY_ID[id] && !used.has(id))
    .sort((a, b) => build.levels[b] - build.levels[a])
    .slice(0, 2)
    .map((id) => `${UPGRADE_BY_ID[id].name} ${build.levels[id]}`);
  if (subs.length) parts.push(subs.join(', '));

  const carrot = Object.entries(build.levels)
    .filter(([id]) => UPGRADE_BY_ID[id]?.kind === 'carrot')
    .reduce((sum, [, lv]) => sum + lv, 0);
  parts.push(`당근 강화 ${carrot}`);
  return parts.join(' · ');
}
