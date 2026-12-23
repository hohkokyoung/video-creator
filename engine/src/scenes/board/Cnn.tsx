import React from "react";
import { Easing } from "remotion";
import { C, CAT, KERNEL, N, P, TRAINING, at2, at3, conv, mirror, pixels, pool, relu, softmax } from "./cnnMath";
import type { Grid } from "./cnnMath";
import { CITY_SIZE, CityBody } from "./City";
import { NEIGHBOURS_SIZE, NeighboursBody } from "./Neighbours";
import { INK } from "./Pop";
import type { VisualDef } from "./schema";

// The moving pictures for "how a CNN works" (see `visuals` in schema.ts). Each has a fixed size
// (visualSize), so the camera can frame it before it is drawn. Like the phone, each goes through stages:
// a step that shows "<id>#1" moves it on to stage 1.

const BG = "#fffdf8";
const RED = "#e5322d";
const ORANGE = "#ff5a36";
const BLUE = "#2f6bff";
const GREEN = "#0fa56b";
const font = '-apple-system, "SF Pro Display", "Helvetica Neue", Arial, sans-serif';
const mono = '"SF Mono", Menlo, monospace';
const HEAD = 50;
const PAD = 14;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const out = Easing.out(Easing.cubic);
const back = Easing.out(Easing.back(1.7));
const show = (v: number) => String(Math.round(v)).replace("-", "−");

const PATCH = { r: 11, c: 3, rows: 4, cols: 8 }; // the piece of the cat shown as numbers (around an eye)
const PATCH_CELL = 84;
const SPOT = { r: 13, c: 3 }; // where the worked sum is done: the left cheek

const bodySize = (v: VisualDef): [number, number] => {
  switch (v.kind) {
    case "grid":
      return [v.size ?? 440, v.size ?? 440];
    case "patch":
      return [PATCH.cols * PATCH_CELL, PATCH.rows * PATCH_CELL];
    case "calc":
      return [820, 360];
    case "poolcalc":
      return [380, 240];
    case "dense":
      return [760, 420];
    case "features":
      return [640, 190];
    case "bars":
      return [680, 250];
    case "learn":
      return [820, 440];
    case "city":
      return [CITY_SIZE, CITY_SIZE];
    case "neighbours":
      return NEIGHBOURS_SIZE;
  }
};
export const visualSize = (v: VisualDef) => {
  const [w, h] = bodySize(v);
  return { w: w + PAD * 2, h: h + PAD * 2 + HEAD };
};

// ---------- the cat as a smooth picture ----------

const poly = (t: number[][]) => t.map((p) => p.join(",")).join(" ");
const CatPicture: React.FC = () => (
  <g>
    <rect width={N} height={N} fill="#7cc4e8" />
    <circle cx={20} cy={4} r={7} fill="#9ad4f0" />
    <ellipse {...CAT.body} fill="#e8893a" />
    {[CAT.ear, mirror(CAT.ear)].map((t, i) => (
      <polygon key={i} points={poly(t)} fill="#f29a48" stroke="#f29a48" strokeWidth={0.5} strokeLinejoin="round" />
    ))}
    {[CAT.earIn, mirror(CAT.earIn)].map((t, i) => (
      <polygon key={i} points={poly(t)} fill="#f7b6a5" />
    ))}
    <rect x={CAT.head.x} y={CAT.head.y} width={CAT.head.w} height={CAT.head.h} rx={CAT.head.r} fill="#f29a48" />
    {CAT.stripes.map(([x, y, w, h], i) => (
      <rect key={i} x={x} y={y} width={w} height={h} rx={0.4} fill="#c96a22" />
    ))}
    <ellipse {...CAT.muzzle} fill="#fff1dd" />
    {[CAT.eye.cx, N - CAT.eye.cx].map((cx) => (
      <g key={cx}>
        <ellipse cx={cx} cy={CAT.eye.cy} rx={CAT.eye.rx} ry={CAT.eye.ry} fill="#20242a" />
        <circle cx={cx + 0.45} cy={CAT.eye.cy - 0.6} r={0.45} fill="#fff" />
      </g>
    ))}
    <polygon points={poly(CAT.nose)} fill="#d6566b" stroke="#d6566b" strokeWidth={0.3} strokeLinejoin="round" />
    <path d="M12,16.8 V17.5 M10.6,17.6 Q11.4,18.5 12,17.5 Q12.6,18.5 13.4,17.6" fill="none" stroke="#20242a" strokeWidth={0.22} strokeLinecap="round" />
    {[-1, 1].map((s) =>
      [0, 1].map((k) => (
        <line key={`${s}${k}`} x1={12 + s * 3.6} y1={16.6 + k * 0.9} x2={12 + s * 8} y2={15.9 + k * 1.9} stroke="#fff" strokeWidth={0.16} />
      )),
    )}
  </g>
);

