import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { Recipe } from "../../recipe";
import { Marked } from "../../shared/Marked";
import type { Theme } from "../../shared/theme";
import { Backdrop } from "./Backdrop";
import { CalmScene } from "./CalmScene";
import { AMBER, CREDIT_ROOM, CREDIT_TOP, FONT, GREEN, ORANGE, RED, SHADOW, YELLOW } from "./look";
import { linesOf } from "./fit";
import { newsSceneSchema, type NewsHeader, type NewsMark, type NewsSceneData } from "./schema";

// The news look (notes/news-look-v2-plan.md). Every scene uses the same zones (1080×1920):
//   150        top line + brand (phone apps cover the top ~130 px)
//   225–~440   headline stack, the same size in every scene
//   500–1270   the content stack, always top-anchored at 500, x 60–960 (the right edge is left for the apps'
//              like/comment buttons). Order: logo row, lead, frame, source, hero, pills, logos, note.
//   1288       credit line (small; lower down, the apps' post text would cover it)
//   1330       captions (drawn by Video.tsx); apps cover the bottom ~370 px.
// Each kind of piece has exactly one size. Lead, hero and pills must fit on one line, and the stack must end by
// 1270: if not, the render fails with a message saying what to shorten (see useFitCheck).

export const NEWS_CAPTION_TOP = 1330;
const STACK_TOP = 500;
const STACK_BOTTOM = 1270;
const LEFT = 60;
const WIDTH = 900;
const GAP = 24;
const TEXT = 44; // lead and pill text
const HERO = 84;
const NOTE = 30;

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

const pieceNames = (scene: NewsSceneData) => [
  ...(scene.logo ? ["logo"] : []),
  ...(scene.lead ? ["lead"] : []),
  ...(scene.frame ? ["frame"] : []),
  ...(scene.source ? ["source"] : []),
  ...(scene.hero ? ["hero"] : []),
  ...scene.items.map((_, i) => `item${i}`),
  ...(scene.logos.length ? ["logos"] : []),
  ...(scene.note ? ["note"] : []),
];

// When each piece comes in, in seconds from the scene start. Pieces named in a step come in on its cue word;
// the rest come in one after another from the start.
const pieceTimes = (scene: NewsSceneData) => {
  const words = scene.audio?.words ?? [];
  const times: Record<string, number> = {};
  let from = 0;
  scene.steps.forEach((st, k) => {
    let t = ((k + 0.3) / Math.max(1, scene.steps.length)) * scene.seconds * 0.9;
    if (st.at !== undefined) t = st.at;
    else if (st.on) {
      const key = norm(st.on);
      const idx = words.findIndex((w, i) => i >= from && norm(w.text).startsWith(key));
      if (idx >= 0) {
        t = Math.max(0, words[idx].start - 0.08);
        from = idx + 1;
      }
    }
    st.show.forEach((n) => (times[n] = t));
  });
  let next = 0.15;
  pieceNames(scene).forEach((n) => {
    if (times[n] === undefined) {
      times[n] = next;
      next += 0.18;
    }
  });
  // The lead names the scene's topic: it is up straight after the cut, so the screen never sits empty.
  if (scene.lead) times.lead = 0;
  return times;
};

// Fails the render if a one-line piece wraps or the stack runs into the captions, naming the piece and scene.
const useFitCheck = (stack: React.RefObject<HTMLDivElement | null>, index: number) => {
  React.useLayoutEffect(() => {
    const el = stack.current;
    if (!el) return;
    const problems: string[] = [];
    el.querySelectorAll<HTMLElement>("[data-oneline]").forEach((line) => {
      const rects = linesOf(line);
      if (rects > 1) problems.push(`${line.dataset.oneline} "${line.textContent}" wraps onto ${rects} lines: shorten it`);
    });
    const bottom = STACK_TOP + el.offsetHeight;
    if (bottom > STACK_BOTTOM) problems.push(`the content ends at y=${bottom}, past ${STACK_BOTTOM}: remove or shorten pieces`);
    if (problems.length) throw new Error(`News scene ${index + 1}: ${problems.join("; ")}`);
  });
};

