// 레벨업 선택지 만들기: 슬롯 제한, 태그 가중치, 순수 랜덤 칸, 다시 뽑기, 제외.
// 화면과 무관한 순수 계산이라 시뮬레이터·테스트에서도 그대로 쓴다.
import { CONFIG } from '../config.js';
import { UPGRADES, FILLERS, UPGRADE_BY_ID } from '../data/upgrades.js';
import { comboPartners } from './combos.js';

const L = CONFIG.leveling;

export function createBuild(difficulty) {
  return {
    levels: {},          // 선택지 id → 현재 단계
    subs: [],            // 서브 무기 칸(얻은 순서)
    passives: [],        // 패시브 칸(얻은 순서)
    banned: new Set(),
    mods: {},            // 실험체 카드 효과
    used: new Set(),     // 조합에 들어간 무기(선택지에서 빠지고, 다른 조합에 못 쓴다)
    replaced: new Set(), // 조합이 대신해서 원래 동작을 멈춘 무기
    rerolls: L.rerolls[difficulty],
    bans: L.bans[difficulty],
  };
}

export const levelOf = (build, id) => build.levels[id] ?? 0;

export function isEligible(build, upgrade) {
  const lv = levelOf(build, upgrade.id);
  if (build.banned.has(upgrade.id) || build.used.has(upgrade.id) || lv >= upgrade.max) return false;
  if (lv > 0) return true;
  if (upgrade.kind === 'sub') return build.subs.length < L.subSlots;
  if (upgrade.kind === 'passive') return build.passives.length < L.passiveSlots;
  return true;
}

function ownedTags(build) {
  const tags = new Set();
  for (const [id, lv] of Object.entries(build.levels)) {
    if (lv > 0) for (const tag of UPGRADE_BY_ID[id].tags) tags.add(tag);
  }
  return tags;
}

export function weightOf(build, upgrade, newLevel) {
  let weight = 1;
  const tags = ownedTags(build);
  if (upgrade.tags.some((t) => tags.has(t))) weight *= L.tagWeight;
  if (L.comboLinkWeight !== 1 && comboPartners(build, upgrade.id).length) weight *= L.comboLinkWeight;
  const [from, to] = L.earlyLevels;
  if (newLevel >= from && newLevel <= to && L.earlyBoost.includes(upgrade.id)) weight *= L.earlyWeight;
  return weight;
}

function pickWeighted(list, weightFn, rng) {
  const weights = list.map(weightFn);
  let roll = rng() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < list.length; i++) {
    roll -= weights[i];
    if (roll < 0) return list[i];
  }
  return list[list.length - 1];
}

function shuffle(list, rng) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function choiceCount(build, rng) {
  const chance = (levelOf(build, 'luck') + (build.mods?.luckLevels ?? 0)) * CONFIG.passives.luckFourthChoice;
  return L.choices + (rng() < chance ? 1 : 0);
}

// newLevel: 방금 도달한 레벨. 선택지 id 배열을 돌려준다.
export function generateChoices(build, newLevel, rng, count = choiceCount(build, rng)) {
  const pool = UPGRADES.filter((u) => isEligible(build, u));
  const picked = [];
  const take = (upgrade) => {
    picked.push(upgrade);
    pool.splice(pool.indexOf(upgrade), 1);
  };
  const weighted = (list) => pickWeighted(list, (u) => weightOf(build, u, newLevel), rng);

  // 1) 당근 강화 최소 1개 (Lv2는 투사체 +1 고정)
  const carrots = pool.filter((u) => u.kind === 'carrot');
  if (carrots.length) {
    const forced = newLevel === 2 && carrots.find((u) => u.id === 'projectile');
    take(forced || weighted(carrots));
  }
  // 2) 한 칸은 가중치 없는 순수 랜덤
  if (picked.length < count && pool.length) take(pool[Math.floor(rng() * pool.length)]);
  // 3) 나머지는 태그 가중치
  while (picked.length < count && pool.length) take(weighted(pool));

  const ids = picked.map((u) => u.id);
  for (const filler of FILLERS) {
    if (ids.length < count) ids.push(filler.id);
  }
  return shuffle(ids, rng);
}

export function canBan(build, id, newLevel) {
  if (build.bans <= 0) return false;
  if (UPGRADE_BY_ID[id].kind === 'bonus') return false;
  return !(newLevel === 2 && id === 'projectile'); // Lv2의 투사체 +1은 반드시 남긴다
}

// 선택지 하나를 이번 판에서 제외하고, 그 자리만 새로 채운다.
export function banChoice(build, choices, index, newLevel, rng) {
  const id = choices[index];
  if (!canBan(build, id, newLevel)) return choices;
  build.banned.add(id);
  build.bans -= 1;

  const rest = choices.filter((_, i) => i !== index);
  let pool = UPGRADES.filter((u) => isEligible(build, u) && !rest.includes(u.id));
  // 남은 선택지에 당근 강화가 없으면 당근 강화로 채운다.
  if (!rest.some((c) => UPGRADE_BY_ID[c].kind === 'carrot')) {
    const carrots = pool.filter((u) => u.kind === 'carrot');
    if (carrots.length) pool = carrots;
  }
  const replacement = pool.length
    ? pickWeighted(pool, (u) => weightOf(build, u, newLevel), rng).id
    : FILLERS.map((f) => f.id).find((f) => !rest.includes(f));
  const next = [...choices];
  if (replacement) next[index] = replacement;
  else next.splice(index, 1);
  return next;
}

export function rerollChoices(build, choices, newLevel, rng) {
  if (build.rerolls <= 0) return choices;
  build.rerolls -= 1;
  return generateChoices(build, newLevel, rng, choices.length);
}

// 선택 적용(단계·슬롯만). 체력 같은 즉시 효과는 world.js에서 처리한다.
export function applyToBuild(build, id) {
  const upgrade = UPGRADE_BY_ID[id];
  if (upgrade.kind === 'bonus') return;
  if (!levelOf(build, id)) {
    if (upgrade.kind === 'sub') build.subs.push(id);
    if (upgrade.kind === 'passive') build.passives.push(id);
  }
  build.levels[id] = levelOf(build, id) + 1;
}

export const xpToNext = (level) => Math.round(
  L.xpBase + L.xpPerLevel * level + L.xpQuad * Math.max(0, level - L.xpQuadFrom) ** 2);
