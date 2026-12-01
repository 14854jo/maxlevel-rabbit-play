// 게임 위에 뜨는 화면의 공통 틀. 화면 하나가 열려 있는 동안 키 입력은 그 화면이 받는다.

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export const isTouchUi = () => document.body.classList.contains('touch');
// 키보드 안내(터치 화면에서는 보이지 않는다)
export const keyHint = (text) => (isTouchUi() ? '' : text);

export function button(label, onClick, className = 'action') {
  const node = el('button', className, label);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

export function createOverlay(root) {
  let keyHandler = null;

  // 이 리스너는 main.js보다 먼저 등록되어야 한다. 화면이 처리한 키는 게임으로 넘기지 않는다.
  window.addEventListener('keydown', (e) => {
    if (!keyHandler) return;
    if (!e.repeat && keyHandler(e) === true) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  });

  return {
    // screen: 'dim'(게임 위에 어둡게) | 'title'(시작 화면 배경)
    open(panel, { onKey = null, screen = 'dim' } = {}) {
      keyHandler = onKey;
      root.dataset.screen = screen;
      root.replaceChildren(panel);
      root.hidden = false;
    },
    close() {
      keyHandler = null;
      root.replaceChildren();
      root.hidden = true;
    },
  };
}
