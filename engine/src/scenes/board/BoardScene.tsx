import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { Recipe } from "../../recipe";
import type { Theme } from "../../shared/theme";
import { VisualView, visualSize } from "./Cnn";
import { Icon } from "./icons";
import { PHONE_H, PHONE_W, PhoneView } from "./Phone";
import { INK, PALETTE, PopView, popHeight, shade } from "./Pop";
import type { BoardDef, BoardSceneData } from "./schema";

// Draws one scene of a board (see schema.ts). Everything is worked out on one clock that runs across all
// scenes of the same board, so pieces, focus and camera carry on without a jump at the cuts.
// Recipe defaults are not filled in at render time, so every optional field falls back here.

const PAPER = "#f4f0e6";
const CARD_BG = "#fffdf8";
const FAINT = "#8c877c";
const DOT = "#d6cdb9";
const RED = "#e5322d";

// Where the camera puts things: the safe part of the phone screen (clear of TikTok's buttons and text),
// above the captions.
const VIEW = { x0: 90, x1: 990, y0: 360, y1: 1390 };
const MAX_ZOOM = 2.0;
const APPEAR = 0.45; // seconds for a piece to fade and rise in
const DRAW = 0.6; // seconds for an arrow to draw itself
const FOCUS_FADE = 0.45;
const CAMERA_MOVE = 0.85;
// A new piece comes in a beat after its cue word, so the camera is already on its way there and the piece
// doesn't pop up half off-screen, under the captions.
const LAG = 0.22;
const LEAD = 0.15;
// How visible the pieces not being talked about stay. Low, so a pop or the closing recap sitting over them
// doesn't look cluttered.
const DIM = 0.12;

type Rect = { x: number; y: number; w: number; h: number };
type Cam = { cx: number; cy: number; s: number };
type Event = { t: number; show: string[]; hide: string[]; warn: string[]; focus?: string[]; camera?: string[] };

const ease = Easing.inOut(Easing.cubic);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const linkId = (l: { from: string; to: string; id?: string }) => l.id ?? `${l.from}>${l.to}`;

// ---------- the clock: every step of every scene of this board, in seconds from the video start ----------

const buildEvents = (recipe: Recipe, boardName: string) => {
  const events: Event[] = [];
  let offset = 0;
  const offsets: number[] = [];
  recipe.scenes.forEach((scene) => {
    offsets.push(offset);
    if (scene.type === "board" && scene.board === boardName) {
      const steps = scene.steps ?? [];
      const words = scene.audio?.words ?? [];
      let from = 0;
      steps.forEach((st, k) => {
        let t = ((k + 0.3) / Math.max(1, steps.length)) * scene.seconds * 0.9;
        if (st.at !== undefined) t = st.at;
        else if (st.on) {
          const key = norm(st.on);
          const idx = words.findIndex((w, i) => i >= from && norm(w.text).startsWith(key));
          if (idx >= 0) {
            t = Math.max(0, words[idx].start - 0.08);
            from = idx + 1;
          }
        }
        events.push({ t: offset + t, show: st.show ?? [], hide: st.hide ?? [], warn: st.warn ?? [], focus: st.focus, camera: st.camera });
      });
    }
    offset += scene.seconds;
  });
  events.sort((a, b) => a.t - b.t);
  return { events, offsets };
};

// ---------- geometry ----------

