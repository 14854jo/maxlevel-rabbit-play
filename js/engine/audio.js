// 효과음: 파일 없이 Web Audio로 합성한다. 첫 터치·클릭·키 입력 때 소리를 켠다.
import { CONFIG } from '../config.js';

const V = CONFIG.sound;

// ── 소리의 재료 ── (ctx와 출력 노드를 받으므로 오프라인 점검에서도 그대로 쓴다)
export function tone(ctx, out, { at = 0, freq, to = freq, dur, type = 'square', vol = 0.2, attack = 0.004 }) {
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, freq), t);
  if (to !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(out);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

const noiseBuffers = new WeakMap();
function noiseBuffer(ctx) {
  let buffer = noiseBuffers.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 1;
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 16807) % 2147483647;
      data[i] = (seed / 2147483647) * 2 - 1;
    }
    noiseBuffers.set(ctx, buffer);
  }
  return buffer;
}

export function noise(ctx, out, { at = 0, dur, vol = 0.2, from = 4000, to = from, type = 'lowpass' }) {
  const t = ctx.currentTime + at;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(from, t);
  if (to !== from) filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  source.connect(filter).connect(gain).connect(out);
  source.start(t, (at * 7.13) % 0.5);
  source.stop(t + dur + 0.02);
}

// 음 여러 개를 차례로(아르페지오)
const run = (c, o, notes, step, opts) => notes.forEach((freq, i) => tone(c, o, { at: i * step, freq, ...opts }));