const grey = (v: number) => `rgb(${v},${v},${v})`;
// Feature-map colours: ink for zero, orange for positive, blue for negative.
const mapColor = (v: number, max: number) => {
  const k = Math.min(1, Math.abs(v) / max) ** 0.75;
  const to = v >= 0 ? [255, 122, 60] : [70, 130, 255];
  const from = [29, 33, 40];
  return `rgb(${from.map((f, i) => Math.round(f + (to[i] - f) * k)).join(",")})`;
};

const Cells: React.FC<{ g: Grid; size: number; color: (v: number) => string; upTo?: number }> = ({ g, size, color, upTo }) => {
  const n = g.length;
  const s = size / n;
  return (
    <g>
      {g.flatMap((row, r) =>
        row.map((v, c) =>
          upTo !== undefined && r * n + c > upTo ? null : (
            <rect key={`${r}-${c}`} x={c * s} y={r * s} width={s - 0.8} height={s - 0.8} fill={color(v)} />
          ),
        ),
      )}
    </g>
  );
};

// A window sliding over an n × n map, slow at first so the eye can follow it, then fast.
const scanIndex = (t: number, n: number, dur: number) => Math.min(n * n - 1, Math.floor(n * n * clamp01(t / dur) ** 2.2));
const SCAN = { conv: 3, pool: 1.4 };

// ---------- small grid of numbers ----------

const NumberGrid: React.FC<{
  values: (string | number)[];
  cols: number;
  cell: number;
  x: number;
  y: number;
  fill: (i: number) => string;
  ink?: (i: number) => string;
  inAt?: (i: number) => number; // 0 → 1 for each cell
  fontSize?: number;
}> = ({ values, cols, cell, x, y, fill, ink, inAt, fontSize = 30 }) => (
  <g transform={`translate(${x},${y})`}>
    {values.map((v, i) => {
      const a = inAt ? inAt(i) : 1;
      if (a <= 0) return null;
      const cx = (i % cols) * cell + cell / 2;
      const cy = Math.floor(i / cols) * cell + cell / 2;
      return (
        <g key={i} transform={`translate(${cx},${cy}) scale(${a})`}>
          <rect x={-cell / 2 + 2} y={-cell / 2 + 2} width={cell - 4} height={cell - 4} rx={8} fill={fill(i)} stroke={INK} strokeWidth={2} />
          <text textAnchor="middle" dy={fontSize * 0.36} fontFamily={mono} fontSize={fontSize} fontWeight={700} fill={ink ? ink(i) : INK}>
            {typeof v === "number" ? show(v) : v}
          </text>
        </g>
      );
    })}
  </g>
);

const Big: React.FC<{ x: number; y: number; children: React.ReactNode; size?: number; color?: string; a?: number; anchor?: "start" | "middle" | "end" }> = ({
  x,
  y,
  children,
  size = 44,
  color = INK,
  a = 1,
  anchor = "middle",
}) => (
  <text x={x} y={y} textAnchor={anchor} fontFamily={font} fontSize={size} fontWeight={900} fill={color} opacity={clamp01(a)}>
    {children}
  </text>
);

const kernelFill = (v: number) => (v > 0.15 ? "#ffd3c4" : v < -0.15 ? "#cfdcff" : "#f1ece0");

// ---------- the pictures ----------

type StageAt = (i: number) => number;
type BodyProps<K extends VisualDef["kind"]> = { v: Extract<VisualDef, { kind: K }>; T: number; stageAt: StageAt };