const rectsOf = (def: BoardDef) => {
  const r = new Map<string, Rect>();
  // A box label over ~12 letters wraps onto two lines, so that box is drawn taller to keep the icon inside.
  const boxH = (n: BoardDef["nodes"][number]) => (n.kind === "tag" ? 64 : n.label.length > 12 ? 206 : 170);
  def.nodes.forEach((n) => r.set(n.id, { x: n.x, y: n.y, w: n.w ?? (n.kind === "tag" ? 220 : 260), h: n.h ?? boxH(n) }));
  (def.phones ?? []).forEach((p) => r.set(p.id, { x: p.x, y: p.y, w: PHONE_W * (p.scale ?? 1), h: PHONE_H * (p.scale ?? 1) }));
  (def.cards ?? []).forEach((c) => r.set(c.id, { x: c.x, y: c.y, w: c.w ?? 380, h: 74 + 44 * (c.rows.length + 1) }));
  (def.visuals ?? []).forEach((v) => r.set(v.id, { x: v.x, y: v.y, ...visualSize(v) }));
  // Pops pinned to the screen don't move with the camera, so the camera never frames them.
  (def.pops ?? []).forEach((p) => (p.pin ?? "board") === "board" && r.set(p.id, { x: p.x, y: p.y, w: p.w ?? 460, h: popHeight(p) }));
  (def.links ?? []).forEach((l) => {
    const a = r.get(l.from);
    const b = r.get(l.to);
    if (!a || !b) return;
    const x0 = Math.min(a.x, b.x);
    const y0 = Math.min(a.y, b.y);
    const x1 = Math.max(a.x, b.x);
    const y1 = Math.max(a.y, b.y);
    r.set(linkId(l), { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 });
  });
  return r;
};

// The camera that fits these pieces into the safe view.
const fit = (ids: string[], rects: Map<string, Rect>): Cam | null => {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  ids.forEach((id) => {
    const r = rects.get(id);
    if (!r) return;
    x0 = Math.min(x0, r.x - r.w / 2);
    x1 = Math.max(x1, r.x + r.w / 2);
    y0 = Math.min(y0, r.y - r.h / 2);
    y1 = Math.max(y1, r.y + r.h / 2);
  });
  if (!isFinite(x0)) return null;
  const pad = 36;
  const s = Math.min((VIEW.x1 - VIEW.x0) / (x1 - x0 + pad * 2), (VIEW.y1 - VIEW.y0) / (y1 - y0 + pad * 2), MAX_ZOOM);
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, s };
};

const lerpCam = (a: Cam, b: Cam, p: number): Cam => ({
  cx: a.cx + (b.cx - a.cx) * p,
  cy: a.cy + (b.cy - a.cy) * p,
  // Zoom eases in log space, so zooming in and out feel the same speed.
  s: Math.exp(Math.log(a.s) + (Math.log(b.s) - Math.log(a.s)) * p),
});

// Arrow path between two boxes: straight if they line up, otherwise down/up then across.
const linkPoints = (a: Rect, b: Rect): [number, number][] => {
  const gap = 10;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (Math.abs(dx) <= 12) {
    const s = Math.sign(dy) || 1;
    return [[a.x, a.y + s * (a.h / 2 + gap)], [a.x, b.y - s * (b.h / 2 + gap)]];
  }
  if (Math.abs(dy) <= 12) {
    const s = Math.sign(dx) || 1;
    return [[a.x + s * (a.w / 2 + gap), a.y], [b.x - s * (b.w / 2 + gap), a.y]];
  }
  const sy = Math.sign(dy);
  const sx = Math.sign(dx);
  return [[a.x, a.y + sy * (a.h / 2 + gap)], [a.x, b.y], [b.x - sx * (b.w / 2 + gap), b.y]];
};

const polyLength = (pts: [number, number][]) =>
  pts.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);

const pointAt = (pts: [number, number][], d: number): [number, number] => {
  let left = d;
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (left <= seg) {
      const k = seg ? left / seg : 0;
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k];
    }
    left -= seg;
  }
  return pts[pts.length - 1];
};

// ---------- the state of the board at a moment ----------

