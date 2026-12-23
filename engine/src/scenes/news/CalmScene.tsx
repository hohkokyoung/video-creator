import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { Recipe } from "../../recipe";
import { Marked } from "../../shared/Marked";
import type { Theme } from "../../shared/theme";
import { Backdrop } from "./Backdrop";
import { linesOf } from "./fit";
import { CREDIT_ROOM, CREDIT_TOP, FONT, SHADOW, YELLOW } from "./look";
import { newsSceneSchema, type NewsHeader, type NewsSceneData } from "./schema";

// The calm news look (notes/news-look-v3-calm.md): the picture is the main thing. On screen at any moment, on 1080×1920:
//   150        thin top bar: the topline in the first news scene, then the tag; the brand on the right
//   262–~485   one statement, at most two lines, always this size and place
//   640–1120   a picture card, in scenes that have one (a report or headline screenshot)
//   1288       one small line: the photo's credit, or the source
//   1330       captions (drawn by Video.tsx)

const SIZE = 108;
const LEFT = 60;
const WIDTH = 960;

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

// When each statement comes in, in seconds: the first at the cut, the others on their cue word.
const statementTimes = (scene: NewsSceneData) => {
  const words = scene.audio?.words ?? [];
  let from = 0;
  return scene.statements.map((st, i) => {
    if (i === 0) return 0;
    const key = norm(st.on ?? "");
    const idx = key ? words.findIndex((w, k) => k >= from && norm(w.text).startsWith(key)) : -1;
    if (idx < 0) return (i / scene.statements.length) * scene.seconds;
    from = idx + 1;
    return Math.max(0, words[idx].start - 0.08);
  });
};

const Bar: React.FC<{ header: NewsHeader; first: boolean }> = ({ header, first }) => (
  <div
    style={{
      position: "absolute",
      top: 150,
      left: LEFT,
      right: LEFT,
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      fontFamily: FONT,
      fontWeight: 800,
      fontSize: 30,
      letterSpacing: 3,
      color: "#fff",
      textShadow: SHADOW,
    }}
  >
    <span>
      <span style={{ display: "inline-block", width: 18, height: 18, borderRadius: 9, background: "#ff2d3d", marginRight: 14, verticalAlign: 2 }} />
      {first ? header.topline : header.tag ?? header.topline}
    </span>
    <span style={{ background: YELLOW, color: "#111", padding: "10px 18px", borderRadius: 10, fontWeight: 900, letterSpacing: 1, textShadow: "none", visibility: header.brand ? "visible" : "hidden" }}>
      {header.brand}
    </span>
  </div>
);

const Card: React.FC<{ frame: NonNullable<NewsSceneData["frame"]> }> = ({ frame: f }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - 4, fps, config: { damping: 15, stiffness: 120 } });
  return (
    <div
      style={{
        position: "absolute",
        top: 640,
        left: LEFT,
        width: WIDTH,
        height: 480,
        boxSizing: "border-box",
        background: "#0b0d10",
        border: "10px solid #fff",
        borderRadius: 22,
        overflow: "hidden",
        boxShadow: "0 30px 80px rgba(0,0,0,.6)",
        opacity: Math.min(1, p * 1.5),
        // Drifts slowly closer, so the card isn't still while the voice reads.
        transform: `translateY(${(1 - p) * 200}px) scale(${1 + 0.0002 * frame})`,
      }}
    >
      <Img src={staticFile(f.src)} style={{ width: "100%", height: "100%", objectFit: f.fit, objectPosition: `${f.focus[0]}% ${f.focus[1]}%`, display: "block" }} />
    </div>
  );
};

export const CalmScene: React.FC<{ scene: NewsSceneData; recipe: Recipe; theme: Theme; index: number }> = ({ scene: raw, recipe, index }) => {
  const scene = React.useMemo(() => newsSceneSchema.parse(raw), [raw]);
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const times = statementTimes(scene);
  let now = 0;
  times.forEach((t, i) => {
    if (frame >= Math.round(t * fps)) now = i;
  });
  const pop = interpolate(frame - Math.round((times[now] ?? 0) * fps), [0, 6], [1.08, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const small = [scene.credit, scene.source].filter(Boolean).join(" · ");

  // Stops the render if a statement needs a third line or the small line is too long.
  const says = React.useRef<HTMLDivElement>(null);
  const credit = React.useRef<HTMLSpanElement>(null);
  React.useLayoutEffect(() => {
    const lines = says.current ? linesOf(says.current) : 0;
    if (lines > 2) throw new Error(`News scene ${index + 1}: the statement "${scene.statements[now].text}" takes ${lines} lines, over 2: shorten it`);
    if (credit.current && credit.current.offsetWidth > CREDIT_ROOM)
      throw new Error(`News scene ${index + 1}: the credit line "${small}" is ${credit.current.offsetWidth} px, over ${CREDIT_ROOM}: shorten it`);
  });

  return (
    <AbsoluteFill style={{ background: "#0b0d10" }}>
      <Backdrop scene={scene} mark="" calm={{ beats: times.slice(1) }} />
      {recipe.news && <Bar header={recipe.news} first={recipe.scenes[index - 1]?.type !== "news"} />}
      <div
        ref={says}
        style={{
          position: "absolute",
          top: 262,
          left: LEFT,
          width: WIDTH,
          fontFamily: FONT,
          fontSize: SIZE,
          fontWeight: 900,
          lineHeight: 1.02,
          letterSpacing: -3,
          textWrap: "balance",
          color: "#fff",
          textShadow: SHADOW,
          transform: `scale(${pop})`,
          transformOrigin: "left center",
        }}
      >
        <Marked text={scene.statements[now]?.text ?? ""} markStyle={{ color: YELLOW }} />
      </div>
      {scene.frame && <Card frame={scene.frame} />}
      {small && (
        <div style={{ position: "absolute", top: CREDIT_TOP, left: LEFT, whiteSpace: "nowrap", fontFamily: FONT, fontSize: 20, fontWeight: 600, color: "#fff", opacity: 0.75 }}>
          <span ref={credit} style={{ background: "rgba(0,0,0,.5)", borderRadius: 6, padding: "2px 8px" }}>
            {small}
          </span>
        </div>
      )}
    </AbsoluteFill>
  );
};