const GridBody: React.FC<BodyProps<"grid">> = ({ v, T, stageAt }) => {
  const size = v.size ?? 440;
  const stages = v.stages;
  let i = 0;
  stages.forEach((_, k) => {
    if (T >= stageAt(k)) i = Math.max(i, k);
  });
  const st = stages[i];
  const prev = stages[i - 1];
  const t = T - stageAt(i);
  const a = prev?.shift ?? 0;
  // The cat moves a whole pixel at a time, as it would in a real picture.
  const shift = Math.round(a + ((st.shift ?? 0) - a) * Easing.inOut(Easing.cubic)(clamp01(t / 0.8)));
  const g = pixels(shift);

  if (v.of === "cat") {
    const s = size / N;
    const photo = st.look === "photo";
    const melting = !photo && prev?.look === "photo" ? clamp01(t / 1.1) : 1;
    const idx = st.scan ? scanIndex(t, C, SCAN.conv) : -1;
    const win = st.scan ? { r: Math.floor(idx / C), c: idx % C } : st.hold ? SPOT : null;
    const box = st.box ? back(clamp01(t / 0.45)) : 0;
    return (
      <g>
        {(photo || melting < 1) && (
          <svg width={size} height={size} viewBox={`0 0 ${N} ${N}`}>
            <CatPicture />
          </svg>
        )}
        {!photo && (
          <g>
            {g.flatMap((row, r) =>
              row.map((val, c) =>
                // The picture breaks into pixels from the top left corner to the bottom right.
                (r + c) / (2 * N) > melting ? null : <rect key={`${r}-${c}`} x={c * s} y={r * s} width={s - 0.8} height={s - 0.8} fill={grey(val)} />,
              ),
            )}
          </g>
        )}
        {box > 0 && (
          <g opacity={clamp01(box)} transform={`translate(${size / 2},${size / 2}) scale(${1.15 - 0.15 * box}) translate(${-size / 2},${-size / 2})`}>
            <rect x={3.6 * s} y={2 * s} width={16.8 * s} height={19 * s} rx={10} fill="none" stroke={GREEN} strokeWidth={7} />
            <rect x={3.6 * s - 3} y={2 * s - 22} width={92} height={46} rx={10} fill={GREEN} />
            <Big x={3.6 * s + 43} y={2 * s + 12} size={32} color="#fff">
              cat
            </Big>
          </g>
        )}
        {st.zoom && (
          <rect x={PATCH.c * s} y={PATCH.r * s} width={PATCH.cols * s} height={PATCH.rows * s} fill="none" stroke={ORANGE} strokeWidth={6} rx={4} opacity={clamp01(t / 0.3)} />
        )}
        {win && <rect x={win.c * s - 1} y={win.r * s - 1} width={3 * s + 2} height={3 * s + 2} fill={`${ORANGE}40`} stroke={ORANGE} strokeWidth={6} rx={4} />}
      </g>
    );
  }

  // After ReLU the blues drain away, rather than blinking out.
  const signed = conv(g);
  const drained = st.look === "relu" ? (prev?.look === "relu" ? 1 : clamp01(t / 0.7)) : 0;
  const m = signed.map((row) => row.map((x) => (x < 0 ? x * (1 - drained) : x)));
  if (v.of === "pool") {
    const pooled = pool(relu(signed));
    const upTo = st.blank ? -1 : st.scan ? scanIndex(t, P, SCAN.pool) : P * P;
    return (
      <g>
        <rect width={size} height={size} fill="#e9e2d2" />
        <Cells g={pooled} size={size} color={(x) => mapColor(x, 400)} upTo={upTo} />
      </g>
    );
  }
  const s = size / C;
  const upTo = st.blank ? -1 : st.scan ? scanIndex(t, C, SCAN.conv) : C * C;
  const pi = st.poolScan ? scanIndex(t, P, SCAN.pool) : -1;
  return (
    <g>
      <rect width={size} height={size} fill="#e9e2d2" />
      <Cells g={m} size={size} color={(x) => mapColor(x, 400)} upTo={upTo} />
      {st.poolScan && (
        <rect x={(pi % P) * 2 * s - 2} y={Math.floor(pi / P) * 2 * s - 2} width={2 * s + 3} height={2 * s + 3} fill="none" stroke="#fff" strokeWidth={6} rx={4} />
      )}
      {st.hold && <rect x={6 * s - 2} y={16 * s - 2} width={2 * s + 3} height={2 * s + 3} fill="none" stroke="#fff" strokeWidth={6} rx={4} />}
    </g>
  );
};