const stateAt = (events: Event[], T: number, rects: Map<string, Rect>) => {
  // When each piece appeared (pieces in one step come in one after another).
  const appear = new Map<string, number>();
  events.forEach((e) => {
    if (e.t > T + 5) return;
    e.show.forEach((id, i) => {
      // A cue inside something already on screen ("phone#2", "pop#1") needs no wait for the camera:
      // it starts a touch early, so a swipe or row lands right as the word is said.
      if (!appear.has(id)) appear.set(id, id.includes("#") ? Math.max(0, e.t - LEAD) : e.t + LAG + i * 0.14);
    });
  });

  // When each piece was hidden (the first hide after it came in), and when each box last got a warning.
  const gone = new Map<string, number>();
  const warned = new Map<string, number>();
  events.forEach((e) => {
    e.hide.forEach((id) => {
      const a = appear.get(id);
      if (a !== undefined && e.t >= a && !gone.has(id)) gone.set(id, e.t);
    });
    if (e.t <= T) e.warn.forEach((id) => warned.set(id, e.t));
  });

  // Focus: the latest step that set one, fading from the one before.
  const focusEvents = events.filter((e) => e.focus !== undefined);
  let curI = -1;
  focusEvents.forEach((e, i) => {
    if (e.t <= T) curI = i;
  });
  const cur = curI >= 0 ? focusEvents[curI] : null;
  const prev = curI > 0 ? focusEvents[curI - 1] : null;
  const fp = cur ? ease(clamp01((T - cur.t) / FOCUS_FADE)) : 1;
  const inSet = (set: string[] | undefined, id: string, ends?: [string, string]) =>
    !set || set.length === 0 || set.includes(id) || Boolean(ends && set.includes(ends[0]) && set.includes(ends[1]));
  const weight = (id: string, ends?: [string, string]) => {
    const a = inSet(prev?.focus, id, ends) ? 1 : 0;
    const b = inSet(cur?.focus, id, ends) ? 1 : 0;
    return a + (b - a) * fp;
  };

  // Camera: each step aims somewhere; each move starts from wherever the last one had got to.
  const targets: { t: number; cam: Cam }[] = [];
  const shown: string[] = [];
  let focusNow: string[] = [];
  events.forEach((e) => {
    e.show.forEach((id) => !shown.includes(id) && shown.push(id));
    e.hide.forEach((id) => shown.includes(id) && shown.splice(shown.indexOf(id), 1));
    if (e.focus !== undefined) focusNow = e.focus;
    const ids = e.camera ?? (focusNow.length ? [...focusNow, ...e.show] : shown);
    const cam = fit(ids, rects);
    if (cam) targets.push({ t: e.t, cam });
  });
  let cam: Cam = targets[0]?.cam ?? { cx: 500, cy: 800, s: 1 };
  let start = cam;
  for (let k = 0; k < targets.length; k++) {
    if (targets[k].t > T) break;
    const next = targets[k + 1];
    const seg = (t: number) => lerpCam(start, targets[k].cam, ease(clamp01((t - targets[k].t) / CAMERA_MOVE)));
    if (next && next.t <= T) start = seg(next.t);
    else cam = seg(T);
  }
  return { appear, gone, warned, weight, cam };
};

// ---------- pieces ----------

// How far in a piece is: 0 → 1 as it appears, back to 0 as it is hidden.
const appearOf = (appear: Map<string, number>, id: string, T: number, dur = APPEAR, gone?: Map<string, number>) => {
  const a = appear.get(id);
  if (a === undefined) return 0;
  const g = gone?.get(id);
  const out = g === undefined ? 1 : 1 - clamp01((T - g) / 0.3);
  return Easing.out(Easing.cubic)(clamp01((T - a) / dur)) * out;
};

