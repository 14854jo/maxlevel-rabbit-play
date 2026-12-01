// 저장(localStorage). 저장이 막힌 환경(개인 정보 보호 모드 등)에서도 게임은 그대로 돌아가야 한다.
const KEY = 'maxlevel-rabbit.save.v1';

export function defaultSave() {
  return {
    version: 1,
    // 해금 항목. 2차 후보(새 무기·카드·맵 해금)도 여기에 더한다.
    unlocks: { normal: false, codex: [] },
    records: {
      easy: { kills: null, clearTime: null },
      normal: { kills: null, clearTime: null },
    },
    settings: { damageNumbers: true, sound: true, shake: true },
    difficulty: 'easy',
    seenGuide: false,
    seenChestTip: false,
    cardHand: null,          // 아직 고르지 않은 카드 3장(처음 화면에 다녀와도 다시 뽑히지 않게)
  };
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// 저장된 값 중에서 기본값과 모양이 같은 것만 받아들인다(손상된 저장은 기본값으로).
function merge(base, saved) {
  if (!isObject(saved)) return base;
  for (const [key, value] of Object.entries(base)) {
    const next = saved[key];
    if (next === undefined) continue;
    if (isObject(value)) base[key] = merge(value, next);
    else if (Array.isArray(value)) base[key] = Array.isArray(next) ? next : value;
    else if (value === null || next === null || typeof next === typeof value) base[key] = next;
  }
  return base;
}

function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function createStore({ storage = browserStorage(), suffix = '' } = {}) {
  const key = KEY + suffix;
  let data = defaultSave();
  try {
    data = merge(data, JSON.parse(storage.getItem(key)));
  } catch {
    // 읽지 못하면 기본값
  }
  return {
    data,
    persist() {
      try {
        storage.setItem(key, JSON.stringify(data));
        return true;
      } catch {
        return false;
      }
    },
  };
}

// 처음 만든 조합이면 true
export function discover(data, comboId) {
  if (data.unlocks.codex.includes(comboId)) return false;
  data.unlocks.codex.push(comboId);
  return true;
}

// 한 판의 결과를 기록하고, 새 기록·새 해금을 알려 준다.
export function recordResult(data, { difficulty, result, kills, time }) {
  const record = data.records[difficulty];
  const news = { kills: false, clearTime: false, unlockedNormal: false };
  if (kills > 0 && (record.kills === null || kills > record.kills)) {
    record.kills = kills;
    news.kills = true;
  }
  if (result === 'win') {
    if (record.clearTime === null || time < record.clearTime) {
      record.clearTime = time;
      news.clearTime = true;
    }
    if (difficulty === 'easy' && !data.unlocks.normal) {
      data.unlocks.normal = true;
      news.unlockedNormal = true;
    }
  }
  return news;
}