const PatchBody: React.FC<BodyProps<"patch">> = ({ T, stageAt }) => {
  const g = pixels();
  const vals = Array.from({ length: PATCH.rows * PATCH.cols }, (_, i) => g[PATCH.r + Math.floor(i / PATCH.cols)][PATCH.c + (i % PATCH.cols)]);
  const t = T - stageAt(0);
  return (
    <NumberGrid
      values={vals}
      cols={PATCH.cols}
      cell={PATCH_CELL}
      x={0}
      y={0}
      fontSize={32}
      fill={(i) => grey(vals[i])}
      ink={(i) => (vals[i] < 130 ? "#fff" : INK)}
      inAt={(i) => back(clamp01((t - 0.15 - ((i % PATCH.cols) + Math.floor(i / PATCH.cols)) * 0.06) / 0.3))}
    />
  );
};

// The worked sum. Stage 0: the kernel. 1: the pixels under it. 2: each pair multiplied. 3: all added up.
const CalcBody: React.FC<BodyProps<"calc">> = ({ T, stageAt }) => {
  const px = at3(pixels(), SPOT.r, SPOT.c);
  const prod = px.map((p, i) => p * KERNEL[i]);
  const sum = prod.reduce((a, b) => a + b, 0);
  const since = (i: number) => T - stageAt(i);
  const pop = (i: number, gap = 0.04) => (k: number) => back(clamp01((since(i) - k * gap) / 0.3));
  const cell = 76;
  const w = cell * 3;
  const gap = (820 - w * 3) / 2;
  const y = 44;
  const label = (x: number, text: string, i: number) => (
    <Big x={x + w / 2} y={28} size={25} color="#6f6a5f" a={since(i) / 0.3}>
      {text}
    </Big>
  );
  return (
    <g>
      {label(0, "PIXELS", 1)}
      {label(w + gap, "KERNEL", 0)}
      {label((w + gap) * 2, "MULTIPLIED", 2)}
      <NumberGrid values={px} cols={3} cell={cell} x={0} y={y} fill={(i) => grey(px[i])} ink={(i) => (px[i] < 130 ? "#fff" : INK)} inAt={pop(1)} />
      <NumberGrid values={KERNEL} cols={3} cell={cell} x={w + gap} y={y} fill={(i) => kernelFill(KERNEL[i])} inAt={pop(0)} />
      <NumberGrid values={prod} cols={3} cell={cell} x={(w + gap) * 2} y={y} fill={(i) => kernelFill(prod[i])} inAt={pop(2, 0.09)} fontSize={27} />
      <Big x={w + gap / 2} y={y + w / 2 + 16} a={since(1) / 0.3}>
        ×
      </Big>
      <Big x={w * 2 + gap * 1.5} y={y + w / 2 + 16} a={since(2) / 0.3}>
        =
      </Big>
      {since(3) > 0 && (
        <g transform={`translate(410,322) scale(${back(clamp01(since(3) / 0.4))})`}>
          <rect x={-250} y={-36} width={500} height={72} rx={36} fill={ORANGE} stroke={INK} strokeWidth={3} />
          <Big x={0} y={16} size={44} color="#fff">
            add them up = {Math.round(sum * out(clamp01(since(3) / 0.8)))}
          </Big>
        </g>
      )}
    </g>
  );
};