const NodeView: React.FC<{
  n: BoardDef["nodes"][number];
  r: Rect;
  a: number;
  w: number;
  color: string;
  T: number;
  at: number;
  warnAt: number | undefined;
}> = ({ n, r, a, w, color, T, at, warnAt }) => {
  if (a <= 0) return null;
  const tag = n.kind === "tag";
  // A warned box turns red and shakes, hard at first, then settles.
  const warn = warnAt !== undefined && T >= warnAt;
  const shake = warn ? Math.sin((T - warnAt) * 55) * 10 * Math.max(0.25, 1 - (T - warnAt) / 1.2) : 0;
  const ring = clamp01((T - at) / 0.8);
  const c = warn ? RED : color;
  return (
    <div
      style={{
        position: "absolute",
        left: r.x - r.w / 2,
        top: r.y - r.h / 2,
        width: r.w,
        height: r.h,
        opacity: a * (DIM + (1 - DIM) * w),
        transform: `translate(${shake}px, ${(1 - a) * 26}px) scale(${0.88 + 0.12 * a})`,
      }}
    >
      {/* A ring that pulses out once when the box arrives. */}
      {ring < 1 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: tag ? r.h / 2 : 22,
            border: `4px solid ${c}`,
            transform: `scale(${1 + 0.22 * ring})`,
            opacity: 1 - ring,
          }}
        />
      )}
      <div
        style={{
          position: "absolute",
          inset: 0,
          boxSizing: "border-box",
          border: `3px solid ${tag ? c : INK}`,
          borderRadius: tag ? r.h / 2 : 22,
          background: tag ? c : warn ? "#ffe3de" : CARD_BG,
          // A hard ink shadow on the boxes being talked about: bold, like a printed sticker.
          boxShadow: tag ? `${4 * w}px ${5 * w}px 0 ${INK}` : `${8 * w}px ${9 * w}px 0 ${INK}`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
        }}
      >
        {!tag && (
          <div
            style={{
              width: 76,
              height: 76,
              borderRadius: 20,
              background: `linear-gradient(145deg, ${shade(c, 0.12)}, ${shade(c, -0.18)})`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: `inset 0 -4px 0 ${shade(c, -0.35)}`,
            }}
          >
            <Icon name={n.icon ?? "none"} size={50} color="#fff" fill="rgba(255,255,255,0.25)" />
          </div>
        )}
        <div
          style={{
            fontFamily: '-apple-system, "SF Pro Display", Arial, sans-serif',
            fontSize: tag ? 29 : 28,
            fontWeight: tag ? 900 : 800,
            letterSpacing: tag ? 0.5 : 1.6,
            textTransform: tag ? undefined : "uppercase",
            color: tag ? "#fff" : INK,
            textAlign: "center",
            lineHeight: 1.1,
            padding: "0 10px",
          }}
        >
          {n.label}
        </div>
        {n.sub && !tag && (
          <div style={{ fontFamily: '"SF Mono", Menlo, monospace', fontSize: 21, color: warn ? RED : FAINT, textAlign: "center" }}>{n.sub}</div>
        )}
      </div>
      {warn && (
        <div
          style={{
            position: "absolute",
            top: -26,
            right: -18,
            padding: "6px 14px",
            borderRadius: 18,
            background: RED,
            color: "#fff",
            fontFamily: '-apple-system, "SF Pro Display", Arial, sans-serif',
            fontSize: 24,
            fontWeight: 900,
            letterSpacing: 1.5,
            transform: `rotate(6deg) scale(${Easing.out(Easing.back(2))(clamp01((T - warnAt) / 0.3))})`,
          }}
        >
          OVERLOAD
        </div>
      )}
    </div>
  );
};

