// 키보드 입력과 터치 조작(ui/touch.js)의 값을 한곳으로 모은다.
// e.code를 써서 한글 입력 상태에서도 WASD가 동작한다.

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(target = window) {
  const held = new Set();
  let dashPressed = false;
  const stick = { x: 0, y: 0 }; // 조이스틱 방향(길이 0~1)

  target.addEventListener('keydown', (e) => {
    if (e.code in MOVE_KEYS || e.code === 'Space') e.preventDefault();
    if (e.code === 'Space' && !e.repeat) dashPressed = true;
    if (e.code in MOVE_KEYS) held.add(e.code);
  });
  target.addEventListener('keyup', (e) => held.delete(e.code));

  // 창이 가려지면 눌린 키를 모두 해제(계속 걸어가는 현상 방지)
  const release = () => {
    held.clear();
    dashPressed = false;
    stick.x = 0;
    stick.y = 0;
  };
  target.addEventListener('blur', release);
  document.addEventListener('visibilitychange', release);

  return {
    setStick(x, y) {
      stick.x = x;
      stick.y = y;
    },
    pressDash() {
      dashPressed = true;
    },
    // 이동 방향(길이 1 이하). 키보드가 눌려 있으면 키보드가 우선. 입력이 없으면 (0, 0).
    direction() {
      if (!held.size) return { x: stick.x, y: stick.y };
      let x = 0;
      let y = 0;
      for (const code of held) {
        x += MOVE_KEYS[code][0];
        y += MOVE_KEYS[code][1];
      }
      x = Math.sign(x);
      y = Math.sign(y);
      const len = Math.hypot(x, y) || 1;
      return { x: x / len, y: y / len };
    },
    // 대시 키를 새로 눌렀으면 한 번만 true
    consumeDash() {
      const pressed = dashPressed;
      dashPressed = false;
      return pressed;
    },
  };
}
