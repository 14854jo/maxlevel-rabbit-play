// 플레이어를 항상 화면 가운데에 두는 카메라.
// 좌표를 정수로 맞춰 도트가 떨리지 않게 한다.

export function createCamera(width, height) {
  return {
    width,
    height,
    left: -width / 2,
    top: -height / 2,
    follow(x, y) {
      this.left = Math.round(x - width / 2);
      this.top = Math.round(y - height / 2);
    },
  };
}
