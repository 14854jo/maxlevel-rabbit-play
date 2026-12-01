// 배경음악: 코드로 만든 칩튠 2곡. 일반 곡(밝고 경쾌)과 보스 곡(빠르고 긴박)을 서로 페이드로 바꾼다.
import { CONFIG } from '../config.js';
import { tone, noise } from './audio.js';

const V = CONFIG.sound;

// 음이름 → 주파수. 'C4' = 가온 도, '-' = 쉼
const SEMI = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
export function noteFreq(name) {
  const m = /^([A-G]#?)(\d)$/.exec(name);
  return m ? 440 * 2 ** ((SEMI[m[1]] + (Number(m[2]) + 1) * 12 - 69) / 12) : null;
}

const bar = (text) => text.trim().split(/\s+/);

// 한 마디 = 8칸(8분음표). 두 곡 모두 직접 만든 가락이다.
export const SONGS = {
  field: {
    label: '일반 곡 (밝고 경쾌)',
    bpm: 132,
    lead: [
      bar('E5 -  G5 -  C6 B5 G5 -'), bar('A5 -  F5 A5 G5 -  E5 -'),
      bar('D5 E5 F5 -  A5 -  G5 F5'), bar('G5 -  D5 -  B4 D5 G5 -'),
      bar('E5 G5 C6 -  D6 C6 B5 G5'), bar('A5 C6 A5 F5 G5 -  C5 -'),
      bar('F5 -  E5 D5 E5 -  C5 E5'), bar('D5 -  G5 -  C5 -  -  - '),
    ],
    bass: [
      bar('C3 G3 C3 G3 C3 G3 C3 G3'), bar('F3 C4 F3 C4 C3 G3 C3 G3'),
      bar('D3 A3 D3 A3 D3 A3 D3 A3'), bar('G2 D3 G2 D3 G2 D3 G2 B2'),
      bar('C3 G3 C3 G3 E3 B3 E3 B3'), bar('F3 C4 F3 C4 C3 G3 C3 G3'),
      bar('D3 A3 D3 A3 A2 E3 A2 E3'), bar('G2 D3 G2 D3 C3 G3 C3 - '),
    ],
    leadType: 'square',
    kick: [0, 4],
    snare: [2, 6],
    hat: [1, 3, 5, 7],
  },
  boss: {
    label: '보스 곡 (빠르고 긴박)',
    bpm: 168,
    lead: [
      bar('A4 -  A4 C5 B4 -  G#4 - '), bar('A4 C5 E5 -  F5 E5 C5 - '),
      bar('D5 -  D5 F5 E5 -  C5 - '), bar('B4 D5 G#5 -  F5 E5 D5 B4'),
      bar('A5 -  E5 A5 G#5 -  E5 - '), bar('F5 E5 D5 C5 B4 C5 D5 B4'),
      bar('C5 E5 A5 E5 D5 F5 A#5 F5'), bar('E5 -  G#5 -  B5 G#5 E5 G#4'),
    ],
    bass: [
      bar('A2 A2 A3 A2 A2 A3 A2 G#2'), bar('A2 A2 A3 A2 F2 F2 F3 F2'),
      bar('D2 D2 D3 D2 D2 D3 A2 D2'), bar('E2 E2 E3 E2 E2 E3 G#2 B2'),
      bar('A2 A2 A3 A2 A2 A3 A2 G#2'), bar('F2 F2 F3 F2 G2 G2 G3 G2'),
      bar('A2 A2 A3 A2 A#2 A#2 A#3 A#2'), bar('E2 E3 E2 E3 E2 E3 G#2 B2'),
    ],
    leadType: 'sawtooth',
    kick: [0, 2, 4, 6],
    snare: [2, 6],
    hat: [0, 1, 2, 3, 4, 5, 6, 7],
  },
};

export const stepSecondsOf = (song) => 60 / song.bpm / 2;
export const stepsOf = (song) => song.lead.length * 8;

// step번째 칸(8분음표)을 at초 뒤에 예약한다.
export function scheduleStep(ctx, out, song, step, at) {
  const length = stepSecondsOf(song);
  const i = step % stepsOf(song);
  const barIndex = Math.floor(i / 8);
  const beat = i % 8;
  const lead = noteFreq(song.lead[barIndex][beat]);
  if (lead) {
    tone(ctx, out, {
      at, freq: lead, dur: length * (song.lead[barIndex][beat + 1] === '-' ? 1.7 : 0.92),
      type: song.leadType, vol: song.leadType === 'sawtooth' ? 0.1 : 0.11,
    });
  }
  const bass = noteFreq(song.bass[barIndex][beat]);
  if (bass) tone(ctx, out, { at, freq: bass, dur: length * 0.88, type: 'triangle', vol: 0.3 });
  if (song.kick.includes(beat)) tone(ctx, out, { at, freq: 150, to: 45, dur: 0.11, type: 'sine', vol: 0.34 });
  if (song.snare.includes(beat)) noise(ctx, out, { at, dur: 0.1, vol: 0.13, from: 1800, type: 'highpass' });
  if (song.hat.includes(beat)) noise(ctx, out, { at, dur: 0.03, vol: 0.06, from: 7000, type: 'highpass' });
}

// 지금 화면과 게임 단계에 어떤 곡이 나와야 하는지. null이면 음악을 끈다.
export function musicFor(mode, phase) {
  if (mode === 'title' || mode === 'cards') return 'field';
  if (mode === 'over') return null;
  if (phase === 'boss') return 'boss';
  if (phase === 'warning' || phase === 'absorb' || phase === 'victory') return null; // 경고 때 음악이 사라진다.
  return 'field';
}

export function createMusic(audio) {
  let ctx = null;
  let bus = null;
  let wanted = null;
  let duck = 1;
  let current = null; // { name, gain, step, nextAt }
  let timer = null;

  function fadeTo(param, value, seconds) {
    const now = ctx.currentTime;
    param.cancelScheduledValues(now);
    param.setValueAtTime(param.value, now);
    param.linearRampToValueAtTime(value, now + seconds);
  }

  function switchSong() {
    if (!ctx || (current?.name ?? null) === wanted) return;
    if (current) {
      const old = current;
      fadeTo(old.gain.gain, 0, V.fadeOut);
      setTimeout(() => old.gain.disconnect(), (V.fadeOut + 0.4) * 1000);
      current = null;
    }
    if (!wanted) return;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(bus);
    fadeTo(gain.gain, 1, V.fadeIn);
    current = { name: wanted, gain, step: 0, nextAt: ctx.currentTime + 0.05 };
  }

  // 조금 앞의 음을 미리 예약해야 끊기지 않는다.
  function tick() {
    if (!ctx || !current || ctx.state !== 'running') return;
    const song = SONGS[current.name];
    if (current.nextAt < ctx.currentTime - 0.3) current.nextAt = ctx.currentTime + 0.02; // 멈췄다 돌아온 경우
    while (current.nextAt < ctx.currentTime + 0.18) {
      scheduleStep(ctx, current.gain, song, current.step, Math.max(0, current.nextAt - ctx.currentTime));
      current.step += 1;
      current.nextAt += stepSecondsOf(song);
    }
  }

  audio.onReady((context, master) => {
    ctx = context;
    bus = ctx.createGain();
    bus.gain.value = V.music * duck;
    bus.connect(master);
    switchSong();
    timer ??= setInterval(tick, 40);
  });

  return {
    get playing() { return current?.name ?? null; },
    // name: 'field' | 'boss' | null, quiet: 일시정지·선택 중에는 작게
    set(name, quiet = false) {
      const level = quiet ? V.duck : 1;
      if (level !== duck) {
        duck = level;
        if (ctx) fadeTo(bus.gain, V.music * duck, 0.2);
      }
      if (name !== wanted) {
        wanted = name;
        switchSong();
      }
    },
  };
}
