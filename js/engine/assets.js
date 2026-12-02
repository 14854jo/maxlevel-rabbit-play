// 이미지 불러오기. 모든 스프라이트의 기준점(앵커)은 '하단 중앙'이다.

const MOB_SPRITES = ['mob_slime', 'mob_beetle', 'mob_rat', 'mob_mushroom'];
const ENEMY_SPRITES = [...MOB_SPRITES, 'elite_drone', 'elite_fumigator', 'boss_phase1', 'boss_phase2'];
const WALK_FRAMES = 4;
const PLAYER_WALK = ['a', 'b'].flatMap((k) => Array.from({ length: WALK_FRAMES }, (_, i) => `player_walk_${k}_${i + 1}`));
const REQUIRED = ['player_a', 'player_b', ...PLAYER_WALK, 'carrot', 'exp_gem', 'heal_carrot', ...ENEMY_SPRITES];
const OPTIONAL = ['tile_floor']; // 없으면 null → 임시 바닥 사용

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`이미지를 불러오지 못했습니다: ${src}`));
    img.src = src;
  });
}

// 피격 점멸용 흰색 실루엣
function whiteSilhouette(img) {
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const g = canvas.getContext('2d');
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#fff';
  g.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

export async function loadAssets() {
  const images = {};
  await Promise.all([
    ...REQUIRED.map(async (name) => {
      images[name] = await loadImage(`assets/${name}.png`);
    }),
    ...OPTIONAL.map(async (name) => {
      images[name] = await loadImage(`assets/${name}.png`).catch(() => null);
    }),
  ]);
  images.white = Object.fromEntries(ENEMY_SPRITES.map((name) => [name, whiteSilhouette(images[name])]));
  return images;
}

// (x, y)가 발밑 중앙이 되도록 그린다. flip=true면 좌우 반전.
export function drawSprite(ctx, img, x, y, flip = false) {
  const left = Math.round(x);
  const bottom = Math.round(y);
  const offsetX = -Math.floor(img.width / 2);
  if (!flip) {
    ctx.drawImage(img, left + offsetX, bottom - img.height);
    return;
  }
  ctx.save();
  ctx.translate(left, bottom);
  ctx.scale(-1, 1);
  ctx.drawImage(img, offsetX, -img.height);
  ctx.restore();
}
