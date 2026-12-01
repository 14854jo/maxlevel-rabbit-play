// 레벨업 선택지 정의: 이름, 태그, 단계별 설명. 수치는 js/config.js 에 있다.
// 2차 후보(새 무기·패시브)는 이 목록에 항목을 더하면 선택지에 나타난다.
import { CONFIG } from '../config.js';

const U = CONFIG.carrotUpgrades;
const S = CONFIG.subWeapons;
const P = CONFIG.passives;
const pct = (v) => `${Math.round(v * 1000) / 10}%`;

export const UPGRADES = [
  // ── 당근 강화 ──
  { id: 'projectile', kind: 'carrot', name: '투사체 +1', tags: ['물량'], max: U.projectileMax,
    describe: () => '당근을 부채꼴로 1발 더 던져요.' },
  { id: 'pierce', kind: 'carrot', name: '관통 +1', tags: ['관통'], max: U.pierceMax,
    describe: () => '당근이 적을 1마리 더 뚫고 지나가요.' },
  { id: 'boomerang', kind: 'carrot', name: '부메랑 당근', tags: ['회전', '관통'], max: U.boomerang.levels.length,
    describe: (lv) => [
      '던지면 돌아오는 당근. 적을 모두 꿰뚫어요.',
      '부메랑 당근 +1개.',
      '부메랑 피해 +40%.',
      '부메랑 당근 +1개.',
    ][lv - 1] },
  { id: 'attackSpeed', kind: 'carrot', name: '공격속도', tags: ['물량'], max: U.attackSpeedMax,
    describe: () => `당근을 ${pct(U.attackSpeedPerLevel)} 더 자주 던져요.` },
  { id: 'size', kind: 'carrot', name: '크기·피해', tags: ['관통'], max: U.sizeMax,
    describe: () => `당근 크기와 피해 +${pct(U.sizePerLevel)}.` },

  // ── 서브 무기 ──
  { id: 'orbit', kind: 'sub', name: '회전 당근', tags: ['회전', '생존'], max: S.orbit.levels.length,
    describe: (lv) => [
      '당근 2개가 주위를 계속 돌며 닿은 적을 때려요.',
      '도는 당근 +1개.',
      '회전 속도 +25%.',
      '회전 반경과 피해 +30%.',
      '당근 +1개, 닿은 적을 살짝 밀쳐내요.',
    ][lv - 1] },
  { id: 'bomb', kind: 'sub', name: '당근 폭탄', tags: ['물량'], max: S.bomb.levels.length,
    describe: (lv) => [
      '적이 몰린 곳에 폭탄 당근이 떨어져요.',
      '폭탄 피해 증가.',
      '더 자주 떨어져요.',
      '한 번에 2발, 폭발 범위 증가.',
      '폭탄 피해 크게 증가.',
    ][lv - 1] },
  { id: 'wave', kind: 'sub', name: '에너지 파동', tags: ['에너지', '생존'], max: S.wave.levels.length,
    describe: (lv) => [
      '주변 적을 밀쳐내는 파동. 포위 탈출용.',
      '파동 범위 증가.',
      '파동 피해 증가.',
      '더 자주 발동해요.',
      '범위 증가, 맞은 적이 잠깐 느려져요.',
    ][lv - 1] },
  { id: 'mine', kind: 'sub', name: '당근 지뢰', tags: ['돌진'], max: S.mine.levels.length,
    describe: (lv) => [
      '지나간 자리에 당근 지뢰를 심어요.',
      '지뢰 피해 증가.',
      '더 자주, 더 많이 심어요.',
      '폭발 범위 증가.',
      '피해와 최대 개수 증가.',
    ][lv - 1] },
  { id: 'homing', kind: 'sub', name: '유도 당근', tags: ['관통'], max: S.homing.levels.length,
    describe: (lv) => [
      '가장 강한 적을 쫓아가는 강한 당근.',
      '유도 당근 피해 증가.',
      '더 자주 발사해요.',
      '한 번에 2발.',
      '피해 증가, 1마리를 뚫어요.',
    ][lv - 1] },
  { id: 'lightning', kind: 'sub', name: '뿔 번개', tags: ['에너지', '물량'], max: S.lightning.levels.length,
    describe: (lv) => [
      '가까운 적 3마리에게 이어지는 번개.',
      '번개가 4마리까지 이어져요.',
      '번개 피해 증가.',
      '더 자주 발동해요.',
      '6마리까지, 피해 증가.',
    ][lv - 1] },

  // ── 패시브 ──
  { id: 'moveSpeed', kind: 'passive', name: '이동속도', tags: ['돌진'], max: P.maxLevel,
    describe: () => `이동속도 +${pct(P.moveSpeed)}.` },
  { id: 'magnet', kind: 'passive', name: '자석', tags: ['물량'], max: P.maxLevel,
    describe: () => `경험치 획득 범위 +${pct(P.magnet)}.` },
  { id: 'maxHp', kind: 'passive', name: '최대 체력', tags: ['생존'], max: P.maxLevel,
    describe: () => `최대 체력 +${P.maxHp}, 그만큼 회복.` },
  { id: 'dashCooldown', kind: 'passive', name: '대시 단련', tags: ['돌진'], max: P.maxLevel,
    describe: () => `대시 대기 시간 -${pct(P.dashCooldown)}.` },
  { id: 'luck', kind: 'passive', name: '행운', tags: ['생존'], max: P.maxLevel,
    describe: () => `선택지 4개 확률 +${pct(P.luckFourthChoice)}, 회복 당근 확률 +${pct(P.luckHealDrop)}.` },
  { id: 'fertilizer', kind: 'passive', name: '비료', tags: ['에너지'], max: P.maxLevel,
    describe: () => `서브 무기 대기 시간 -${pct(P.fertilizer)}.` },
];

