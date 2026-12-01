// 선택지 아이콘: 새 그림 없이 당근 이미지와 도형으로 그린다. (64×64)
import { CONFIG } from '../config.js';

const TIP = (CONFIG.carrot.spriteTipAngleDeg * Math.PI) / 180;
const TAU = Math.PI * 2;
const TEAL = '#4fe3e0';

export function drawIcon(canvas, id, images) {
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, 64, 64);
  g.imageSmoothingEnabled = false;

  // angle: 당근 끝이 향할 방향(라디안)
  const carrot = (x, y, angle, scale = 1) => {
    const img = images.carrot;
    g.save();
    g.translate(x, y);
    g.rotate(angle - TIP);
    g.drawImage(img, (-img.width * scale) / 2, (-img.height * scale) / 2, img.width * scale, img.height * scale);
    g.restore();
  };
  const line = (points, color, width = 4) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  };
  const ring = (x, y, r, color, width = 3) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.stroke();
  };
  const text = (value, color, size = 34) => {
    g.font = `bold ${size}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 5;
    g.strokeStyle = '#1b1020';
    g.strokeText(value, 32, 34);
    g.fillStyle = color;
    g.fillText(value, 32, 34);
  };

  switch (id) {
    case 'projectile':
      for (const d of [-0.5, 0, 0.5]) carrot(32 + Math.sin(d) * 26, 36 - Math.cos(d) * 8, -Math.PI / 2 + d);
      break;
    case 'pierce':
      line([[6, 32], [58, 32]], '#fff', 3);
      ring(24, 32, 10, '#9be36b');
      ring(44, 32, 10, '#9be36b');
      carrot(40, 32, 0, 1.4);
      break;
    case 'boomerang':
      ring(32, 32, 24, '#ffd45e', 3);
      carrot(32, 32, -0.7, 1.6);
      break;
    case 'attackSpeed':
      for (const y of [20, 32, 44]) line([[4, y], [24, y]], '#fff', 3);
      carrot(42, 32, 0, 1.6);
      break;
    case 'size':
      carrot(32, 32, Math.PI * 0.75, 2.1);
      break;
    case 'orbit':
      ring(32, 32, 20, 'rgba(255,255,255,0.5)', 2);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU - Math.PI / 2;
        carrot(32 + Math.cos(a) * 20, 32 + Math.sin(a) * 20, a, 0.9);
      }
      break;
    case 'bomb':
      ring(32, 46, 14, '#ffb13d');
      carrot(32, 24, Math.PI / 2, 1.5);
      break;
    case 'wave':
      for (const r of [10, 19, 28]) ring(32, 32, r, TEAL);
      break;
    case 'mine':
      line([[10, 48], [54, 48]], '#a9793f', 6);
      carrot(32, 36, Math.PI / 2, 1.3);
      break;
    case 'homing':
      ring(46, 18, 11, '#ff6b6b');
      line([[46, 3], [46, 33]], '#ff6b6b', 2);
      line([[31, 18], [61, 18]], '#ff6b6b', 2);
      carrot(22, 44, -Math.PI / 4, 1.4);
      break;
    case 'lightning':
      line([[40, 4], [20, 34], [34, 34], [22, 60]], TEAL, 6);
      break;
    case 'boomerangAura':
      ring(32, 32, 24, TEAL, 4);
      carrot(32, 10, 0, 1.2);
      carrot(32, 54, Math.PI, 1.2);
      break;
    case 'dashShockwave':
      ring(40, 32, 12, TEAL);
      ring(40, 32, 22, TEAL);
      line([[2, 22], [26, 32], [2, 42]], '#fff', 6);
      break;
    case 'shieldCarrot':
      g.fillStyle = '#2f7fd0';
      g.beginPath();
      for (const [x, y] of [[32, 4], [58, 14], [52, 44], [32, 60], [12, 44], [6, 14]]) g.lineTo(x, y);
      g.fill();
      carrot(32, 32, Math.PI / 2, 1.3);
      break;
    case 'megaBomb':
      for (const [x, y, r] of [[32, 40, 18], [14, 20, 10], [50, 18, 10]]) {
        g.fillStyle = '#ff8a3d';
        g.beginPath();
        g.arc(x, y, r, 0, TAU);
        g.fill();
        ring(x, y, r, '#ffe066', 3);
      }
      carrot(32, 38, Math.PI / 2, 1.1);
      break;
    case 'thunderMine':
      line([[10, 52], [54, 52]], '#a9793f', 6);
      carrot(24, 40, Math.PI / 2, 1.1);
      line([[48, 6], [36, 26], [48, 26], [38, 46]], TEAL, 5);
      break;
    case 'chaserBomb':
      for (const [x, y, r] of [[14, 52, 6], [24, 43, 9]]) {
        g.fillStyle = '#ff8a3d';
        g.beginPath();
        g.arc(x, y, r, 0, TAU);
        g.fill();
      }
      ring(40, 26, 20, '#ff5a1f', 4);
      carrot(40, 26, -Math.PI / 4, 1.6);
      break;
    case 'stormSpin':
      for (const [r, from] of [[27, 0], [27, Math.PI], [15, Math.PI / 2], [15, Math.PI * 1.5]]) {
        g.strokeStyle = TEAL;
        g.lineWidth = 5;
        g.beginPath();
        g.arc(32, 32, r, from, from + 2.1);
        g.stroke();
      }
      carrot(32, 32, -Math.PI / 4, 1.1);
      break;
    case 'meteorRain':
      for (const [x, y, size] of [[20, 44, 1.3], [44, 28, 1], [22, 16, 0.8]]) {
        line([[x + 6, y - 8], [x + 16, y - 22]], '#ffb13d', 5);
        carrot(x, y, Math.PI * 0.65, size);
      }
      break;
    case 'moveSpeed':
      line([[14, 18], [30, 32], [14, 46]], '#fff', 7);
      line([[34, 18], [50, 32], [34, 46]], '#fff', 7);
      break;
    case 'magnet':
      g.strokeStyle = '#ff5d6c';
      g.lineWidth = 11;
      g.beginPath();
      g.arc(32, 30, 17, Math.PI, 0, true);
      g.stroke();
      line([[15, 30], [15, 14]], '#e8eef7', 11);
      line([[49, 30], [49, 14]], '#e8eef7', 11);
      break;
    case 'maxHp':
    case 'heal':
      text('♥', '#ff5d6c', 50);
      break;
    case 'dashCooldown':
      ring(32, 32, 22, '#fff', 5);
      line([[32, 18], [32, 32], [44, 38]], TEAL, 5);
      break;
    case 'luck':
      for (const [x, y] of [[23, 23], [41, 23], [23, 41], [41, 41]]) {
        g.fillStyle = '#6fd35a';
        g.beginPath();
        g.arc(x, y, 11, 0, TAU);
        g.fill();
      }
      break;
    case 'fertilizer':
      line([[32, 56], [32, 24]], '#6fd35a', 6);
      line([[32, 36], [14, 22]], '#8ee86a', 8);
      line([[32, 30], [50, 16]], '#8ee86a', 8);
      line([[14, 56], [50, 56]], '#a9793f', 7);
      break;
    default: {
      const gem = images.exp_gem;
      g.drawImage(gem, 32 - gem.width, 32 - gem.height, gem.width * 2, gem.height * 2);
    }
  }
}