const PoolCalcBody: React.FC<BodyProps<"poolcalc">> = ({ T, stageAt }) => {
  // The same 2 × 2 block that is outlined on the map (the cat's chin, after it moved 3 pixels right).
  const vals = at2(relu(conv(pixels(3))), 16, 6);
  const best = vals.indexOf(Math.max(...vals));
  const t1 = T - stageAt(1);
  const on = clamp01(t1 / 0.25);
  return (
    <g>
      <NumberGrid
        values={vals}
        cols={2}
        cell={100}
        x={0}
        y={20}
        fontSize={36}
        fill={(i) => (i === best ? "#ffb49c" : "#f1ece0")}
        ink={(i) => (i === best || on === 0 ? INK : `rgba(31,35,40,${1 - 0.7 * on})`)}
        inAt={(i) => back(clamp01((T - stageAt(0) - 0.15 - i * 0.07) / 0.3))}
      />
      <Big x={232} y={134} a={on}>
        →
      </Big>
      {t1 > 0 && (
        <g transform={`translate(320,120) scale(${back(clamp01(t1 / 0.4))})`}>
          <rect x={-58} y={-50} width={116} height={100} rx={14} fill={ORANGE} stroke={INK} strokeWidth={3} />
          <Big x={0} y={15} size={42} color="#fff">
            {vals[best]}
          </Big>
        </g>
      )}
    </g>
  );
};

// Every input wired to every neuron. The wires pile up until you can't see through them.
const DenseBody: React.FC<BodyProps<"dense"> & { warnAt?: number }> = ({ T, stageAt, warnAt }) => {
  const ins = 26;
  const outs = 14;
  const t = T - stageAt(0) - 0.25;
  const hot = warnAt !== undefined && T >= warnAt;
  const x0 = (i: number) => 20 + (i * 720) / (ins - 1);
  const x1 = (j: number) => 50 + (j * 660) / (outs - 1);
  return (
    <g>
      {Array.from({ length: outs }, (_, j) => {
        const p = out(clamp01((t - j * 0.12) / 0.5));
        return Array.from({ length: ins }, (_, i) =>
          p <= 0 ? null : (
            <line
              key={`${i}-${j}`}
              x1={x0(i)}
              y1={64}
              x2={x0(i) + (x1(j) - x0(i)) * p}
              y2={64 + 270 * p}
              stroke={hot ? RED : ["#ff5a36", "#2f6bff", "#8a4dff", "#0fa56b"][j % 4]}
              strokeWidth={hot ? 2.6 : 1.6}
              opacity={hot ? 0.75 : 0.5}
            />
          ),
        );
      })}
      {Array.from({ length: ins }, (_, i) => (
        <rect key={i} x={x0(i) - 10} y={46} width={20} height={20} rx={4} fill={grey(pixels()[13][Math.min(N - 1, i)])} stroke={INK} strokeWidth={2.5} />
      ))}
      {Array.from({ length: outs }, (_, j) => (
        <circle key={j} cx={x1(j)} cy={348} r={17} fill={hot ? RED : "#fff"} stroke={INK} strokeWidth={3.5} />
      ))}
      <Big x={380} y={26} size={27} color="#6f6a5f">
        150,528 numbers in
      </Big>
      <Big x={380} y={406} size={27} color="#6f6a5f">
        1,000 neurons
      </Big>
    </g>
  );
};

const CatCrop: React.FC<{ x: number; box: string; a: number }> = ({ x, box, a }) => (
  <g transform={`translate(${x + 85},95) scale(${a})`}>
    <clipPath id={`crop${box.replace(/[ .]/g, "-")}`}>
      <rect x={-85} y={-85} width={170} height={170} rx={10} />
    </clipPath>
    <g clipPath={`url(#crop${box.replace(/[ .]/g, "-")})`}>
      <svg x={-85} y={-85} width={170} height={170} viewBox={box}>
        <CatPicture />
      </svg>
    </g>
    <rect x={-85} y={-85} width={170} height={170} rx={10} fill="none" stroke={INK} strokeWidth={4} />
  </g>
);

const FeaturesBody: React.FC<BodyProps<"features">> = ({ v, T, stageAt }) => {
  const a = (i: number) => back(clamp01((T - stageAt(0) - 0.2 - i * 0.18) / 0.4));
  if (v.of === "face") return <CatCrop x={235} box="3 2 18 18" a={a(0)} />;
  if (v.of === "parts") return <g>{["4.2 2.3 5.8 5.8", "7 11.2 4 4", "9.2 14.6 5.6 5.6"].map((b, i) => <CatCrop key={b} x={i * 235} box={b} a={a(i)} />)}</g>;
  return (
    <g>
      {[0, 90, 45, -45].map((deg, i) => (
        <g key={deg} transform={`translate(${70 + i * 166.6},95) scale(${a(i)})`}>
          <clipPath id={`edge${i}`}>
            <rect x={-70} y={-70} width={140} height={140} rx={10} />
          </clipPath>
          <g clipPath={`url(#edge${i})`}>
            <rect x={-70} y={-70} width={140} height={140} fill="#1d2128" />
            <rect x={0} y={-120} width={120} height={240} fill="#e9e2d2" transform={`rotate(${deg})`} />
            <line x1={0} y1={-120} x2={0} y2={120} stroke={ORANGE} strokeWidth={14} transform={`rotate(${deg})`} />
          </g>
          <rect x={-70} y={-70} width={140} height={140} rx={10} fill="none" stroke={INK} strokeWidth={4} />
        </g>
      ))}
    </g>
  );
};