// 선택지가 모자랄 때만 나오는 보너스
export const FILLERS = [
  { id: 'heal', kind: 'bonus', name: '체력 회복', tags: [], max: Infinity,
    describe: () => `체력을 ${CONFIG.leveling.healBonus} 회복해요.` },
  { id: 'xp', kind: 'bonus', name: '경험치 보너스', tags: [], max: Infinity,
    describe: () => `경험치 +${CONFIG.leveling.xpBonus}.` },
];

// 조합 8종 (조건과 수치는 config.evolutions)
export const EVOLUTIONS = [
  // desc: 도감에서 공개된 뒤 설명 / hint: 아직 못 만든 조합에 보여 주는 한 줄
  { id: 'boomerangAura', name: '회전 부메랑 오라', desc: '거대 부메랑이 주위를 계속 돌아요.',
    hint: '돌아오는 것을 가졌다면, 발걸음을 가볍게.' },
  { id: 'dashShockwave', name: '대시 충격파', desc: '대시할 때마다 파동이 터져요.',
    hint: '밀어내는 힘은 대시를 갈고닦은 토끼를 좋아해요.' },
  { id: 'shieldCarrot', name: '방패 당근', desc: '도는 당근이 적 탄을 막고 체력을 돌려줘요.',
    hint: '주위를 지키는 당근에 튼튼한 몸을 더해 보세요.' },
  { id: 'megaBomb', name: '대폭발', desc: '폭발이 연쇄되고 경험치를 더 줘요.',
    hint: '떨어지는 폭탄과 끌어당기는 힘이 만나면?' },
  { id: 'thunderMine', name: '뇌전 지뢰', desc: '지뢰가 터질 때 번개가 이어져요.',
    hint: '땅에 심은 것에 뿔의 전기가 흐른다면.' },
  { id: 'chaserBomb', name: '추적 대폭탄', desc: '쫓아가 맞은 당근이 크게 터져요.',
    hint: '끝까지 쫓아가는 당근이 터질 수 있다면.' },
  { id: 'stormSpin', name: '폭풍 회전', desc: '돌면서 주기적으로 파동을 내뿜어요.',
    hint: '도는 것과 밀어내는 것을 하나로.' },
  { id: 'meteorRain', name: '당근 유성우', desc: '화면 곳곳에 당근이 떨어져 폭발해요.',
    hint: '쫓는 당근과 번개, 그리고 약간의 행운.' },
];

export const UPGRADE_BY_ID = Object.fromEntries([...UPGRADES, ...FILLERS].map((u) => [u.id, u]));

export const KIND_NAMES = { carrot: '당근 강화', sub: '서브 무기', passive: '패시브', bonus: '보너스' };
