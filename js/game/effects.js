// 짧게 보였다 사라지는 이펙트(파동 링, 폭발, 번개, 처치 파티클). 타격감 연출은 M5에서 보강한다.
import { CONFIG } from '../config.js';

export function addEffect(world, effect) {
  if (world.effects.length >= CONFIG.performance.maxEffects) {
    // 가득 차면 처치 조각부터 버려서 예고·공격 이펙트가 사라지지 않게 한다.
    const old = world.effects.findIndex((f) => f.type === 'shards' || f.type === 'poof');
    world.effects.splice(Math.max(0, old), 1);
  }
  world.effects.push({ ...effect, age: 0 });
}

export function updateEffects(world, dt) {
  let expired = false;
  for (const f of world.effects) {
    f.age += dt;
    if (f.age >= f.life) expired = true;
  }
  if (expired) world.effects = world.effects.filter((f) => f.age < f.life);
  if (world.numbers.length) {
    for (const n of world.numbers) n.age += dt;
    if (world.numbers[0].age >= NUMBER_LIFE) world.numbers = world.numbers.filter((n) => n.age < NUMBER_LIFE);
  }
}

const NUMBER_LIFE = 0.55;

export function drawDamageNumbers(ctx, numbers) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(20, 10, 20, 0.85)';
  for (const n of numbers) {
    ctx.globalAlpha = Math.min(1, (NUMBER_LIFE - n.age) * 5);
    ctx.font = `bold ${n.big ? 26 : CONFIG.ui.minFontPx}px sans-serif`;
    ctx.strokeText(n.value, n.x, n.y - n.age * 44);
    ctx.fillStyle = n.big ? '#ffe066' : '#fff';
    ctx.fillText(n.value, n.x, n.y - n.age * 44);
  }
  ctx.globalAlpha = 1;
}

export function drawEffects(ctx, effects) {
  for (const f of effects) {
    const k = f.age / f.life;
    ctx.globalAlpha = 1 - k;
    ctx.strokeStyle = f.color;
    ctx.fillStyle = f.color;
    if (f.type === 'ring') {
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r * (0.35 + 0.65 * k), 0, Math.PI * 2);
      ctx.stroke();
    } else if (f.type === 'burst') {
      ctx.globalAlpha = 0.5 * (1 - k);
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r * (0.6 + 0.4 * k), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1 - k;
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (f.type === 'sparks') {
      // 사방으로 퍼지는 반짝이(조합 완성 등)
      for (let i = 0; i < 24; i++) {
        const a = i * 2.39996;
        const d = f.r * (0.25 + 0.75 * ((i * 37) % 24) / 24) * Math.sqrt(k);
        const size = 3 + (i % 3) * 2;
        const x = f.x + Math.cos(a) * d;
        const y = f.y + Math.sin(a) * d;
        ctx.fillRect(x - size / 2, y - 1.5, size, 3);
        ctx.fillRect(x - 1.5, y - size / 2, 3, size);
      }
    } else if (f.type === 'shards') {
      // 흩어지며 작아지는 색 조각(어두운 테두리로 풀밭에서도 보이게)
      for (let i = 0; i < f.count; i++) {
        const a = i * 2.39996 + f.seed;
        const d = f.r * (0.45 + ((i * 7 + f.seed) % 10) / 16) * Math.sqrt(k);
        const size = Math.max(2, (6 - (i % 3)) * (1 - k * 0.6));
        const x = f.x + Math.cos(a) * d;
        const y = f.y + Math.sin(a) * d + 26 * k * k;
        ctx.fillStyle = 'rgba(30, 12, 30, 0.8)';
        ctx.fillRect(x - size / 2 - 1, y - size / 2 - 1, size + 2, size + 2);
        ctx.fillStyle = f.color;
        ctx.fillRect(x - size / 2, y - size / 2, size, size);
      }
    } else if (f.type === 'poof') {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.fillRect(f.x + Math.cos(a) * f.r * k - 2, f.y + Math.sin(a) * f.r * k - 2, 4, 4);
      }
    } else if (f.type === 'bolt') {
      for (const [color, width] of [['#0b5f78', 6], [f.color, 3]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        f.points.forEach((p, i) => {
          if (i === 0) {
            ctx.moveTo(p.x, p.y);
            return;
          }
          const prev = f.points[i - 1];
          const jag = i % 2 ? 9 : -9; // 지그재그
          ctx.lineTo((prev.x + p.x) / 2 + jag, (prev.y + p.y) / 2 - jag);
          ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;
}
