// The made-up city for "how a ride app finds your driver" (drawn in City.tsx). Units are metres; the rider
// stands at (0, 0). A river runs north to south with one bridge, so the closest car is not the quickest.
// Everything is fixed or seeded, so every frame comes out the same. Tested by tools/test_city.mjs.

export type Pt = [number, number];
type Road = { a: Pt; b: Pt; main?: boolean };
export type Car = { x: number; y: number; road: Road; cell: string; dir: 1 | -1; speed: number; off: number; tint: number };

export const EDGE = 2700; // roads run this far out, past what is ever on screen
export const BRIDGE_Y = 1300;
export const RIVER_HALF = 75;
export const riverX = (y: number) => 200 + 42 * Math.sin(y / 500) + 22 * Math.sin(y / 230);

// ---------- roads: a grid on each bank, joined only by the bridge ----------

const WEST_X = [-2450, -2000, -1550, -1200, -890, -500, 0];
const EAST_X = [400, 850, 1300, 1750, 2200, 2600];
const WEST_Y = [-2500, -2100, -1650, -1200, -700, -235, 300, 650, 1000, BRIDGE_Y, 1750, 2200, 2600];
const EAST_Y = [-2350, -1900, -1400, -900, -450, 50, 500, 900, BRIDGE_Y, 1800, 2250, 2600];
const MAIN_X = [-1200, 0, 400, 1300];
const MAIN_Y = [-1200, 300, -900, 500];

export const ROADS: Road[] = [
  ...[...WEST_X, ...EAST_X].map((x): Road => ({ a: [x, -EDGE], b: [x, EDGE], main: MAIN_X.includes(x) })),
  ...WEST_Y.filter((y) => y !== BRIDGE_Y).map((y): Road => ({ a: [-EDGE, y], b: [0, y], main: MAIN_Y.includes(y) })),
  ...EAST_Y.filter((y) => y !== BRIDGE_Y).map((y): Road => ({ a: [400, y], b: [EDGE, y], main: MAIN_Y.includes(y) })),
  { a: [-EDGE, BRIDGE_Y], b: [EDGE, BRIDGE_Y], main: true },
];

// The blocks between the roads, for drawing buildings and parks.
export const BLOCKS = [
  [WEST_X, WEST_Y],
  [EAST_X, EAST_Y],
].flatMap(([xs, ys]) => xs.slice(1).flatMap((x1, i) => ys.slice(1).map((y1, j) => ({ x0: xs[i], x1, y0: ys[j], y1 }))));

// ---------- cells: pointy-top hexagons, 900 m from centre to centre ----------

export const CELL = 900;
const R = CELL / Math.sqrt(3);
const HOME: Pt = [350, 0]; // the middle of the rider's cell
export const cellCentre = (q: number, r: number): Pt => [HOME[0] + CELL * (q + r / 2), HOME[1] + 1.5 * R * r];
export const hexCorners = ([cx, cy]: Pt, k = 1): Pt[] =>
  Array.from({ length: 6 }, (_, i) => {
    const a = ((60 * i - 30) * Math.PI) / 180;
    return [cx + R * k * Math.cos(a), cy + R * k * Math.sin(a)];
  });