// ── 효과음 목록 ── gap: 같은 소리를 다시 낼 수 있는 최소 간격(초). label: 소리 점검 화면의 이름
// p: 음높이 배율(발사음처럼 매번 조금씩 다르게)
export const SOUNDS = {
  shoot: { label: '당근 발사', gap: 0.07, jitter: 0.1, play: (c, o, p) => tone(c, o, { freq: 620 * p, to: 330 * p, dur: 0.07, type: 'square', vol: 0.07 }) },
  boomerang: { label: '부메랑', gap: 0.2, jitter: 0.08, play: (c, o, p) => tone(c, o, { freq: 300 * p, to: 520 * p, dur: 0.14, type: 'triangle', vol: 0.12 }) },
  homing: { label: '유도 당근', gap: 0.2, jitter: 0.06, play: (c, o, p) => tone(c, o, { freq: 240 * p, to: 760 * p, dur: 0.16, type: 'sawtooth', vol: 0.07 }) },
  hit: { label: '적중', gap: 0.06, jitter: 0.15, play: (c, o, p) => noise(c, o, { dur: 0.04, vol: 0.09, from: 2200 * p, type: 'bandpass' }) },
  kill: { label: '적 처치', gap: 0.05, jitter: 0.18, play: (c, o, p) => { tone(c, o, { freq: 230 * p, to: 90 * p, dur: 0.09, type: 'square', vol: 0.09 }); noise(c, o, { dur: 0.07, vol: 0.08, from: 1800, to: 300 }); } },
  eliteKill: { label: '엘리트 처치', gap: 0.2, play: (c, o) => { noise(c, o, { dur: 0.4, vol: 0.25, from: 2600, to: 120 }); run(c, o, [196, 147, 98], 0.08, { dur: 0.16, type: 'square', vol: 0.16 }); } },
  explosion: { label: '폭발', gap: 0.11, jitter: 0.15, play: (c, o, p) => noise(c, o, { dur: 0.22, vol: 0.16, from: 900 * p, to: 80 }) },
  wave: { label: '에너지 파동', gap: 0.3, play: (c, o) => { tone(c, o, { freq: 160, to: 620, dur: 0.28, type: 'sine', vol: 0.2 }); noise(c, o, { dur: 0.25, vol: 0.08, from: 400, to: 3000, type: 'bandpass' }); } },
  zap: { label: '뿔 번개', gap: 0.15, jitter: 0.12, play: (c, o, p) => run(c, o, [1500 * p, 900 * p, 1900 * p, 700 * p], 0.018, { dur: 0.03, type: 'sawtooth', vol: 0.06 }) },
  block: { label: '방패로 막기', gap: 0.1, play: (c, o) => tone(c, o, { freq: 1300, to: 900, dur: 0.08, type: 'triangle', vol: 0.14 }) },
  gem: { label: '젬 획득', gap: 0.045, play: (c, o, p) => tone(c, o, { freq: 880 * p, to: 1320 * p, dur: 0.06, type: 'sine', vol: 0.09 }) },
  heal: { label: '회복 당근', gap: 0.15, play: (c, o) => run(c, o, [523, 659, 784], 0.06, { dur: 0.12, type: 'triangle', vol: 0.18 }) },
  dash: { label: '대시', gap: 0.1, play: (c, o) => noise(c, o, { dur: 0.17, vol: 0.14, from: 600, to: 4200, type: 'bandpass' }) },
  hurt: { label: '24호 피격', gap: 0.25, play: (c, o) => { tone(c, o, { freq: 220, to: 70, dur: 0.2, type: 'sawtooth', vol: 0.2 }); noise(c, o, { dur: 0.1, vol: 0.12, from: 700 }); } },
  guts: { label: '버티기 발동', gap: 0.5, play: (c, o) => run(c, o, [330, 494, 659, 988], 0.07, { dur: 0.22, type: 'square', vol: 0.14 }) },
  levelup: { label: '레벨 업', gap: 0.25, play: (c, o) => run(c, o, [523, 659, 784, 1047], 0.055, { dur: 0.13, type: 'square', vol: 0.13 }) },
  pick: { label: '선택·버튼', gap: 0.05, play: (c, o) => run(c, o, [660, 990], 0.04, { dur: 0.07, type: 'triangle', vol: 0.13 }) },
  awaken: { label: '각성(Lv10·20)', gap: 0.5, play: (c, o) => { run(c, o, [392, 523, 659, 784, 1047, 1319], 0.06, { dur: 0.3, type: 'square', vol: 0.13 }); tone(c, o, { freq: 98, to: 392, dur: 0.55, type: 'sawtooth', vol: 0.12 }); noise(c, o, { at: 0.36, dur: 0.4, vol: 0.1, from: 6000, to: 1500, type: 'highpass' }); } },
  awaken30: { label: '만렙 각성(Lv30)', gap: 0.5, play: (c, o) => { run(c, o, [262, 330, 392, 523, 659, 784, 1047, 1319, 1568], 0.065, { dur: 0.34, type: 'square', vol: 0.13 }); run(c, o, [131, 196, 262], 0.2, { dur: 0.5, type: 'sawtooth', vol: 0.12 }); [523, 659, 784].forEach((freq) => tone(c, o, { at: 0.62, freq, dur: 0.75, type: 'triangle', vol: 0.14 })); noise(c, o, { at: 0.6, dur: 0.7, vol: 0.12, from: 7000, to: 900, type: 'highpass' }); } },
  combo50: { label: '50 콤보', gap: 0.5, play: (c, o) => run(c, o, [784, 988, 1175], 0.07, { dur: 0.16, type: 'square', vol: 0.14 }) },
  combo100: { label: '100 콤보', gap: 0.5, play: (c, o) => run(c, o, [784, 988, 1175, 1568, 1976], 0.065, { dur: 0.2, type: 'square', vol: 0.15 }) },
  chest: { label: '상자 열기', gap: 0.3, play: (c, o) => run(c, o, [659, 880, 1109], 0.08, { dur: 0.18, type: 'triangle', vol: 0.18 }) },
  evolve: { label: '조합 완성', gap: 0.5, play: (c, o) => { run(c, o, [440, 554, 659, 880, 1109, 1319, 1760], 0.07, { dur: 0.28, type: 'square', vol: 0.12 }); noise(c, o, { at: 0.45, dur: 0.5, vol: 0.12, from: 8000, to: 2000, type: 'highpass' }); } },
  alert: { label: '이벤트 알림(엘리트·무리·포위·폭주)', gap: 0.5, play: (c, o) => run(c, o, [440, 330, 440], 0.1, { dur: 0.09, type: 'square', vol: 0.14 }) },
  laserWarn: { label: '레이저 예고', gap: 0.2, play: (c, o) => tone(c, o, { freq: 700, to: 1500, dur: 0.55, type: 'sine', vol: 0.1 }) },
  laser: { label: '레이저 발사', gap: 0.2, play: (c, o) => tone(c, o, { freq: 1800, to: 180, dur: 0.2, type: 'sawtooth', vol: 0.12 }) },
  flameWarn: { label: '화염 예고', gap: 0.3, play: (c, o) => tone(c, o, { freq: 120, to: 300, dur: 0.75, type: 'sawtooth', vol: 0.09 }) },
  flame: { label: '화염 분사', gap: 0.3, play: (c, o) => noise(c, o, { dur: 0.4, vol: 0.2, from: 1200, to: 500, type: 'bandpass' }) },
  warning: { label: 'WARNING 경고음(3초)', gap: 2, play: (c, o) => { for (let i = 0; i < 3; i++) { tone(c, o, { at: i, freq: 440, to: 880, dur: 0.45, type: 'sawtooth', vol: 0.17, attack: 0.05 }); tone(c, o, { at: i + 0.45, freq: 880, to: 440, dur: 0.45, type: 'sawtooth', vol: 0.17, attack: 0.05 }); } } },
  clear: { label: '잡몹 일제 폭발', gap: 0.5, play: (c, o) => { noise(c, o, { dur: 0.7, vol: 0.28, from: 3500, to: 90 }); tone(c, o, { freq: 130, to: 35, dur: 0.6, type: 'sine', vol: 0.3 }); } },
  bossEnter: { label: '보스 입장', gap: 1, play: (c, o) => { tone(c, o, { freq: 55, to: 40, dur: 1.2, type: 'sawtooth', vol: 0.25, attack: 0.2 }); noise(c, o, { at: 1.1, dur: 0.5, vol: 0.3, from: 600, to: 60 }); } },
  puddle: { label: '웅덩이 예고', gap: 0.3, play: (c, o) => run(c, o, [300, 240, 180], 0.08, { dur: 0.14, type: 'sine', vol: 0.18 }) },
  summon: { label: '드론 소환', gap: 0.3, play: (c, o) => run(c, o, [500, 700, 950], 0.06, { dur: 0.08, type: 'square', vol: 0.11 }) },
  dashWarn: { label: '보스 돌진 예고', gap: 0.3, play: (c, o) => [0, 0.2, 0.4, 0.6].forEach((at, i) => tone(c, o, { at, freq: 600 + i * 90, dur: 0.09, type: 'square', vol: 0.15 })) },
  bossDash: { label: '보스 돌진', gap: 0.3, play: (c, o) => noise(c, o, { dur: 0.6, vol: 0.24, from: 200, to: 1600, type: 'bandpass' }) },
  stun: { label: '보스 기절(반격 기회)', gap: 0.5, play: (c, o) => run(c, o, [1319, 1047, 1319, 1047], 0.1, { dur: 0.11, type: 'triangle', vol: 0.14 }) },
  barrage: { label: '탄막', gap: 0.2, play: (c, o) => tone(c, o, { freq: 400, to: 120, dur: 0.18, type: 'square', vol: 0.14 }) },
  phase2: { label: '2페이즈 돌입', gap: 1, play: (c, o) => { tone(c, o, { freq: 90, to: 360, dur: 0.8, type: 'sawtooth', vol: 0.22 }); noise(c, o, { dur: 0.8, vol: 0.15, from: 300, to: 3000, type: 'bandpass' }); } },
  bossDeath: { label: '보스 처치', gap: 1, play: (c, o) => { for (let i = 0; i < 6; i++) noise(c, o, { at: i * 0.18, dur: 0.35, vol: 0.26, from: 2400 - i * 280, to: 70 }); tone(c, o, { freq: 300, to: 30, dur: 1.3, type: 'sawtooth', vol: 0.2 }); } },
  win: { label: '승리', gap: 1, play: (c, o) => { run(c, o, [523, 523, 523, 659, 784, 659, 784, 1047], 0.13, { dur: 0.2, type: 'square', vol: 0.14 }); run(c, o, [262, 330, 392, 523], 0.26, { dur: 0.4, type: 'triangle', vol: 0.18 }); } },
  lose: { label: '패배', gap: 1, play: (c, o) => run(c, o, [392, 349, 294, 196], 0.22, { dur: 0.4, type: 'triangle', vol: 0.2 }) },
};

