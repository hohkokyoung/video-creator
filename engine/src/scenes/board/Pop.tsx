import React from "react";
import { Easing } from "remotion";
import type { PopDef, PopItem } from "./schema";

// The bright "show it" cards (see schema.ts). Every item has a fixed height, so the camera can work out
// the card's size before it is drawn (popHeight) and the two always agree.

export const INK = "#1f2328";
export const PALETTE = ["#ff5a36", "#2f6bff", "#8a4dff", "#0fa56b", "#ff3d8b", "#00a2c7", "#f29d00"];

const PAD = 26;
const TITLE_H = 62;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const back = Easing.out(Easing.back(1.7));

export const itemHeight = (it: PopItem) => {
  switch (it.kind) {
    case "stat":
      return 150;
    case "rank":
      return (it.title ? 46 : 0) + 56 * it.items.length + 8;
    case "check":
      return 62;
    case "chips":
      return 66 * Math.ceil(it.items.length / 3);
    case "crowd":
      return 200;
    case "text":
      return 76;
  }
};

export const popHeight = (p: PopDef) => PAD * 2 + (p.title ? TITLE_H : 0) + p.items.reduce((s, it) => s + itemHeight(it), 0);

// Darken (k<0) or lighten (k>0) a #rrggbb colour.
export const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k);
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
};

const font = '-apple-system, "SF Pro Display", "Helvetica Neue", Arial, sans-serif';

