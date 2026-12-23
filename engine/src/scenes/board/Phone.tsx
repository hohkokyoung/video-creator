import React from "react";
import { Easing } from "remotion";
import { INK, shade } from "./Pop";
import type { PhoneDef, ScreenDef } from "./schema";

// A phone running our own made-up music app (see schema.ts "phone"). Drawn at 320 × 650 and scaled.
// Covers and artist photos are generated from the names: same name, same picture, every render.

export const PHONE_W = 320;
export const PHONE_H = 650;
const SW = 296; // screen size inside the bezel
const SH = 626;
const font = '-apple-system, "SF Pro Display", "Helvetica Neue", Arial, sans-serif';
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const out = Easing.out(Easing.cubic);
const back = Easing.out(Easing.back(1.6));

const hash = (s: string) => {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
};
const hsl = (h: number, s: number, l: number) => `hsl(${h % 360}, ${s}%, ${l}%)`;

// An album cover: two colours and one bold shape, all picked from the name.
export const Cover: React.FC<{ name: string; size: number; radius?: number }> = ({ name, size, radius = 8 }) => {
  const h = hash(name);
  const a = h % 360;
  const b = (a + 40 + ((h >> 9) % 140)) % 360;
  const kind = (h >> 4) % 4;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{ borderRadius: radius, display: "block", flexShrink: 0 }}>
      <defs>
        <linearGradient id={`c${h}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={hsl(a, 80, 58)} />
          <stop offset="1" stopColor={hsl(b, 70, 32)} />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#c${h})`} />
      {kind === 0 && <circle cx={30 + (h % 40)} cy={40 + ((h >> 3) % 30)} r="26" fill={hsl(b + 180, 90, 70)} opacity="0.85" />}
      {kind === 1 &&
        [0, 1, 2, 3].map((i) => <rect key={i} x={-20 + i * 32} y="-20" width="14" height="160" fill="#fff" opacity="0.25" transform="rotate(30 50 50)" />)}
      {kind === 2 && [34, 22, 10].map((r, i) => <circle key={i} cx="50" cy="55" r={r} fill="none" stroke="#fff" strokeWidth="5" opacity={0.35 + i * 0.2} />)}
      {kind === 3 && <polygon points="50,14 88,86 12,86" fill={hsl(a + 160, 85, 65)} opacity="0.9" />}
    </svg>
  );
};

// An artist photo stand-in: a coloured circle with a head-and-shoulders shape.
export const Avatar: React.FC<{ name: string; size: number }> = ({ name, size }) => {
  const h = hash(name);
  const a = h % 360;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{ display: "block", flexShrink: 0 }}>
      <defs>
        <linearGradient id={`a${h}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={hsl(a, 75, 62)} />
          <stop offset="1" stopColor={hsl(a + 30, 70, 38)} />
        </linearGradient>
        <clipPath id={`k${h}`}>
          <circle cx="50" cy="50" r="50" />
        </clipPath>
      </defs>
      <g clipPath={`url(#k${h})`}>
        <rect width="100" height="100" fill={`url(#a${h})`} />
        <circle cx="50" cy="40" r="19" fill={hsl(a + 200, 30, 18)} opacity="0.85" />
        <ellipse cx="50" cy="100" rx="38" ry="34" fill={hsl(a + 200, 30, 18)} opacity="0.85" />
      </g>
    </svg>
  );
};

const STORY_COLORS = ["#7c3aed", "#ff4f7b", "#0f9d74", "#2f5bff", "#ff7a1a"];

const StatusBar: React.FC<{ dark?: boolean }> = ({ dark }) => (
  <div
    style={{
      height: 34,
      padding: "10px 22px 0",
      display: "flex",
      justifyContent: "space-between",
      fontSize: 15,
      fontWeight: 700,
      color: dark ? "#fff" : "#fff",
      position: "relative",
    }}
  >
    <span>9:41</span>
    <span style={{ letterSpacing: 2 }}>▮▮▮ ▭</span>
  </div>
);