const Header: React.FC<{ header: NewsHeader; first: boolean }> = ({ header, first }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  // Only the first news scene animates in; later cuts draw it in place, so it never restarts.
  const enter = first ? spring({ frame, fps, config: { damping: 200 } }) : 1;
  const [l1, l2, l3] = header.stack ?? [];
  return (
    <>
      <div
        style={{
          position: "absolute",
          top: 150,
          left: 60,
          right: 60,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontFamily: FONT,
          fontWeight: 800,
          fontSize: 30,
          letterSpacing: 3,
          color: "#fff",
          opacity: enter,
          textShadow: SHADOW,
        }}
      >
        <span>
          <span
            style={{ display: "inline-block", width: 18, height: 18, borderRadius: 9, background: "#ff2d3d", marginRight: 14, verticalAlign: 2 }}
          />
          {header.topline}
        </span>
        <span
          style={{ background: YELLOW, color: "#111", padding: "10px 18px", borderRadius: 10, fontWeight: 900, letterSpacing: 1, textShadow: "none", visibility: header.brand ? "visible" : "hidden" }}
        >
          {header.brand}
        </span>
      </div>
      <div
        style={{
          position: "absolute",
          top: 225,
          left: 40,
          right: 40,
          textAlign: "center",
          fontFamily: FONT,
          color: "#fff",
          opacity: enter,
          transform: `translateY(${interpolate(enter, [0, 1], [-24, 0])}px)`,
        }}
      >
        <div style={{ fontSize: 96, fontWeight: 900, lineHeight: 0.95, letterSpacing: -2, textShadow: SHADOW }}>{l1}</div>
        {l2 && (
          <div style={{ fontSize: 64, fontWeight: 900, lineHeight: 1, color: YELLOW, marginTop: 10, letterSpacing: -1, textShadow: SHADOW }}>{l2}</div>
        )}
        {l3 && <div style={{ fontSize: 34, fontWeight: 800, color: ORANGE, marginTop: 16, letterSpacing: 2, textShadow: SHADOW }}>{l3}</div>}
      </div>
    </>
  );
};

// A piece that rises and fades in at time t (seconds into the scene).
const In: React.FC<{ t: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ t, children, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - Math.round(t * fps), fps, config: { damping: 18, stiffness: 160 } });
  return <div style={{ ...style, opacity: Math.min(1, p * 1.4), transform: `translateY(${(1 - p) * 30}px)` }}>{children}</div>;
};

const markLook = (m: NewsMark) =>
  m === "tick" ? { bg: GREEN, sign: "✓", box: "#dcf7e6" } :
  m === "x" ? { bg: RED, sign: "✕", box: "#ffe3e6" } :
  m === "warn" ? { bg: AMBER, sign: "!", box: "#fff1d6" } :
  m === "q" ? { bg: "#2b2f36", sign: "?", box: "rgba(255,255,255,.96)" } :
  m === "none" ? null : { bg: RED, sign: m, box: "rgba(255,255,255,.96)" };

const Badge: React.FC<{ mark: NewsMark; size: number }> = ({ mark, size }) => {
  const look = markLook(mark);
  if (!look) return null;
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        background: look.bg,
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: size * 0.62,
        fontWeight: 900,
        flexShrink: 0,
      }}
    >
      {look.sign}
    </div>
  );
};

