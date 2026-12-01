// 시작 화면, 난이도, 실험체 카드, 첫 플레이 안내, 일시정지, 설정, 조합 도감.
import { CONFIG } from '../config.js';
import { EVOLUTIONS, UPGRADE_BY_ID } from '../data/upgrades.js';
import { recipeOf } from '../game/combos.js';
import { clockText } from '../game/boss.js';
import { el, button, keyHint, isTouchUi } from './overlay.js';
import { iconCanvas } from './screens.js';
import { formatTime } from './hud.js';

const controlsText = () => (isTouchUi()
  ? '이동: 왼쪽 아래를 밀기  ·  대시: 오른쪽 아래  ·  일시정지: 오른쪽 위'
  : '이동: WASD / 방향키  ·  대시: Space  ·  일시정지: Esc');
const isEnter = (e) => e.code === 'Enter' || e.code === 'NumpadEnter';
const isEscape = (e) => e.code === 'Escape';

const difficultyText = (id) => ({
  easy: '맛보기 난이도. 어떤 조합이든 해 볼 만해요.',
  normal: '적이 더 단단하고 많아요. 태그를 모으거나 조합을 만들어 보세요.',
}[id]);

export function createMenus(overlay, images) {
  function showTitle({ save, onStart, onDifficulty, onCodex, onSettings }) {
    const screen = el('div', 'title-screen');
    screen.append(el('h1', 'game-title', '만렙토끼'));
    const menu = el('div', 'wood menu');
    menu.append(
      button('시작', onStart, 'menu-button primary'),
      button(`난이도: ${CONFIG.difficulty[save.difficulty].name}`, onDifficulty, 'menu-button'),
      button(`조합 도감 ${save.unlocks.codex.length}/${EVOLUTIONS.length}`, onCodex, 'menu-button'),
      button('설정', onSettings, 'menu-button'),
    );
    screen.append(menu, el('p', 'controls', controlsText()));
    overlay.open(screen, {
      screen: 'title',
      onKey(e) {
        if (!isEnter(e) && e.code !== 'Space') return false;
        onStart();
        return true;
      },
    });
  }

  function showDifficulty({ current, normalOpen, records, onPick, onBack }) {
    const panel = el('div', 'panel box wide');
    panel.append(el('h2', '', '난이도'));
    const row = el('div', 'cards');
    for (const id of ['easy', 'normal']) {
      const locked = id === 'normal' && !normalOpen;
      const node = button('', () => onPick(id), id === current ? 'card choice selected' : 'card choice');
      node.disabled = locked;
      node.dataset.id = id;
      node.append(el('strong', 'card-name', `${locked ? '🔒 ' : ''}${CONFIG.difficulty[id].name}`),
        el('span', 'card-desc', locked ? '쉬움을 클리어하면 열려요.' : difficultyText(id)),
        el('span', 'card-level', `보스전 제한 시간 ${clockText(CONFIG.boss.timeLimit[id])}`));
      const record = records[id];
      node.append(el('span', 'card-record',
        `최다 처치 ${record.kills ?? '-'}\n최단 클리어 ${record.clearTime === null ? '-' : formatTime(record.clearTime)}`));
      row.append(node);
    }
    panel.append(row, button(`뒤로${keyHint(' (Esc)')}`, onBack));
    overlay.open(panel, {
      onKey(e) {
        if (!isEscape(e)) return false;
        onBack();
        return true;
      },
    });
  }

  function showCards({ difficulty, hand, onPick, onBack }) {
    const panel = el('div', 'panel');
    panel.append(el('h2', '', '실험체 카드'));
    panel.append(el('p', 'hint',
      `${CONFIG.difficulty[difficulty].name} · 한 장을 고르면 시작해요. 다시 뽑기는 없어요.${keyHint(` (숫자 키 1~${hand.length})`)}`));
    const row = el('div', 'cards');
    hand.forEach((card, i) => {
      const node = button('', () => onPick(card), 'card lab');
      node.dataset.id = card.id;
      node.append(el('span', 'card-key', String(i + 1)), el('span', 'lab-no', card.no), el('strong', 'card-name', card.name));
      for (const text of card.good) node.append(el('span', 'good', `＋ ${text}`));
      for (const text of card.bad) node.append(el('span', 'bad', `－ ${text}`));
      row.append(node);
    });
    panel.append(row, button(`처음 화면${keyHint(' (Esc)')}`, onBack));
    overlay.open(panel, {
      onKey(e) {
        const digit = /^(?:Digit|Numpad)([1-3])$/.exec(e.code);
        if (digit && hand[digit[1] - 1]) onPick(hand[digit[1] - 1]);
        else if (isEscape(e)) onBack();
        else return false;
        return true;
      },
    });
  }

  // 첫 플레이(또는 설정에서 다시 보기)
  function showGuide({ difficulty, gift, onClose, closeLabel = `시작!${keyHint(' (Enter)')}` }) {
    const panel = el('div', 'panel box wide guide');
    panel.dataset.screen = 'guide';
    panel.append(el('h2', '', '처음이라면 이것만!'));
    const rows = [
      ['🕹️', '움직이기만 하세요. 당근은 가까운 적에게 저절로 날아가요.'],
      ['💨', `대시${keyHint('(Space)')} 중에는 맞지 않아요. 포위와 예고 공격을 대시로 빠져나가요.`],
      ['💎', '젬을 주우면 레벨 업! 셋 중 하나를 골라 강해져요.'],
      ['✦', '반짝이는 선택지는 조합 재료예요. 재료를 갖춘 뒤 엘리트의 상자를 열면 조합 완성!'],
      ['⚠️', `보스 '청소부-01'은 제한 시간(${clockText(CONFIG.boss.timeLimit[difficulty])}) 안에 멈춰야 해요. 붉은 예고는 피하세요.`],
    ];
    const list = el('ul', 'guide-list');
    for (const [icon, text] of rows) {
      const item = el('li');
      item.append(el('span', 'guide-icon', icon), el('span', '', text));
      list.append(item);
    }
    panel.append(list, el('p', 'hint', controlsText()));
    if (gift) panel.append(el('p', 'hint notice', `카드 선물: ${UPGRADE_BY_ID[gift].name}`));
    panel.append(button(closeLabel, onClose));
    overlay.open(panel, {
      onKey(e) {
        if (!isEnter(e) && !isEscape(e)) return false;
        onClose();
        return true;
      },
    });
  }

  function showPause({ card, summary, onResume, onRestart, onSettings, onTitle }) {
    const panel = el('div', 'panel box pause');
    panel.append(el('h2', '', '일시정지'));
    if (card) panel.append(el('p', 'hint', `${card.no} ${card.name}: ${card.good.join(', ')} / ${card.bad.join(', ')}`));
    panel.append(el('p', 'summary', summary));
    const stack = el('div', 'stack');
    stack.append(button(`이어하기${keyHint(' (Esc)')}`, onResume, 'menu-button primary'), button('다시 시작', onRestart, 'menu-button'),
      button('설정', onSettings, 'menu-button'), button('처음 화면', onTitle, 'menu-button'));
    panel.append(stack, el('p', 'hint controls-line', controlsText()));
    overlay.open(panel, {
      onKey(e) {
        if (isEscape(e) || e.code === 'KeyP') onResume();
        return true;
      },
    });
  }

  function showSettings({ settings, onChange, onGuide, onClose }) {
    const panel = el('div', 'panel box settings');
    panel.append(el('h2', '', '설정'));
    const stack = el('div', 'stack');
    const rows = [
      ['damageNumbers', '데미지 숫자'],
      ['sound', '소리'],
      ['shake', '화면 흔들림'],
    ];
    for (const [key, name] of rows) {
      const node = button(`${name}: ${settings[key] ? '켬' : '끔'}`, () => {
        settings[key] = !settings[key];
        onChange();
        node.textContent = `${name}: ${settings[key] ? '켬' : '끔'}`;
        node.classList.toggle('off', !settings[key]);
      }, settings[key] ? 'menu-button' : 'menu-button off');
      node.dataset.setting = key;
      stack.append(node);
    }
    stack.append(button('조작·안내 다시 보기', onGuide, 'menu-button'));
    panel.append(stack, button(`닫기${keyHint(' (Esc)')}`, onClose));
    overlay.open(panel, {
      onKey(e) {
        if (isEscape(e)) onClose();
        return true;
      },
    });
  }

  function showCodex({ found, onBack }) {
    const panel = el('div', 'panel codex');
    panel.append(el('h2', '', `조합 도감 ${found.length}/${EVOLUTIONS.length}`));
    panel.append(el('p', 'hint', '만든 조합만 공개돼요. 재료를 갖추고 엘리트의 상자를 열어 보세요.'));
    const grid = el('div', 'codex-grid');
    for (const e of EVOLUTIONS) {
      const open = found.includes(e.id);
      const item = el('div', open ? 'codex-item found' : 'codex-item');
      item.dataset.id = e.id;
      if (open) {
        const r = recipeOf(e.id);
        const names = [...r.weapons, ...(r.passive ? [r.passive] : [])].map((id) => UPGRADE_BY_ID[id].name);
        item.append(iconCanvas(e.id, images, 'codex-icon'), el('strong', 'codex-name', e.name),
          el('span', 'codex-recipe', names.join(' + ')), el('span', 'codex-desc', e.desc));
      } else {
        item.append(el('span', 'codex-mystery', '?'), el('strong', 'codex-name', '???'), el('span', 'codex-desc', e.hint));
      }
      grid.append(item);
    }
    panel.append(grid, button(`뒤로${keyHint(' (Esc)')}`, onBack));
    overlay.open(panel, {
      onKey(e) {
        if (!isEscape(e)) return false;
        onBack();
        return true;
      },
    });
  }

  return { showTitle, showDifficulty, showCards, showGuide, showPause, showSettings, showCodex };
}