// A made-up banking app's "send money" form. typing: the amount types in, then Send is pressed.
// declined / sent: the form is already filled and a result sheet springs up from the bottom.
const Transfer: React.FC<{ s: Extract<ScreenDef, { kind: "transfer" }>; t: number }> = ({ s, t }) => {
  const typing = s.result === "typing";
  const typed = typing ? out(clamp01((t - 0.3) / 0.9)) : 1;
  const press = typing ? t - 1.4 : -1;
  const dip = press > 0 && press < 0.25 ? 1 - Math.sin((press / 0.25) * Math.PI) * 0.08 : 1;
  const sheet = typing ? 0 : back(clamp01((t - 0.05) / 0.45));
  const bad = s.result === "declined";
  const shake = bad && t > 0.1 && t < 0.7 ? Math.sin(t * 60) * 7 * (1 - (t - 0.1) / 0.6) : 0;
  // Typed like a person would: one more digit at a time (1, 15, 150, 1,500, 15,000).
  const digits = String(Math.round(s.amount));
  const shown = Math.max(typed > 0 ? 1 : 0, Math.ceil(typed * digits.length));
  const amount = shown ? Number(digits.slice(0, shown)).toLocaleString("en-US") : "0";
  const row = (label: string, value: string) => (
    <div style={{ padding: "12px 0", borderBottom: "1px solid #e6e8ef" }}>
      <div style={{ fontSize: 13, color: "#7a8194", fontWeight: 700 }}>{label}</div>
      <div style={{ fontSize: 19, color: "#1b2030", fontWeight: 800, marginTop: 3 }}>{value}</div>
    </div>
  );
  return (
    <div style={{ position: "absolute", inset: 0, background: "#f4f6fb" }}>
      <div style={{ background: "linear-gradient(160deg, #1d4ed8, #0b2a6f)", height: 150, color: "#fff" }}>
        <StatusBar />
        <div style={{ padding: "18px 24px 0", fontSize: 14, fontWeight: 800, letterSpacing: 2, opacity: 0.8 }}>MY BANK</div>
        <div style={{ padding: "4px 24px 0", fontSize: 28, fontWeight: 900 }}>Send money</div>
      </div>
      <div style={{ margin: "-18px 16px 0", background: "#fff", borderRadius: 18, padding: "6px 18px 16px", boxShadow: "0 8px 24px rgba(20,30,60,0.12)" }}>
        {row("To", s.to)}
        {row("Using", s.method)}
        <div style={{ padding: "14px 0 6px" }}>
          <div style={{ fontSize: 13, color: "#7a8194", fontWeight: 700 }}>Amount</div>
          <div style={{ fontSize: 44, color: "#1b2030", fontWeight: 900, letterSpacing: -1, fontVariantNumeric: "tabular-nums", marginTop: 2 }}>
            RM{amount}
            {typing && typed < 1 && <span style={{ opacity: Math.round(t * 4) % 2 ? 1 : 0, color: "#1d4ed8" }}>|</span>}
          </div>
        </div>
      </div>
      <div style={{ margin: "22px 16px 0", height: 58, borderRadius: 16, background: "#1d4ed8", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 21, fontWeight: 900, transform: `scale(${dip})`, opacity: typing && typed < 1 ? 0.55 : 1 }}>
        Send now
      </div>
      {!typing && (
        <>
          <div style={{ position: "absolute", inset: 0, background: `rgba(10,15,30,${0.45 * clamp01(sheet)})` }} />
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: 300,
              background: "#fff",
              borderRadius: "26px 26px 0 0",
              transform: `translateY(${(1 - sheet) * 300}px) translateX(${shake}px)`,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              padding: "28px 24px 0",
              textAlign: "center",
            }}
          >
            <div style={{ width: 84, height: 84, borderRadius: 42, background: bad ? "#ef2b45" : "#12a150", display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${sheet})` }}>
              <svg width="44" height="44" viewBox="0 0 44 44">
                {bad ? (
                  <path d="M12 12 L32 32 M32 12 L12 32" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
                ) : (
                  <path d="M10 23 L19 32 L35 13" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                )}
              </svg>
            </div>
            <div style={{ fontSize: 28, fontWeight: 900, color: "#1b2030", marginTop: 16 }}>{s.title ?? (bad ? "Transfer declined" : "Transfer sent")}</div>
            {s.note && <div style={{ fontSize: 18, fontWeight: 700, color: "#5b6275", marginTop: 8, lineHeight: 1.25 }}>{s.note}</div>}
          </div>
        </>
      )}
    </div>
  );
};

// One screen. t: seconds since it came in. n/i: which story slide this is, for the progress bars.
const Screen: React.FC<{ s: ScreenDef; t: number; i: number; n: number; T: number }> = ({ s, t, i, n, T }) => {
  if (s.kind === "transfer") return <Transfer s={s} t={t} />;
  if (s.kind === "player") {
    // The play button is pressed 0.5 s in: it dips, a ring spreads, and the progress bar starts moving.
    const press = t - 0.5;
    const dip = press > 0 && press < 0.25 ? 1 - Math.sin((press / 0.25) * Math.PI) * 0.12 : 1;
    const ring = clamp01(press / 0.6);
    const playing = press > 0.1;
    const prog = playing ? 0.18 + Math.min(0.6, (press - 0.1) * 0.03) : 0.18;
    const h = hash(s.song);
    return (
      <div style={{ position: "absolute", inset: 0, background: `linear-gradient(${hsl(h % 360, 45, 32)}, #111 70%)`, color: "#fff" }}>
        <StatusBar />
        <div style={{ textAlign: "center", fontSize: 13, letterSpacing: 2, opacity: 0.7, marginTop: 14, fontWeight: 700 }}>NOW PLAYING</div>
        <div style={{ display: "flex", justifyContent: "center", marginTop: 26 }}>
          <div style={{ transform: `scale(${playing ? 1 : 0.92})`, boxShadow: "0 18px 40px rgba(0,0,0,0.5)", borderRadius: 10 }}>
            <Cover name={s.song} size={236} radius={10} />
          </div>
        </div>
        <div style={{ padding: "26px 28px 0" }}>
          <div style={{ fontSize: 27, fontWeight: 900 }}>{s.song}</div>
          <div style={{ fontSize: 19, opacity: 0.7, marginTop: 4 }}>{s.artist}</div>
          <div style={{ marginTop: 22, height: 5, borderRadius: 3, background: "rgba(255,255,255,0.25)" }}>
            <div style={{ width: `${prog * 100}%`, height: "100%", borderRadius: 3, background: "#fff" }} />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, opacity: 0.6, marginTop: 6 }}>
            <span>0:{String(Math.floor(prog * 60)).padStart(2, "0")}</span>
            <span>3:24</span>
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 46, marginTop: 18 }}>
          <svg width="30" height="30" viewBox="0 0 30 30">
            <polygon points="24,5 8,15 24,25" fill="#fff" />
            <rect x="4" y="5" width="4" height="20" fill="#fff" />
          </svg>
          <div style={{ position: "relative", width: 78, height: 78 }}>
            {press > 0 && ring < 1 && (
              <div style={{ position: "absolute", inset: 0, borderRadius: 39, border: "4px solid #fff", transform: `scale(${1 + ring * 0.8})`, opacity: 1 - ring }} />
            )}
            <div
              style={{
                width: 78,
                height: 78,
                borderRadius: 39,
                background: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transform: `scale(${dip})`,
              }}
            >
              {playing ? (
                <svg width="30" height="30" viewBox="0 0 30 30">
                  <rect x="6" y="4" width="6" height="22" rx="1" fill="#111" />
                  <rect x="18" y="4" width="6" height="22" rx="1" fill="#111" />
                </svg>
              ) : (
                <svg width="30" height="30" viewBox="0 0 30 30">
                  <polygon points="8,3 27,15 8,27" fill="#111" />
                </svg>
              )}
            </div>
          </div>
          <svg width="30" height="30" viewBox="0 0 30 30">
            <polygon points="6,5 22,15 6,25" fill="#fff" />
            <rect x="22" y="5" width="4" height="20" fill="#fff" />
          </svg>
        </div>
      </div>
    );
  }

  // Story slides share a look: a bright colour, progress bars along the top, a small "your 2026" label.
  const color = s.color ?? STORY_COLORS[i % STORY_COLORS.length];
  const bars = (
    <div style={{ display: "flex", gap: 5, padding: "8px 16px 0" }}>
      {Array.from({ length: n }, (_, k) => (
        <div key={k} style={{ flex: 1, height: 4, borderRadius: 2, background: "rgba(255,255,255,0.35)" }}>
          <div style={{ width: `${(k < i ? 1 : k === i ? clamp01(t / 4) : 0) * 100}%`, height: "100%", borderRadius: 2, background: "#fff" }} />
        </div>
      ))}
    </div>
  );
  const bg = (
    <>
      <div style={{ position: "absolute", inset: 0, background: `linear-gradient(160deg, ${shade(color, 0.12)}, ${shade(color, -0.35)})` }} />
      {/* Slow drifting shapes, so the slide is never still. */}
      {[0, 1, 2].map((k) => (
        <div
          key={k}
          style={{
            position: "absolute",
            width: 180 + k * 70,
            height: 180 + k * 70,
            borderRadius: "50%",
            background: k === 1 ? "rgba(0,0,0,0.12)" : "rgba(255,255,255,0.12)",
            left: -60 + k * 120 + Math.sin(T * 0.8 + k * 2) * 24,
            top: 330 - k * 150 + Math.cos(T * 0.7 + k) * 24,
          }}
        />
      ))}
    </>
  );
  const head = (title: string) => (
    <div style={{ padding: "26px 24px 0", position: "relative" }}>
      <div style={{ fontSize: 14, fontWeight: 800, letterSpacing: 3, opacity: 0.8 }}>YOUR 2026</div>
      <div style={{ fontSize: 36, fontWeight: 900, lineHeight: 1.05, marginTop: 6, transform: `translateY(${(1 - out(clamp01(t / 0.4))) * 20}px)` }}>
        {title}
      </div>
    </div>
  );

  let body: React.ReactNode = null;
  if (s.kind === "intro") {
    const k = back(clamp01((t - 0.1) / 0.5));
    body = (
      <div style={{ position: "absolute", left: 24, right: 24, top: 190 }}>
        {s.text.split("\n").map((line, j) => (
          <div key={j} style={{ fontSize: 58, fontWeight: 900, lineHeight: 1, letterSpacing: -1, opacity: clamp01(k * 2 - j * 0.3), transform: `translateY(${(1 - k) * (30 + j * 20)}px)` }}>
            {line}
          </div>
        ))}
        {s.sub && <div style={{ fontSize: 19, fontWeight: 700, marginTop: 24, opacity: 0.85 * clamp01((t - 0.5) / 0.3) }}>{s.sub}</div>}
      </div>
    );
  } else if (s.kind === "songs") {
    body = (
      <>
        {head(s.title)}
        <div style={{ padding: "22px 14px 0 18px", position: "relative" }}>
          {s.items.map((name, j) => {
            const a = out(clamp01((t - 0.25 - j * 0.15) / 0.35));
            return (
              <div key={j} style={{ display: "flex", alignItems: "center", gap: 11, height: 84, opacity: a, transform: `translateX(${(1 - a) * 40}px)` }}>
                <div style={{ width: 18, fontSize: 22, fontWeight: 900 }}>{j + 1}</div>
                <Cover name={name} size={j === 0 ? 64 : 56} />
                <div style={{ fontSize: j === 0 ? 22 : 20, fontWeight: j === 0 ? 900 : 700, lineHeight: 1.1 }}>
                  {name}
                </div>
              </div>
            );
          })}
        </div>
      </>
    );
  } else if (s.kind === "artists") {
    const k = back(clamp01((t - 0.2) / 0.5));
    body = (
      <>
        {head(s.title)}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 24, position: "relative" }}>
          <div style={{ transform: `scale(${k}) rotate(${(1 - k) * -20}deg)`, borderRadius: "50%", border: "5px solid #fff" }}>
            <Avatar name={s.items[0]} size={170} />
          </div>
          <div style={{ fontSize: 30, fontWeight: 900, marginTop: 14, opacity: clamp01(k) }}>{s.items[0]}</div>
        </div>
        <div style={{ padding: "18px 26px 0", position: "relative" }}>
          {s.items.slice(1).map((name, j) => {
            const a = out(clamp01((t - 0.6 - j * 0.15) / 0.35));
            return (
              <div key={j} style={{ display: "flex", alignItems: "center", gap: 14, height: 62, opacity: a, transform: `translateX(${(1 - a) * 40}px)` }}>
                <div style={{ width: 20, fontSize: 21, fontWeight: 900 }}>{j + 2}</div>
                <Avatar name={name} size={46} />
                <div style={{ fontSize: 21, fontWeight: 700 }}>{name}</div>
              </div>
            );
          })}
        </div>
      </>
    );
  } else if (s.kind === "stat") {
    const p = out(clamp01((t - 0.2) / 1.3));
    const h = hash(s.title);
    body = (
      <>
        {head(s.title)}
        <div style={{ padding: "40px 24px 0", position: "relative" }}>
          <div style={{ fontSize: 76, fontWeight: 900, letterSpacing: -2, fontVariantNumeric: "tabular-nums", lineHeight: 1 }}>
            {Math.round(s.value * p).toLocaleString("en-US")}
            {s.suffix ?? ""}
          </div>
          <div style={{ fontSize: 21, fontWeight: 800, marginTop: 10, opacity: 0.85, textTransform: "uppercase", letterSpacing: 1.5 }}>{s.label}</div>
        </div>
        {/* Month by month, growing up from the bottom. */}
        <div style={{ position: "absolute", left: 22, right: 22, bottom: 40, height: 170, display: "flex", alignItems: "flex-end", gap: 7 }}>
          {Array.from({ length: 12 }, (_, m) => {
            const v = 0.35 + (((h >> m) & 15) / 15) * 0.65;
            const g = out(clamp01((t - 0.3 - m * 0.06) / 0.5));
            return <div key={m} style={{ flex: 1, height: `${v * g * 100}%`, borderRadius: 5, background: m === 11 ? "#fff" : "rgba(255,255,255,0.45)" }} />;
          })}
        </div>
      </>
    );
  }
  return (
    <div style={{ position: "absolute", inset: 0, color: "#fff", overflow: "hidden" }}>
      {bg}
      <div style={{ position: "relative" }}>
        <StatusBar />
        {bars}
      </div>
      {body}
    </div>
  );
};

