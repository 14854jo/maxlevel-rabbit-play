// 충돌 계산용 격자: 가까운 칸에 있는 것만 확인해서 적이 많아도 빠르게.

export function createGrid(cellSize) {
  const cells = new Map();
  const used = [];
  const key = (cx, cy) => (cx + 32768) * 65536 + (cy + 32768);

  return {
    clear() {
      for (const list of used) list.length = 0;
      used.length = 0;
    },
    insert(item) {
      const k = key(Math.floor(item.x / cellSize), Math.floor(item.y / cellSize));
      let list = cells.get(k);
      if (!list) cells.set(k, (list = []));
      if (list.length === 0) used.push(list);
      list.push(item);
    },
    // (x, y) 주변 radius 안쪽 칸의 모든 항목에 fn 실행. 정확한 거리 판정은 호출한 쪽에서 한다.
    forNear(x, y, radius, fn) {
      const x1 = Math.floor((x + radius) / cellSize);
      const y1 = Math.floor((y + radius) / cellSize);
      for (let cy = Math.floor((y - radius) / cellSize); cy <= y1; cy++) {
        for (let cx = Math.floor((x - radius) / cellSize); cx <= x1; cx++) {
          const list = cells.get(key(cx, cy));
          if (list) for (const item of list) fn(item);
        }
      }
    },
    // 멀리 지나간 빈 칸은 가끔 지워 메모리가 늘지 않게 한다.
    prune() {
      if (cells.size > 4000) {
        cells.clear();
        used.length = 0;
      }
    },
  };
}
