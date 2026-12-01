// 오브젝트 풀: 투사체·젬처럼 자주 생기고 사라지는 것을 재사용해 끊김을 줄인다.
// 사용 중인 항목은 active 배열에 있고, dead = true 로 표시하면 sweep() 때 회수된다.

export function createPool(make, max = Infinity) {
  const free = [];
  const active = [];
  return {
    active,
    // 가득 찼으면 null
    spawn(init) {
      if (active.length >= max) return null;
      const item = free.pop() ?? make();
      item.dead = false;
      init(item);
      active.push(item);
      return item;
    },
    sweep() {
      let kept = 0;
      for (const item of active) {
        if (item.dead) free.push(item);
        else active[kept++] = item;
      }
      active.length = kept;
    },
  };
}