// One pill: full width, one line, the same size everywhere.
const Pill: React.FC<{ text: string; mark: NewsMark }> = ({ text, mark }) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: 22,
      height: 104,
      boxSizing: "border-box",
      background: markLook(mark)?.box ?? "rgba(255,255,255,.96)",
      color: "#111",
      borderRadius: 22,
      padding: "0 28px",
      fontFamily: FONT,
      fontSize: TEXT,
      fontWeight: 800,
      lineHeight: 1.15,
      boxShadow: "0 14px 40px rgba(0,0,0,.35)",
    }}
  >
    <Badge mark={mark} size={60} />
    <span data-oneline="pill">
      <Marked text={text} markStyle={{ color: RED }} />
    </span>
  </div>
);

// The scene's one big statement: a yellow block that slams in.
// carry: the scene before ended on the same hero, so it stays put through the cut (only its badge changes).
const Hero: React.FC<{ text: string; mark: NewsMark; t: number; carry: boolean }> = ({ text, mark, t, carry }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = carry ? 1 : spring({ frame: frame - Math.round(t * fps), fps, config: { damping: 14, stiffness: 180 } });
  return (
    <div style={{ opacity: Math.min(1, p * 2), transform: `scale(${interpolate(p, [0, 1], [1.12, 1])})`, transformOrigin: "left center" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 26,
          height: 150,
          boxSizing: "border-box",
          background: YELLOW,
          color: "#111",
          borderRadius: 22,
          padding: "0 30px",
          fontFamily: FONT,
          fontSize: HERO,
          fontWeight: 900,
          lineHeight: 1.1,
          letterSpacing: -1.5,
          boxShadow: "0 18px 50px rgba(0,0,0,.45)",
        }}
      >
        {mark !== "none" && (
          <div style={{ borderRadius: 50, boxShadow: "0 0 0 4px #fff" }}>
            <Badge mark={mark} size={84} />
          </div>
        )}
        <span data-oneline="hero">
          <Marked text={text} markStyle={{ color: RED }} />
        </span>
      </div>
    </div>
  );
};

// A picture card, always 900 × 450 with a white border; tilts and rises in.
const Frame: React.FC<{ scene: NewsSceneData; t: number }> = ({ scene, t }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const f = scene.frame!;
  const p = spring({ frame: frame - Math.round(t * fps), fps, config: { damping: 15, stiffness: 120 } });
  return (
    <div
      style={{
        width: WIDTH,
        height: 450,
        flexShrink: 0,
        boxSizing: "border-box",
        background: "#0b0d10", // shows around a "contain" picture whose shape differs from the card's
        border: "10px solid #fff",
        borderRadius: 22,
        overflow: "hidden",
        boxShadow: "0 30px 80px rgba(0,0,0,.6)",
        opacity: Math.min(1, p * 1.5),
        transform: `translateY(${(1 - p) * 200}px) rotate(${interpolate(p, [0, 1], [4, 0])}deg)`,
      }}
    >
      <Img
        src={staticFile(f.src)}
        style={{ width: "100%", height: "100%", objectFit: f.fit, objectPosition: `${f.focus[0]}% ${f.focus[1]}%`, display: "block" }}
      />
    </div>
  );
};

const smallText = (opacity: number): React.CSSProperties => ({
  fontFamily: FONT,
  fontSize: NOTE,
  fontWeight: 700,
  lineHeight: 1.25,
  color: "#fff",
  opacity,
  textShadow: SHADOW,
});

