// 실험체 카드: 판을 시작하기 직전에 3장 중 1장을 고른다(다시 뽑기 없음). 장점과 단점이 함께 붙는다.
// 카드를 추가하려면 아래 목록에 항목을 더하면 된다.
//
// mods에 쓸 수 있는 값 (Mult는 곱하기 배율, 나머지는 더하기)
//   projectiles 당근 투사체 수      attackSpeedMult 당근 공격속도     carrotDamageMult 당근·부메랑 피해
//   damageMult 모든 피해            pierce 당근 관통                  sizeMult 당근 크기
//   maxHpMult 최대 체력             moveSpeedMult 이동속도            magnetMult 젬 획득 범위
//   dashCharges 대시를 모아 둘 수 있는 횟수                           startSubWeapon 시작할 때 서브 무기 1개 무작위 지급
//   xpGainMult 얻는 경험치          xpNeedMult 필요한 경험치
//   luckLevels 행운 패시브 몇 단계만큼의 효과(칸은 쓰지 않음)         healDropBonus 회복 당근 확률

export const CARDS = [
  { id: 'c03', no: '#03', name: '증식 실험', good: ['당근 투사체 +2'], bad: ['당근 공격속도 -20%'],
    mods: { projectiles: 2, attackSpeedMult: 0.8 } },
  { id: 'c07', no: '#07', name: '응축 실험', good: ['당근 피해 +40%'], bad: ['최대 체력 -30%'],
    mods: { carrotDamageMult: 1.4, maxHpMult: 0.7 } },
  { id: 'c11', no: '#11', name: '반사신경 실험', good: ['대시 2회 모아 두기'], bad: ['이동속도 -10%'],
    mods: { dashCharges: 2, moveSpeedMult: 0.9 } },
  { id: 'c13', no: '#13', name: '장비 지급 실험', good: ['서브 무기 1개를 갖고 시작'], bad: ['얻는 경험치 -15%'],
    mods: { startSubWeapon: true, xpGainMult: 0.85 } },
  { id: 'c19', no: '#19', name: '침투 실험', good: ['당근 관통 +1'], bad: ['당근 크기 -20%'],
    mods: { pierce: 1, sizeMult: 0.8 } },
  { id: 'c21', no: '#21', name: '네 잎 실험', good: ['행운 2단계 효과', '회복 당근 확률 +2%'], bad: ['모든 피해 -10%'],
    mods: { luckLevels: 2, healDropBonus: 0.02, damageMult: 0.9 } },
  { id: 'c24', no: '#24', name: '속성 학습 실험', good: ['필요한 경험치 -15%'], bad: ['최대 체력 -20%'],
    mods: { xpNeedMult: 0.85, maxHpMult: 0.8 } },
  { id: 'c30', no: '#30', name: '가속 실험', good: ['이동속도 +20%'], bad: ['젬 획득 범위 -30%'],
    mods: { moveSpeedMult: 1.2, magnetMult: 0.7 } },
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// 서로 다른 카드 count장을 뽑는다.
export function drawCards(rng = Math.random, count = 3) {
  const pool = [...CARDS];
  const hand = [];
  while (hand.length < count && pool.length) hand.push(...pool.splice(Math.floor(rng() * pool.length), 1));
  return hand;
}
