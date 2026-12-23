import React from "react";
import { Easing } from "remotion";
import {
  BLOCKS, BRIDGE_Y, byRoad, CARS, CELLS, CLOSEST, CLOSEST_ROUTE, EDGE, RIVER_HALF, ROADS, WINNER, WINNER_ROUTE,
  carAt, hexCorners, minutes, pathLength, riverX, seeded, straight,
} from "./cityMath";
import type { Pt } from "./cityMath";
import { INK } from "./Pop";

// The city map for "how a ride app finds your driver" (a `visuals` kind, see schema.ts). It goes through stages:
// 0 the city, cars driving. 1 a line to every car. 2 cut into hexagons, cars stop (a snapshot). 3 the rider's cell
// and the ring around it. 4 the closest car. 5 its way by road. 6 its minutes. 7 the minutes of all 35 cars.
// 8 the winner. 9 its way by road and its minutes.
// The board's camera can only frame the whole card, so the close-ups happen in here (VIEWS).

export const CITY_SIZE = 900;
const RED = "#e5322d";
const GREEN = "#0fa56b";
const BLUE = "#2f6bff";
const ORANGE = "#ff5a36";
const TINTS = ["#ffc53d", "#ffffff", "#8a4dff", "#3aa0ff", "#ff8a5c"];
const font = '-apple-system, "SF Pro Display", "Helvetica Neue", Arial, sans-serif';
const mono = '"SF Mono", Menlo, monospace';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ease = Easing.inOut(Easing.cubic);
const back = Easing.out(Easing.back(1.7));

// What part of the city fills the card, by stage: middle and width in metres.
const WHOLE = { cx: 200, cy: 0, w: 4500 };
const RING = { cx: 350, cy: 60, w: 2860 };
const DETOUR = { cx: -150, cy: 480, w: 2060 };
const VIEWS = [WHOLE, WHOLE, WHOLE, RING, DETOUR, DETOUR, DETOUR, RING, DETOUR, DETOUR];
const ZOOM = 0.9; // seconds
const SETTLE = 2.2; // seconds the cars take to slide to their snapshot place

// ---------- the ground: worked out once, in metres ----------

const riverPath = (half: number) => {
  const ys = Array.from({ length: 2 * EDGE / 60 + 1 }, (_, i) => -EDGE + i * 60);
  const side = (s: number, list: number[]) => list.map((y) => `${riverX(y) + s * half},${y}`);
  return `M${[...side(-1, ys), ...side(1, [...ys].reverse())].join("L")}Z`;
};
const WATER = riverPath(RIVER_HALF);
const BANK = riverPath(RIVER_HALF + 32);

const GROUND = (() => {
  const rnd = seeded(5);
  const parks: { x: number; y: number; w: number; h: number }[] = [];
  const trees: { x: number; y: number; r: number }[] = [];
  const houses: { x: number; y: number; w: number; h: number; c: string }[] = [];
  const colours = ["#e3d9c4", "#dcd1ba", "#e9dfcb", "#d8cfbd", "#e6d5c0"];
  BLOCKS.forEach(({ x0, x1, y0, y1 }) => {
    const [x, y, w, h] = [x0 + 34, y0 + 34, x1 - x0 - 68, y1 - y0 - 68];
    if (rnd() < 0.13) {
      parks.push({ x, y, w, h });
      for (let i = 0; i < 16; i++) trees.push({ x: x + 25 + rnd() * (w - 50), y: y + 25 + rnd() * (h - 50), r: 15 + rnd() * 13 });
      return;
    }
    const cols = Math.max(1, Math.round(w / 95));
    const rows = Math.max(1, Math.round(h / 95));
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        if (rnd() < 0.08) continue;
        const [cw, ch] = [w / cols, h / rows];
        const [iw, ih] = [cw * (0.68 + rnd() * 0.2), ch * (0.68 + rnd() * 0.2)];
        houses.push({ x: x + i * cw + (cw - iw) / 2, y: y + j * ch + (ch - ih) / 2, w: iw, h: ih, c: colours[Math.floor(rnd() * colours.length)] });
      }
  });
  return { parks, trees, houses };
})();