// Raw scores first; stage 1 turns them into percentages with the real softmax sum.
const BarsBody: React.FC<BodyProps<"bars">> = ({ v, T, stageAt }) => {
  const pct = softmax(v.items.map((i) => i.score));
  const top = Math.max(...v.items.map((i) => i.score));
  const t1 = T - stageAt(1);
  const p = out(clamp01(t1 / 0.9));
  const row = 250 / v.items.length;
  return (
    <g>
      {v.items.map((it, i) => {
        const a = out(clamp01((T - stageAt(0) - 0.2 - i * 0.15) / 0.5));
        const raw = (it.score / top) * 0.75;
        const w = 380 * (raw + (pct[i] - raw) * p) * a;
        const y = i * row + row / 2;
        return (
          <g key={it.label} opacity={a}>
            <Big x={0} y={y + 13} size={38} anchor="start">
              {it.label}
            </Big>
            <rect x={110} y={y - 25} width={400} height={50} rx={12} fill="#ece5d5" />
            <rect x={110} y={y - 25} width={Math.max(12, w)} height={50} rx={12} fill={i === 0 ? GREEN : "#9a9486"} stroke={INK} strokeWidth={3} />
            <Big x={680} y={y + 14} size={i === 0 && t1 > 0 ? 48 : 38} color={i === 0 && t1 > 0 ? GREEN : INK} anchor="end">
              {t1 > 0 ? `${(pct[i] * 100 * p).toFixed(i === 0 ? 0 : 1)}%` : it.score.toFixed(1)}
            </Big>
          </g>
        );
      })}
    </g>
  );
};

// A kernel being learned for real (see TRAINING). Stage 0: random. Stage 1: training runs.
const LearnBody: React.FC<BodyProps<"learn">> = ({ T, stageAt }) => {
  const t = T - stageAt(1);
  const p = clamp01(t / 3.2);
  // Steps go by slowly at first and then quickly, because the early nudges change the most.
  const step = p <= 0 ? 0 : Math.min(TRAINING.length - 1, Math.round(1000 ** p - 1 + p));
  const { k, loss } = TRAINING[step];
  const m = conv(pixels(), k.map((v) => v));
  // Random weights also react to plain brightness, so centre the map on its background to show the pattern.
  const base = k.reduce((s, v) => s + v * 120, 0);
  const err = loss / TRAINING[0].loss;
  const cell = 100;
  return (
    <g>
      <NumberGrid
        values={k.map((v) => (Math.abs(v) < 0.05 ? "0.0" : v.toFixed(1).replace("-", "−")))}
        cols={3}
        cell={cell}
        x={0}
        y={0}
        fontSize={34}
        fill={(i) => kernelFill(k[i])}
        inAt={(i) => back(clamp01((T - stageAt(0) - 0.2 - i * 0.04) / 0.3))}
      />
      <Big x={405} y={166}>
        →
      </Big>
      <g transform="translate(480,0)">
        <Cells g={m.map((row) => row.map((v) => v - base))} size={300} color={(v) => mapColor(v, 400)} />
      </g>
      <Big x={0} y={352} size={28} color="#6f6a5f" anchor="start">
        ERROR
      </Big>
      <Big x={780} y={352} size={28} color="#6f6a5f" anchor="end">
        {`nudge ${step.toLocaleString("en-US")}`}
      </Big>
      <rect x={0} y={372} width={780} height={46} rx={14} fill="#ece5d5" />
      <rect x={0} y={372} width={Math.max(14, 780 * err)} height={46} rx={14} fill={err > 0.1 ? RED : GREEN} stroke={INK} strokeWidth={3} />
    </g>
  );
};

