// 부팅, 화면 전환, 게임 루프.
import { CONFIG } from './config.js';
import { loadAssets } from './engine/assets.js';
import { createInput } from './engine/input.js';
import { createCamera } from './engine/camera.js';
import { createStore, discover, recordResult } from './engine/save.js';
import { createAudio } from './engine/audio.js';
import { createMusic, musicFor } from './engine/music.js';
import { createWorld, updateWorld, applyChoice, showBanner } from './game/world.js';
import { generateChoices } from './game/leveling.js';
import { drawPlayer } from './game/player.js';
import { drawEnemy, drawEnemyShots } from './game/enemies.js';
import { drawEliteWarnings } from './game/elites.js';
import { autoPickExcess, drawBoss, drawBossGround } from './game/boss.js';
import { drawPickups } from './game/pickups.js';
import { drawWeaponsUnder, drawWeaponsOver } from './game/weapons.js';
import { drawEffects, drawDamageNumbers } from './game/effects.js';
import { createFloor } from './game/floor.js';
import { buildSummary } from './game/summary.js';
import { CARD_BY_ID, drawCards } from './data/cards.js';
import { UPGRADE_BY_ID } from './data/upgrades.js';
import { drawHud, formatTime, setHudLayout } from './ui/hud.js';
import { createTouchControls } from './ui/touch.js';
import { createOverlay } from './ui/overlay.js';
import { createScreens } from './ui/screens.js';
import { createMenus } from './ui/menus.js';
import { isDebug, createDebugPanel } from './ui/debug.js';

const { width: W, height: H, maxPixelRatio, stepSeconds } = CONFIG.screen;
const stage = document.getElementById('stage');
const canvas = document.getElementById('game');
const root = document.getElementById('ui');
const pauseButton = document.getElementById('pause');
const ctx = canvas.getContext('2d');

document.documentElement.style.setProperty('--min-font', `${CONFIG.ui.minFontPx}px`);

// 터치 화면이면 HUD 배치를 바꾼다.
function updateHudLayout(fit) {
  const touch = document.body.classList.contains('touch');
  const pause = touch ? Math.max(56, CONFIG.touch.pausePx / fit) : 56;
  setHudLayout({ touch, pauseWidth: pause });
}

// 화면 비율(16:9)을 유지하면서 창에 꽉 차게 확대한다.
function resize() {
  const fit = Math.min(window.innerWidth / W, window.innerHeight / H);
  const ratio = Math.min(window.devicePixelRatio || 1, maxPixelRatio);
  stage.style.width = `${Math.floor(W * fit)}px`;
  stage.style.height = `${Math.floor(H * fit)}px`;
  stage.style.setProperty('--fit', fit);
  document.documentElement.style.setProperty('--fit', fit);
  canvas.width = Math.round(W * fit * ratio);
  canvas.height = Math.round(H * fit * ratio);
  updateHudLayout(fit);
}

