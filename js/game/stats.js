// 지금의 레벨업 상태에서 실제 능력치를 계산한다(태그 시너지 포함).
import { CONFIG } from '../config.js';
import { levelOf } from './leveling.js';
import { synergyBonus } from './synergy.js';

const { player: P, carrot: C, carrotUpgrades: U, passives: PS, awakening: A } = CONFIG;

export function computeStats(build, level) {
  const lv = (id) => levelOf(build, id);
  const { bonus, active } = synergyBonus(build);
  const sizeMult = 1 + U.sizePerLevel * lv('size');
  const awakenSize = level >= 30 ? A.sizeAt30 : level >= 10 ? A.sizeAt10 : 1;
  // 실험체 카드의 효과(카드가 없으면 비어 있다)
  const m = build.mods ?? {};
  const attackSpeed = (1 + U.attackSpeedPerLevel * lv('attackSpeed') + bonus.attackSpeed) * (m.attackSpeedMult ?? 1);
  const cardSize = m.sizeMult ?? 1;
  const carrotPower = m.carrotDamageMult ?? 1;
  return {
    maxHp: Math.round((P.maxHp + PS.maxHp * lv('maxHp') + bonus.maxHp) * (m.maxHpMult ?? 1)),
    moveSpeed: P.moveSpeed * (1 + PS.moveSpeed * lv('moveSpeed') + bonus.moveSpeed) * (m.moveSpeedMult ?? 1),
    dashCooldown: P.dashCooldown * (1 - PS.dashCooldown * lv('dashCooldown')),
    dashCharges: m.dashCharges ?? 1,
    magnetRadius: P.magnetRadius * (1 + PS.magnet * lv('magnet')) * (m.magnetMult ?? 1),
    healDropBonus: PS.luckHealDrop * (lv('luck') + (m.luckLevels ?? 0)) + (m.healDropBonus ?? 0),
    subCooldownMult: (1 - PS.fertilizer * lv('fertilizer')) * (1 - bonus.subCooldown),
    areaMult: 1 + bonus.area,
    extraCount: bonus.extraCount,
    rotationSpeed: 1 + bonus.rotationSpeed,
    damageMult: (1 + bonus.damage) * (m.damageMult ?? 1),
    dashDamage: bonus.dashDamage,
    damageTakenMult: 1 - bonus.damageTaken,
    homingPierce: bonus.pierce,
    synergies: active,
    carrot: {
      cooldown: C.cooldown / attackSpeed,
      damage: C.damage * sizeMult * carrotPower,
      scale: sizeMult * awakenSize * cardSize,
      count: C.count + lv('projectile') + (level >= 20 ? A.twinAt20 : 0) + (m.projectiles ?? 0),
      pierce: lv('pierce') + bonus.pierce + (m.pierce ?? 0),
      explodes: level >= 30,
    },
    boomerang: {
      cooldown: U.boomerang.cooldown / attackSpeed,
      damageMult: sizeMult * carrotPower,
      scale: sizeMult * awakenSize * cardSize,
    },
    awakenedLook: level >= 20,
  };
}
