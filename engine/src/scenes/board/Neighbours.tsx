import React from "react";
import { Easing } from "remotion";
import { INK } from "./Pop";

// Why hexagons (a `visuals` kind, see schema.ts). Stage 0: a hexagon and its six neighbours, all one step away.
// Stage 1: a square, whose four corner neighbours are 1.41 steps away (√2).

export const NEIGHBOURS_SIZE: [number, number] = [860, 900];
const RED = "#e5322d";
const GREEN = "#0fa56b";
const font = '-apple-system, "SF Pro Display", "Helvetica Neue", Arial, sans-serif';
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const back = Easing.out(Easing.back(1.7));
const out = Easing.out(Easing.cubic);
const STEP = 142; // one step: centre to centre

type Pt = [number, number];
const hex = ([cx, cy]: Pt, k = 1) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = ((60 * i - 30) * Math.PI) / 180;
    const r = (STEP / Math.sqrt(3)) * k;
    return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
  }).join(" ");
const HEX_AROUND = Array.from({ length: 6 }, (_, i): Pt => {
  const a = (60 * i * Math.PI) / 180;
  return [STEP * Math.cos(a), STEP * Math.sin(a)];
});
const SQUARE_AROUND: Pt[] = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([x, y]) => [x * STEP, y * STEP]);

const Arrow: React.FC<{ to: Pt; p: number; color: string }> = ({ to, p, color }) => {
  if (p <= 0) return null;
  const len = Math.hypot(...to);
  const [ux, uy] = [to[0] / len, to[1] / len];
  const [a, b] = [22, 22 + (len - 34) * out(p)];
  return (
    <g stroke={color} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" fill="none">
      <line x1={ux * a} y1={uy * a} x2={ux * b} y2={uy * b} />
      <polyline points={`${ux * b - 19 * ux - 14 * uy},${uy * b - 19 * uy + 14 * ux} ${ux * b},${uy * b} ${ux * b - 19 * ux + 14 * uy},${uy * b - 19 * uy - 14 * ux}`} />
    </g>
  );
};

const Say: React.FC<{ x: number; y: number; big: string; small: string; color: string; a: number }> = ({ x, y, big, small, color, a }) => (
  <g opacity={clamp01(a)} fontFamily={font}>
    <text x={x} y={y} fontSize={62} fontWeight={900} fill={color}>{big}</text>
    <text x={x} y={y + 44} fontSize={33} fontWeight={700} fill={INK}>{small}</text>
  </g>
);

export const NeighboursBody: React.FC<{ T: number; stageAt: (i: number) => number }> = ({ T, stageAt }) => {
  const t = (i: number, delay: number, dur = 0.35) => clamp01((T - stageAt(i) - delay) / dur);
  return (
    <g>
      <g transform="translate(240,225)">
        {[[0, 0] as Pt, ...HEX_AROUND].map((c, i) => {
          const a = t(0, 0.15 + i * 0.07);
          return a > 0 && <polygon key={i} points={hex(c, 0.95 * back(a))} fill={i ? "#ffe3a1" : "#ffb49c"} stroke={INK} strokeWidth={4} strokeLinejoin="round" />;
        })}
        {HEX_AROUND.map((c, i) => <Arrow key={i} to={c} p={t(0, 1 + i * 0.13)} color={GREEN} />)}
        <circle r={13} fill={INK} opacity={t(0, 0.6)} />
      </g>
      <Say x={520} y={215} big="1 step" small="to all 6 neighbours" color={GREEN} a={t(0, 1.7)} />

      <g transform="translate(240,672)">
        {[[0, 0] as Pt, ...SQUARE_AROUND].map(([x, y], i) => {
          const a = t(1, i * 0.05);
          const s = STEP * 0.95 * back(a);
          return a > 0 && <rect key={i} x={x - s / 2} y={y - s / 2} width={s} height={s} rx={8} fill={i === 0 ? "#ffb49c" : i < 5 ? "#ffe3a1" : "#ffd6d0"} stroke={INK} strokeWidth={4} />;
        })}
        {SQUARE_AROUND.map((c, i) => <Arrow key={i} to={c} p={t(1, i < 4 ? 0.45 : 0.8)} color={i < 4 ? GREEN : RED} />)}
        <circle r={13} fill={INK} opacity={t(1, 0.3)} />
      </g>
      <Say x={520} y={620} big="1 step" small="to the 4 sides" color={GREEN} a={t(1, 0.6)} />
      <Say x={520} y={770} big="1.41 steps" small="to the 4 corners" color={RED} a={t(1, 1)} />
    </g>
  );
};
