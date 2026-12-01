// 게임 중에 뜨는 화면: 레벨업 선택, 결과.
import { CONFIG } from '../config.js';
import { UPGRADE_BY_ID, KIND_NAMES, EVOLUTIONS } from '../data/upgrades.js';
import { levelOf, canBan, banChoice, rerollChoices } from '../game/leveling.js';
import { comboPartners } from '../game/combos.js';
import { tagCounts, tierOf, describeTier, describeActive, synergyBonus } from '../game/synergy.js';
import { clockText } from '../game/boss.js';
import { el, button, keyHint, isTouchUi } from './overlay.js';
import { drawIcon } from './icons.js';
import { formatTime } from './hud.js';

const L = CONFIG.leveling;

export function iconCanvas(id, images, className) {
  const canvas = el('canvas', className);
  canvas.width = 64;
  canvas.height = 64;
  drawIcon(canvas, id, images);
  return canvas;
}

export function createScreens(overlay, images) {
  // 조합한 무기는 칸에 조합 이름을 보여 준다.
  function slotName(build, id, evolved) {
    const done = EVOLUTIONS.find((e) => evolved.includes(e.id)
      && (e.id === id || CONFIG.evolutions[e.id].weapon === id));
    return done ? `★ ${done.name}` : `${UPGRADE_BY_ID[id].name} ${levelOf(build, id)}`;
  }

  // 이 선택지를 새로 얻으면 켜지는 시너지
  function newSynergies(build, up) {
    if (up.kind === 'bonus' || levelOf(build, up.id) > 0) return [];
    const counts = tagCounts(build);
    return up.tags
      .map((tag) => ({ tag, tier: tierOf(tag, counts[tag] + 1), before: tierOf(tag, counts[tag]) }))
      .filter((s) => s.tier > s.before);
  }

  function slotRow(build, label, ids, size, evolved) {
    const row = el('div', 'slot-row');
    row.append(el('span', 'slot-label', `${label} ${ids.length}/${size}`));
    for (let i = 0; i < size; i++) {
      const id = ids[i];
      row.append(el('span', id ? 'slot filled' : 'slot', id ? slotName(build, id, evolved) : '빈 칸'));
    }
    return row;
  }

  // onPick(id)를 부르면 화면이 닫힌다. notice: 보스 직전처럼 함께 알려 줄 말
  function showLevelUp({ build, level, choices, rng, evolved = [], notice = null, onPick }) {
    let current = choices;
    let banMode = false;
    const openedAt = performance.now();
    const delay = isTouchUi() ? CONFIG.touch.inputDelay : L.inputDelay;
    const locked = () => performance.now() - openedAt < delay * 1000;

    function pick(index) {
      const id = current[index];
      if (id === undefined || locked()) return;
      if (banMode) {
        if (!canBan(build, id, level)) return;
        current = banChoice(build, current, index, level, rng);
        banMode = false;
        render();
        return;
      }
      overlay.close();
      onPick(id);
    }

    function reroll() {
      if (locked() || build.rerolls <= 0) return;
      current = rerollChoices(build, current, level, rng);
      banMode = false;
      render();
    }

    function toggleBan() {
      if (locked() || (build.bans <= 0 && !banMode)) return;
      banMode = !banMode;
      render();
    }

    function card(id, index) {
      const up = UPGRADE_BY_ID[id];
      const lv = levelOf(build, id);
      const node = button('', () => pick(index), 'card');
      if (banMode) node.classList.add(canBan(build, id, level) ? 'bannable' : 'unbannable');
      node.dataset.id = id;
      node.append(el('span', 'card-key', String(index + 1)), el('span', `card-kind ${up.kind}`, KIND_NAMES[up.kind]),
        iconCanvas(id, images, 'card-icon'), el('strong', 'card-name', up.name));
      if (up.kind !== 'bonus') {
        node.append(el('span', 'card-level', lv === 0 ? `새로 얻기 (최대 ${up.max})` : `${lv} → ${lv + 1} / ${up.max}단계`));
      }
      node.append(el('span', 'card-desc', up.describe(lv + 1)));
      // 가진 재료와 조합으로 이어지면 반짝인다. 어떤 조합이 되는지는 알려 주지 않는다(도감의 재미).
      const partners = up.kind === 'bonus' ? [] : comboPartners(build, id);
      if (partners.length) {
        node.classList.add('combo');
        node.append(el('span', 'card-spark', '✦'),
          el('span', 'card-evo', `✦ 조합 짝: ${partners.map((p) => UPGRADE_BY_ID[p].name).join(', ')}`));
      }
      for (const s of newSynergies(build, up)) {
        node.append(el('span', 'card-synergy', `▲ ${s.tag} 시너지: ${describeTier(s.tag, s.tier)}`));
      }
      const tags = el('span', 'card-tags');
      const counts = tagCounts(build);
      for (const tag of up.tags) tags.append(el('span', 'tag', counts[tag] ? `${tag} ${counts[tag]}` : tag));
      node.append(tags);
      return node;
    }

    function render() {
      const panel = el('div', 'panel levelup');
      panel.append(el('h2', '', `레벨 업!  Lv ${level}`));
      panel.append(el('p', notice && !banMode ? 'hint notice' : 'hint', banMode
        ? '이번 판에서 제외할 선택지를 누르세요.'
        : notice ?? `하나를 고르세요${keyHint(`  (숫자 키 1~${current.length})`)}`));
      const cards = el('div', 'cards');
      current.forEach((id, i) => cards.append(card(id, i)));
      panel.append(cards);

      const actions = el('div', 'actions');
      const rerollButton = button(`다시 뽑기${keyHint(' (R)')} · ${build.rerolls}회`, reroll);
      rerollButton.disabled = build.rerolls <= 0;
      const banButton = button(banMode ? `제외 취소${keyHint(' (X)')}` : `제외${keyHint(' (X)')} · ${build.bans}회`, toggleBan,
        banMode ? 'action active' : 'action');
      banButton.disabled = build.bans <= 0 && !banMode;
      actions.append(rerollButton, banButton);
      panel.append(actions);

      const slots = el('div', 'slots');
      slots.append(
        slotRow(build, '서브 무기', build.subs, L.subSlots, evolved),
        slotRow(build, '패시브', build.passives, L.passiveSlots, evolved),
      );
      const { active } = synergyBonus(build);
      slots.append(el('div', 'synergy-list', active.length
        ? `시너지: ${active.map((s) => `${s.tag}${s.tier === 2 ? '★' : ''}(${describeActive(s.tag, s.tier)})`).join(' · ')}`
        : '시너지 없음 (같은 태그 2종류부터)'));
      panel.append(slots);
      overlay.open(panel, {
        onKey(e) {
          const digit = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
          if (digit) pick(Number(digit[1]) - 1);
          else if (e.code === 'KeyR') reroll();
          else if (e.code === 'KeyX') toggleBan();
          return true; // 선택 중에는 다른 키가 게임에 닿지 않게
        },
      });
    }

    render();
  }

  // result: 'win' | 'dead' | 'timeout'
  function showResult({
    result, difficulty, time, kills, level, bossLeft, summary, codexCount, newCombos, news, record, onStart, onTitle,
  }) {
    const title = { win: '승리!', dead: '쓰러졌어요', timeout: '시간 초과' }[result];
    const panel = el('div', 'panel box result');
    panel.append(el('h2', '', `${title}  ·  ${CONFIG.difficulty[difficulty].name}`));
    if (result === 'timeout') {
      panel.append(el('p', 'hint',
        `제한 시간 ${clockText(CONFIG.boss.timeLimit[difficulty])}이 끝났어요. 보스 남은 체력 ${bossLeft}%`));
    } else if (result === 'dead' && bossLeft !== null) {
      panel.append(el('p', 'hint', `보스 남은 체력 ${bossLeft}%`));
    }

    const stats = el('div', 'stats');
    const stat = (name, value, isNew, best) => {
      const item = el('div', 'stat');
      item.append(el('span', 'stat-name', name), el('strong', 'stat-value', value));
      if (isNew) item.append(el('span', 'badge', '신기록!'));
      else if (best !== undefined) item.append(el('span', 'stat-best', best));
      stats.append(item);
    };
    stat('처치 수', String(kills), news.kills, record.kills === null ? undefined : `최고 ${record.kills}`);
    stat(result === 'win' ? '클리어 시간' : '생존 시간', formatTime(time), news.clearTime,
      record.clearTime === null ? undefined : `최단 클리어 ${formatTime(record.clearTime)}`);
    stat('도달 레벨', `Lv ${level}`);
    panel.append(stats);

    panel.append(el('p', 'summary', summary));
    const codex = el('p', 'codex-count');
    codex.append(el('span', '', `조합 도감 ${codexCount}/${EVOLUTIONS.length}`));
    if (newCombos.length) {
      codex.append(el('span', 'badge', `새로 발견: ${newCombos.map((id) => EVOLUTIONS.find((e) => e.id === id).name).join(', ')}`));
    }
    panel.append(codex);
    if (news.unlockedNormal) panel.append(el('p', 'unlock', '보통 난이도가 열렸어요!'));

    const actions = el('div', 'actions');
    const go = (fn) => () => {
      overlay.close();
      fn();
    };
    actions.append(button(`다시 도전${keyHint(' (R)')}`, go(() => onStart(difficulty))));
    if (result === 'win' && difficulty === 'easy') actions.append(button('보통 도전', go(() => onStart('normal'))));
    actions.append(button('처음 화면', go(onTitle)));
    panel.append(actions);
    overlay.open(panel, {
      onKey(e) {
        if (e.code !== 'KeyR') return false;
        go(() => onStart(difficulty))();
        return true;
      },
    });
  }

  return { showLevelUp, showResult };
}
