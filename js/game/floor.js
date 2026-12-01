// 무한 반복 바닥. assets/tile_floor.png가 있으면 그 그림을, 없으면 코드로 그린 임시 바닥을 쓴다.
// 반복이 티 나지 않게, 타일 경계와 상관없는 '부드러운 둥근 명암'을 군데군데 얹는다.
// (타일마다 밝기를 바꾸면 매끄러운 풀밭에서는 네모난 경계가 보인다.)
import { CONFIG } from '../config.js';

const F = CONFIG.floor;

function makeCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

function makePlaceholderTile() {
  const s = F.placeholderTileSize;
  const canvas = makeCanvas(s);
  const g = canvas.getContext('2d');
  g.fillStyle = '#2b3140';
  g.fillRect(0, 0, s, s);
  g.fillStyle = '#374052';
  g.fillRect(0, 0, s, 2);
  g.fillRect(0, 0, 2, s);
  g.fillStyle = '#1c202b';
  g.fillRect(0, s - 3, s, 3);
  g.fillRect(s - 3, 0, 3, s);
  return canvas;
}

function makeBlob(rgb) {
  const s = 256;
  const canvas = makeCanvas(s);
  const g = canvas.getContext('2d');
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, `rgba(${rgb},1)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  return canvas;
}

// 좌표마다 항상 같은 0~1 값을 돌려준다.
function cellRandom(cx, cy, salt) {
  let h = (Math.imul(cx, 374761393) + Math.imul(cy, 668265263) + Math.imul(salt, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function createFloor(tileImage) {
  const tile = tileImage ?? makePlaceholderTile();
  const w = tile.width;
  const h = tile.height;
  const dark = makeBlob('20,70,20');
  const light = makeBlob('255,255,190');
  const cell = F.patchSpacing;
  const reach = F.patchMaxRadius;

  return {
    isPlaceholder: !tileImage,
    // 카메라에 보이는 부분만 그린다. (월드 좌표계에서 호출)
    draw(ctx, camera) {
      const right = camera.left + camera.width;
      const bottom = camera.top + camera.height;
      for (let ty = Math.floor(camera.top / h); ty * h < bottom; ty++) {
        for (let tx = Math.floor(camera.left / w); tx * w < right; tx++) {
          ctx.drawImage(tile, tx * w, ty * h);
        }
      }
      for (let cy = Math.floor((camera.top - reach) / cell) - 1; cy * cell < bottom + reach; cy++) {
        for (let cx = Math.floor((camera.left - reach) / cell) - 1; cx * cell < right + reach; cx++) {
          const x = (cx + cellRandom(cx, cy, 1)) * cell;
          const y = (cy + cellRandom(cx, cy, 2)) * cell;
          const r = reach * (0.55 + 0.45 * cellRandom(cx, cy, 3));
          ctx.globalAlpha = F.patchStrength * (0.5 + 0.5 * cellRandom(cx, cy, 4));
          ctx.drawImage(cellRandom(cx, cy, 5) < 0.5 ? dark : light, x - r, y - r, r * 2, r * 2);
        }
      }
      ctx.globalAlpha = 1;
    },
  };
}