async function start() {
  resize();
  window.addEventListener('resize', resize);

  const images = await loadAssets();
  const overlay = createOverlay(root); // 키 입력 순서 때문에 가장 먼저 만든다.
  const input = createInput();
  const camera = createCamera(W, H);
  const floor = createFloor(images.tile_floor);
  const screens = createScreens(overlay, images);
  const menus = createMenus(overlay, images);
  // 디버그 모드의 기록·해금은 따로 저장해서 진짜 기록을 더럽히지 않는다.
  const store = createStore({ suffix: isDebug ? '.debug' : '' });
  const save = store.data;

  // 소리: 첫 터치·클릭·키 입력 때 켠다.
  // 터치는 손가락을 '뗄 때'부터 브라우저가 소리를 허용하므로 pointerup·touchend·click도 듣는다.
  const audio = createAudio();
  const music = createMusic(audio);
  audio.setEnabled(save.settings.sound);
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
    window.addEventListener(type, audio.unlock, { capture: true, passive: true });
  }
  // 화면의 버튼을 누를 때 나는 소리
  stage.addEventListener('click', (e) => {
    if (e.target.closest('button') && !e.target.closest('#debug')) audio.play('pick');
  }, true);

  // 게임에서 알린 사건을 소리로 바꾼다.
  function playEvents() {
    if (!world) return;
    for (const name of world.events) audio.play(name);
    world.events.length = 0;
  }

  let world = null;
  let mode = 'title'; // title | cards | playing | paused | levelup | over  (playing이 아니면 게임 시간이 멈춘다)
  let newCombos = []; // 이번 판에 도감에 새로 올라간 조합
  const debug = isDebug ? createDebugPanel(stage, () => world) : null;

  // 터치 조작: 터치 화면이면 처음부터, 아니면 첫 터치 때 켠다.
  const touch = createTouchControls({ stage, input });
  const applyTouchMode = () => {
    document.body.classList.toggle('touch', touch.enabled);
    resize();
    touch.setActive(mode === 'playing');
  };
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || !touch.enable()) return;
    applyTouchMode();
    if (mode === 'title') openTitle(); // 안내 글씨를 터치용으로 바꾼다.
  }, true);

  const normalOpen = () => save.unlocks.normal || isDebug;
  const setMode = (next) => {
    mode = next;
    pauseButton.hidden = next !== 'playing';
    touch.setActive(next === 'playing');
  };

  // ── 처음 화면 ──
  function openTitle() {
    setMode('title');
    world = null;
    if (!normalOpen()) save.difficulty = 'easy';
    menus.showTitle({
      save,
      onStart: () => openCards(save.difficulty),
      onDifficulty: openDifficulty,
      onCodex: () => menus.showCodex({ found: save.unlocks.codex, onBack: openTitle }),
      onSettings: () => openSettings(openTitle),
    });
  }

  function openDifficulty() {
    menus.showDifficulty({
      current: save.difficulty,
      normalOpen: normalOpen(),
      records: save.records,
      onPick(id) {
        save.difficulty = id;
        store.persist();
        openTitle();
      },
      onBack: openTitle,
    });
  }

  function openSettings(back) {
    menus.showSettings({
      settings: save.settings,
      onChange() {
        store.persist();
        audio.setEnabled(save.settings.sound);
        if (world) world.showDamage = save.settings.damageNumbers;
      },
      onGuide: () => menus.showGuide({
        difficulty: world?.difficulty ?? save.difficulty,
        closeLabel: '돌아가기 (Enter)',
        onClose: () => openSettings(back),
      }),
      onClose: back,
    });
  }

  // ── 실험체 카드 → 판 시작 ──
  function openCards(difficulty) {
    setMode('cards');
    world = null;
    save.difficulty = difficulty;
    // 아직 고르지 않은 3장은 남겨 둔다(처음 화면에 다녀와도 다시 뽑히지 않게).
    let hand = (save.cardHand ?? []).map((id) => CARD_BY_ID[id]).filter(Boolean);
    if (hand.length < 3) {
      hand = drawCards();
      save.cardHand = hand.map((c) => c.id);
    }
    store.persist();
    menus.showCards({ difficulty, hand, onPick: (card) => startRun(difficulty, card), onBack: openTitle });
  }

  function startRun(difficulty, card) {
    save.cardHand = null;
    store.persist();
    overlay.close();
    world = createWorld({ difficulty, card });
    world.showDamage = save.settings.damageNumbers;
    world.invincible = debug?.state.invincible ?? false;
    newCombos = [];
    const begin = () => {
      overlay.close();
      input.consumeDash();
      setMode('playing');
      if (world.startGift) showBanner(world, `카드 선물: ${UPGRADE_BY_ID[world.startGift].name}`, '#ffe066', 2.5);
    };
    if (save.seenGuide) {
      begin();
      return;
    }
    setMode('paused');
    menus.showGuide({
      difficulty,
      gift: world.startGift,
      onClose() {
        save.seenGuide = true;
        store.persist();
        begin();
      },
    });
  }

  // ── 일시정지 ──
  function openPause() {
    setMode('paused');
    menus.showPause({
      card: world.card,
      summary: buildSummary(world),
      onResume: resume,
      onRestart: () => openCards(world.difficulty),
      onSettings: () => openSettings(openPause),
      onTitle: openTitle,
    });
  }

  function resume() {
    if (portrait.matches && touch.enabled) return; // 세로 상태에서는 이어하지 않는다.
    overlay.close();
    input.consumeDash();
    setMode('playing');
  }

  // ── 레벨업·결과 ──
  function openLevelUp() {
    setMode('levelup');
    const level = world.pendingLevels.shift();
    if (world.screensLeft !== null) world.screensLeft -= 1;
    screens.showLevelUp({
      build: world.build,
      level,
      choices: generateChoices(world.build, level, world.rng),
      rng: world.rng,
      evolved: world.evolved,
      notice: world.notice,
      onPick(id) {
        applyChoice(world, id);
        audio.play('pick');
        input.consumeDash(); // 선택 중에 누른 Space는 무시
        setMode('playing');
      },
    });
  }

  function openResult() {
    setMode('over');
    const { difficulty, result, kills, time, boss } = world;
    const news = recordResult(save, { difficulty, result, kills, time });
    playEvents();
    audio.play(result === 'win' ? 'win' : 'lose');
    store.persist();
    screens.showResult({
      result,
      difficulty,
      time,
      kills,
      level: world.level,
      bossLeft: boss ? Math.ceil((100 * boss.hp) / boss.maxHp) : null,
      summary: buildSummary(world),
      codexCount: save.unlocks.codex.length,
      newCombos,
      news,
      record: save.records[difficulty],
      onStart: openCards,
      onTitle: openTitle,
    });
  }

  // 새로 만든 조합은 바로 저장하고, 첫 상자가 나오면 한 번 알려 준다.
  function trackProgress() {
    for (const id of world.evolved) {
      if (discover(save, id)) {
        newCombos.push(id);
        store.persist();
      }
    }
    // WARNING·보스전의 알림을 덮지 않도록 평소 전투 중에만 알려 준다.
    if (!save.seenChestTip && world.phase === 'waves' && world.pickups.chests.length) {
      save.seenChestTip = true;
      store.persist();
      showBanner(world, '상자를 주워 보세요! 조합이 완성될 수 있어요', '#ffe066', 3);
    }
  }

  function checkScreens() {
    if (mode !== 'playing') return;
    trackProgress();
    if (world.over) {
      openResult();
      return;
    }
    autoPickExcess(world); // 보스 직전 선택 횟수를 넘긴 레벨업
    if (world.pendingLevels.length) openLevelUp();
  }

  window.addEventListener('keydown', (e) => {
    if (mode === 'playing' && !e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) openPause();
  });
  pauseButton.addEventListener('click', () => {
    pauseButton.blur();
    if (mode === 'playing') openPause();
  });
  // 탭이 가려지면 자동으로 일시정지
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && mode === 'playing') openPause();
    audio.setHidden(document.hidden);
  });

  function render() {
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.imageSmoothingEnabled = false; // 도트가 번지지 않게
    if (!world) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      return;
    }

    const { player } = world;
    camera.follow(player.x, player.y);
    if (world.shake && save.settings.shake) {
      const s = world.shake.strength * (world.shake.left / world.shake.time);
      camera.left += Math.round((Math.random() - 0.5) * 2 * s);
      camera.top += Math.round((Math.random() - 0.5) * 2 * s);
    }
    ctx.save();
    ctx.translate(-camera.left, -camera.top);
    floor.draw(ctx, camera);
    drawWeaponsUnder(ctx, world, images);
    drawEliteWarnings(ctx, world.enemies.active);
    drawBossGround(ctx, world);
    drawPickups(ctx, world.pickups, images, camera, world.time);

    // 적끼리는 아래에 있는 것이 앞에 보이게. 24호는 무리 속에서도 보이도록 항상 맨 앞에 그린다.
    const visible = world.enemies.active.filter(
      (e) => !e.def.boss && e.x > camera.left - 80 && e.x < camera.left + W + 80 && e.y > camera.top - 80 && e.y < camera.top + H + 80);
    visible.sort((a, b) => a.y - b.y);
    if (world.boss) drawBoss(ctx, world.boss, images, world.time);
    for (const e of visible) drawEnemy(ctx, e, images);
    drawPlayer(ctx, player, images, world.stats.awakenedLook);

    drawWeaponsOver(ctx, world, images);
    drawEnemyShots(ctx, world.enemyShots.active);
    drawEffects(ctx, world.effects);
    drawDamageNumbers(ctx, world.numbers);
    ctx.restore();

    drawHud(ctx, world, images);
  }

  // 고정 간격으로 계산해서 컴퓨터 속도와 상관없이 같은 속도로 움직인다.
  let last = performance.now();
  let pending = 0;
  function frame(now) {
    const speed = debug?.state.speed ?? 1;
    const slow = world?.slowmo > 0 ? CONFIG.boss.slowmoRate : 1;
    pending += Math.min((now - last) / 1000, 0.1) * speed * slow; // 오래 멈췄다 돌아와도 몰아서 계산하지 않게
    last = now;
    checkScreens();
    if (mode !== 'playing') pending = 0;
    while (mode === 'playing' && pending >= stepSeconds) {
      updateWorld(world, input, stepSeconds);
      pending -= stepSeconds;
      checkScreens();
    }
    playEvents();
    if (world) touch.update(world.player, world.stats.dashCharges);
    // 지금 상황에 맞는 곡을 고른다. 일시정지·선택 중에는 작게.
    music.set(musicFor(world ? mode : 'title', world?.phase), mode === 'paused' || mode === 'levelup');
    render();
    debug?.frame(now);
    requestAnimationFrame(frame);
  }

  if (isDebug) {
    // 점검용: 현재 상태 보기와 바로 시작하기
    window.__game = {
      get world() { return world; },
      get mode() { return mode; },
      get save() { return save; },
      audio,
      music,
      format: formatTime,
      start(difficulty = 'easy', cardId = null) {
        save.seenGuide = true;
        startRun(difficulty, cardId ? CARD_BY_ID[cardId] : null);
      },
    };
  }

  // 휴대폰을 세로로 들면 안내를 띄우고 게임을 멈춘다.
  const portrait = window.matchMedia('(orientation: portrait)');
  portrait.addEventListener('change', () => {
    resize();
    if (portrait.matches && touch.enabled && mode === 'playing') openPause();
  });
  window.visualViewport?.addEventListener('resize', resize);

  applyTouchMode();
  openTitle();
  requestAnimationFrame(frame);
}

start().catch((err) => {
  console.error(err);
  const box = document.getElementById('error');
  box.hidden = false;
  box.textContent = err.message;
});
