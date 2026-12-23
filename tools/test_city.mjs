// Checks that the ride-app map really shows what the script says. Run: node --test tools/test_city.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import * as c from "../engine/src/scenes/board/cityMath.ts";

const near = c.CELLS.filter((x) => x.ring <= 1);
const nearCars = c.CARS.filter((car) => near.some((x) => x.key === car.cell));

test("your cell and the ring around it hold 7 × 5 = 35 cars", () => {
  assert.equal(near.length, 7);
  near.forEach((x) => assert.equal(c.CARS.filter((car) => car.cell === x.key).length, 5, x.id));
  assert.equal(nearCars.length, 35);
});
test("every car stands in the cell it is filed under", () => {
  c.CARS.forEach((car) => assert.equal(c.cellOf(car.x, car.y).join(), car.cell));
});
test("the rider is in the middle cell", () => assert.deepEqual(c.cellOf(0, 0), [0, 0]));
test("cell IDs are all different", () => assert.equal(new Set(c.CELLS.map((x) => x.id)).size, c.CELLS.length));
test("closest car: 400 m straight, 12 minutes by road", () => {
  const best = [...c.CARS].sort((a, b) => c.straight(a.x, a.y) - c.straight(b.x, b.y))[0];
  assert.deepEqual([best.x, best.y], c.CLOSEST);
  assert.equal(c.straight(...c.CLOSEST), 400);
  assert.equal(c.pathLength(c.CLOSEST_ROUTE), c.byRoad(...c.CLOSEST));
  assert.equal(c.minutes(c.pathLength(c.CLOSEST_ROUTE)), 12);
});
test("winner: twice as far, 4 minutes, quickest of the 35", () => {
  const best = [...nearCars].sort((a, b) => c.byRoad(a.x, a.y) - c.byRoad(b.x, b.y))[0];
  assert.deepEqual([best.x, best.y], c.WINNER);
  assert.equal(Math.round(c.straight(...c.WINNER) / 10) * 10, 800);
  assert.equal(c.pathLength(c.WINNER_ROUTE), c.byRoad(...c.WINNER));
  assert.equal(c.minutes(c.pathLength(c.WINNER_ROUTE)), 4);
});
test("both routes stay on roads", () => {
  for (const route of [c.CLOSEST_ROUTE, c.WINNER_ROUTE])
    route.slice(1).forEach(([x1, y1], i) => {
      const [x0, y0] = route[i];
      const on = c.ROADS.some(({ a, b }) =>
        x0 === x1 ? a[0] === x0 && b[0] === x0 : a[1] === y0 && b[1] === y0 && Math.min(x0, x1) >= a[0] && Math.max(x0, x1) <= b[0]);
      assert.ok(on, `${x0},${y0} → ${x1},${y1}`);
    });
});
test("no road but the bridge touches the river", () => {
  for (const { a, b } of c.ROADS) {
    if (a[1] === c.BRIDGE_Y && b[1] === c.BRIDGE_Y) continue;
    for (let y = -c.EDGE; y <= c.EDGE; y += 20) {
      const [lo, hi] = [c.riverX(y) - c.RIVER_HALF, c.riverX(y) + c.RIVER_HALF];
      if (a[0] === b[0]) assert.ok(a[0] < lo || a[0] > hi);
      else assert.ok(b[0] < lo || a[0] > hi);
    }
  }
});
test("cars are in their snapshot place once settled", () => {
  c.CARS.forEach((car) => {
    const p = c.carAt(car, 21.7, 1);
    assert.ok(Math.hypot(p.x - car.x, p.y - car.y) < 1e-6);
  });
});