export const cellOf = (x: number, y: number): [number, number] => {
  const r = (y - HOME[1]) / (1.5 * R);
  const q = (x - HOME[0]) / CELL - r / 2;
  let [rq, rr] = [Math.round(q), Math.round(r)];
  const rs = Math.round(-q - r);
  const [dq, dr, ds] = [Math.abs(rq - q), Math.abs(rr - r), Math.abs(rs + q + r)];
  if (dq > dr && dq > ds) rq = -rr - rs;
  else if (dr > ds) rr = -rq - rs;
  return [rq + 0, rr + 0]; // + 0 turns −0 into 0
};
const key = (q: number, r: number) => `${q},${r}`;
export const ringOf = (q: number, r: number) => (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2;

export const CELLS = Array.from({ length: 7 }, (_, i) => i - 3).flatMap((r) =>
  Array.from({ length: 13 }, (_, i) => i - 6)
    .filter((q) => Math.abs(cellCentre(q, r)[0] - 200) < 2500)
    .map((q) => ({ q, r, key: key(q, r), centre: cellCentre(q, r), ring: ringOf(q, r), id: `${"ABCDEFG"[r + 3]}${q + Math.floor(r / 2) + 4}` })),
);

// ---------- distances ----------

export const straight = (x: number, y: number) => Math.hypot(x, y);
// The shortest way by road to the rider. All roads run along x or y, so on the rider's bank it is across plus
// down; from the far bank everyone has to go round by the bridge.
export const byRoad = (x: number, y: number) =>
  x < 200 ? Math.abs(x) + Math.abs(y) : Math.abs(x) + Math.abs(y - BRIDGE_Y) + BRIDGE_Y;
export const KMH = 15; // city traffic
export const minutes = (metres: number) => metres / ((KMH * 1000) / 60);
export const pathLength = (p: Pt[]) => p.slice(1).reduce((s, b, i) => s + Math.hypot(b[0] - p[i][0], b[1] - p[i][1]), 0);

// The two cars the story is about, and the ways they would drive.
export const CLOSEST: Pt = [400, 0];
export const WINNER: Pt = [-765, -235];
export const CLOSEST_ROUTE: Pt[] = [CLOSEST, [400, BRIDGE_Y], [0, BRIDGE_Y], [0, 0]];
export const WINNER_ROUTE: Pt[] = [WINNER, [0, -235], [0, 0]];

// ---------- cars: exactly five in every cell ----------

export const seeded = (seed: number) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const PER_CELL = 5;
export const CARS: Car[] = (() => {
  const rnd = seeded(12);
  const spots = new Map<string, { x: number; y: number; road: Road }[]>();
  ROADS.forEach((road) => {
    const len = pathLength([road.a, road.b]);
    for (let d = 0; d <= len; d += 15) {
      const x = road.a[0] + ((road.b[0] - road.a[0]) * d) / len;
      const y = road.a[1] + ((road.b[1] - road.a[1]) * d) / len;
      if (Math.abs(x - 200) < 200 && y === BRIDGE_Y) continue; // nobody parked on the bridge
      const [q, r] = cellOf(x, y);
      // Well inside its cell, so nobody has to guess which one it is in.
      if (hexCorners([x, y], 0.09).some(([cx, cy]) => key(...cellOf(cx, cy)) !== key(q, r))) continue;
      const k = key(q, r);
      if (!spots.has(k)) spots.set(k, []);
      spots.get(k)!.push({ x, y, road });
    }
  });
  const roadAt = ([x, y]: Pt) => ROADS.find((o) => (o.a[0] === o.b[0] ? o.a[0] === x : o.a[1] === y && x >= o.a[0] && x <= o.b[0]))!;
  const car = (x: number, y: number, road: Road, cell: string): Car => ({
    x,
    y,
    road,
    cell,
    dir: rnd() < 0.5 ? 1 : -1,
    speed: 90 + rnd() * 80,
    off: (rnd() - 0.5) * 1200,
    tint: Math.floor(rnd() * 5),
  });
  return CELLS.flatMap((c) => {
    const story = [CLOSEST, WINNER].filter((p) => key(...cellOf(...p)) === c.key);
    const cars = story.map((p) => car(p[0], p[1], roadAt(p), c.key));
    const left = [...(spots.get(c.key) ?? [])];
    while (cars.length < PER_CELL && left.length) {
      const [s] = left.splice(Math.floor(rnd() * left.length), 1);
      if (cars.some((o) => Math.hypot(o.x - s.x, o.y - s.y) < 84)) continue;
      if (straight(s.x, s.y) < 440 || byRoad(s.x, s.y) < 1060) continue; // the story cars stay closest and quickest
      cars.push(car(s.x, s.y, s.road, c.key));
    }
    return cars;
  });
})();

// Where a car is, t seconds in. It drives up and down its road (sped up, like a time-lapse); as `settle` goes
// 0 → 1 it slides to its place in the snapshot and stops there.
export const carAt = (c: Car, t: number, settle: number): { x: number; y: number } => {
  const vertical = c.road.a[0] === c.road.b[0];
  const [lo, hi] = vertical ? [c.road.a[1], c.road.b[1]] : [c.road.a[0], c.road.b[0]];
  const home = vertical ? c.y : c.x;
  const span = hi - lo;
  const raw = (((home - lo + c.off + c.dir * c.speed * t) % (2 * span)) + 2 * span) % (2 * span);
  const free = lo + (raw > span ? 2 * span - raw : raw);
  const p = free + (home - free) * settle;
  return vertical ? { x: c.x, y: p } : { x: p, y: c.y };
};