const Ground = React.memo(() => (
  <g>
    <rect x={-EDGE} y={-EDGE} width={2 * EDGE} height={2 * EDGE} fill="#f3ecdc" />
    {GROUND.parks.map((p, i) => <rect key={i} x={p.x} y={p.y} width={p.w} height={p.h} rx={26} fill="#bfe0a8" />)}
    {GROUND.trees.map((t, i) => <circle key={i} cx={t.x} cy={t.y} r={t.r} fill="#86bf72" />)}
    {GROUND.houses.map((h, i) => <rect key={i} x={h.x} y={h.y} width={h.w} height={h.h} rx={7} fill={h.c} />)}
    <path d={BANK} fill="#d9e6c4" />
    <path d={WATER} fill="#79c3ec" />
    {["#c9bea6", "#ffffff"].map((c, k) =>
      ROADS.map((r, i) => (
        <line key={`${k}-${i}`} x1={r.a[0]} y1={r.a[1]} x2={r.b[0]} y2={r.b[1]} stroke={c} strokeWidth={(r.main ? 54 : 38) + (k ? 0 : 12)} />
      )),
    )}
    {/* The only bridge: railings and planks over the water. */}
    <g transform={`translate(${riverX(BRIDGE_Y)},${BRIDGE_Y})`}>
      <rect x={-125} y={-46} width={250} height={92} rx={10} fill="#8b5e3c" />
      <rect x={-125} y={-29} width={250} height={58} fill="#fff6e2" />
    </g>
  </g>
));

// Where each cell's name goes: the spot near its middle that is furthest from any car (and from the rider).
const ID_SPOT = new Map(
  CELLS.map((c): [string, Pt] => {
    let best: Pt = c.centre;
    let score = -1;
    for (let dx = -200; dx <= 200; dx += 40)
      for (let dy = -240; dy <= 240; dy += 40) {
        const [x, y] = [c.centre[0] + dx, c.centre[1] + dy];
        const room = Math.min(...CARS.map((k) => Math.hypot((k.x - x) * 0.8, k.y - y)), Math.hypot(x, y + 130) * 0.6);
        const s = Math.min(room, 190) - Math.hypot(dx, dy) * 0.12;
        if (s > score) [best, score] = [[x, y], s];
      }
    return [c.key, best];
  }),
);

// Where each of the 35 minute labels sits in the RING view, in pixels from its car: nudged apart until none overlap.
const MIN_W = 54;
const MIN_H = 32;
const MIN_LABELS = (() => {
  const k = CITY_SIZE / RING.w;
  const list = CARS.filter((c) => CELLS.some((o) => o.key === c.cell && o.ring <= 1)).map((c) => ({ c, x: c.x * k, y: c.y * k }));
  for (let n = 0; n < 200; n++)
    list.forEach((a, i) =>
      list.slice(i + 1).forEach((b) => {
        const ox = MIN_W + 5 - Math.abs(a.x - b.x);
        const oy = MIN_H + 5 - Math.abs(a.y - b.y);
        if (ox <= 0 || oy <= 0) return;
        const [first, second] = (ox < oy ? a.x <= b.x : a.y <= b.y) ? [a, b] : [b, a];
        if (ox < oy) [first.x, second.x] = [first.x - ox / 2, second.x + ox / 2];
        else [first.y, second.y] = [first.y - oy / 2, second.y + oy / 2];
      }),
    );
  return list.map(({ c, x, y }) => ({ c, dx: x - c.x * k, dy: y - c.y * k }));
})();

// ---------- pieces that keep their size on screen while the map zooms ----------

const CarIcon: React.FC<{ x: number; y: number; angle: number; color: string; k?: number; opacity?: number }> = ({ x, y, angle, color, k = 1, opacity = 1 }) => (
  <g transform={`translate(${x},${y}) rotate(${angle}) scale(${k})`} opacity={opacity}>
    <rect x={-12} y={-7} width={24} height={14} rx={4.5} fill={color} stroke={INK} strokeWidth={2.2} />
    <rect x={1} y={-4.6} width={5} height={9.2} rx={1.5} fill={INK} opacity={0.75} />
    <rect x={-8.5} y={-4.6} width={3.4} height={9.2} rx={1.2} fill={INK} opacity={0.5} />
  </g>
);