const Stack: React.FC<{ scene: NewsSceneData; times: Record<string, number>; index: number; carryHero: boolean }> = ({
  scene,
  times,
  index,
  carryHero,
}) => {
  const ref = React.useRef<HTMLDivElement>(null);
  useFitCheck(ref, index);
  return (
    <div ref={ref} style={{ position: "absolute", top: STACK_TOP, left: LEFT, width: WIDTH, display: "flex", flexDirection: "column", gap: GAP }}>
      {scene.logo && (
        <In
          t={times.logo}
          style={{ display: "flex", alignItems: "center", gap: 18, fontFamily: FONT, fontSize: 30, fontWeight: 800, letterSpacing: 3, color: "#fff", textShadow: SHADOW }}
        >
          REPORTED BY
          <span style={{ background: "#fff", borderRadius: 10, padding: "4px 10px" }}>
            <Img src={staticFile(scene.logo)} style={{ height: 52, display: "block" }} />
          </span>
        </In>
      )}
      {scene.lead && (
        <In t={times.lead} style={{ fontFamily: FONT, fontSize: TEXT, fontWeight: 900, lineHeight: 1.15, color: "#fff", textShadow: SHADOW }}>
          <span data-oneline="lead">
            <Marked text={scene.lead} markStyle={{ color: YELLOW }} />
          </span>
        </In>
      )}
      {scene.frame && <Frame scene={scene} t={times.frame} />}
      {scene.source && (
        <In t={times.source} style={smallText(0.9)}>
          {scene.source}
        </In>
      )}
      {scene.hero && <Hero text={scene.hero.text} mark={scene.hero.mark} t={times.hero} carry={carryHero} />}
      {scene.items.map((item, i) => (
        <In key={i} t={times[`item${i}`]}>
          <Pill text={item.text} mark={item.mark} />
        </In>
      ))}
      {scene.logos.length > 0 && (
        <In t={times.logos} style={{ display: "flex", gap: 24 }}>
          {scene.logos.map((src) => (
            <Img key={src} src={staticFile(src)} style={{ height: 130, borderRadius: 26, background: "#fff", padding: 10, objectFit: "contain" }} />
          ))}
        </In>
      )}
      {scene.note && (
        <In t={times.note} style={smallText(0.85)}>
          <Marked text={scene.note} markStyle={{ color: YELLOW }} />
        </In>
      )}
    </div>
  );
};

type Props = { scene: NewsSceneData; recipe: Recipe; theme: Theme; index: number };

export const NewsScene: React.FC<Props> = (props) => (props.recipe.news?.style === "calm" ? <CalmScene {...props} /> : <BoxesScene {...props} />);

const BoxesScene: React.FC<Props> = ({ scene: raw, recipe, index }) => {
  // Remotion passes the recipe in as written, without the schema's defaults: fill them in here.
  const scene = React.useMemo(() => newsSceneSchema.parse(raw), [raw]);
  const header = recipe.news;
  const times = pieceTimes(scene);
  const prev = recipe.scenes[index - 1];
  const first = prev?.type !== "news";
  // The credit line must fit on one line: a licence credit may never be cut off.
  const creditRef = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    const el = creditRef.current;
    const text = el?.firstElementChild as HTMLElement | null | undefined;
    // offsetWidth is 0 while Remotion keeps the next scene mounted but hidden: check only when it is shown.
    if (text && text.offsetWidth > CREDIT_ROOM)
      throw new Error(`News scene ${index + 1}: the credit line "${scene.credit}" is ${text.offsetWidth} px, over ${CREDIT_ROOM}: shorten it`);
  });
  const carryHero = Boolean(scene.hero && prev?.type === "news" && (prev as { hero?: { text: string } }).hero?.text === scene.hero.text);
  return (
    <AbsoluteFill style={{ background: "#0b0d10" }}>
      <Backdrop scene={scene} mark={scene.frame ? "" : header?.figure ?? ""} />
      {header && <Header header={header} first={first} />}
      <Stack scene={scene} times={times} index={index} carryHero={carryHero} />
      {scene.credit && (
        <div
          ref={creditRef}
          style={{
            position: "absolute",
            top: CREDIT_TOP,
            left: 60,
            whiteSpace: "nowrap",
            fontFamily: FONT,
            fontSize: 20,
            fontWeight: 600,
            color: "#fff",
            opacity: 0.7,
            textShadow: "0 2px 6px rgba(0,0,0,.9)",
          }}
        >
          <span style={{ background: "rgba(0,0,0,.5)", borderRadius: 6, padding: "2px 8px" }}>{scene.credit}</span>
        </div>
      )}
    </AbsoluteFill>
  );
};
