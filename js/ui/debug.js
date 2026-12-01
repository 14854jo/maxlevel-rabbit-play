// 주소 뒤에 ?debug=1 을 붙였을 때만 보이는 테스트용 패널.
import { CONFIG } from '../config.js';
import { addXp, xpNeeded } from '../game/world.js';
import { xpToNext } from '../game/leveling.js';
import { spawnElite } from '../game/spawner.js';
import { startWarning } from '../game/boss.js';

export const isDebug = new URLSearchParams(window.location.search).get('debug') === '1';

export function createDebugPanel(parent, getWorld) {
  const state = { speed: 1, invincible: false };
  const panel = document.createElement('div');
  panel.id = 'debug';
  const info = document.createElement('div');

  // 게임이 시작되기 전에는 패널을 숨긴다.
  panel.hidden = true;

  const addButton = (label, onClick) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label();
    button.addEventListener('click', () => {
      onClick();
      button.textContent = label();
      button.blur(); // Space(대시)가 버튼을 다시 누르지 않게
    });
    panel.append(button);
  };

  addButton(() => `속도 x${state.speed}`, () => { state.speed = state.speed === 1 ? 5 : 1; });
  addButton(() => '레벨 +5', () => {
    const world = getWorld();
    const target = Math.min(CONFIG.leveling.maxLevel, world.level + 5);
    const { xpNeedMult = 1, xpGainMult = 1 } = world.build.mods;
    let need = xpNeeded(world) - world.xp;
    for (let lv = world.level + 1; lv < target; lv++) need += Math.round(xpToNext(lv) * xpNeedMult);
    addXp(world, Math.max(0, need) / xpGainMult + 0.001);
  });
  addButton(() => `무적 ${state.invincible ? '켬' : '끔'}`, () => {
    state.invincible = !state.invincible;
    getWorld().invincible = state.invincible;
  });
  let eliteCount = 0;
  addButton(() => '엘리트 소환', () => {
    spawnElite(getWorld(), eliteCount % 2 ? 'fumigator' : 'drone');
    eliteCount += 1;
  });
  addButton(() => '+30초', () => { getWorld().time += 30; });
  addButton(() => '보스 소환', () => startWarning(getWorld()));
  panel.append(info);
  parent.append(panel);

  let frames = 0;
  let since = performance.now();
  return {
    state,
    frame(now) {
      panel.hidden = !getWorld();
      if (panel.hidden) return;
      frames += 1;
      if (now - since < 500) return;
      const world = getWorld();
      info.textContent = `FPS ${Math.round((frames * 1000) / (now - since))} · 적 ${world.enemies.active.length}`
        + ` · 젬 ${world.pickups.gems.active.length}`;
      frames = 0;
      since = now;
    },
  };
}