const Label: React.FC<{ x: number; y: number; text: string; color: string; a: number; size?: number; ink?: string }> = ({ x, y, text, color, a, size = 40, ink = "#fff" }) => {
  if (a <= 0) return null;
  const w = text.length * size * 0.56 + size * 0.9;
  return (
    <g transform={`translate(${x},${y}) scale(${back(clamp01(a))})`}>
      <rect x={-w / 2 + 4} y={-size * 0.78 + 5} width={w} height={size * 1.56} rx={size * 0.45} fill={INK} />
      <rect x={-w / 2} y={-size * 0.78} width={w} height={size * 1.56} rx={size * 0.45} fill={color} stroke={INK} strokeWidth={3} />
      <text textAnchor="middle" dy={size * 0.35} fontFamily={font} fontSize={size} fontWeight={900} fill={ink}>{text}</text>
    </g>
  );
};

const Pin: React.FC<{ x: number; y: number; a: number; k: number }> = ({ x, y, a, k }) => (
  <g transform={`translate(${x},${y - (1 - Easing.out(Easing.bounce)(clamp01(a))) * 160}) scale(${k})`} opacity={clamp01(a * 5)}>
    <ellipse cx={0} cy={1} rx={13} ry={5} fill={INK} opacity={0.3} />
    <path d="M0,0 C-7,-17 -26,-25 -26,-46 A26,26 0 1 1 26,-46 C26,-25 7,-17 0,0Z" fill={RED} stroke={INK} strokeWidth={3.5} />
    <circle cx={0} cy={-52} r={7.5} fill="#fff" />
    <path d="M-13,-31 a13,12 0 0 1 26,0Z" fill="#fff" />
  </g>
);