const Item: React.FC<{ it: PopItem; t: number; w: number; color: string }> = ({ it, t, w, color }) => {
  // t: seconds since this item came in.
  const a = clamp01(t / 0.35);
  const inner = w - PAD * 2 - 6; // minus the 3px border on each side
  const style: React.CSSProperties = {
    height: itemHeight(it),
    opacity: a,
    transform: `translateX(${(1 - Easing.out(Easing.cubic)(a)) * -30}px)`,
    color: "#fff",
    fontFamily: font,
  };
  switch (it.kind) {
    case "stat": {
      const p = Easing.out(Easing.cubic)(clamp01(t / 1.3));
      const text = `${it.prefix ?? ""}${Math.round(it.value * p).toLocaleString("en-US")}${it.suffix ?? ""}`;
      const full = `${it.prefix ?? ""}${it.value.toLocaleString("en-US")}${it.suffix ?? ""}`;
      const size = Math.min(96, inner / (full.length * 0.6));
      return (
        <div style={{ ...style, display: "flex", flexDirection: "column", justifyContent: "center" }}>
          <div style={{ fontSize: size, fontWeight: 900, lineHeight: 1, letterSpacing: -1, fontVariantNumeric: "tabular-nums" }}>{text}</div>
          <div style={{ fontSize: 28, fontWeight: 700, opacity: 0.85, marginTop: 10, textTransform: "uppercase", letterSpacing: 1.5 }}>
            {it.label}
          </div>
        </div>
      );
    }
    case "rank":
      return (
        <div style={style}>
          {it.title && (
            <div style={{ height: 46, fontSize: 24, fontWeight: 800, letterSpacing: 2, opacity: 0.8, textTransform: "uppercase" }}>{it.title}</div>
          )}
          {it.items.map((s, i) => {
            const ra = clamp01((t - i * 0.16) / 0.3);
            return (
              <div key={i} style={{ height: 56, display: "flex", alignItems: "center", gap: 16, opacity: ra, transform: `translateX(${(1 - ra) * 24}px)` }}>
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    background: i === 0 ? "#fff" : "rgba(255,255,255,0.22)",
                    color: i === 0 ? color : "#fff",
                    fontSize: 24,
                    fontWeight: 900,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  {i + 1}
                </div>
                <div style={{ fontSize: i === 0 ? 36 : 31, fontWeight: i === 0 ? 900 : 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {s}
                </div>
              </div>
            );
          })}
        </div>
      );
    case "check": {
      const ok = it.ok ?? true;
      const pop = back(clamp01(t / 0.4));
      return (
        <div style={{ ...style, display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              flexShrink: 0,
              background: ok ? "#fff" : INK,
              color: ok ? color : "#ff6b5a",
              fontSize: 30,
              fontWeight: 900,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transform: `scale(${pop})`,
            }}
          >
            {ok ? "✓" : "✕"}
          </div>
          <div style={{ fontSize: 33, fontWeight: 800, textDecoration: ok ? undefined : "line-through", opacity: ok ? 1 : 0.75 }}>{it.text}</div>
        </div>
      );
    }
    case "chips":
      return (
        <div style={{ ...style, display: "flex", flexWrap: "wrap", alignContent: "flex-start" }}>
          {it.items.map((s, i) => {
            const ca = back(clamp01((t - i * 0.12) / 0.35));
            return (
              <div key={i} style={{ width: inner / 3, height: 66, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div
                  style={{
                    padding: "8px 16px",
                    borderRadius: 26,
                    background: "rgba(255,255,255,0.95)",
                    color,
                    fontSize: 25,
                    fontWeight: 800,
                    transform: `scale(${ca})`,
                    whiteSpace: "nowrap",
                  }}
                >
                  {s}
                </div>
              </div>
            );
          })}
        </div>
      );
    case "crowd": {
      const count = it.count ?? 160;
      // Columns picked so each person gets a roughly square cell.
      const cols = Math.max(4, Math.round(Math.sqrt((count * inner) / 200)));
      const rows = Math.ceil(count / cols);
      const cw = inner / cols;
      const ch = 200 / rows;
      return (
        <svg width={inner} height={200} style={{ display: "block", opacity: a }}>
          {Array.from({ length: count }, (_, i) => {
            // People fill in from the middle out, fast, like a crowd arriving.
            const c = i % cols;
            const r = Math.floor(i / cols);
            const d = Math.hypot(c - cols / 2, (r - rows / 2) * 1.4) / (cols / 2);
            const k = back(clamp01((t - d * 0.9) / 0.3));
            if (k <= 0) return null;
            const x = c * cw + cw / 2;
            const y = r * ch + ch / 2;
            const s = Math.min(cw, ch) * 0.46 * k;
            return (
              <g key={i} transform={`translate(${x},${y})`} fill={(i * 7) % 11 === 0 ? INK : "#fff"} opacity={0.95}>
                <circle cy={-s * 0.55} r={s * 0.42} />
                <rect x={-s * 0.6} y={-s * 0.05} width={s * 1.2} height={s * 0.85} rx={s * 0.4} />
              </g>
            );
          })}
        </svg>
      );
    }
    case "text":
      return <div style={{ ...style, display: "flex", alignItems: "center", fontSize: 40, fontWeight: 900, lineHeight: 1.05 }}>{it.text}</div>;
  }
};

const hashTilt = (id: string) => {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return ((Math.abs(h) % 5) - 2) * 0.8;
};

// T: the board clock. shownAt: when the card came in. goneAt: when it was hidden (or undefined).
// itemAt(i): when item i comes in. w: focus weight (0 faded, 1 sharp).
export const PopView: React.FC<{
  p: PopDef;
  color: string;
  T: number;
  shownAt: number | undefined;
  goneAt: number | undefined;
  itemAt: (i: number) => number;
  w: number;
}> = ({ p, color, T, shownAt, goneAt, itemAt, w }) => {
  if (shownAt === undefined || T < shownAt) return null;
  const inP = back(clamp01((T - shownAt) / 0.5));
  const outP = goneAt === undefined ? 0 : Easing.in(Easing.cubic)(clamp01((T - goneAt) / 0.3));
  if (outP >= 1) return null;
  const pw = p.w ?? 460;
  const h = popHeight(p);
  const tilt = p.tilt ?? hashTilt(p.id);
  const s = (0.55 + 0.45 * inP) * (1 - 0.3 * outP);
  return (
    <div
      style={{
        position: "absolute",
        left: p.x - pw / 2,
        top: p.y - h / 2,
        width: pw,
        height: h,
        boxSizing: "border-box",
        padding: PAD,
        borderRadius: 30,
        border: `3px solid ${INK}`,
        background: `linear-gradient(145deg, ${shade(color, 0.08)} 0%, ${color} 45%, ${shade(color, -0.28)} 100%)`,
        boxShadow: `10px 12px 0 ${INK}`,
        opacity: clamp01(inP * 3) * (1 - outP) * (0.25 + 0.75 * w),
        transform: `rotate(${tilt * (2 - inP)}deg) scale(${s})`,
        overflow: "hidden",
      }}
    >
      {/* A soft shine across the top, so the card reads as glossy rather than flat. */}
      <div
        style={{
          position: "absolute",
          left: -40,
          top: -120,
          width: pw + 80,
          height: 220,
          borderRadius: "50%",
          background: "rgba(255,255,255,0.14)",
        }}
      />
      {p.title && (
        <div
          style={{
            position: "relative",
            height: TITLE_H,
            fontFamily: font,
            fontSize: 34,
            fontWeight: 900,
            color: "#fff",
            letterSpacing: 0.5,
          }}
        >
          {p.title}
        </div>
      )}
      <div style={{ position: "relative" }}>
        {p.items.map((it, i) => (
          <Item key={i} it={it} t={T - itemAt(i)} w={pw} color={color} />
        ))}
      </div>
    </div>
  );
};