// 같은 소리가 너무 겹치지 않게 간격을 지키며 재생한다.
export function createAudio({ AudioContextClass = globalThis.AudioContext ?? globalThis.webkitAudioContext } = {}) {
  let ctx = null;
  let master = null;
  let sfx = null;
  let enabled = true;
  const lastAt = new Map();
  let gemStreak = 0;
  let gemAt = 0;
  const listeners = [];
  const counts = {};

  const level = () => (enabled ? V.master : 0);

  // 브라우저는 사용자의 첫 입력 전에는 소리를 허용하지 않는다.
  function unlock() {
    if (!AudioContextClass) return;
    try {
      if (!ctx) {
        ctx = new AudioContextClass();
        // 여러 소리가 겹쳐도 찢어지지 않게 마지막에 눌러 준다.
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -10;
        limiter.ratio.value = 12;
        master = ctx.createGain();
        master.gain.value = level();
        sfx = ctx.createGain();
        sfx.gain.value = V.sfx;
        sfx.connect(master);
        master.connect(limiter).connect(ctx.destination);
        for (const fn of listeners) fn(ctx, master);
      }
      if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
    } catch {
      ctx = null; // 소리를 못 켜도 게임은 계속된다.
    }
  }

  return {
    unlock,
    onReady(fn) {
      listeners.push(fn);
      if (ctx) fn(ctx, master);
    },
    get context() { return ctx; },
    get counts() { return counts; },
    setEnabled(value) {
      enabled = value;
      if (ctx) master.gain.setTargetAtTime(level(), ctx.currentTime, 0.03);
    },
    // 탭이 가려지면 소리도 멈춘다.
    setHidden(hidden) {
      if (!ctx) return;
      if (hidden) ctx.suspend();
      else ctx.resume();
    },
    play(name) {
      const sound = SOUNDS[name];
      if (!sound || !ctx || !enabled || ctx.state !== 'running') return false;
      const now = ctx.currentTime;
      if (now - (lastAt.get(name) ?? -99) < sound.gap) return false;
      lastAt.set(name, now);
      let pitch = 1 + (Math.random() * 2 - 1) * (sound.jitter ?? 0);
      if (name === 'gem') {
        // 젬을 연달아 주우면 음이 조금씩 올라간다.
        gemStreak = now - gemAt < 0.35 ? Math.min(gemStreak + 1, 14) : 0;
        gemAt = now;
        pitch = 2 ** (gemStreak / 18);
      }
      sound.play(ctx, sfx, pitch);
      counts[name] = (counts[name] ?? 0) + 1;
      return true;
    },
  };
}
