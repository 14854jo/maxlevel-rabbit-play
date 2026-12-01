// 휴대폰 터치 조작: 왼쪽 아래를 누르면 그 자리에 조이스틱, 오른쪽 아래에 대시 버튼.
// 게임 화면(16:9) 바깥의 검은 여백에 엄지를 올려도 되도록 휴대폰 화면 전체를 기준으로 만든다.
import { CONFIG } from '../config.js';
import { el } from './overlay.js';

const T = CONFIG.touch;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const isCoarsePointer = () => window.matchMedia?.('(pointer: coarse)').matches ?? false;

export function createTouchControls({ stage, input }) {
  const layer = el('div');
  layer.id = 'touch';
  layer.hidden = true;
  const base = el('div', 'stick-base');
  const knob = el('div', 'stick-knob');
  base.hidden = true;
  base.append(knob);
  const dash = el('button', 'dash-button');
  dash.type = 'button';
  dash.setAttribute('aria-label', '대시');
  const dashLabel = el('span', '', '대시');
  dash.append(dashLabel);
  layer.append(base, dash);
  document.body.append(layer);

  let stick = null; // { id, x, y, radius }
  let active = false;
  let enabled = isCoarsePointer();

  // 화면 좌표를 게임의 1280×720 좌표로 바꾼다(여백이면 0보다 작거나 1280보다 크다).
  function toLogical(clientX, clientY) {
    const rect = stage.getBoundingClientRect();
    const fit = rect.width / CONFIG.screen.width;
    return { x: (clientX - rect.left) / fit, y: (clientY - rect.top) / fit };
  }

  const inStickZone = (x, y) => x <= T.zoneRight && y >= T.zoneTop;
  const stickRadius = () => clamp(window.innerHeight * T.radiusRatio, T.radiusMin, T.radiusMax);

  function releaseStick() {
    stick = null;
    base.hidden = true;
    input.setStick(0, 0);
  }

  function moveStick(clientX, clientY) {
    let dx = clientX - stick.x;
    let dy = clientY - stick.y;
    const distance = Math.hypot(dx, dy);
    if (distance > stick.radius) {
      dx *= stick.radius / distance;
      dy *= stick.radius / distance;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const reach = Math.min(distance, stick.radius) / stick.radius;
    if (reach < T.deadZone) {
      input.setStick(0, 0);
      return;
    }
    // 살짝 밀면 천천히, 반지름의 fullSpeedAt 이상 밀면 최고 속도
    const power = Math.min(1, reach / T.fullSpeedAt);
    const length = Math.hypot(dx, dy) || 1;
    input.setStick((dx / length) * power, (dy / length) * power);
  }

  layer.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (stick) return;
    const at = toLogical(e.clientX, e.clientY);
    if (!inStickZone(at.x, at.y)) return;
    stick = { id: e.pointerId, x: e.clientX, y: e.clientY, radius: stickRadius() };
    base.hidden = false;
    base.style.left = `${stick.x}px`;
    base.style.top = `${stick.y}px`;
    base.style.width = base.style.height = `${stick.radius * 2}px`;
    knob.style.transform = 'translate(0px, 0px)';
    try {
      layer.setPointerCapture(e.pointerId);
    } catch {
      // 지원하지 않아도 동작한다.
    }
    input.setStick(0, 0);
  });
  layer.addEventListener('pointermove', (e) => {
    if (stick && e.pointerId === stick.id) moveStick(e.clientX, e.clientY);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    layer.addEventListener(type, (e) => {
      if (stick && e.pointerId === stick.id) releaseStick();
    });
  }

  // 대시는 손가락이 닿는 순간 바로 나간다. 조이스틱을 누른 채로도 눌린다.
  dash.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    input.pressDash();
    dash.classList.add('pressed');
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
    dash.addEventListener(type, () => dash.classList.remove('pressed'));
  }
  layer.addEventListener('contextmenu', (e) => e.preventDefault());

  function refresh() {
    layer.hidden = !(enabled && active);
    if (layer.hidden && stick) releaseStick();
  }

  return {
    get enabled() { return enabled; },
    // 터치가 처음 감지되면 터치 모드를 켠다.
    enable() {
      if (enabled) return false;
      enabled = true;
      refresh();
      return true;
    },
    // 게임이 움직이는 동안에만 보인다.
    setActive(value) {
      active = value;
      refresh();
    },
    update(player, charges) {
      if (layer.hidden) return;
      const ready = player.charges.filter((t) => t === 0).length;
      const waiting = player.charges.filter((t) => t > 0);
      const k = waiting.length ? 1 - Math.min(...waiting) / player.dashCooldownMax : 1;
      dash.style.setProperty('--charge', `${Math.round(k * 360)}deg`);
      dash.classList.toggle('empty', ready === 0);
      const text = charges > 1 ? `대시 ×${ready}` : '대시';
      if (dashLabel.textContent !== text) dashLabel.textContent = text;
    },
  };
}
