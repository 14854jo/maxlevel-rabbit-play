// 게임 중 표시: 경험치 바, 레벨, 시간, 처치 수, 체력, 대시, 카드·시너지, 가진 무기, 보스, 알림.
import { CONFIG } from '../config.js';
import { levelOf } from '../game/leveling.js';
import { xpNeeded, comboBonus } from '../game/world.js';
import { EVOLUTIONS } from '../data/upgrades.js';
import { drawIcon } from './icons.js';

const { width: W, height: H } = CONFIG.screen;

export function formatTime(seconds) {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function label(ctx, text, x, y, align = 'left', size = 20, color = '#fff') {
  // 휴대폰에서도 읽히도록 최소 글씨 크기를 지킨다.
  ctx.font = `bold ${Math.max(size, CONFIG.ui.minFontPx)}px sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(10, 10, 20, 0.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function bar(ctx, x, y, w, h, ratio, color) {
  ctx.fillStyle = 'rgba(10, 10, 20, 0.7)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.round(w * Math.max(0, Math.min(1, ratio))), h);
}

const iconCache = new Map();

function iconFor(id, images) {
  let canvas = iconCache.get(id);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    drawIcon(canvas, id, images);
    iconCache.set(id, canvas);
  }
  return canvas;
}

// 터치 화면이면 손가락과 버튼에 가리지 않게 배치를 바꾼다.
const layout = { touch: false, pauseWidth: 56 };
export function setHudLayout(next) {
  Object.assign(layout, next);
}

// 오른쪽 아래(터치는 체력 막대 오른쪽): 가진 부메랑·서브 무기. 조합하면 아이콘이 바뀌고 금색 테두리가 생긴다.
function drawLoadout(ctx, world, images) {
  const ids = [...(levelOf(world.build, 'boomerang') ? ['boomerang'] : []), ...world.build.subs];
  const size = 56;
  ids.forEach((id, i) => {
    // 합체한 칸은 조합 id가 들어 있고, 진화는 원래 무기 칸에 그대로 있다.
    const evolution = EVOLUTIONS.find((e) => world.evolved.includes(e.id)
      && (e.id === id || CONFIG.evolutions[e.id].weapon === id));
    // 터치에서는 오른쪽 아래에 대시 버튼이 있으므로 체력 막대 옆으로 옮긴다.
    const x = layout.touch ? W / 2 + 176 + i * (size + 8) : W - size - 12 - (ids.length - 1 - i) * (size + 8);
    const y = H - size - 22;
    ctx.fillStyle = 'rgba(10, 10, 20, 0.7)';
    ctx.fillRect(x, y, size, size);
    ctx.drawImage(iconFor(evolution?.id ?? id, images), x + 4, y + 4, size - 8, size - 8);
    ctx.lineWidth = evolution ? 4 : 2;
    ctx.strokeStyle = evolution ? '#ffe066' : '#6d6684';
    ctx.strokeRect(x, y, size, size);
    const tag = evolution ? (CONFIG.evolutions[evolution.id].weapons ? '합체' : '진화') : String(levelOf(world.build, id));
    label(ctx, tag, x + size / 2, y + size + 4, 'center', 20);
  });
}

// 왼쪽 아래: 실험체 카드와 켜진 태그 시너지(★는 대보너스)
function drawBuildInfo(ctx, world) {
  const list = world.stats.synergies.map((s) => `${s.tag}${s.tier === 2 ? '★' : ''}`);
  // 터치에서는 왼쪽 아래가 조이스틱 자리라 레벨 아래에 둔다.
  const [cardY, synergyY] = layout.touch ? [80, 110] : [H - 52, H - 22];
  if (list.length) {
    // 보스 체력 막대에 닿지 않게, 길면 두 줄로 나눈다.
    const lines = layout.touch && list.length > 3 ? [list.slice(0, 3), list.slice(3)] : [list];
    lines.forEach((part, i) => label(ctx, `${i ? '' : '시너지 '}${part.join(' · ')}`, 16, synergyY + i * 28, 'left', 20, '#ffe066'));
  }
  if (world.card) label(ctx, `${world.card.no} ${world.card.name}`, 16, cardY, 'left', 20, '#c9f2ff');
}

// 체력 막대 왼쪽: 대시 사용 가능 횟수와 충전 상태
function drawDash(ctx, world) {
  const { player } = world;
  const x = W / 2 - 200;
  const y = H - 34;
  const ready = player.charges.filter((t) => t === 0).length;
  ctx.fillStyle = ready ? 'rgba(20, 120, 135, 0.92)' : 'rgba(10, 10, 20, 0.75)';
  ctx.beginPath();
  ctx.arc(x, y, 26, 0, Math.PI * 2);
  ctx.fill();
  const waiting = player.charges.filter((t) => t > 0);
  if (waiting.length) {
    const k = 1 - Math.min(...waiting) / player.dashCooldownMax;
    ctx.strokeStyle = '#4fe3e0';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
    ctx.stroke();
  }
  const many = world.stats.dashCharges > 1;
  label(ctx, many ? `×${ready}` : '대시', x, y, 'center', 20, ready ? '#fff' : '#9aa');
}

// 화면 밖의 진화 상자는 가장자리에 방향 표시를 띄운다.
function drawChestArrows(ctx, world) {
  const { player } = world;
  for (const c of world.pickups.chests) {
    const dx = c.x - player.x;
    const dy = c.y - player.y;
    if (Math.abs(dx) < W / 2 && Math.abs(dy) < H / 2) continue;
    const k = Math.min((W / 2 - 40) / Math.abs(dx || 1), (H / 2 - 80) / Math.abs(dy || 1));
    ctx.save();
    ctx.translate(W / 2 + dx * k, H / 2 + dy * k);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.fillStyle = '#ffd34d';
    ctx.strokeStyle = '#2b1420';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-10, -14);
    ctx.lineTo(-10, 14);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }
}

// 보스 체력바, 남은 시간, WARNING 때의 붉은 테두리, 화면 밖 보스 방향
function drawBossHud(ctx, world) {
  if (world.phase === 'warning') {
    const pulse = 0.35 + 0.35 * Math.abs(Math.sin(world.phaseTimer * 6));
    const edge = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, W * 0.62);
    edge.addColorStop(0, 'rgba(220, 0, 20, 0)');
    edge.addColorStop(1, `rgba(220, 0, 20, ${pulse})`);
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, W, H);
  }
  const boss = world.boss;
  if (!boss) return;
  const w = 620;
  const x = W / 2 - w / 2;
  bar(ctx, x, 70, w, 16, boss.hp / boss.maxHp, boss.stage === 2 ? '#ff3b3b' : '#4fe3e0');
  ctx.fillStyle = '#fff';
  ctx.fillRect(x + w * CONFIG.boss.phase2At - 1, 68, 2, 20); // 2페이즈 경계
  label(ctx, `청소부-01${boss.stage === 2 ? ' · 2페이즈' : ''}`, x, 106, 'left', 20);
  const left = Math.max(0, world.bossTimeLeft);
  const urgent = left <= 30;
  const pulse = urgent && Math.floor(left * 2) % 2 === 0;
  label(ctx, `남은 시간 ${formatTime(Math.ceil(left))}`, x + w, 108, 'right', urgent ? 28 : 22,
    urgent ? (pulse ? '#fff' : '#ff6b6b') : '#fff');

  const dx = boss.x - world.player.x;
  const dy = boss.y - world.player.y;
  if (Math.abs(dx) < W / 2 && Math.abs(dy) < H / 2) return;
  const k = Math.min((W / 2 - 44) / Math.abs(dx || 1), (H / 2 - 130) / Math.abs(dy || 1));
  ctx.save();
  ctx.translate(W / 2 + dx * k, H / 2 + dy * k);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.fillStyle = '#ff3b3b';
  ctx.strokeStyle = '#2b0a10';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.lineTo(-12, -17);
  ctx.lineTo(-12, 17);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

// 콤보: 이어질수록 커지고, 막 늘었을 때 살짝 튄다. 아래 막대는 이어갈 수 있는 남은 시간.
function drawCombo(ctx, world) {
  const { combo } = world;
  if (combo < 5) return;
  const fresh = Math.max(0, 1 - (CONFIG.combo.window - world.comboTimer) / 0.14);
  const size = Math.round(24 + Math.min(14, combo / 10) + fresh * 6);
  // 터치의 큰 일시정지 버튼 아래로 내린다.
  const top = layout.touch ? 152 : 108;
  const color = combo >= 100 ? '#ff9d2e' : combo >= 50 ? '#7ff6ff' : '#ffe066';
  label(ctx, `${combo} 콤보`, W - 16, top, 'right', size, color);
  const bonus = Math.round(comboBonus(combo) * 100);
  if (bonus) label(ctx, `경험치 +${bonus}%`, W - 16, top + 32, 'right', 20, '#fff');
  bar(ctx, W - 156, top + (bonus ? 50 : 22), 140, 5, world.comboTimer / CONFIG.combo.window, color);
}

export function drawHud(ctx, world, images) {
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(255, 250, 220, ${Math.min(0.75, world.flash * 1.6)})`;
    ctx.fillRect(0, 0, W, H);
  }
  drawBossHud(ctx, world);
  drawChestArrows(ctx, world);
  drawLoadout(ctx, world, images);
  drawBuildInfo(ctx, world);
  if (!layout.touch) drawDash(ctx, world); // 터치는 대시 버튼이 상태를 보여 준다.
  drawCombo(ctx, world);
  if (world.banner) {
    ctx.globalAlpha = Math.max(0, Math.min(1, (world.banner.life - world.banner.age) * 3));
    const warning = world.banner.text === 'WARNING';
    // 긴 알림은 화면 폭에 맞춰 글씨를 줄인다.
    let size = warning ? 84 : 36;
    ctx.font = `bold ${size}px sans-serif`;
    const width = ctx.measureText(world.banner.text).width;
    if (width > W - 80) size = Math.floor((size * (W - 80)) / width);
    label(ctx, world.banner.text, W / 2, warning ? 200 : 156, 'center', size, world.banner.color);
    ctx.globalAlpha = 1;
  }
  if (world.notice) {
    // 보스 제한 시간 사전 안내: 경고가 떠 있는 동안 계속 보인다.
    ctx.fillStyle = 'rgba(20, 6, 12, 0.82)';
    ctx.fillRect(W / 2 - 340, 252, 680, 50);
    label(ctx, world.notice, W / 2, 278, 'center', 26, '#ffe0a0');
  }
  const maxed = world.level >= CONFIG.leveling.maxLevel;
  bar(ctx, 12, 12, W - 24, 12, maxed ? 1 : world.xp / xpNeeded(world), maxed ? '#ffe066' : '#4fe3e0');
  label(ctx, maxed ? `만렙 Lv ${world.level}` : `Lv ${world.level}`, 16, 46);
  label(ctx, formatTime(world.time), W / 2, 46, 'center', 28);
  label(ctx, `처치 ${world.kills}`, W - layout.pauseWidth - 28, 52, 'right', 22); // 오른쪽 끝은 일시정지 버튼

  const { hp, maxHp } = world.player;
  bar(ctx, W / 2 - 160, H - 46, 320, 24, hp / maxHp, '#ff5d6c');
  label(ctx, `${Math.ceil(hp)} / ${maxHp}`, W / 2, H - 33, 'center', 20);
}
