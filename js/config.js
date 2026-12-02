// 만렙토끼 밸런스 설정 파일
// 게임 수치는 모두 이 파일에서 바꿉니다. 숫자만 고치고 저장한 뒤 브라우저를 새로고침하세요.
// 단위: 거리 = 화면 픽셀(1280×720 기준), 시간 = 초, 확률 0.03 = 3%

export const CONFIG = {
  // ── 화면 ──
  screen: {
    width: 1280,          // 게임 화면 가로(논리 해상도)
    height: 720,          // 게임 화면 세로(논리 해상도)
    maxPixelRatio: 2,     // 고해상도 화면에서 선명도를 위해 늘리는 최대 배율(낮추면 빨라짐)
    stepSeconds: 1 / 60,  // 게임 계산 간격(1초에 60번)
  },

  // ── 화면 글씨 ──
  // 휴대폰 가로 화면(844×390)에서는 게임 화면이 약 0.54배로 줄어든다. 20px 이면 실제 약 11px.
  // 이보다 작은 글씨는 쓰지 않는다(css/style.css 의 --min-font 와 게임 화면 글씨에 함께 적용).
  ui: { minFontPx: 20 },

  // ── 휴대폰 터치 ── 거리 단위는 zone*만 게임 화면(1280×720) 기준, radius*는 휴대폰의 실제 화면 픽셀
  touch: {
    zoneRight: 440,            // 이 x보다 왼쪽(여백 포함)을 누르면 조이스틱(24호는 가운데 x 614~666)
    zoneTop: 250,              // 이 y보다 아래
    radiusRatio: 0.15,         // 조이스틱 반지름 = 화면 높이 × 이 비율
    radiusMin: 48,
    radiusMax: 70,
    deadZone: 0.14,            // 반지름의 이 비율까지는 움직이지 않음(손 떨림 방지)
    fullSpeedAt: 0.55,         // 반지름의 이 비율 이상 밀면 최고 속도
    minTargetPx: 44,           // 버튼의 최소 크기(휴대폰 실제 픽셀)
    pausePx: 48,               // 일시정지 버튼 크기
    inputDelay: 0.6,           // 레벨업 화면이 뜬 직후 터치를 무시하는 시간(대시를 누르다 잘못 고르지 않게)
  },

  // ── 플레이어(24호) ──
  player: {
    maxHp: 100,               // 최대 체력
    moveSpeed: 190,           // 이동 속도(1초에 움직이는 픽셀). 지시문 160에서 약 19% 올림(플레이 후 결정)
    hitRadius: 14,            // 피격 판정 반지름(그림보다 작게 해서 너그럽게)
    hurtInvulnerable: 0.5,    // 맞은 뒤 무적 시간
    dashDistance: 150,        // 대시로 이동하는 거리(이동속도를 올린 만큼 130 → 150)
    dashDuration: 0.2,        // 대시에 걸리는 시간
    dashCooldown: 2.0,        // 대시를 다시 쓰기까지 걸리는 시간 (대시하는 동안은 무적)
    walkFps: 8,               // 기본 이동속도일 때 걷기 프레임이 바뀌는 속도(1초에 몇 장). 빠르면 더 빨리 넘어간다
    spriteFacing: 'left',     // 그림 원본이 바라보는 방향('left' 또는 'right'). 반대쪽으로 이동할 때 좌우 반전한다
    trailInterval: 0.035,     // 대시 잔상을 남기는 간격
    trailLife: 0.22,          // 대시 잔상이 사라지기까지의 시간
    magnetRadius: 110,        // 경험치 젬을 끌어당기는 기본 거리(적과 속도를 늘린 뒤 첫 레벨업이 늦어져 90 → 110)
  },

  // ── 당근 기본 공격 ──
  carrot: {
    cooldown: 0.9,            // 발사 간격
    damage: 10,               // 피해
    speed: 420,               // 날아가는 속도
    range: 420,               // 사거리
    count: 1,                 // 시작 투사체 수
    spreadDeg: 10,            // 여러 발일 때 당근 사이 각도(부채꼴)
    hitRadius: 8,             // 당근 판정 반지름
    knockback: 6,             // 맞은 적이 밀리는 거리
    spriteTipAngleDeg: 100.9, // 당근 그림의 뾰족한 끝이 향하는 각도(가공 때 측정, 0=오른쪽 90=아래)
  },

  // ── 당근 강화(레벨업 선택지) ──
  carrotUpgrades: {
    projectileMax: 6,          // 투사체 +1 최대 횟수
    pierceMax: 3,              // 관통 +1 최대 횟수
    attackSpeedMax: 5,
    attackSpeedPerLevel: 0.12, // 공격속도 +12%
    sizeMax: 5,
    sizePerLevel: 0.15,        // 크기·피해 +15%
    boomerang: {
      cooldown: 2.0,
      range: 220,              // 날아갔다가 돌아오는 거리
      speed: 420,
      hitRadius: 12,
      // 위에서부터 1~4단계
      levels: [
        { count: 1, damage: 12 },
        { count: 2, damage: 12 },
        { count: 2, damage: 16.8 },
        { count: 3, damage: 16.8 },
      ],
    },
  },

  // ── 각성(레벨 달성 시 자동 적용) ──
  awakening: {
    sizeAt10: 1.4,             // Lv10부터 당근 크기 배율
    twinAt20: 1,               // Lv20부터 투사체 추가 개수(쌍당근). 외형도 B로 바뀜
    sizeAt30: 1.6,             // Lv30부터 당근 크기 배율(Lv10 배율을 대신함)
    explosionRadius: 40,       // Lv30 적중 폭발 반경
    explosionDamageRatio: 0.5, // Lv30 적중 폭발 피해(당근 피해의 비율)
  },

  // ── 서브 무기(각 5단계, 위에서부터 Lv1~Lv5) ──
  subWeapons: {
    // 피해 값은 "움직이지 않는 적 12마리"에 대한 초당 피해가 1단계는 기본 당근의 30~50%,
    // 5단계는 중반 당근의 30~50%가 되도록 맞췄다. (tools/sim.html 에서 확인)
    orbit: {
      hitInterval: 0.4,        // 같은 적을 다시 때리기까지의 간격
      hitRadius: 14,
      levels: [
        { count: 2, radius: 80, period: 3.0, damage: 0.95, knockback: 0 },
        { count: 3, radius: 80, period: 3.0, damage: 0.95, knockback: 0 },
        { count: 3, radius: 80, period: 2.4, damage: 0.95, knockback: 0 },
        { count: 3, radius: 104, period: 2.4, damage: 1.24, knockback: 0 },
        { count: 4, radius: 104, period: 2.4, damage: 1.24, knockback: 14 },
      ],
    },
    bomb: {
      fallTime: 0.55,          // 떨어지는 데 걸리는 시간
      searchRange: 460,        // 이 거리 안에서 적이 가장 몰린 곳을 고른다
      levels: [
        { cooldown: 4.0, count: 1, damage: 5.5, radius: 60 },
        { cooldown: 4.0, count: 1, damage: 6.5, radius: 60 },
        { cooldown: 3.4, count: 1, damage: 6.5, radius: 60 },
        { cooldown: 3.4, count: 2, damage: 6.5, radius: 75 },
        { cooldown: 3.4, count: 2, damage: 7.5, radius: 75 },
      ],
    },
    wave: {
      slowFactor: 0.5,         // 둔화 중 속도 배율
      levels: [
        { cooldown: 6.0, damage: 2.2, radius: 120, push: 120, slow: 0 },
        { cooldown: 6.0, damage: 2.2, radius: 140, push: 120, slow: 0 },
        { cooldown: 6.0, damage: 4.5, radius: 140, push: 120, slow: 0 },
        { cooldown: 5.0, damage: 6, radius: 140, push: 120, slow: 0 },
        { cooldown: 5.0, damage: 8.8, radius: 170, push: 120, slow: 0.5 },
      ],
    },
    mine: {
      armTime: 0.3,            // 설치 후 작동하기까지
      triggerRadius: 12,
      levels: [
        { interval: 1.5, max: 6, damage: 3.2, radius: 45 },
        { interval: 1.5, max: 6, damage: 4.5, radius: 45 },
        { interval: 1.2, max: 8, damage: 5.5, radius: 45 },
        { interval: 1.2, max: 8, damage: 5.5, radius: 60 },
        { interval: 1.2, max: 10, damage: 8, radius: 60 },
      ],
    },
    homing: {
      speed: 360,
      turnRate: 7,             // 방향을 바꾸는 빠르기
      range: 600,
      life: 3,
      hitRadius: 12,
      levels: [
        { cooldown: 3.0, count: 1, damage: 12, pierce: 0 },
        { cooldown: 3.0, count: 1, damage: 13, pierce: 0 },
        { cooldown: 2.5, count: 1, damage: 13, pierce: 0 },
        { cooldown: 2.5, count: 2, damage: 13, pierce: 0 },
        { cooldown: 2.5, count: 2, damage: 14, pierce: 1 },
      ],
    },
    lightning: {
      range: 180,              // 첫 대상까지의 거리
      jumpRange: 120,          // 다음 적으로 옮겨 가는 거리
      levels: [
        { cooldown: 2.5, damage: 3.7, chain: 3 },
        { cooldown: 2.5, damage: 3.9, chain: 4 },
        { cooldown: 2.5, damage: 5, chain: 4 },
        { cooldown: 2.0, damage: 5.5, chain: 4 },
        { cooldown: 2.0, damage: 7, chain: 6 },
      ],
    },
  },

  // ── 패시브(각 5단계, 값은 1단계당) ──
  passives: {
    maxLevel: 5,
    moveSpeed: 0.08,           // 이동속도 +8%
    magnet: 0.25,              // 획득 범위 +25%
    maxHp: 20,                 // 최대 체력 +20(동시에 20 회복)
    dashCooldown: 0.10,        // 대시 대기 시간 -10%
    luckFourthChoice: 0.10,    // 선택지가 4개가 될 확률 +10%
    luckHealDrop: 0.005,       // 회복 당근 드롭 확률 +0.5%
    fertilizer: 0.08,          // 서브 무기 대기 시간 -8%
  },

  // ── 레벨업 규칙 ──
  leveling: {
    maxLevel: 30,              // 만렙
    // 다음 레벨까지 필요한 경험치 = xpBase + xpPerLevel × L + xpQuad × (L − xpQuadFrom)²
    // (L = 현재 레벨, 제곱 항은 L이 xpQuadFrom보다 클 때만). 지시문 시작값은 4 + 2L 이고, 첫 레벨업이
    // 15초 안에 나오도록 기본값만 2로 낮췄다.
    // 뒤로 갈수록 늘어난다. 쉬움에서 보스 직전 젬 흡수 때 Lv30이 되도록 시뮬레이터로 맞췄다.
    xpBase: 2,
    xpPerLevel: 2,
    xpQuad: 1.0,
    xpQuadFrom: 5,
    bossScreens: 4,            // 보스 직전 연속 레벨업에서 선택 화면은 최대 이 횟수(넘으면 자동 선택)
    comboLinkWeight: 6,        // 가진 재료와 이어지는 조합 재료의 등장 가중치(1 = 보통). 조합 완성률을 올리려고 둠
    subSlots: 3,               // 서브 무기 칸
    passiveSlots: 3,           // 패시브 칸
    choices: 3,                // 기본 선택지 수
    tagWeight: 1.5,            // 이미 가진 것과 같은 태그의 등장 가중치
    earlyLevels: [3, 5],       // 이 레벨 구간에서는
    earlyBoost: ['pierce', 'boomerang', 'orbit'], // 이 선택지들이
    earlyWeight: 2,            // 이만큼 더 잘 나온다
    rerolls: { easy: 2, normal: 1 }, // 다시 뽑기 횟수
    bans: { easy: 2, normal: 1 },    // 제외 횟수
    healBonus: 30,             // 선택지가 모자랄 때 '체력 회복' 양
    xpBonus: 10,               // 선택지가 모자랄 때 '경험치 보너스' 양
    inputDelay: 0.35,          // 선택 화면이 뜬 직후 실수로 누르지 않게 막는 시간
  },

  // ── 태그 시너지 ── 같은 태그를 가진 선택지(당근 강화·서브 무기·패시브)를 몇 '종류' 가졌는지 센다.
  // small = 2종류부터, big = 3종류부터(소보너스에 더해진다).
  synergy: {
    smallAt: 2,
    bigAt: 3,
    tags: {
      '회전': { small: { rotationSpeed: 0.20 } },                        // 회전 무기 속도
      '관통': { small: { damage: 0.15 }, big: { pierce: 1 } },           // 모든 피해 / 당근·유도 당근 관통
      '물량': { small: { attackSpeed: 0.10 }, big: { extraCount: 1 } },  // 당근 공격속도 / 서브 무기 투사체·설치물
      // 에너지의 대보너스 쿨 감소(20%)는 소보너스(10%)를 대신한다.
      '에너지': { small: { subCooldown: 0.10 }, big: { subCooldown: 0.20, area: 0.15 } }, // 서브 무기 대기 시간 / 범위
      // 생존·돌진의 피해 증가는 시작안에 없던 보완: 이 태그만 고른 빌드가 화력 부족이었다.
      '생존': { small: { maxHp: 20 }, big: { damageTaken: 0.15, damage: 0.5 } }, // 최대 체력 / 받는 피해 감소·피해
      '돌진': { small: { moveSpeed: 0.10, damage: 0.3 }, big: { dashDamage: 0.30 } }, // 이동속도·피해 / 대시 직후 피해
    },
    dashDamageWindow: 1.0,     // '대시 직후'로 치는 시간
  },

  // ── 적 공통 ──
  enemies: {
    hitboxRatio: 0.6,          // 판정 원 지름 = 그림 높이 × 이 비율
    flashTime: 0.08,           // 맞았을 때 흰색으로 번쩍이는 시간
    maxAlive: 220,             // 동시에 존재하는 최대 적 수
    farDistance: 1300,         // 이보다 멀어진 적은 플레이어 근처로 다시 배치
    spawnMargin: 60,           // 화면 가장자리에서 이만큼 바깥에서 등장
    separation: 0.5,           // 적끼리 겹치지 않게 밀어내는 정도(0 = 겹침 허용)
  },

  // ── 잡몹(쉬움 기준) ── hp 체력, speed 속도, contact 접촉 피해, xp 경험치
  mobs: {
    slime: { sprite: 'mob_slime', height: 44, hp: 30, speed: 55, contact: 6, xp: 3 },
    beetle: { sprite: 'mob_beetle', height: 40, hp: 12, speed: 150, contact: 5, xp: 2, turnRate: 1.6 },
    rat: { sprite: 'mob_rat', height: 44, hp: 18, speed: 108, contact: 5, xp: 2, groupMin: 5, groupMax: 8, facesLeft: true },
    mushroom: {
      sprite: 'mob_mushroom', height: 52, hp: 25, speed: 40, contact: 4, xp: 4,
      sporeInterval: 3, sporeSpeed: 140, sporeDamage: 6, sporeRadius: 7, sporeRange: 520,
    },
  },

  // ── 엘리트 ── 접촉 피해·속도 등 지시문에 없던 값은 여기서 정했다.
  elites: {
    drone: {
      sprite: 'elite_drone', height: 64, elite: true, rank: 1, hp: 150, speed: 85, contact: 8, xp: 30,
      knockbackScale: 0.2,     // 밀려나는 정도(1 = 잡몹과 같음)
      keepDistance: 220,       // 이 거리를 유지하려고 한다
      attackInterval: 3,       // 레이저 주기
      warnTime: 0.6,           // 레이저 예고선 시간
      fireTime: 0.2,           // 레이저가 보이는 시간
      laserDamage: 10,
      laserLength: 620,
      laserWidth: 10,
      attackRange: 520,
    },
    fumigator: {
      sprite: 'elite_fumigator', height: 88, elite: true, rank: 1, hp: 300, speed: 60, contact: 10, xp: 30,
      knockbackScale: 0.1,
      facesLeft: true,         // 원본 노즐이 왼쪽
      nozzleX: 38,             // 노즐 위치(몸 가운데에서 바라보는 쪽으로)
      nozzleY: 16,             // 노즐 위치(몸 가운데에서 아래로)
      maxTiltDeg: 45,          // 화염 방향이 좌우 수평에서 위아래로 기울 수 있는 각도
      startRange: 115,         // 노즐에서 이 거리 안이면 화염 준비
      warnTime: 0.8,           // 화염 예고 시간
      fireTime: 0.4,
      cooldown: 2.0,           // 화염 후 다시 쓰기까지
      coneDeg: 90,
      coneRadius: 140,
      flameDamage: 12,
    },
  },

  // ── 웨이브와 이벤트(시간은 초) ──
  events: {
    eliteFirst: 120,           // 2:00 첫 엘리트(정찰 드론)
    eliteInterval: 90,         // 이후 90초마다
    fumigatorFrom: 300,        // 5:00부터 방제 로봇이 드론과 번갈아 나온다
    sieges: [                  // 포위: 둘레에 링으로 소환, 한 곳만 비움
      { at: 150, countMin: 12, countMax: 16 },
      { at: 360, countMin: 24, countMax: 24 },
    ],
    // 무리: 1분~1분 30초마다 한쪽에서 큰 무리가 몰려온다.
    horde: {
      firstAt: 55,             // 첫 무리 시각
      intervalMin: 60,
      intervalMax: 90,
      countBase: 24,           // 첫 무리 마릿수
      countPerMinute: 6,       // 1분마다 늘어나는 마릿수
      distance: 430,           // 24호에게서 떨어진 거리
      spread: 130,             // 무리가 퍼진 반지름
      types: ['rat', 'beetle', 'rat', 'slime'], // 무리를 이루는 적(순서대로 반복)
      avoidWindow: 12,         // 포위·폭주 앞뒤 이 시간 안에는 무리를 미룬다
    },
    siegeRadius: 300,          // 포위 링 반지름
    siegeGapDeg: 70,           // 비워 두는 틈의 각도
    siegeTypes: ['slime', 'slime', 'rat'], // 링을 이루는 적(순서대로 반복)
    frenzy: { at: 240, duration: 15, spawnMult: 3, xpMult: 2 }, // 4:00 폭주
  },

  // ── 난이도 ── hpMult 체력 배율, hpPerMinute 분당 체력 증가, countMult 적 수 배율, guts 버티기 사용
  difficulty: {
    // 난이도 차이는 적의 체력(hpMult, hpPerMinute)과 수(countMult)로만 맞춘다.
    // 엘리트는 eliteHpMult·eliteHpPerMinute를 따로 쓴다. 잡몹처럼 늘리면 처치를 못 해 상자(조합)가 안 나온다.
    // 보통 엘리트가 쉬움보다 약한 시작 배율인 것은 무리에 가려 잘 맞지 않기 때문(시뮬레이터로 확인).
    easy: { name: '쉬움', hpMult: 1.0, hpPerMinute: 0.55, eliteHpMult: 1.0, eliteHpPerMinute: 0.12, countMult: 1.0, guts: true, earlyGuard: true },
    normal: { name: '보통', hpMult: 1.8, hpPerMinute: 0.7, eliteHpMult: 0.8, eliteHpPerMinute: 0.08, countMult: 1.3, guts: false, earlyGuard: false },
  },

  // ── 적 등장 ── 직접 해 본 뒤 "적이 적어 보인다"고 해서 늘린 값(지시문 시작값은 초당 1.2마리).
  spawn: {
    initialBurst: 14,          // 시작하자마자 나오는 마릿수
    initialDistance: 360,      // 처음 나오는 적과의 거리
    perSecond: 2.2,            // 1초당 마릿수
    // 시간(초)부터 곱하는 배율(누적). 1:30의 1.5배는 지시문, 그 뒤 값은 후반이 한산하지 않게 맞춘 값.
    steps: [{ at: 90, mult: 1.5 }, { at: 180, mult: 1.2 }, { at: 300, mult: 1.2 }],
    // 시간(초)별로 새로 합류하는 적과 비율(weight가 클수록 자주 나옴). 쥐는 한 번에 무리로 나온다.
    mix: [
      { at: 0, type: 'slime', weight: 1 },
      { at: 0, type: 'beetle', weight: 1 },
      { at: 45, type: 'rat', weight: 0.22 },
      { at: 180, type: 'mushroom', weight: 0.35 },
    ],
  },

  // ── 보스 등장 ── (사용자 지시로 지시문의 300/500마리·9분에서 바꾼 값. 먼저 오는 쪽 적용)
  bossTrigger: {
    kills: { easy: 1750, normal: 1400 },
    timeLimit: 450,            // 7분 30초
    warningTime: 3,            // WARNING 경고 시간
  },

  // ── 보스 '청소부-01' ── 체력과 제한 시간은 시뮬레이터로 맞춘 값(지시문 시작값은 쉬움 2500, 보통 4500).
  boss: {
    height: 240,               // 그림 높이
    hp: { easy: 17000, normal: 22000 },
    timeLimit: { easy: 240, normal: 120 }, // 보스를 이 시간 안에 못 잡으면 패배(보스 입장 후부터)
    speed: 55,                 // 추격 속도
    contactDamage: 20,
    contactRatio: 0.75,        // 접촉 판정 = 피격 판정 원 × 이 비율(너그럽게)
    spawnDistance: 300,        // 24호에게서 이만큼 위에서 등장
    enterTime: 1.5,            // 입장 시간
    rest: 3,                   // 패턴 사이 휴식
    castTime: 0.6,             // 웅덩이·소환 동작 시간
    phase2At: 0.5,             // 체력이 이 비율 이하가 되면 2페이즈
    phaseStun: 1,              // 2페이즈 전환 때 멈추는 시간
    phase2Speed: 1.2,          // 2페이즈 속도 배율
    puddle: {                  // A. 폐수 웅덩이
      count: { easy: 3, normal: 4 }, radius: 70, spread: 150,
      warnTime: 1.2, duration: 4, damagePerSecond: 8, tickTime: 0.5,
    },
    summon: { count: { easy: 2, normal: 3 }, maxAlive: 4, hp: 120 }, // B. 드론 소환
    dash: { warnTime: 0.8, speed: 700, distance: 620, stunTime: 2, stunDamageMult: 1.5 }, // C. 돌진
    barrage: { count: 8, repeats: 2, gap: 0.45, speed: 190, damage: 10, radius: 10 },    // 8방향 탄막
    // 난이도별 [1페이즈 패턴, 2페이즈 패턴]. 순서대로 반복한다.
    patterns: {
      easy: [['puddle', 'summon'], ['dash', 'puddle', 'summon']],
      normal: [['puddle', 'dash', 'summon'], ['dash', 'barrage', 'puddle', 'summon']],
    },
    timeAlerts: [60, 30, 10],  // 남은 시간이 이만큼일 때 화면에 알려 준다
    absorbMinTime: 1.2,        // 잡몹 폭발 뒤 젬을 빨아들이는 최소·최대 시간
    absorbMaxTime: 4,
    deathDelay: 1.5,           // 처치 후 결과 화면까지(슬로모션)
    slowmoRate: 0.35,          // 슬로모션 속도
  },

  // ── 드롭 ──
  drops: {
    healChance: 0.03,          // 회복 당근 기본 드롭 확률
    healChanceLowHp: 0.07,     // (쉬움) 체력이 낮을수록 올라가는 최대 확률
    lowHpThreshold: 0.3,       // 체력이 이 비율 이하면 확률이 오르기 시작
    healAmount: 20,            // 회복량
    maxGems: 300,              // 바닥의 젬이 이보다 많으면 가까운 젬에 합친다
    gemSpeed: 520,             // 끌려오는 젬의 최고 속도
    pickupRadius: 18,          // 이 거리까지 오면 획득
  },

  // ── 진화 상자 ──
  chest: {
    pickupRadius: 34,
    bonusXp: 20,               // 진화 조건이 안 맞을 때 받는 경험치
    bonusHeal: 10,             // 진화 조건이 안 맞을 때 회복
    pullIfLaterThan: 60,       // 조건을 처음 채웠을 때 다음 엘리트가 이보다 늦으면
    pullDelay: 20,             // 이 시간 뒤로 앞당긴다
  },

  // ── 조합 8종 ── (적 12마리 상대 초당 피해를 재료의 최대 단계 합과 비교해, 진화는 약 2배,
  //    합체는 약 1.6배, 재료가 3개인 유성우는 약 2배가 되게 맞췄다)
  //    모두 엘리트가 떨어뜨리는 상자를 주워야 완성된다.
  // · 진화(무기 + 패시브): weapon 최대 단계 + passive 1단계 이상
  // · 합체(무기 + 무기): 한쪽 최대 단계 + 다른 쪽 mergeMinLevel 이상. 합쳐지면 서브 무기 칸이 1칸 빈다.
  //   passive 가 적혀 있으면 그 패시브도 1단계 이상 필요.
  mergeMinLevel: 3,
  evolutions: {
    boomerangAura: {
      weapon: 'boomerang', passive: 'moveSpeed',
      count: 2, radius: 110, period: 1.8, damage: 9, hitInterval: 0.3, hitRadius: 26, scale: 2.2,
    },
    dashShockwave: {           // 대시할 때마다 파동. 원래 주기의 파동도 유지
      weapon: 'wave', passive: 'dashCooldown',
      damage: 5.5, radius: 190, push: 120, slow: 0.5,
    },
    shieldCarrot: {
      weapon: 'orbit', passive: 'maxHp',
      healPerBlock: 2, healPerSecondMax: 6, damageMult: 1.8,
    },
    megaBomb: {
      weapon: 'bomb', passive: 'magnet',
      chainCount: 3, chainDelay: 0.16, chainRadiusRatio: 0.75, chainDamageRatio: 0.8,
      xpBonus: 0.5,            // 폭탄으로 처치한 적의 경험치 +50%
    },
    thunderMine: {             // 뇌전 지뢰: 지뢰가 터질 때 번개가 이어진다
      weapons: ['mine', 'lightning'],
      interval: 1.1, max: 10, damage: 9, radius: 65, chain: 5, chainDamage: 9, jumpRange: 140,
    },
    chaserBomb: {              // 추적 대폭탄: 유도 당근이 맞으면 크게 폭발
      weapons: ['homing', 'bomb'],
      cooldown: 2.0, count: 2, damage: 18, blastRadius: 90, blastDamage: 14,
    },
    stormSpin: {               // 폭풍 회전: 돌면서 주기적으로 파동을 낸다
      weapons: ['orbit', 'wave'],
      count: 5, radius: 112, period: 2.0, damage: 1.6, knockback: 12,
      waveInterval: 2.6, waveRadius: 185, waveDamage: 8, wavePush: 110,
    },
    meteorRain: {              // 당근 유성우: 화면 곳곳에 당근이 떨어져 폭발
      weapons: ['homing', 'lightning'], passive: 'luck',
      interval: 1.2, count: 4, damage: 8, radius: 70, fallTime: 0.6,
    },
  },

  // ── 콤보 ── (화면 연출과 효과음은 M5)
  combo: { window: 3, stepKills: 10, bonusPerStep: 0.05, bonusMax: 0.5 },

  // ── 쉬움 초반 보호 ── 제자리에 서 있어도 처음 100마리를 잡기 전에는 쓰러지지 않는다.
  earlyGuard: {
    kills: 100,                // 이 처치 수 전까지 보호
    fadeKills: 50,             // 이후 이만큼 처치하는 동안 서서히 원래 피해로
    damageMult: 0.4,           // 보호 중 받는 피해 배율
    minHp: 10,                 // 보호 중에는 체력이 이 아래로 내려가지 않는다
  },

  // ── 버티기(쉬움, 판당 1회) ──
  guts: { invulnerable: 1.5, pushRadius: 170, pushDistance: 140 },

  // ── 성능 ──
  performance: { gridCell: 64, maxProjectiles: 400, maxEffects: 160, maxDamageNumbers: 40 },

  // ── 소리 ── 0(안 들림) ~ 1(최대)
  sound: {
    master: 0.8,               // 전체 크기
    music: 0.45,               // 배경음악
    sfx: 0.7,                  // 효과음
    duck: 0.35,                // 일시정지·레벨업 중 음악을 이 비율로 줄인다
    fadeIn: 1.2,               // 음악이 커지며 들어오는 시간
    fadeOut: 1.0,              // 음악이 사라지는 시간
  },

  // ── 타격감·연출 ──
  juice: {
    bigHit: 10,                // 한 번에 이만큼 이상 맞으면 화면이 흔들린다
    bigHitShake: [6, 0.28],    // [세기, 시간]
    evolveShake: [9, 0.5],
    awakenSlowmo: 0.5,         // 각성 때 느려지는 시간(실제 초)
    awakenFlash: 0.16,         // 번쩍임(슬로모션 중이라 실제로는 약 0.5초)
  },

  // ── 바닥 ──
  floor: {
    placeholderTileSize: 128,  // 임시 바닥 한 칸 크기
    patchSpacing: 430,         // 명암 얼룩 간격
    patchMaxRadius: 300,       // 명암 얼룩 최대 반지름
    patchStrength: 0.12,       // 명암 얼룩 진하기(0 = 끔)
  },
};