// ---------- the card around each picture ----------

export const VisualView: React.FC<{ v: VisualDef; T: number; a: number; w: number; stageAt: StageAt; warnAt?: number; dim: number }> = ({
  v,
  T,
  a,
  w,
  stageAt,
  warnAt,
  dim,
}) => {
  if (a <= 0) return null;
  const size = visualSize(v);
  const hot = warnAt !== undefined && T >= warnAt;
  const shake = hot ? Math.sin((T - warnAt) * 55) * 10 * Math.max(0, 1 - (T - warnAt) / 1.2) : 0;
  // A stage can rename the card, e.g. "Feature map" becomes "After ReLU".
  let title = v.title;
  if (v.kind === "grid") v.stages.forEach((s, i) => T >= stageAt(i) && s.title && (title = s.title));
  const body = () => {
    switch (v.kind) {
      case "grid":
        return <GridBody v={v} T={T} stageAt={stageAt} />;
      case "patch":
        return <PatchBody v={v} T={T} stageAt={stageAt} />;
      case "calc":
        return <CalcBody v={v} T={T} stageAt={stageAt} />;
      case "poolcalc":
        return <PoolCalcBody v={v} T={T} stageAt={stageAt} />;
      case "dense":
        return <DenseBody v={v} T={T} stageAt={stageAt} warnAt={warnAt} />;
      case "features":
        return <FeaturesBody v={v} T={T} stageAt={stageAt} />;
      case "bars":
        return <BarsBody v={v} T={T} stageAt={stageAt} />;
      case "learn":
        return <LearnBody v={v} T={T} stageAt={stageAt} />;
      case "city":
        return <CityBody T={T} stageAt={stageAt} />;
      case "neighbours":
        return <NeighboursBody T={T} stageAt={stageAt} />;
    }
  };
  return (
    <div
      style={{
        position: "absolute",
        left: v.x - size.w / 2,
        top: v.y - size.h / 2,
        width: size.w,
        height: size.h,
        opacity: a * (dim + (1 - dim) * w),
        transform: `translate(${shake}px, ${(1 - a) * 26}px) scale(${0.92 + 0.08 * a})`,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          boxSizing: "border-box",
          borderRadius: 18,
          overflow: "hidden",
          background: hot ? "#ffe3de" : BG,
          boxShadow: `0 0 0 3px ${hot ? RED : INK}, ${8 * w}px ${10 * w}px 0 3px ${INK}`,
        }}
      >
        <div
          style={{
            height: HEAD,
            background: hot ? RED : INK,
            color: "#fff",
            fontFamily: mono,
            fontSize: 23,
            fontWeight: 700,
            letterSpacing: 1.5,
            display: "flex",
            alignItems: "center",
            padding: "0 16px",
            whiteSpace: "nowrap",
          }}
        >
          {title.toUpperCase()}
          {v.kind === "grid" && v.of === "conv" && (
            // What the map's colours mean.
            <div style={{ marginLeft: "auto", display: "flex", gap: 14, alignItems: "center" }}>
              {[["plus", "#ff7a3c"], ["minus", "#4682ff"]].map(([name, c]) => (
                <div key={name} style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 20, letterSpacing: 0 }}>
                  <div style={{ width: 20, height: 20, borderRadius: 5, background: c }} />
                  {name}
                </div>
              ))}
            </div>
          )}
        </div>
        <svg width={size.w - PAD * 2} height={size.h - HEAD - PAD * 2} style={{ position: "absolute", left: PAD, top: HEAD + PAD, overflow: "visible" }}>
          {body()}
        </svg>
      </div>
      {hot && (
        <div
          style={{
            position: "absolute",
            top: -28,
            right: -14,
            padding: "8px 20px",
            borderRadius: 20,
            background: RED,
            border: `3px solid ${INK}`,
            color: "#fff",
            fontFamily: font,
            fontSize: 36,
            fontWeight: 900,
            letterSpacing: 1.5,
            transform: `rotate(6deg) scale(${back(clamp01((T - warnAt) / 0.3))})`,
          }}
        >
          OVERLOAD
        </div>
      )}
    </div>
  );
};