const Route: React.FC<{ pts: Pt[]; at: (p: Pt) => Pt; p: number; color: string }> = ({ pts, at, p, color }) => {
  if (p <= 0) return null;
  const s = pts.map(at);
  const d = `M${s.map((q) => q.join(",")).join("L")}`;
  const len = pathLength(s);
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${len * p} ${len + 50}`}>
      <path d={d} stroke={INK} strokeWidth={20} />
      <path d={d} stroke={color} strokeWidth={13} />
    </g>
  );
};

export const CityBody: React.FC<{ T: number; stageAt: (i: number) => number }> = ({ T, stageAt }) => {
  const since = (i: number) => T - stageAt(i);
  const p = (i: number, dur = 0.4, delay = 0) => clamp01((since(i) - delay) / dur); // −Infinity is clamped to 0

  // The view: each stage glides on from the one before.
  let v = VIEWS[0];
  for (let i = 1; i < VIEWS.length; i++) {
    const k = ease(p(i, ZOOM));
    if (k <= 0) continue;
    const n = VIEWS[i];
    v = { cx: v.cx + (n.cx - v.cx) * k, cy: v.cy + (n.cy - v.cy) * k, w: v.w * (n.w / v.w) ** k };
  }
  const m = CITY_SIZE / v.w; // pixels per metre
  const at = ([x, y]: Pt): Pt => [(x - v.cx) * m + CITY_SIZE / 2, (y - v.cy) * m + CITY_SIZE / 2];
  const icon = 1 + 0.85 * clamp01((m - 0.2) / 0.24); // cars grow a little in the close-ups

  // Cars start sliding to their place just before the snapshot, so they stand still when the cells draw in.
  const settle = ease(clamp01((since(2) + SETTLE) / SETTLE));
  const cells = p(2, 0.01);
  const ring = p(3);
  const story = p(4);
  // While all 35 cars show their minutes, the first car's route steps back.
  const all = p(7) * (1 - p(8));
  const me = at([0, 0]);
  const near = new Set(CELLS.filter((c) => c.ring <= 1).map((c) => c.key));
  const lines = p(2, 0.4) > 0 ? 1 - p(2, 0.4) : 1;
  const is = (c: { x: number; y: number }, o: Pt) => c.x === o[0] && c.y === o[1];

  return (
    <g>
      <clipPath id="city-card"><rect width={CITY_SIZE} height={CITY_SIZE} rx={10} /></clipPath>
      <g clipPath="url(#city-card)">
        <g transform={`translate(${CITY_SIZE / 2},${CITY_SIZE / 2}) scale(${m}) translate(${-v.cx},${-v.cy})`}>
          <Ground />
        </g>

        {/* Cells: they draw outwards from the rider. */}
        {cells > 0 && CELLS.map((c) => {
          const a = p(2, 0.45, c.ring * 0.22);
          if (a <= 0) return null;
          const mine = c.ring <= 1;
          const lit = mine ? p(3, 0.35, c.ring === 0 ? 0 : 0.5) : 0;
          const pts = hexCorners(c.centre, 0.6 + 0.4 * back(a)).map(at);
          return (
            <g key={c.key} opacity={a}>
              <polygon
                points={pts.map((q) => q.join(",")).join(" ")}
                fill={mine ? (c.ring === 0 ? ORANGE : "#ffc53d") : "#f4f0e6"}
                fillOpacity={mine ? 0.1 + lit * (0.24 - 0.12 * story) : 0.1 + (0.62 - 0.4 * story) * ring}
                stroke={lit > 0 ? ORANGE : "#5a3fd6"}
                strokeWidth={3 + 3 * lit}
                strokeOpacity={mine ? 1 - 0.45 * story : 1 - 0.7 * ring}
                strokeLinejoin="round"
              />
            </g>
          );
        })}

        {/* A line to every car: the obvious way. */}
        {since(1) > 0 && lines > 0 && CARS.map((c, i) => {
          const k = p(1, 0.5, (i % 97) * 0.012);
          if (k <= 0) return null;
          const q = carAt(c, T - stageAt(0), settle);
          const [x, y] = at([q.x, q.y]);
          return <line key={i} x1={me[0]} y1={me[1]} x2={me[0] + (x - me[0]) * k} y2={me[1] + (y - me[1]) * k} stroke={RED} strokeWidth={2.4} opacity={0.55 * lines} />;
        })}

        <g opacity={1 - all}><Route pts={CLOSEST_ROUTE} at={at} p={ease(p(5, 2))} color={RED} /></g>
        <Route pts={WINNER_ROUTE} at={at} p={ease(p(9, 0.8))} color={GREEN} />

        {CARS.map((c, i) => {
          const [a, b] = [is(c, CLOSEST), is(c, WINNER)];
          const q = carAt(c, T - stageAt(0), settle);
          const [x, y] = at([q.x, q.y]);
          if (x < -30 || y < -30 || x > CITY_SIZE + 30 || y > CITY_SIZE + 30) return null;
          const vertical = c.road.a[0] === c.road.b[0];
          const hero = a ? p(4, 0.4, 0.3) : b ? p(8) : 0;
          const o = near.has(c.cell) ? 1 - 0.55 * story * (1 - all) : 1 - 0.85 * ring;
          return (
            <CarIcon key={i} x={x} y={y} angle={(vertical ? 90 : 0) + (c.dir < 0 ? 180 : 0)}
              color={hero > 0 ? (a ? RED : GREEN) : TINTS[c.tint]} k={icon * (1 + 0.55 * back(hero))} opacity={o + (1 - o) * hero} />
          );
        })}

        {/* Cell IDs, on top of the cars so they can always be read. */}
        {cells > 0 && story < 1 && CELLS.map((c) => {
          const mine = c.ring <= 1;
          const o = clamp01(p(2, 0.35, c.ring * 0.22 + 0.25)) * (mine ? 1 : 1 - ring) * (1 - story);
          if (o <= 0) return null;
          const [x, y] = at(ID_SPOT.get(c.key)!);
          const f = 25 + 11 * (mine ? ring : 0);
          return (
            <g key={c.key} transform={`translate(${x},${y})`} opacity={o}>
              <rect x={-f * 0.95} y={-f * 0.72} width={f * 1.9} height={f * 1.44} rx={f * 0.35} fill="#fffdf8" stroke={INK} strokeWidth={2.5} />
              <text textAnchor="middle" dy={f * 0.35} fontFamily={mono} fontWeight={800} fontSize={f} fill={INK}>{c.id}</text>
            </g>
          );
        })}

        {/* The closest car, as the crow flies. */}
        {story > 0 && (() => {
          const e = at(CLOSEST);
          const k = ease(p(4, 0.6, 0.6));
          return (
            <g opacity={1 - all}>
              <line x1={me[0]} y1={me[1]} x2={me[0] + (e[0] - 26 - me[0]) * k} y2={e[1]} stroke={INK} strokeWidth={7} strokeDasharray="16 11" />
              <Label x={(me[0] + e[0]) / 2} y={me[1] + 50} size={34} text={`${straight(...CLOSEST)} m`} color="#fffdf8" ink={INK} a={p(4, 0.35, 0.9)} />
            </g>
          );
        })()}
        <Pin x={me[0]} y={me[1]} a={clamp01((T - stageAt(0) - 0.5) / 0.7)} k={1.05 + 0.35 * clamp01((m - 0.2) / 0.24)} />

        {since(5) > 0 && (() => {
          const b = at([200, BRIDGE_Y]);
          const l = at([200, 720]);
          return (
            <g opacity={1 - all}>
              <Label x={b[0]} y={b[1] + 58} text="only bridge" color="#8b5e3c" size={30} a={p(5, 0.35, 0.5)} />
              <Label x={l[0]} y={l[1]} text={`${minutes(pathLength(CLOSEST_ROUTE))} min`} color={RED} size={46} a={p(6, 0.35)} />
            </g>
          );
        })()}
        {since(8) > 0 && (() => {
          const l = at([-420, -235]);
          const e = at(WINNER);
          const k = ease(p(8, 0.6, 0.3));
          const far = Math.round(straight(...WINNER) / 10) * 10;
          return (
            <g>
              <line x1={me[0]} y1={me[1]} x2={me[0] + (e[0] + 26 - me[0]) * k} y2={me[1] + (e[1] + 10 - me[1]) * k} stroke={INK} strokeWidth={7} strokeDasharray="16 11" />
              <Label x={(me[0] + e[0]) / 2 - 10} y={(me[1] + e[1]) / 2 + 50} text={`${far} m`} color="#fffdf8" ink={INK} size={34} a={p(8, 0.35, 0.7)} />
              <Label x={l[0]} y={l[1] - 58} text={`${minutes(pathLength(WINNER_ROUTE))} min`} color={GREEN} size={46} a={p(9, 0.35, 0.15)} />
            </g>
          );
        })()}

        {/* The drive time of each of the 35 cars, greener = quicker. */}
        {all > 0 && MIN_LABELS.map(({ c, dx, dy }, i) => {
          const min = minutes(byRoad(c.x, c.y));
          const [x, y] = at([c.x, c.y]);
          return (
            <g key={i} transform={`translate(${x + dx},${y + dy}) scale(${back(p(7, 0.3, 0.45 + min * 0.05))})`} opacity={1 - p(8)}>
              <rect x={-MIN_W / 2} y={-MIN_H / 2} width={MIN_W} height={MIN_H} rx={9} fill={min < 6 ? GREEN : min < 11.5 ? "#f29d00" : RED} stroke={INK} strokeWidth={2.5} />
              <text textAnchor="middle" dy={8} fontFamily={font} fontSize={22} fontWeight={900} fill="#fff">{min.toFixed(1)}</text>
            </g>
          );
        })}
        {all > 0 && <Label x={150} y={CITY_SIZE - 42} text="minutes by road" color="#fffdf8" ink={INK} size={28} a={all} />}

        {cells > 0 && story < 1 && (
          <g opacity={1 - story}>
            <Label x={118} y={CITY_SIZE - 42} text="snapshot" color={BLUE} size={30} a={p(2, 0.35, 0.2)} />
          </g>
        )}
      </g>
    </g>
  );
};