// T: board clock. shownAt/goneAt: when the phone came in / was hidden. screenAt(i): when screen i came in.
export const PhoneView: React.FC<{
  p: PhoneDef;
  T: number;
  a: number;
  w: number;
  screenAt: (i: number) => number;
}> = ({ p, T, a, w, screenAt }) => {
  if (a <= 0) return null;
  const sc = p.scale ?? 1;
  // The latest screen that has come in is on top; the one before slides out to the left.
  const order = p.screens.map((_, i) => ({ i, at: screenAt(i) })).filter((x) => x.at <= T).sort((x, y) => x.at - y.at);
  const cur = order[order.length - 1];
  const prev = order[order.length - 2];
  // Two transfer screens in a row swap at once, so the result sheet pops over the same form.
  const sameForm = cur && prev && p.screens[cur.i].kind === "transfer" && p.screens[prev.i].kind === "transfer";
  const slide = cur && !sameForm ? out(clamp01((T - cur.at) / 0.4)) : 1;
  const isStory = (s: ScreenDef) => s.kind !== "player" && s.kind !== "transfer";
  const stories = p.screens.filter(isStory).length;
  const storyIndex = (i: number) => p.screens.slice(0, i).filter(isStory).length;
  const draw = (i: number, x: number) => (
    <div key={i} style={{ position: "absolute", inset: 0, transform: `translateX(${x}px)` }}>
      <Screen s={p.screens[i]} t={T - screenAt(i)} i={storyIndex(i)} n={stories} T={T} />
    </div>
  );
  return (
    <div
      style={{
        position: "absolute",
        left: p.x - (PHONE_W * sc) / 2,
        top: p.y - (PHONE_H * sc) / 2,
        width: PHONE_W,
        height: PHONE_H,
        transformOrigin: "0 0",
        transform: `translateY(${(1 - a) * 40}px) scale(${sc * (0.9 + 0.1 * a)})`,
        opacity: a * (0.12 + 0.88 * w),
        fontFamily: font,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: 50,
          background: INK,
          boxShadow: `${10 * w}px ${12 * w}px 0 rgba(31,35,40,0.35)`,
        }}
      />
      <div style={{ position: "absolute", left: 12, top: 12, width: SW, height: SH, borderRadius: 40, overflow: "hidden", background: "#111" }}>
        {prev && slide < 1 && draw(prev.i, -slide * SW * 0.35)}
        {cur && draw(cur.i, (1 - slide) * SW)}
        {/* The camera notch. */}
        <div style={{ position: "absolute", top: 10, left: SW / 2 - 46, width: 92, height: 26, borderRadius: 13, background: "#000" }} />
      </div>
    </div>
  );
};