const CardView: React.FC<{ c: NonNullable<BoardDef["cards"]>[number]; r: Rect; a: number; w: number; T: number; at: number; accent: string }> = ({
  c,
  r,
  a,
  w,
  T,
  at,
  accent,
}) => {
  if (a <= 0) return null;
  const cell: React.CSSProperties = { flex: 1, padding: "0 8px", whiteSpace: "nowrap", overflow: "hidden" };
  return (
    <div
      style={{
        position: "absolute",
        left: r.x - r.w / 2,
        top: r.y - r.h / 2,
        width: r.w,
        boxSizing: "border-box",
        opacity: a * (DIM + (1 - DIM) * w),
        transform: `translateY(${(1 - a) * 26}px)`,
        border: `3px solid ${INK}`,
        borderRadius: 14,
        boxShadow: `${7 * w}px ${8 * w}px 0 ${INK}`,
        background: CARD_BG,
        fontFamily: '"SF Mono", Menlo, monospace',
        fontSize: 21,
        color: INK,
        overflow: "hidden",
      }}
    >
      <div style={{ padding: "12px 14px", fontSize: 18, fontWeight: 700, letterSpacing: 2, color: "#fff", background: INK }}>
        {c.title.toUpperCase()}
      </div>
      <div style={{ display: "flex", height: 44, alignItems: "center", color: FAINT, fontSize: 18, padding: "0 6px" }}>
        {c.cols.map((h, i) => (
          <div key={i} style={cell}>
            {h}
          </div>
        ))}
      </div>
      {c.rows.map((row, ri) => {
        // Rows type in one after another; the newest glows for a moment.
        const rowT = at + 0.35 + ri * 0.3;
        const ra = clamp01((T - rowT) / 0.2);
        const glow = clamp01(1 - (T - rowT) / 0.8);
        return (
          <div
            key={ri}
            style={{
              display: "flex",
              height: 44,
              alignItems: "center",
              padding: "0 6px",
              opacity: ra,
              background: ra > 0 ? `${accent}${Math.round(glow * 0x40).toString(16).padStart(2, "0")}` : undefined,
              borderTop: `1px solid ${DOT}`,
            }}
          >
            {row.map((v, i) => (
              <div key={i} style={cell}>
                {v}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
};

const LinkView: React.FC<{
  pts: [number, number][];
  d: number;
  w: number;
  label?: string;
  dashed?: boolean;
  T: number;
  accent: string;
  color?: string;
  flow?: boolean;
}> = ({ pts, d, w, label, dashed, T, accent, color, flow = true }) => {
  const ink = color ?? INK;
  const ls = color ? 1.5 : 1; // label size
  if (d <= 0) return null;
  const len = polyLength(pts);
  const path = pts.map((p, i) => `${i ? "L" : "M"}${p[0]},${p[1]}`).join(" ");
  const end = pts[pts.length - 1];
  const before = pts[pts.length - 2];
  const ang = (Math.atan2(end[1] - before[1], end[0] - before[0]) * 180) / Math.PI;
  const tip = pointAt(pts, len * d);
  const mid = pointAt(pts, len / 2);
  const opacity = DIM + (1 - DIM) * w;
  // Three dots flow along a long arrow. In a short gap they would pile up into a blob, so there one dot
  // crosses at an easy pace, fading in and out at the ends.
  const short = len < 150;
  const lap = (T / 1.2) % 1;
  const dots = w <= 0.5 || d < 1 || !flow ? [] : short ? [pointAt(pts, (len - 14) * lap)] : [0, 1, 2].map((k) => pointAt(pts, (T * 260 + (k * len) / 3) % len));
  const dotFade = short ? clamp01(Math.min(lap, 1 - lap) * 5) : 1;
  return (
    <g opacity={opacity}>
      <path
        d={path}
        fill="none"
        stroke={ink}
        strokeWidth={color ? 8 : 4.5}
        strokeLinecap="round"
        strokeDasharray={dashed ? "12 12" : `${len} ${len}`}
        strokeDashoffset={dashed ? 0 : len * (1 - d)}
        opacity={dashed ? d : 1}
      />
      {d > 0.97 ? (
        <polygon points="0,-9 16,0 0,9" fill={ink} transform={`translate(${end[0]},${end[1]}) rotate(${ang}) scale(${color ? 1.9 : 1}) translate(-14,0)`} />
      ) : (
        <circle cx={tip[0]} cy={tip[1]} r={6} fill={accent} />
      )}
      {dots.map((p, k) => (
        <g key={k} opacity={(w - 0.5) * 2 * dotFade}>
          <circle cx={p[0]} cy={p[1]} r={16} fill={accent} opacity={0.25} />
          <circle cx={p[0]} cy={p[1]} r={9} fill={accent} stroke={INK} strokeWidth={2.5} />
        </g>
      ))}
      {label && d > 0.6 && (
        <g transform={color ? `translate(${mid[0] + 30 + label.length * 11.7 + 21},${mid[1]}) scale(${ls})` : `translate(${mid[0]},${mid[1]})`} opacity={clamp01((d - 0.6) / 0.4)}>
          <rect x={-label.length * 7.8 - 14} y={-21} width={label.length * 15.6 + 28} height={42} rx={21} fill={ink} />
          <text textAnchor="middle" dy={8} fontFamily='"SF Mono", Menlo, monospace' fontSize={24} fontWeight={700} fill="#fff">
            {label}
          </text>
        </g>
      )}
    </g>
  );
};

// ---------- the scene ----------

export const BoardScene: React.FC<{ scene: BoardSceneData; recipe: Recipe; theme: Theme; index: number }> = ({
  scene,
  recipe,
  theme,
  index,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const def = recipe.boards?.[scene.board];
  if (!def) throw new Error(`No board named "${scene.board}"`);
  const accent = recipe.theme?.accent ?? "#e0663a";
  const rects = rectsOf(def);
  const { events, offsets } = buildEvents(recipe, scene.board);
  const T = offsets[index] + frame / fps;
  const { appear, gone, warned, weight, cam } = stateAt(events, T, rects);
  const colorOf = new Map<string, string>();
  def.nodes.forEach((n, i) => colorOf.set(n.id, n.color ?? PALETTE[i % PALETTE.length]));
  (def.phones ?? []).forEach((p) => colorOf.set(p.id, "#7c3aed"));
  // An item of a pop waits for its own cue only if some step names it ("pop#2"); otherwise items follow
  // each other a beat apart.
  const named = new Set(events.flatMap((e) => e.show));
  const itemAt = (popId: string) => (i: number) => {
    const key = `${popId}#${i}`;
    if (named.has(key)) return appear.get(key) ?? Infinity;
    return (appear.get(popId) ?? Infinity) + 0.3 + i * 0.35;
  };
  const pops = def.pops ?? [];
  const popColor = (p: (typeof pops)[number], i: number) => p.color ?? PALETTE[(i + 1) % PALETTE.length];
  const popView = (p: (typeof pops)[number], i: number) => (
    <PopView
      key={p.id}
      p={p}
      color={popColor(p, i)}
      T={T}
      shownAt={appear.get(p.id)}
      goneAt={gone.get(p.id)}
      itemAt={itemAt(p.id)}
      w={weight(p.id)}
    />
  );

  const cx = (VIEW.x0 + VIEW.x1) / 2;
  const cy = (VIEW.y0 + VIEW.y1) / 2;
  const tx = cx - cam.cx * cam.s;
  const ty = cy - cam.cy * cam.s;
  // The heading only animates in when it changes, not at every cut.
  const prevScene = recipe.scenes[index - 1];
  const sameHeading = prevScene?.type === "board" && prevScene.heading === scene.heading;
  const headingIn = sameHeading ? 1 : interpolate(frame, [0, 10], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: PAPER,
        // A dot grid that moves with the camera, so every glide is felt.
        backgroundImage: `radial-gradient(${DOT} ${2.2 * cam.s}px, transparent ${2.4 * cam.s}px)`,
        backgroundSize: `${44 * cam.s}px ${44 * cam.s}px`,
        backgroundPosition: `${tx}px ${ty}px`,
        overflow: "hidden",
      }}
    >
      {/* Soft coloured light in two corners, so the paper isn't flat. */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(circle at 8% 12%, ${accent}26 0%, transparent 45%), radial-gradient(circle at 95% 88%, #2f6bff1f 0%, transparent 50%)`,
        }}
      />
      <div style={{ position: "absolute", left: 0, top: 0, transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${cam.s})` }}>
        <svg width={4000} height={4000} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          {(def.links ?? []).map((l) => {
            const a = rects.get(l.from);
            const b = rects.get(l.to);
            if (!a || !b) return null;
            const id = linkId(l);
            return (
              <LinkView
                key={id}
                pts={linkPoints(a, b)}
                d={appearOf(appear, id, T, DRAW, gone)}
                w={weight(id, [l.from, l.to])}
                label={l.label}
                dashed={l.dashed}
                T={T}
                accent={l.color ?? colorOf.get(l.from) ?? accent}
                color={l.color}
                flow={l.flow}
              />
            );
          })}
        </svg>
        {def.nodes.map((n) => (
          <NodeView
            key={n.id}
            n={n}
            r={rects.get(n.id)!}
            a={appearOf(appear, n.id, T, APPEAR, gone)}
            w={weight(n.id)}
            color={colorOf.get(n.id)!}
            T={T}
            at={appear.get(n.id) ?? 0}
            warnAt={warned.get(n.id)}
          />
        ))}
        {(def.cards ?? []).map((c) => (
          <CardView
            key={c.id}
            c={c}
            r={rects.get(c.id)!}
            a={appearOf(appear, c.id, T, APPEAR, gone)}
            w={weight(c.id)}
            T={T}
            at={appear.get(c.id) ?? 0}
            accent={accent}
          />
        ))}
        {(def.phones ?? []).map((p) => (
          <PhoneView
            key={p.id}
            p={p}
            T={T}
            a={appearOf(appear, p.id, T, APPEAR, gone)}
            w={weight(p.id)}
            screenAt={(i) => {
              // Screen 0 is up as soon as the phone is; any other waits for its own cue ("phone#2").
              const key = `${p.id}#${i}`;
              if (named.has(key)) return appear.get(key) ?? Infinity;
              return i === 0 ? appear.get(p.id) ?? Infinity : Infinity;
            }}
          />
        ))}
        {(def.visuals ?? []).map((v) => (
          <VisualView
            key={v.id}
            v={v}
            T={T}
            a={appearOf(appear, v.id, T, APPEAR, gone)}
            w={weight(v.id)}
            stageAt={(i) => appear.get(i === 0 ? v.id : `${v.id}#${i}`) ?? Infinity}
            warnAt={warned.get(v.id)}
            dim={DIM}
          />
        ))}
        {pops.map((p, i) => ((p.pin ?? "board") === "board" ? popView(p, i) : null))}
      </div>
      {/* Paper fade at the bottom, so the captions sit on clean paper. */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 1370,
          bottom: 0,
          background: `linear-gradient(${PAPER}00 0%, ${PAPER} 22%, ${PAPER} 100%)`,
        }}
      />
      {pops.map((p, i) => (p.pin === "screen" ? popView(p, i) : null))}
      {/* Paper fade behind the heading, so faded boxes passing under it don't clash with the words. */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: 380,
          background: `linear-gradient(${PAPER} 0%, ${PAPER} 62%, ${PAPER}00 100%)`,
        }}
      />
      {scene.heading && (
        <div
          style={{
            position: "absolute",
            top: 215,
            left: 90,
            right: 90,
            opacity: headingIn,
            transform: `translateY(${(1 - headingIn) * 12}px)`,
            fontFamily: theme.font,
            fontSize: 50,
            fontWeight: 900,
            color: INK,
            letterSpacing: 0.3,
          }}
        >
          {(() => {
            // "3 · Add up once a night" → a numbered badge and the words.
            const m = /^(\d+)\s*·\s*(.*)$/.exec(scene.heading);
            const badge = m ? m[1] : "★";
            return (
              <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
                <div
                  style={{
                    width: 66,
                    height: 66,
                    borderRadius: 18,
                    flexShrink: 0,
                    background: accent,
                    border: `3px solid ${INK}`,
                    boxShadow: `4px 5px 0 ${INK}`,
                    color: "#fff",
                    fontSize: 38,
                    fontWeight: 900,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transform: `rotate(-4deg) scale(${Easing.out(Easing.back(2))(headingIn)})`,
                  }}
                >
                  {badge}
                </div>
                <div style={{ lineHeight: 1.05 }}>{m ? m[2] : scene.heading}</div>
              </div>
            );
          })()}
        </div>
      )}
    </AbsoluteFill>
  );
};
